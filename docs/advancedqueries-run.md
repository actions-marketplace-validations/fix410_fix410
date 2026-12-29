# Defender Hunting Retirement Guide (MC1220762)

- Notice `MC1220762`: `advancedqueries/run stops returning data on February 1, 2027`.
- Retiring endpoints: `POST /api/advancedqueries/run` and `POST /api/advancedhunting/run`.
- Run `npx fix410 scan .` to list retiring calls in scripts and installed PowerShell modules, plus KQL queries referencing split/renamed tables or unbounded joins.
- Vendor migration documentation: https://learn.microsoft.com/graph/api/resources/security-api-overview
