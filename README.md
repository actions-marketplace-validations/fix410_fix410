# GoneException: This deprecated endpoint has been removed

Since late December 2026 some Confluence Cloud sites answer most calls under `/wiki/rest/api/content` and `/wiki/rest/api/space` with HTTP 410, API tokens included. Other sites still answer 200. This page shows how to tell whether your code depends on those calls, or on the Microsoft Defender hunting endpoints retiring under `MC1220762` (`advancedqueries/run stops returning data on February 1, 2027`).

## Check your code

    npx fix410 scan .

Sample run:

    app/sync.py:12 | rest/api/content/70000 -> Confluence REST API v2 (/wiki/api/v2/pages, /attachments, /labels, /versions) | https://developer.atlassian.com/cloud/confluence/rest/v2/intro/
    Vendor migration guide: https://developer.atlassian.com/cloud/confluence/rest/v2/intro/
    found 1 retired calls, 1 are covered by Fix410 drop-in source adapter (zero code rewrite, zero external dependencies): https://fix410.dev

It reads files only. Nothing leaves your machine. It also looks inside installed packages, where such calls are easy to miss.

## What you may see

| Program | Symptom | Verification status |
|---|---|---|
| Scripts and sync jobs | HTTP 410, `GoneException: This deprecated endpoint has been removed` | Verified against stand-in OpenAPI spec server (2026-12-29); live site check pending |
| Backstage search for Confluence | No error. The log says `Index for confluence was not replaced: indexer received 0 documents` and results stop updating | Verified against stand-in OpenAPI spec server (2026-12-29); live site check pending |
| ConfluencePS, md2cf, confluence-api | Reads fail with 410. md2cf and confluence-api have had no release since 2023 and 2018 | Verified against stand-in OpenAPI spec server (2026-12-29); live site check pending |
| Security hunting scripts (`MC1220762`) | `advancedqueries/run stops returning data on February 1, 2027` | Verified against stand-in server (2026-12-29); trial tenant check pending |

Atlassian's v2 reference: https://developer.atlassian.com/cloud/confluence/rest/v2/intro/
Microsoft's migration notes: https://learn.microsoft.com/graph/api/resources/security-api-overview

## When the call sits inside your scripts or a package you install

You can wait for a release, fork it, or put something between it and Confluence. The Fix410 adapter for Confluence Cloud does the last one: it runs on your own machine, takes the old call and answers in the old shape. You get the source and build it yourself, with zero external dependencies.

- **Adapter**: USD 249 per year (1 adapter, 1 site or tenant)
- **Continuity**: USD 590 per year (1 organisation, 3 sites or tenants, every adapter + monthly live reverification table)
- **Agency**: USD 1,790 per year (25 client sites or tenants, every adapter)

Price, limits and the list of calls it does not cover: https://fix410.dev/confluence-cloud-410

Fix410 is an independent product. It is not affiliated with, sponsored by or endorsed by Atlassian or Microsoft. Confluence is a trademark of Atlassian. Microsoft Defender and Microsoft Graph are trademarks of the Microsoft group of companies.
