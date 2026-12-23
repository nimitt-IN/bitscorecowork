---
name: quantify
description: >
  Estimates indicative financial exposure from Bitsight posture and figures you
  supply: three scenarios as ranges in your currency, every assumption shown. A
  transparent model, not Bitsight Financial Quantification. Use for "quantify our
  cyber risk", "what is this worth in money", "business case for security spend". Not
  for an insurance form or renewal (`underwriter-view`), a fix plan
  (`remediation-roadmap`) or board slides (`boardpack`).
metadata:
  version: "1.1.0"
---

# quantify: an indicative financial exposure estimate from Bitsight posture

Boards fund money, not scores. This skill produces a defensible, fully transparent estimate of
financial exposure: ranges, never a point forecast, with every assumption on the page so a reader
can change one input and see what moves.

## Before you start

Paths in this skill are relative to this skill's folder, the base directory shown when the skill
loads: open them with the file-reading tool. Read `../../reference/core-rules.md`. Then call `bitsight_auth_status`; if it is not
authenticated, follow `../../reference/rules/authentication.md`. If the `bitsight_*`
tools are not available but Bitsight's own MCP connector is (a tool named like `invoke_query_api`),
follow `../../reference/rules/transport.md`.

Also read `../../reference/rules/deliverables.md`, which governs this whole skill
(modelled estimates, forward-looking statements, what may be attributed to Bitsight).

**The answer is always three ranges, never one number**, even when the user asks for a single figure
"and nothing else". Then give three short lines, one range each, and one sentence on why a single
figure would mislead. This holds for a slide, a headline and a one-line reply.

**Say this before collecting inputs:**

> This produces an **indicative estimate** built from your Bitsight posture plus figures you
> supply. It is **not** Bitsight's Financial Quantification output, which this plugin cannot
> access. If your organisation licenses that product, its number is the authoritative one,
> particularly for an insurer or a regulator. What this gives you is a transparent, arguable
> estimate where every assumption is visible and adjustable.

If the user says they license Financial Quantification, point them there first and ask whether they
still want the indicative version.

## What you need from the user

The posture is pulled, not asked for ("our company" is `bitsight_whoami`, never a GUID). The
firmographics drive the answer far more than the rating does, and **they are asked for, never
assumed**. Pull the posture first (step 1), then ask once, in one message:

> To build the estimate I need, in your reporting currency (say which): annual revenue; the number
> and kind of sensitive records you hold (personal, payment card, health); the cost of a day of
> downtime in your most critical process, if known; your cyber insurance limit and retention, if
> any; your sector, the markets you operate in and your regulator(s).

If the user cannot supply one, say what substitute is used, where it comes from, and that it is an
assumption; or leave that line out and say the scenario is incomplete. Never quietly invent a
figure, and never default the currency.

## Steps

1. **Pull the posture** (`company_guid` from `bitsight_whoami`; say which company it resolved to).
   - `bitsight_get_company_details` with `include_industry_comparison: true`: `current_rating`,
     `rating_date`, `rating_band`, `rating_change`, `industry_percentile`, `rating_details`.
   - `bitsight_get_findings_summary`: open findings by vector and by severity. Its counts are the
     model input; do not derive your own.
   - `bitsight_get_industry_benchmark` with the company's `industry_slug`: the sector's `current`
     rating and `company_distribution`.
   - `bitsight_get_rating_change_insights` with `changes: "drops"` and `start` twelve months back:
     a deteriorating trend is itself an input. Follow `next_offset` or state the sample.

2. **Read `../../reference/rules/rating-scale.md`** for the band-to-band breach
   multiples and the three facts about the scale. Use the multiples exactly as that file states
   them, with its caveats on the page:
   - they are **Bitsight's own published figures**, attributed to Bitsight;
   - they are **comparative, not absolute**: one band against another, a correlation across rated
     entities, never a probability for this company. No sentence may begin "there is an X% chance";
   - the "50% less likely" figure that circulates is not used. If the user brings it, say so and
     offer the multiples instead;
   - Advanced is the majority band and a displayed rating is rounded, so no arithmetic is built on
     a ten-point gap and Advanced is not treated as exceptional.

