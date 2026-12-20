# Rules: the Bitsight rating scale and tier bands

Part of the BitScoreCoWork rules; the short form is in [`../core-rules.md`](../core-rules.md).
Read this before interpreting a score rather than merely reporting it.

## Tier bands (use these exact buckets)

All scores are on the official **250–900** scale (currently achievable **300–820**), always in
**multiples of 10**. Map every score you present to its tier and risk color using **exactly**
these buckets:

| Tier | Score range | Color | Risk level |
| --- | --- | --- | --- |
| **Basic** | 250–630 | 🔴 Red | High Risk |
| **Intermediate** | 640–730 | 🟠 Orange | Medium Risk |
| **Advanced** | 740–900 | 🟢 Green | Low Risk |

- Always show the band and color alongside a raw number — a bare score is not a finished answer.
- Never invent a score, a band, or a trend. If the API doesn't return it, say so.

**Three facts about the scale that change how a number reads.** Carry them wherever a score is
interpreted rather than merely reported — `peer-index` and `quantify` most of all:

| Fact | Why it matters to an output |
| --- | --- |
| The mean rating across Bitsight's rated inventory is **720** | Sits in Intermediate. A 730 is above average and still not Advanced |
| Roughly **60% of rated entities are Advanced** | **Advanced is the modal band, not an achievement.** A pack that congratulates a board on reaching the majority position is misleading, and a vendor at 740 is ordinary rather than strong |
| Ratings are **rounded down in ten-point increments** | A displayed 730 is anything from 730 to 739. Never present a displayed score as exact, and never build arithmetic on a ten-point gap that may be one point wide |

**What the rating is made of — the answer to "what actually moves our score".** Bitsight weights
four risk categories, and the split is lopsided enough that most remediation advice misallocates
against it:

| Risk category | Weight |
| --- | --- |
| **Diligence** | **71.5%** |
| Compromised Systems | 26% |
| User Behavior | 2.5% |
| Public Disclosures | Weighted only if one occurs — no standing share |

Diligence is externally observable configuration — TLS and certificates, email authentication,
open ports, software currency, vulnerability remediation — so a first remediation pass is
configuration work. Within it, **DMARC became rating-impacting on 16 July 2026** at a 1% vector
weight (like SPF and DKIM), which is why the split moved from 70.5 / 27 to 71.5 / 26; and SPF and
DKIM now grade N/A rather than punitively for an entity with no domains. Source: Bitsight Knowledge
Base, *How does Bitsight calculate Security Ratings?* (formerly *How are Bitsight Security Ratings
Calculated?*) and *Ratings Algorithm Update (RAU26) — July 16, 2026*, both read 24 September 2026
and re-read 16 November 2026. No later algorithm update had been published by then.

**Nineteen vectors move the rating; a few more are shown and don't.** DNSSEC and Web Application
Headers are in beta — Bitsight still grades them, and the server marks them `informational` — and
Domain Squatting, Exposed Credentials and Other Disclosures are informational. Map them to controls
where they are evidence (exposed credentials certainly are), but never count a beta or informational
grade towards the rating, rank it as a score-moving fix, or name it among the vectors a rating is
calculated from. User Behavior's 2.5% is File Sharing alone. Source: Bitsight KB, *A Guide to
Navigating and Prioritizing Bitsight Risk Categories & Risk Vectors* (RAU26 revision), read 10
October 2026, and `rating_details[].beta` on the live API the same day; both re-read 16 November
2026.

**The band-to-band breach multiples, for use in `quantify`.** These are Bitsight's own published
comparative figures, and they are what the evidence will bear:

- Intermediate entities are, on average, **1.5–2× more likely to be breached** than Advanced entities.
- Basic entities are, on average, **2–3× more likely** to suffer a publicly disclosed breach than
  Intermediate entities.
- Entities rated **400 or below are 5× more likely** to suffer a publicly disclosed breach than
  entities rated 700 or above.

They are **comparative, not absolute** — none of them gives a probability for one company, and none
supports a sentence beginning "there is an X% chance". **Do not use the "50% less likely" figure that
circulates**: it is not supported by the material usually cited for it. Use the multiples, name them
as comparative, and attribute them to Bitsight.

**Where the rating lives in a tool result.** `bitsight_get_company_details` returns a compact
projection by default (server 1.0, checked against the live API on 20 December 2026):

- `current_rating`, `rating_date` and `rating_band` (Bitsight's own `range`: Advanced, Intermediate
  or Basic) are the current rating. Use them; do not compute a band.
- `rating_change` holds `d30`, `d90` and `d365`, each `{days, from_date, from_rating, change}` or
  null when the history is shorter. A negative `change` is a fall. Null is "not available", never 0.
- `ratings` is a **monthly** series, newest first (`ratings_sampling: "monthly"`); `ratings[0]` is
  still the current point. Pass `full_history: true` only when the daily series is needed.
- `rating_details` holds the per-vector grades, keyed by slug, with `informational: true` on the
  vectors that do not affect the rating. It comes back **null** on subscriptions that do not include
  it: report the vectors as unavailable, never as absent or as zero.
- With `include_industry_comparison: true` the result adds `industry_average` and
  `industry_percentile` (a number or null: 0 is the bottom percentile of the industry as Bitsight
  computes it, never "ranked last"; null, with `industry_percentile_note`, is "not available"). If that second call fails, the result
  carries a `gaps` entry instead: name the gap.
- If the rating fields are empty, fall back to the company's row from `bitsight_get_portfolio`,
  where `rating` is populated.

On Bitsight's raw API (see [`transport.md`](transport.md)) there is no top-level `rating`: the
current rating is the first entry of the daily `ratings` array, `ratings[0].rating`, with its
`rating_date` and `range` (re-checked 16 November 2026).

- Read the number **with** trend and findings: a 760 (Advanced) that just fell 40 points still
  warrants a flag.

## Bitsight's own documentation

- What is a Bitsight Security Rating: https://help.bitsighttech.com/hc/en-us/articles/231352528-What-is-a-Bitsight-Security-Rating
- How does Bitsight calculate Security Ratings? (the article's current title, read 20 December 2026):
  https://help.bitsighttech.com/hc/en-us/articles/231950968-How-does-Bitsight-calculate-Security-Ratings

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight.

<!-- provenance
mirrors: bitscore.in lib/bitsight-rating.ts (scale facts and breach multiples)
verified: 2026-11-16
next-review: 2027-02-16
-->
