#!/usr/bin/env node
import { formatScanOutput, scanPath } from './fix410.mjs';

const target = process.env.INPUT_PATH || '.';
const jsonFlag = String(process.env.INPUT_JSON || '').toLowerCase() === 'true';
const findings = scanPath(target);
console.log(formatScanOutput(findings, jsonFlag));
