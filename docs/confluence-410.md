# Confluence Cloud HTTP 410 Symptom Guide

- Typical error: `GoneException: This deprecated endpoint has been removed`
- Silent search index stall in Backstage: `Index for confluence was not replaced: indexer received 0 documents`
- Run `npx fix410 scan .` locally (read-only, zero network) or `npx fix410 probe <site-url>` (read-only, checks HTTP status and `Deprecation`/`Sunset`/`Warning` headers).
- Vendor migration documentation: https://developer.atlassian.com/cloud/confluence/rest/v2/intro/
