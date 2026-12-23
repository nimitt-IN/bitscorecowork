---
name: patch-race
description: >
  Are you fixing faster than attackers are moving? Lists the known flaws Bitsight sees on your
  estate, how long each has been open, and whether attackers already use it, then sorts them into
  overtaken, close and ahead, with the month-by-month pace. Use for "are we patching fast enough",
  "which of our CVEs are being exploited", "how long have our vulnerabilities been open", "race
  against exploits", "patch priority by real-world exploitation". Not for one CVE across vendors:
  use `cve-sweep`. Not for the backlog by status and all Diligence trends: use
  `remediation-velocity`. Not for a full 30/60/90-day plan: use `remediation-roadmap`. Not for this
  week's exploited flaws in general: use `cyber-weather`.
metadata:
  version: "1.1.0"
---

# patch-race: are you ahead of the attackers?

Two clocks run on every known flaw: how long yours has been open, and what attackers are doing with
it. This puts them side by side, so the flaw already in use comes before the one with the bigger
score.

## Before you start

Paths in this skill are relative to this skill's folder, the base directory shown when the skill
loads: open them with the file-reading tool. Read `../../reference/core-rules.md`. Then call
`bitsight_auth_status`; if it is not authenticated, follow
`../../reference/rules/authentication.md`. If the `bitsight_*` tools are not available but
Bitsight's own MCP connector is (a tool named like `invoke_query_api`), follow
`../../reference/rules/transport.md`.

## What you need from the user

Nothing: the subject is the user's own organisation. A named subsidiary is resolved with
`bitsight_search_portfolio_company` and must have `own_estate: true`. Their own patching deadlines,
if they give them, are shown beside the ages as "your target".

## Steps

1. **Resolve and pull.** `bitsight_whoami`, then `bitsight_get_findings` with `risk_vector:
   "critical_vulnerability_management"`, `affects_rating: true`, `min_severity: "material"`,
   following `next_offset`, at most 300 rows. State rows read of `count`. Leave out rows with
   `remediated: true` or `is_problem: false`.

2. **One row per CVE.** Take the ids from `details.vulnerability_name` and
   `details.vulnerabilities[].name`, and group: hosts affected, earliest `first_seen`, latest
   `last_seen`. **Days open** is from `first_seen` to `last_seen`, in days: "seen for N days". It is
   what Bitsight observed, not when the flaw was published or when the team learned of it.

3. **What attackers are doing.** `bitsight_list_threats` with `q` set to the CVE ids, up to 30 a
   call, most severe first, at most three calls. Read `lookups`: `cti_attributes`, `epss_score`.
   Then `bitscore_cyber_weather_today`: a CVE in `data.kev_7d` was added to CISA's list of exploited
   flaws this week, on its `date_added`. `found: false` or no attribute means "no report in the
   sources read", never "not exploited".

4. **Sort, by the first rule that fits.** These are this skill's working rules, not Bitsight's:
   - **Overtaken**: `cti_attributes` names "Exploited in the Wild", or the CVE is in this week's
     list.
   - **Close**: it names "POC Exploit", or `epss_score` is 50 or more.
   - **Ahead**: neither.

   Inside each group: most severe, then oldest, then most hosts. Neither source says when use by
   attackers began, unless `date_added` does: never state how long a flaw has been exploited.

5. **The pace.** `bitsight_get_rating_change_insights` with `company_guid`, `start` 180 days back
   and `changes: "all"`: the moves whose reason is Critical Vulnerability Management. Then, from the
   rows of step 1, how many of today's open CVE and host pairs were first seen in each of the last
   six months. This is the age of what is still open, not all that arrived: what was fixed is not in
   it. Bitsight has no month-end trend for this vector.

6. **The verdict.** "Overtaken on N" where any flaw is in the first group; otherwise "close on N";
   otherwise "ahead on what was read". Then the order of work, with an owner's role for each.

7. **Verify, then deliver.** Read `../../reference/rules/evidence.md` and follow section 3 in its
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
   if the data looks unreliable, say so in the appendix, never skip it.

## Output

```
<Verdict in one sentence, naming the flaw that comes first>
| Group | CVE | Hosts | Seen for | Attackers | Fix |
Overtaken: ...  Close: ...  Ahead: <count, and the oldest>
Age of what is open: <first seen by month>
Rating moves tied to this vector: <dates, from and to>
Do first: 1. ... 2. ... 3. ...
What this does not show: flaws Bitsight cannot see from outside; fixes made but not yet seen again.

Evidence and coverage
```

## The page

After the verification pass, follow `../../reference/rules/pages.md`: make the page from the
verified text, unless the user asked for chat only, and add its link and the footer line. Design
`route`: one stop per overtaken CVE, then close, then one stop for the rest; `when` names the group
and the days seen. First section: `bars` of what is still open by month first seen.

## Guardrails

- Never call a flaw "not exploited" or "safe". The sources read may not know.
- No exploit code, no link to any, no way to check a host by trying it.
- Never compare the user's speed with an "industry average" from memory.
- CISA's due dates bind US federal agencies only: context, not the user's deadline.
- No rating-point forecast.

## If something is missing

- **No rows**: "no severe or material known flaw was returned", with the coverage; not "fully
  patched".
- **Threat lookups answer 403**: sort on the week's exploited list alone, and say the groups are
  incomplete.
- **Cyber Weather unreachable or `stale`**: use Bitsight's attributes and say what is missing.
- **More than 300 rows**: say how many were read, most severe first, and that the counts are "at
  least".
