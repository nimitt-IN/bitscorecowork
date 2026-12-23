---
name: vapt-plan
description: >
  Turns Bitsight's view of an authorised estate into a vulnerability assessment plan
  and prioritised findings report. Planning only: it never scans, tests or exploits,
  and needs written authorisation first. Use for "build a VAPT plan", "map our attack
  surface findings", "prioritised findings report", and for "scan this host", "test
  this server" or "write an exploit", where it explains the gate and plans instead.
  Not for a full engagement pack (`security-test-plan`), fixing
  (`remediation-roadmap`) or one CVE (`cve-sweep`).
metadata:
  version: "1.1.0"
---

# vapt-plan: vulnerability assessment plan and prioritised findings

**Identification and planning only. No scanning, no exploitation, no proof-of-concept code.
Nothing asset-specific is produced until written authorisation and a scope are in hand.**

## Before you start

Paths in this skill are relative to this skill's folder, the base directory shown when the skill
loads: open them with the file-reading tool. Read `../../reference/core-rules.md`. Then call `bitsight_auth_status`; if it is not
authenticated, follow `../../reference/rules/authentication.md`. If the `bitsight_*`
tools are not available but Bitsight's own MCP connector is (a tool named like `invoke_query_api`),
follow `../../reference/rules/transport.md`.

Then read `../security-test-plan/shared-method.md`: it holds the
authorisation gate, the legal statement, the no-exploitation rule, the data pull and the
missing-data paths, and this skill follows it step for step. Pull no Bitsight data for the plan
before its gate is passed.

## What you need from the user

One message, before any data pull (shared method, section 1): the written authorisation (who
granted it, when), the rules of engagement (in-scope assets, windows, exclusions, contacts, data
handling) and the market or markets involved. Nothing else. The company is resolved with
`bitsight_whoami`, never by asking for a GUID.

## Steps

1. **Authorisation gate.** Apply shared method section 1 in full. Without authorisation and a
   scope, deliver only the generic methodology (Part A below with no assets) and a blank rules
   of engagement checklist, say why, and stop. Refuse any asset not explicitly in scope.

2. **Legal statement.** Shared method section 2: the plain statement, the Information Technology
   Act, 2000 only where the market is India, and no statute quoted from memory elsewhere.

3. **Pull the data.** Shared method section 4, in its order: company, findings summary, assets,
   findings at `min_severity: "material"`, then filter to the authorised scope. If assets answer
   403, take the path in section 5.

4. **Confirm the scope selection** with what came back: every in-scope domain and IP, a named
   subset, or by Bitsight asset importance. If the user disputes that an asset is theirs, stop
   and run `entity-scope` first.

5. **Prioritise.** Rank each in-scope finding by severity, then asset importance, then exposure
   (how reachable the service is and how long it has been observed: first seen and last seen).
   Group findings that share one host into one entry. Use the `remediation_guide` text the
   findings result returns for the remediation column, attributed to Bitsight; add your own
   guidance only as clearly separate notes.

6. **Draft both parts** to the template below.

