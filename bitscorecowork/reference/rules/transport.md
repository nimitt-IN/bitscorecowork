# Rules: running the skills over Bitsight's own MCP connector

Part of the BitScoreCoWork rules; the short form is in [`../core-rules.md`](../core-rules.md).
The skills run over this plugin's server (the `bitsight_*` and `bitscore_*` tools) or over
Bitsight's own MCP connector. Read this file only in the second case.

## Which transport is present

| You can see | You are on | Do |
| --- | --- | --- |
| `bitsight_auth_status`, `bitsight_get_findings` and the rest | This plugin's server | Follow the skill as written. Ignore this file |
| No `bitsight_*` tools, but `invoke_query_api` (under a server prefix that varies by client) | Bitsight's connector | Follow this file |
| Both | Both | Use the plugin's tools: they carry the protections below |
| Neither | No Bitsight access | Say so and stop; do not work from memory |

As documented by Bitsight (October to November 2026), the connector is a remote server at
`https://mcp.bitsighttech.com/mcp` with generic tools: `list_api_groups`, `list_apis`,
`search_apis`, `read_api_schema`, `search_kb`, `invoke_query_api` (reads) and `invoke_mutate_api`
(writes, with its own confirmation). **Check the connector's own tool list**: names and behaviour
are Bitsight's and may have changed. The connector signs the user in itself, so skip
`bitsight_auth_status` and never ask for a token.

**These skills are read-only. Never call `invoke_mutate_api`**: if a request seems to need it, say
the skill does not change Bitsight data and point the user to the Bitsight portal.

On the connector, paths **drop the `/ratings` prefix** (`/v1/companies/{guid}`). Before the first
call to an endpoint, confirm it with `search_apis` or `read_api_schema`.

## The equivalent call for each plugin tool

| Plugin tool | `invoke_query_api` path | Key parameters |
| --- | --- | --- |
| `bitsight_whoami` | `/v1/users/current` | `fields=customer`; the company GUID is `customer.my_company_guid` (`customer.guid` is the account, not a company) |
| `bitsight_search_portfolio_company` | `/v2/portfolio` | `q`, `limit`, `fields=guid,name,rating,rating_date,industry,primary_domain,tier,tier_name` |
| `bitsight_get_portfolio` | `/v2/portfolio` | `rating_lt`, `rating_gte`, `tier`, `industry.slug`, `fields` as above, `limit`, `offset` |
| `bitsight_get_company_details` | `/v1/companies/{guid}` | none; add `fields=industry_average,industry_percentile` in a second call for the comparison. Current rating is `ratings[0]` |
| `bitsight_get_findings_summary` | `/v1/companies/{guid}/findings/summaries` | `expand=findings_severity_counts` |
| `bitsight_get_findings` | `/v1/companies/{guid}/findings` | `risk_vector` (wire slug), `severity_category`, `affects_rating`, `limit`, `offset`; for the plugin's `asset` filter send `assets.asset` (one hostname or IP, exact and case-sensitive on Bitsight's lower-case form: lower-case it first). A plain `asset` parameter is silently ignored and returns every finding |
| `bitsight_get_assets` | `/v1/companies/{guid}/assets` | `importance_categories`, `product.support`, `q`, `limit`, `offset` |
| `bitsight_get_certificates` | `/v1/companies/{guid}/findings` | `risk_vector=ssl_certificates`, `sort=earliest_cert_expiration_date`, `earliest_cert_expiration_date_gte` / `_lte` (inclusive UTC dates; `_gte` = `_lte` = today for "expires today"), `last_seen_gte`, `fields=`. For `expired_only`: `sort=-earliest_cert_expiration_date` with `earliest_cert_expiration_date_lte` set to yesterday and no `_gte` (most recently expired first). An unknown `sort` is silently ignored |
| `bitsight_get_attribution_reasons` | `/v1/companies/{guid}/infrastructure/reasons/` | `domain` + `all_matching_domains=true`, or `net_cidr` + `all_matching_cidrs=true` (without the flag an attributed IP can return empty) |
| `bitsight_get_rating_change_insights` | `/v1/insights` | `company`, `start`, `end`, `score_delta_lt` |
| `bitsight_get_industry_benchmark` | `/v1/industries`, `/v1/industries/{slug}` | `add_sub_industries`, `show_all` |
| `bitsight_get_alerts` | `/v2/alerts` | `company_guid`, `severity`, `alert_date_gte`, `alert_date_lte`, `limit`, `offset` |
| `bitsight_get_portfolio_statistics` | `/v1/portfolio/statistics` | `types=ratings,risk_vector_averages`, `rating_date`, `tier`, `folder`; call twice and subtract for a trend |
| `bitsight_get_service_providers` | `/v1/portfolio/providers` or `/v1/tiers/{tier}/providers`; add `/{provider_guid}/companies`; tiers at `/v1/tiers` | `relative_criticality` (ONE value), `q`, `sort=-relative_importance` |
| `bitsight_get_product_dependencies` | `/v1/portfolio/products` or `/v1/tiers/{tier}/products`; `/v1/portfolio/products/{guid}/companies` | as for providers |
| `bitsight_list_threats` | `/v2/threats` | `q`, `category_slug` (`vulnerability` or `vulnerability_group`), `first_seen_date_gte`, `sort` |
| `bitsight_get_threat_companies` | `/v2/threats/{guid}/companies` | `exposure_detection` (`EXPOSED` or `MITIGATED`) |
| `bitsight_get_threat_evidence` | `/v2/threats/{guid}/companies/{company_guid}/evidence` | `limit`, `offset` |
| `bitsight_get_threat_attestations` | `/v1/threats/attestations/` | `company.guid`, `threat.guid`, `attestation.slug`, `scope` |
| `bitsight_get_exposed_credentials` | `/v1/exposed-credentials/affected-companies`, `/v1/exposed-credentials/leaks` | the company filter is ignored by Bitsight: read every page and filter by hand |
| `bitsight_get_breach_events` | `/v1/breach-intel/events`, `/v1/breach-intel/events/{guid}` | `companies`, `date_gte`, `date_lte`, `severity`, `source` (`public_disclosure` or `ransomware_leak`), `scope`, `rating_impact` |
| `bitsight_get_remediation_plan` | `/v1/companies/{guid}/risk-remediation-plan/`, then `.../{plan_guid}` | `risk_vector` (wire slug), `base_plans_only=true` |
| `bitsight_get_remediation_progress` | `/v1/remediations/summaries`; `/v1/companies/{guid}/diligence/historical-statistics` | `risk_type` (Diligence vectors only), `lens=grade` |
| `bitsight_capabilities` | none | Probe an endpoint with `limit=1`; a 403 is "not entitled" |

