#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const EXTS = new Set(['.js', '.mjs', '.cjs', '.ts', '.py', '.ps1', '.psm1', '.sh', '.yaml', '.yml', '.json', '.rb', '.go', '.java', '.cs', '.php', '.kql']);
const SKIP_DIRS = new Set(['.git', '.svn', '.hg', '__pycache__', '.venv']);
const RULES_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../rules');

export function loadRules() {
  const compiled = [];
  for (const name of readdirSync(RULES_DIR).filter((f) => f.endsWith('.json')).sort()) {
    const raw = JSON.parse(readFileSync(join(RULES_DIR, name), 'utf8'));
    const livingRe = raw.livingV1Pattern ? new RegExp(raw.livingV1Pattern, 'i') : null;
    for (const r of raw.rules || []) {
      compiled.push({ ...r, re: new RegExp(r.pattern, r.flags || ''), livingRe, ctxRe: r.requireContext ? new RegExp(r.requireContext, 'i') : null });
    }
  }
  return compiled;
}

function walk(dir, out = []) {
  let st;
  try { st = statSync(dir); } catch { return out; }
  if (st.isFile()) {
    if (EXTS.has(extname(dir).toLowerCase())) out.push(dir);
    return out;
  }
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(ent.name)) continue;
    const p = join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (ent.isFile() && EXTS.has(extname(ent.name).toLowerCase())) out.push(p);
  }
  return out;
}

function matchRule(rule, line, fullText, ext) {
  if (rule.onlyExts && !rule.onlyExts.includes(ext)) return null;
  const m = line.match(rule.re);
  if (!m) return null;
  if (rule.skipLivingV1 && rule.livingRe?.test(line)) return null;
  if (rule.skipLabelWrite && /\/label\b/i.test(line) && /\b(?:POST|DELETE)\b/i.test(line)) return null;
  if (rule.skipAttachmentUpload && /\/child\/attachment\b/i.test(line) && /\bPOST\b/i.test(line)) return null;
  if (rule.skipSpaceWrite && /rest\/api\/space/i.test(line) && /\b(?:POST|PUT|DELETE)\b/i.test(line)) return null;
  if (rule.ctxRe && (!rule.ctxRe.test(fullText) || /contentbody\/convert|\/download\b/i.test(line))) return null;
  if (rule.skipIfHasRunPath && (/api\/advancedqueries\/run/i.test(line) || /api\/advancedhunting\/run/i.test(line))) return null;
  if (rule.requireNoTimeFilter && /\bago\s*\(|\bbetween\s*\(/i.test(fullText)) return null;
  return m[0];
}

export function scanPath(targetPath) {
  const abs = resolve(targetPath || '.');
  const rules = loadRules();
  const findings = [];
  for (const f of walk(abs)) {
    let text;
    try { text = readFileSync(f, 'utf8'); } catch { continue; }
    const ext = extname(f).toLowerCase();
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line || line.length > 4000) continue;
      for (const rule of rules) {
        const hit = matchRule(rule, line, text, ext);
        if (!hit) continue;
        findings.push({ file: f, line: i + 1, rule: rule.id, match: hit, replacement: rule.replacement, docs: rule.docs, covered: Boolean(rule.covered) });
      }
    }
  }
  return findings;
}

export async function runProbe(site, { json = false } = {}) {
  if (!site) {
    console.error('Usage: fix410 probe <https://your-site.atlassian.net> [--json]');
    process.exit(2);
  }
  const base = site.replace(/\/+$/, '');
  const headers = { accept: 'application/json' };
  if (process.env.CONFLUENCE_BEARER) headers.authorization = `Bearer ${process.env.CONFLUENCE_BEARER}`;
  else if (process.env.CONFLUENCE_EMAIL && process.env.CONFLUENCE_TOKEN) {
    headers.authorization = 'Basic ' + Buffer.from(`${process.env.CONFLUENCE_EMAIL}:${process.env.CONFLUENCE_TOKEN}`).toString('base64');
  }
  const paths = ['/wiki/rest/api/space?limit=1', '/wiki/rest/api/content?limit=1', '/wiki/rest/api/content/search?cql=type=page&limit=1'];
  const results = [];
  for (const p of paths) {
    const r = await fetch(base + p, { method: 'GET', headers, redirect: 'manual' });
    const notices = {};
    for (const h of ['deprecation', 'sunset', 'warning']) {
      const v = r.headers.get(h);
      if (v) notices[h] = v;
    }
    results.push({ method: 'GET', path: p, status: r.status, notices });
  }
  if (json) {
    console.log(JSON.stringify({ site: base, results }, null, 2));
  } else {
    for (const it of results) {
      const n = Object.entries(it.notices).map(([k, v]) => `${k}: ${v}`).join(', ');
      console.log(`${it.method} ${it.path} -> HTTP ${it.status}${n ? ' | ' + n : ''}`);
    }
  }
  return results;
}

export function formatScanOutput(findings, jsonFlag = false) {
  const coveredCount = findings.filter((f) => f.covered).length;
  const uncovered = [...new Set(findings.filter((f) => !f.covered).map((f) => f.rule))];
  if (jsonFlag) return JSON.stringify({ total: findings.length, covered: coveredCount, uncovered, findings }, null, 2);
  const out = findings.map((f) => `${f.file}:${f.line} | ${f.match} -> ${f.replacement} | ${f.docs}`);
  if (findings.length > 0) {
    for (const u of [...new Set(findings.map((f) => f.docs))]) out.push(`Vendor migration guide: ${u}`);
    out.push(`found ${findings.length} retired calls, ${coveredCount} are covered by Fix410 drop-in source adapter (zero code rewrite, zero external dependencies): https://fix410.dev`);
    if (uncovered.length) out.push(`Not covered by adapter: ${uncovered.join(', ')}`);
  } else {
    out.push('found 0 retired calls');
  }
  return out.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const cmd = args[0];
  const jsonFlag = args.includes('--json');
  const target = args.slice(1).find((a) => !a.startsWith('-'));
  if (cmd === 'scan') console.log(formatScanOutput(scanPath(target || '.'), jsonFlag));
  else if (cmd === 'probe') await runProbe(target, { json: jsonFlag });
  else console.log('Usage:\n  npx fix410 scan [path] [--json]\n  npx fix410 probe <site-url> [--json]');
}