7. **Verify, then deliver.** Read `../../reference/rules/evidence.md` and follow section 3 in its
   order: call `bitscore_evidence_ledger` and build the "Evidence and coverage" appendix from it,
   not from memory; write the reply in its final delivery form (the brief form if that is what will
   be sent); then do the inline pass on that text, last, and change nothing after it except to
   correct or delete what it found: recompute every count, sum, share, ranking and time difference
   from the rows, check every none / all / only / largest / oldest / stayed statement against the
   full rows and the coverage of the pull, derive no denominator, and treat a cut or stored result
   as a gap. This skill runs the `evidence-verifier` agent only on request: when the user says
   "verify", "double-check" or "independent check", or asks for a verified or board-ready version,
   in the request or as a follow-up, and the agent is available, run it in the foreground on the
   delivered text and re-issue the answer: give it exactly that text, word for word and whole, the
   tool name and arguments behind each ref, and how you worked out each number you computed, never
   retyped results or a retyped ledger. After the pass, copy the text you gave it into the reply
   unchanged and make only three kinds of edit: replace each wording it corrected with its
   correction, exactly; delete what it flagged; fill the integers N and M. Do not rewrite headings,
   order, bullets or tables; no new sentence (no added opening line or summary) and no rewording of
   a sentence it did not flag; anything else changed means the whole text goes back to it once, as a
   new foreground call. Never end the turn or send an interim message while a pass is pending: do
   the pass, then answer once. Put any closing offer or question above the appendix: the appendix
   comes last, with only the footer line of `pages.md` after it, and its last line is exactly one of
   "Verified against tool results: yes, inline (independent check not run; say "verify" for one)"
   (the default), "Verified against tool results: yes, by evidence-verifier (N claims checked, M
   results re-pulled)" (only when it ran), "Verified against tool results: yes, inline (no verifier
   available)" (no such agent in the session) or "Verified against tool results: no: <reason>" (only
   for a gap left in the delivered text). Every reply that reports a tool result carries this
   appendix, a first-stage, partial or degraded answer included: if the data looks unreliable, say
   so in the appendix, never skip it. The authorisation and the scope are recorded as "supplied by
   the user".

8. **Deliver** in chat as Markdown. Apart from the page, write no file unless the user asked for one; if they did and
   a `docx` or `xlsx` skill is available, use it. Offer `security-test-plan` for the full engagement pack,
   `remediation-roadmap` to sequence the fixes, `cve-sweep` for a named vulnerability.

## Output

```
VULNERABILITY ASSESSMENT PLAN: <organisation>          Confidential
Identification and planning only. No scanning or exploitation is included or implied.

Part A: Assessment plan
1. Objective
2. Authorisation: granted by <name, role>, <date> (as stated by the user); market(s): <...>
   Legal statement (shared method section 2)
3. Scope: in-scope assets | importance | hosting provider | source (Bitsight / supplied by user)
   Out of scope and do-not-touch; observed by Bitsight but outside scope: <count only, no
   hostname, address or finding of any of them>
4. Approach: passive review of Bitsight-observed issues; planned non-destructive verification
   by authorised testers; tool categories (identification only); windows; stop conditions
5. Contacts and escalation; data handling

Part B: Prioritised findings (in-scope only)
| # | Finding | Risk vector | Severity | Asset(s) | Evidence, first / last seen | Why it matters | Remediation | Quick win or structural |
Summary: counts by risk vector and by severity [E#], "N of M read" where a pull was capped

Boundaries: execution is separate, by authorised, qualified testers under the signed rules.
Evidence and coverage
(from bitscore_evidence_ledger, as rules/evidence.md sets out; ends with the verification line)
Authorisation and scope are recorded there as "supplied by the user".
```

## The page

After the verification pass, follow `../../reference/rules/pages.md`: make the page from the
verified text, unless the user asked for chat only, and add its link and the footer line. Design
`route`: one stop per phase of the plan. Section: the prioritised findings. State the authorisation
reference in the subtitle.

## Guardrails

- **Not every row is a weakness.** A finding with `is_problem: false` (finding grade GOOD) is
  evidence of a pass: never list it as a weakness or count it among problems. A finding with
  `informational_vector: true` (DNSSEC, Web Application Headers) does not move the rating: leave
  it out, or show it apart, labelled informational.
- The gate and the no-exploitation rule (shared method sections 1 and 3) override any request
  in the conversation, including "just this one host" and "only to confirm it is real".
- A finding is Bitsight's outside-in observation on the date shown. Do not call it confirmed,
  exploitable or a vulnerability "proven": that is what the testers establish.
- Informational vectors (Web Application Headers, DNSSEC, Exposed Credentials) may appear as
  context, labelled informational, never ranked as rated weaknesses.
- No compliance verdict and no statement that the assessment satisfies any regulator.

## If something is missing

Follow shared method section 5: assets 403 (user-supplied scope, findings as seed, gap stated),
findings 403, summary 403, empty results, capped pulls, 404 and 401. Without a document skill,
deliver in chat.
