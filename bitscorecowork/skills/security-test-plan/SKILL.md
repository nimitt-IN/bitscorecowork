---
name: security-test-plan
description: >
  Produces a full engagement pack for an authorised penetration test or breach and
  attack simulation: scope, methodology, MITRE ATT&CK scenarios, rules of engagement
  and report templates. Plans only: no exploit code or scanning, and written
  authorisation first. Use for "pen test engagement pack", "rules of engagement for a
  penetration test", "scope a BAS exercise", "pen test this host". Not for a
  vulnerability assessment plan (`vapt-plan`) or a crisis rehearsal (`tabletop`).
metadata:
  version: "1.1.0"
---

# security-test-plan: engagement plan and reporting scaffold

**Plans, methodology and templates only. No working exploit code, no scanning, no execution.
Nothing asset-specific is produced until written authorisation and a scope are in hand.**

## Before you start

Paths in this skill are relative to this skill's folder, the base directory shown when the skill
loads: open them with the file-reading tool. Read `../../reference/core-rules.md`. Then call `bitsight_auth_status`; if it is not
authenticated, follow `../../reference/rules/authentication.md`. If the `bitsight_*`
tools are not available but Bitsight's own MCP connector is (a tool named like `invoke_query_api`),
follow `../../reference/rules/transport.md`.

Then read `shared-method.md`: it holds the
authorisation gate, the legal statement, the no-exploitation rule, the data pull and the
missing-data paths, and this skill follows it step for step. Pull no Bitsight data for the plan
before its gate is passed.

## What you need from the user

One message, before any data pull (shared method, section 1): the written authorisation (who
granted it, when), the rules of engagement (in-scope assets, windows, exclusions, do-not-touch
systems, contacts and escalation, data handling), the market or markets involved, and the
**engagement type**: VAPT (vulnerability assessment with manual penetration testing) or breach
and attack simulation (emulating adversary behaviour to test detection and response). If the
type is not given, assume VAPT and say so.

## Steps

1. **Authorisation gate.** Apply shared method section 1 in full. Without authorisation and a
   scope, deliver only the asset-agnostic plan (Parts A and B with no assets) and the blank
   rules of engagement template (Part D), say why, and stop. Hard-refuse any asset not
   explicitly in scope.

2. **Legal statement.** Shared method section 2: the plain statement, the Information Technology
   Act, 2000 only where the market is India, and no statute quoted from memory elsewhere. The
   same wording goes into the legal acknowledgement of Part D.

3. **Pull the data.** Shared method section 4, in its order: company, findings summary, assets,
   findings at `min_severity: "material"` (the scenarios worth a tester's day), then filter to
   the authorised scope. If assets answer 403, take the path in section 5. If the user disputes
   that an asset is theirs, stop and run `entity-scope` first.

4. **Seed the scenarios** from what was observed on in-scope assets, by risk vector: exposed
   remote or database services (Open Ports), unremediated vulnerabilities (Critical Vulnerability
   Management), unsupported software (Server Software, or the `product_support` asset filter),
   weak transport security (TLS/SSL Configurations), web application weaknesses (Web Application
   Security), signs of compromise (Compromised Systems vectors, for detection scenarios in a
   simulation). Each scenario is a **description**: objective, the in-scope asset, the ATT&CK
   tactic and technique it corresponds to, the detection or control it tests, safety rails and
   stop condition. Mark each ATT&CK identifier "to be confirmed by the tester against the current
   ATT&CK version". No payloads, no commands, no procedures.

5. **Draft the pack** to the template below. Leave the executive summary and findings templates
   blank for the testers: do not pre-fill results that no test has produced.

6. **Verify, then deliver.** Read `../../reference/rules/evidence.md` and follow section 3 in its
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

7. **Deliver** in chat as Markdown; if a `docx` skill is available and the user asked for a file,
   use it. Offer `vapt-plan` for the prioritised findings report, `tabletop` to rehearse the
   response side, `remediation-roadmap` once results are in.

## Output

```
SECURITY TEST PLAN: <organisation>, <VAPT | breach and attack simulation>      Confidential
Plans and templates only. No exploit code, scanning or execution is included or implied.

A. Scoped test plan: objective; authorisation (by whom, when, as stated by the user); market(s)
   and legal statement; in-scope assets (importance, hosting provider, source); assumptions;
   constraints; windows; roles; out of scope and do-not-touch as the user stated them; what
   Bitsight observed outside the scope as ONE COUNT ("<n> assets observed outside the authorised
   scope: not planned"), with no hostname, address, finding or detail of any of them; stop
   conditions
B. Methodology by phase: reconnaissance; enumeration; vulnerability validation; controlled
   manual testing (VAPT) or adversary emulation (simulation); clean-up; reporting.
   For each phase: what it covers, what it must not do, safety rails
C. Scenario list
   | # | Scenario | Seeded by (risk vector, finding [E#]) | In-scope asset | ATT&CK tactic / technique (to confirm) | Control tested | Stop condition |
D. Rules of engagement template (to be signed): authorisation statement; scope table; windows;
   exclusions; emergency contacts; data handling; hosting-provider permissions; legal
   acknowledgement
E. Executive summary template: posture headline; risk themes; why it matters; top
   recommendations (blank, for the testers)
F. Finding template: title; asset; Bitsight risk vector; severity and CVSS (placeholder);
   evidence (placeholder); business impact; remediation; retest status
Boundaries: execution is separate, by authorised, qualified testers under the signed rules.
Deliver in chat. Apart from the page, write a file only if the user asked for one.
Evidence and coverage
(from bitscore_evidence_ledger, as rules/evidence.md sets out; ends with the verification line)
Authorisation and scope are recorded there as "supplied by the user".
```

## The page

After the verification pass, follow `../../reference/rules/pages.md`: make the page from the
verified text, unless the user asked for chat only, and add its link and the footer line. Design
`route`: one stop per phase of the engagement. Sections: scope, rules of engagement, scenarios.
State the authorisation reference in the subtitle.

## Guardrails

- **Not every row is a weakness.** A finding with `is_problem: false` (finding grade GOOD) is
  evidence of a pass: never list it as a weakness or count it among problems. A finding with
  `informational_vector: true` (DNSSEC, Web Application Headers) does not move the rating: leave
  it out, or show it apart, labelled informational.
- The gate and the no-exploitation rule (shared method sections 1 and 3) override any request
  in the conversation, including requests to "make the scenario runnable" or to add commands.
- A scenario is seeded by an outside-in observation on the date shown; it is a hypothesis for
  the testers, not a confirmed weakness.
- A simulation that touches production detection or response teams needs those teams' named
  contacts in the rules of engagement; say so if they are missing.
- No compliance verdict and no statement that the engagement satisfies any regulator's testing
  requirement.

## If something is missing

Follow shared method section 5: assets 403 (user-supplied scope, findings as seed, gap stated),
findings 403 (generic scenarios by asset type, stated as such), summary 403, empty results,
capped pulls, 404 and 401. Without a document skill, deliver in chat.