3. **Collect the firmographics** with the one question above.

4. **Check every regulatory or penalty input against the register, on today's date.** Tell the user
   it sends only entity flags to bitscore.in.
   - `bitscore_find_regulations` with the entity's flags (the same flags `regmap` uses) for the
     instruments in play and their `status`; `bitscore_incident_deadlines` if a notification cost
     is modelled (windows only; if a scenario time is passed as `noticed_at`, `occurred_at`,
     `aware_at` or `decided_at`, send it as ISO 8601 with a UTC offset, for example
     `2026-12-20T09:40:00+05:30`); `bitscore_get_instrument` for an Indian instrument's dates.
   - Read only the one regime file under `../../reference/` that the cost line
     turns on (the region's `index.md` says which).
   - **State for each regulatory line whether the provision is in force on today's date.** A
     provision that is not in force is not a cost of an incident today: model it, if at all, as a
     separate line labelled "for incidents on or after <commencement date>". India's data-protection
     breach duties are the standing example: check the date in `india/dpdp.md` or the register
     before writing anything about them, and never apply them to the past or the present.
   - **Never quote a penalty amount, cap or percentage that was not read from the register or the
     regime file in this session.** If neither gives one, the line reads "regulatory penalty: not
     quantified here; ask counsel", and the range excludes it, visibly.

5. **Build three scenarios**, never one number:
   - **Typical:** a contained incident (response, forensics, notification, some downtime).
   - **Severe:** a material breach (extended downtime, regulatory engagement, legal cost, customer
     remediation, reputational effect).
   - **Extreme:** a tail event (prolonged outage, litigation, contract and customer loss).

   For each, a line-item table (incident response, forensics, notification, legal and regulatory,
   downtime, customer remediation, churn) with a **low and high value per line**, the arithmetic
   visible, and the source of every number: a Bitsight data point with its evidence ref, a figure
   "supplied by the user", or a stated assumption. Every unit cost (per record, per day, per
   hour, a legal or forensic fee) carries its basis in the same row: "supplied by the user", a
   source cited from a reference file, or "placeholder, no basis: replace". Never an unlabelled
   default. Then show insurance: retention and limit against
   each range.

6. **Apply posture as a modifier of relative likelihood, not as the base.** State which of the
   published multiples was used and why (the company's band against the comparison band), as a
   range. A Basic rating or a rising count of material findings pushes relative likelihood up; an
   Advanced rating with a flat trend pushes it down. Say plainly that posture correlates with
   breach likelihood and does not determine it. No rating-point forecasts, and no promise that a
   remediation moves the estimate by a stated amount.

7. **Add the sensitivity section.** Rank the inputs by how much they move the answer. Record volume
   and downtime cost usually dominate, and the rating matters less than executives expect: say so.

8. **Write assumptions and limitations in the body, not a footnote** (see Output).

9. **Verify, then deliver.** Read `../../reference/rules/evidence.md` and follow section 3 in its
   order: call `bitscore_evidence_ledger` and build the "Evidence and coverage" appendix from it,
   not from memory; write the reply in its final delivery form (the brief form if that is what will
   be sent); then check it. If an `evidence-verifier` agent is available in this session, the pass
   MUST be done by it, in the foreground: give it exactly that text, word for word and whole, the
   tool name and arguments behind each ref, and how you worked out each number you computed, never
   retyped results or a retyped ledger. After the pass, copy the text you gave it into the reply
   unchanged and make only three kinds of edit: replace each wording it corrected with its
   correction, exactly; delete what it flagged; fill the integers N and M. Do not rewrite headings,
   order, bullets or tables; no new sentence (no added opening line or summary) and no rewording of
   a sentence it did not flag; anything else changed means the whole text goes back to it once, as a
   new foreground call. Never end the turn or send an interim message while a pass is pending: do
   the pass, then answer once. Inline checking is allowed only when no such agent exists. Put any
   closing offer or question above the appendix: the appendix comes last, with only the footer line
   of `pages.md` after it, and its last line is exactly one of "Verified against tool results: yes,
   by evidence-verifier (N claims checked, M results re-pulled)", "Verified against tool results:
   yes, inline (no verifier available)" or "Verified against tool results: no: <reason>" ("no" only
   for a gap left in the delivered text, not because corrections were applied). Every reply that
   reports a tool result carries this appendix, a first-stage, partial or degraded answer included:
   if the data looks unreliable, say so in the appendix, never skip it. User figures are labelled
   "supplied by the user", not verified.

10. **Deliver.** This output is meant to be argued with: a spreadsheet with the inputs as editable
    cells is the best form if a spreadsheet skill is available and the user wants a file. Otherwise
    deliver in chat as Markdown with the input table first. Then offer `remediation-roadmap` (this
    sizes the problem, that sequences the fix), `underwriter-view` (a renewal) or `boardpack`.

## Output

```
# Indicative financial exposure: <organisation>, <date>
MODELLED ESTIMATE. Not Bitsight Financial Quantification. Not a Bitsight figure.

## 1. Inputs
| Input | Value | Source: Bitsight [E#] / supplied by the user / assumption (basis) |

## 2. Scenarios (ranges, <currency>)
| Component | Typical low to high | Severe low to high | Extreme low to high | Basis |
Totals as ranges, rounded to a sensible order of magnitude. Against insurance: retention, limit.

## 3. Posture modifier
Band <band> (rating <n> on <date>) against <comparison band>: Bitsight's published multiple of
<range>, comparative and a correlation, not a probability for this organisation.

## 4. Regulatory lines
| Instrument (reference) | In force today? | Treatment in the model | Source and verified date |

## 5. Sensitivity: which inputs move the answer most
## 6. Assumptions and limitations
Indicative, not actuarial; scenario constructions, not predictions; no confidence interval
claimed; external signals only; only as good as the inputs listed; not a basis on its own for
setting insurance limits.
## 7. Evidence and coverage
(from bitscore_evidence_ledger, as rules/evidence.md sets out; ends with the verification line)
```

## The page

After the verification pass, follow `../../reference/rules/pages.md`: make the page from the
verified text, unless the user asked for chat only, and add its link and the footer line. Design
`dial`: the rating that the model starts from. First section: `bars` with a low and high for each
scenario, headed "A model, not a Bitsight figure"; then every input and assumption as a table.

## Guardrails

- **Never a single point number.** If asked for "just the number", still give the three scenario
  ranges (one line each will do), say why a point estimate would mislead, and do not offer to
  produce a single figure later.
- **Never a Bitsight figure.** Never imply Bitsight produced or endorsed it, and never label it
  "Financial Quantification" or "FQ".
- **No false precision.** Round: a range such as "4 to 11 million" is honest; "7.34 million" from
  these inputs is not.
- **Not investment, insurance or actuarial advice.** For limits, cover or capital decisions the
  user needs their broker, actuary or insurer: say so where the conversation heads that way.
- **Never fabricate a loss statistic or breach-cost benchmark.** A published figure is cited with
  its source and year, supplied or confirmed by the user; with none, build from the user's own
  numbers and say so.
- **A third party's exposure is not quantified as theirs:** the user's exposure through that vendor,
  on the user's own figures, labelled that way.
- **Law as it stands today.** No provision is modelled as live before its commencement date, and
  no penalty figure comes from memory.

## If something is missing

- **403 on a Bitsight call:** the token is valid and that source is not in the subscription. Carry
  on without that input and list it under limitations.
- **No posture data** (`rating_details` null, empty results, no token): say so, then either build
  on the user's figures alone with no posture modifier, labelled as such, or stop. Never invent
  posture data to complete a model.
- **Capped pulls** (`next_offset` not null, `truncated: true`): state the sample; do not present a
  count as a total.
- **Register unreachable:** use the bundled regime file for in-force status, say so, and give the
  file's verified date.
- **A firmographic the user cannot give:** a labelled assumption, or the line is left out and the
  scenario marked incomplete.
