# Changelog

## 1.1.0

31 skills and 35 server tools. Everything reads; nothing writes to Bitsight.

### Added

- **A page with every answer.** Each skill saves one interactive page on your computer, in one of
  six designs: dial, map, clock, wall, route and front page. Pages work offline, print, and have no
  outside connection. Say "chat only" for none.
- **Four skills.** `attack-paths` (how an attacker could get in, and which fixes close the most paths),
  `today` (the one thing that needs you), `blast-radius` (what you lose if a provider stops) and
  `patch-race` (which open flaws attackers already use).
- **One server tool.** `bitsight_get_exposure_map`: signs of infection and weaknesses on your own
  estate, grouped by host.
- **`path-challenger` agent.** Argues against each attack path before you see it.
- **Sample pages** for an invented company, with no token: ask `start` to "show me a sample".
- **A footer on every output**: copyright, TLP label, a reminder that a human must verify everything,
  and a feedback address.

### Changed

- The regulation files were refreshed; each file states when it was last read at source.

## 1.0.0

27 skills and 34 server tools. Everything reads; nothing writes to Bitsight.

### Added

- **Seven skills.** `start` (first-run check of token, organisation and subscription),
  `examiner-view` (findings mapped to clauses of the RBI 2026 Directions, SEBI CSCRF, DORA and
  NYDFS Part 500), `underwriter-view`, `vendor-breach`, `concentration-risk`,
  `remediation-velocity` and `cert-expiry`.
- **Fifteen server tools.** `bitsight_whoami`, `bitsight_capabilities`, `bitscore_evidence_ledger`,
  `bitsight_get_certificates`, `bitsight_get_attribution_reasons`,
  `bitsight_get_portfolio_statistics`, `bitsight_get_service_providers`,
  `bitsight_get_product_dependencies`, `bitsight_get_breach_events`,
  `bitsight_get_remediation_progress`, `bitscore_cyber_weather_headlines`,
  `bitscore_find_regulations`, `bitscore_incident_deadlines`, `bitscore_get_instrument` and
  `bitscore_cscrf_category`.
- **Evidence ledger and appendix.** The server records every data call (tool, source, time, rows,
  completeness, gaps; never the token, argument values or response data). Every deliverable ends
  with an "Evidence and coverage" appendix built from it, and a line saying how the text was
  checked against the tool results.
- **`evidence-verifier` agent.** An independent check that pulls the data again with the
  read-only tools. It runs automatically on most skills, and when you say "verify" on
  `boardpack`, `cert-expiry`, `concentration-risk`, `examiner-view`, `regmap`,
  `remediation-plan`, `remediation-roadmap`, `security-test-plan`, `tabletop`,
  `underwriter-view` and `vapt-plan`.
- **Brief by default.** `cyber-weather`, `tabletop`, `remediation-roadmap` and `regmap` open with
  a brief; say "full" for the complete pack.
- **Nine markets.** Incident clocks and regulation mapping for India, the US, the EU, the UK,
  Australia, New Zealand, Singapore, the UAE and Canada, read from BitScore's register at
  bitscore.in, with the bundled references as the offline copy.
- **Examiner crosswalks** under `reference/examiner/`, and `reference/underwriter-view.md`.
- **Regulation question set.** `regulation-question-set/`: known-answer questions with their
  source lines in the reference library.
- **Paging and gaps.** List results carry `returned` and `next_offset`; a result that is partly
  missing says what is missing in `gaps`.
- **Token setting.** The plugin's `bitsight_api_token` setting is the preferred route for the
  token; pasting one for the session is the fallback.
- **Running over Bitsight's own MCP connector**: `reference/rules/transport.md`.

Requires Node.js 20 or later.
