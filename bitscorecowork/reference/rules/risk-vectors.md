# Rules: risk vectors, severity filtering and paging

Part of the BitScoreCoWork rules; the short form is in [`../core-rules.md`](../core-rules.md).
One vocabulary, reused everywhere.

**Critical Vulnerability Management is the only name.** Bitsight retired **Patching Cadence** on
16 July 2026. Every skill, prompt, table and output uses `critical_vulnerability_management` /
"Critical Vulnerability Management". The retired name must not appear in anything a user sees, and
you never need to pass it — the `bitsight` server handles the wire-level slug difference itself and
returns results tagged with the canonical name.

Why this is a rule rather than a preference: an unrecognised `risk_vector` slug does **not** produce
an error. Bitsight returns **HTTP 200 with an empty result set**, which is indistinguishable from a
company having no findings. Verified on 3 August 2026 against a company graded **F** on that very
vector with 210 open findings, and still true on 16 November 2026. Since 1.0 the server checks
`risk_vector` against Bitsight's own list of 21 slugs and refuses an unknown one before sending
anything, so this failure now shows as a tool error. It is still how the raw API behaves (see
[`transport.md`](transport.md)), and other filters still fail silently: if a filtered call returns
zero, treat it as suspect and cross-check against `bitsight_get_findings_summary` before reporting
a clean result.

**How Critical Vulnerability Management is graded.** Bitsight retired Patching Cadence on 16 July
2026 and replaced it with Critical Vulnerability Management at the same weight as Patching Cadence
had. The change was one of method, not only of name:

- The grade is a **severity-weighted average time to remediate**. It is not a trend measure.
- **Material and severe findings move the grade far more than minor ones.** Fast remediation of a
  severe finding is therefore among the quickest ways to move this vector's grade; clearing a long
  tail of minor findings is not.
- A finding's lifetime on this vector is **90 days**.
- The API slug is still `patching_cadence`. The server hides it: skills send and receive
  `critical_vulnerability_management` only.

This describes one vector's grade. It supports no forecast of rating points
([`deliverables.md`](deliverables.md)). Source: BitScore's verified notes from Bitsight's
announcement of the change and its *Core Overview* Knowledge Base article, read August 2026; the
slug was re-checked against the live API in October 2026.

**Web Application Security is `web_appsec`.** Bitsight's 10 July 2025 algorithm update gave it the
5% weight that **Web Application Headers** used to carry. Headers is still served under the slug
`application_security`, but only as an informational vector: grade N/A, findings with
`affects_rating: false`. The server marks it `informational`. Never grade, weight or prioritise
it as part of the rating, and never call Web Application Security by the Headers name.

**Mobile Application Security no longer exists.** Bitsight retired it on 16 August 2026 and removed
its grades and findings; it never affected the rating. Don't list it as a vector or map evidence to
it. **Mobile Software** (`mobile_software`) is a different vector and is still graded.

**Rating-change insights name vectors by an internal id** (`pc`, `torrent`, `endpoint_pc`). Use the
`risk_vector_slug` and `risk_vector_name` the server adds to each reason, never the raw id. The tool
returns `{count, changes, returned, next_offset, results}`: the rows are in `results`, and a
`next_offset` that is not null means more changes remain. `changes` is `all` by default (rises and
falls alike), `drops` for falls only, or `large_drops` for falls of more than ten points. A reason
flagged `informational_vector` did not move the rating.

**Paging: follow `next_offset`, always.** List tools return compact rows sized to fit in the
conversation, and say where the next page starts. `bitsight_get_findings` returns at most 30 per page,
`bitsight_get_assets` 50, and most other list tools 100. `bitsight_get_portfolio` with
`fetch_all: true` pages itself, 300 companies per call, and `bitsight_get_alerts` with
`fetch_all: true` 250 alerts per call (`complete: false` with a `next_offset` when more remain).
Keep calling with `offset: next_offset` until it is null; never step the offset by your own `limit`,
because a page is fitted to a size budget and may hold fewer rows than asked for. A limit above a
tool's maximum is refused, not clamped. Findings come back with long text trimmed (marked
`…` or `(+N more)`); pass `full_detail: true` (at most 5 per page) when one finding's raw
evidence matters. To read the findings on one host or address, pass `asset` (a hostname or an IP)
to `bitsight_get_findings`.

**Alert severity is not a fixed vocabulary.** `bitsight_get_alerts` passes `severity` through, and an
unmatched value returns an empty result, not an error (CRITICAL, WARN and INCREASE have been
seen). Do not filter on an assumed value: read `severity` from the rows and group by what is there.

**Filter severity with `min_severity`, always.** It takes a Bitsight severity **category**, and
the server sends it as Bitsight's own `severity_category` filter, so the findings returned match
the `bitsight_get_findings_summary` counts exactly. Never pass a numeric threshold. The category
bands are severe ≥ 9, material ≥ 7 and moderate ≥ 4, so a numeric cut at 8 for "material and
above" silently dropped every material finding scored 7.x. The numeric `severity_gte` argument was
removed in 1.0: passing it is now an unknown-argument error.

| To include | Pass |
| --- | --- |
| Severe only | `min_severity: "severe"` |
| Material and above | `min_severity: "material"` |
| Moderate and above | `min_severity: "moderate"` |
| Everything | omit it |

Where a skill needs *categorical* counts, take them from `bitsight_get_findings_summary`. Use
`min_severity` to fetch the individual findings behind those counts. Never filter
severity client-side by pulling everything and discarding — on a large estate that is tens of
thousands of findings, and it will time out or truncate before it is wrong.

Pair `min_severity` with `affects_rating: true` whenever the question is "what is holding the rating
down", and leave it off when the question is "what is exposed" — findings that don't currently move
the rating can still matter operationally.

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight.

<!-- provenance
mirrors: Bitsight Knowledge Base and the live Bitsight API (vector names, slugs, severity bands)
verified: 2026-11-16
next-review: 2027-02-16
-->