## Protections the plugin's server adds, which you must now apply by hand

1. **Validate every risk-vector slug before sending it.** An unknown slug returns **HTTP 200 with
   an empty set**, indistinguishable from a clean company. The accepted slugs are at
   `/v1/defaults`. Cross-check any zero against the findings summary.
2. **Critical Vulnerability Management travels as `patching_cadence`.** Send and expect that
   legacy wire slug, then rewrite it: the retired name never reaches the user.
3. **`web_appsec` is Web Application Security (rated); `application_security` is Web Application
   Headers (informational).** Never rank Headers, DNSSEC or Exposed Credentials as rated.
4. **Keep results small.** Raw objects are large (a company is about 40 KB, a certificate finding
   about 7 KB). Pass `fields=` where the endpoint takes it and a small `limit` (10 to 30).
5. **Page to the end, or say you did not.** Step `offset` until `count` is reached (some endpoints
   also give `links.next`). Never report a partial pull as complete; state "read N of M".
6. **Filter severity with `severity_category`**, a comma list (`severe,material` for material and
   above). Never a numeric `severity_gte`.
7. **Insights hide rises by default** (only falls of more than ten points). Send
   `score_delta_lt=1000` for every change, `0` for falls only. Reasons name vectors by an internal
   id: translate before showing.
8. **An asset filter that matches nothing looks like a clean asset.** `assets.asset` with a typo,
   an upper-case name, a parent domain, a prefix or a CIDR returns 200 with count 0. A zero is
   not proof the asset is clean or unattributed: check the spelling against the asset list, and
   use the attribution-reasons endpoint for a dispute.
9. **Enumerated filters fail silently.** An unknown `source`, `severity`, `relative_criticality`,
   `product.support` or alert `severity` returns 200-empty, and an unknown threat `category_slug`
   is ignored and returns everything. Use only the values in the table and in the skill.
10. **No retries or cache.** On a 429 wait as `Retry-After` says; do not loop.
11. **No evidence ledger.** The appendix is self-reported: follow
    [`evidence.md`](evidence.md) section 4.

## The `bitscore_*` tools are this plugin's own

The register and Cyber Weather tools do not exist on Bitsight's connector. In order of preference:

1. BitScore's public connector at `https://www.bitscore.in/mcp`, if installed (tools such as
   `find_global_cyber_regulations`, `find_applicable_regulations`,
   `india_incident_reporting_deadlines`, `us_eu_incident_reporting_deadlines`, `get_instrument`,
   `sebi_cscrf_category`, `cyber_weather_today`; check its own tool list). It needs no token.
2. Otherwise the bundled reference files, starting at [`../INDEX.md`](../INDEX.md). Say in the
   output that the live register was not consulted and give the file's `verified` date.

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight.

<!-- provenance
mirrors: Bitsight's published MCP connector documentation and this plugin's server — not a bitscore.in registry
verified: 2026-12-20
next-review: 2027-03-20
-->
