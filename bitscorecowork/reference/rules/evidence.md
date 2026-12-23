# Rules: evidence, coverage and the verification pass

Part of the BitScoreCoWork rules; the short form is in [`../core-rules.md`](../core-rules.md).
Every deliverable ends with an **Evidence and coverage** appendix and passes a verification check
before it is handed over.

## 1. The appendix is built from the ledger, never from memory

Call `bitscore_evidence_ledger` once the data pulls are finished (no arguments; if `next_since_ref`
is not null, call again with `since_ref` until it is). Each data call of the session has one entry:
`ref` (E1, E2, ...), `tool`, `source` (`bitsight` or `bitscore.in`), `fetched_at` (UTC), `ok`,
`http_status`, `rows`, `complete`, `gaps`. The same ref is on each tool result as `_evidence.ref`,
and a failed call ends with `[evidence E<n>]`.

The ledger holds only the calls made under the token active now; calls to bitscore.in need no
token and are listed with the token that was active when they were made. If
`withheld_other_tokens` is above zero, say the appendix covers the current token's work only, and
never cite an `_evidence.ref` that is not in the list. Where a result carries
`_evidence.oldest_page_fetched_at`, part of it came from the server's short cache: quote that
time, not `fetched_at`, as the age of the data.

The ledger has a `ledger_id` (with `started_at` and `ledger_note`), and every `_evidence` stamp
carries the same one. The client starts a new server when a conversation is resumed, and refs
then begin again at E1. If a ref cited earlier in the conversation is not in the current ledger,
or its `ledger_id` differs, it belongs to a previous ledger that no longer exists: say so, pull
the figure again if it is still needed, and never match an old ref to a current entry.

Render three parts, in this order:

**Calls this deliverable relied on.** Only the entries actually used, oldest first.

| Ref | Tool | Source | Fetched at (UTC) | Rows | Complete? |
| --- | --- | --- | --- | --- | --- |
| E3 | `bitsight_get_findings` | bitsight | 2026-12-20 09:14 | 30 | No: more pages remain |

**Not checked / gaps.** Every entry in `incomplete_or_gaps` that bears on the deliverable, in plain
words, each with its ref:

- **Not entitled** (`403 not entitled`): name the company and the source.
- **Capped or incomplete pulls**: `complete: false`, a `next_offset` not followed, `truncated: true`,
  a search whose `count` exceeded the rows returned. Say how many rows were read out of how many.
- **Failed after retries**: rate limited, timed out, network error.
- **Tools unavailable**, and anything the skill would normally pull but did not.
- **Register unreachable** (a `bitscore.in` gap): say the bundled reference file was used instead,
  and give that file's own `verified` date.

An entry whose `tool` is `tripwire-prime` (source `bitsight`) is the server's own pull before a
free-text register search: list it as "portfolio names read to check that nothing from your
portfolio is sent to bitscore.in". If the register call carries the gap "names not checked
against your portfolio", report it.

If nothing applies, write "No gaps recorded by the ledger", never "complete coverage".

**Data dates.** One line: Bitsight figures are as observed from outside on the rating and finding
dates shown, fetched at the times above; register facts carry the `register_verified_on` date the
tool returned.

## 2. Cite refs in the body

Every figure in the body must trace to a ledger ref. Cite the ref inline for headline numbers
("rating 690 on 18 December 2026 [E2]", "14 material findings [E4]"); a table may carry one ref in
its caption. A model or assumption is labelled as such and cites its inputs, not a ref.

## 3. The verification pass, before delivery

Every number, grade, date, name, clause, deadline, count, sum, ranking and "none / all / largest"
statement in the final text is checked against the data before the text is delivered. Every
output is still a draft for a qualified person to review before use.

### Who does the pass

The `evidence-verifier` agent pulls the data again and checks the text independently. It is
automatic on some skills and on request on the heavier ones, where it adds the most time.

- **Automatic** (whenever the agent is available in the session): `assurance-pack`,
  `blast-radius`, `credential-exposure`, `cve-sweep`, `cyber-weather`, `entity-scope`, `incident-notify`,
  `mycompany`, `myportfolio`, `patch-race`, `peer-index`, `quantify`, `remediation-velocity`,
  `threat-attestation`, `vendor-breach`, `vendor-brief`, `watchtower`.
- **On request** (the heavier skills): `attack-paths`, `boardpack`, `cert-expiry`, `concentration-risk`,
  `examiner-view`, `regmap`, `remediation-plan`, `remediation-roadmap`, `security-test-plan`,
  `tabletop`, `today`, `underwriter-view`, `vapt-plan`. The default is the inline pass below
  (`attack-paths` also has its `path-challenger` agent read the records again). The verifier runs when the user says "verify", "double-check" or "independent check", or asks for
  a verified or board-ready version, in the request or as a follow-up. As a follow-up it checks
  the text already delivered, and the answer is re-issued with only the changes allowed below.
- When no such agent exists in the session, every skill uses the inline pass.

### The order of work when the verifier runs

1. **Write the answer in its final delivery form first.** Every heading, table and sentence as
   it will be sent (the brief form, if the brief is what will be sent), with the appendix, and
   the verification line written with `N` and `M` still as letters. Not a draft, an outline or
   a list of claims: the text the user will read.
2. **Give exactly that text to the verifier**, with:
   - for each ref the text relies on, the ref, the tool name and the exact arguments you used;
   - how you worked out every number you computed yourself (which result, which field, which
     rows, the arithmetic): a share, a difference, a count, a denominator. It checks the
     derivation, not only the answer;
   - which facts the user stated, and that headings and the skill's own standing sentences
     (limits, disclaimers, guardrail wording) are not claims about the data.

   Never give it retyped or summarised results, and do not retype the ledger for it: it calls
   `bitscore_evidence_ledger` itself and pulls the data again (up to eight results). Run it in
   the foreground and wait for its report. **Never end the turn while a pass is pending, and
   never send an interim message** such as "I will send it once verified": do the pass, then
   answer once.
3. **After the pass, the reply is the text you handed over, copied unchanged, with three kinds
   of edit and no other.** Do not write the answer again. Copy the handed-over text line by
   line, with the same headings, order, bullets and tables, and:
   - **replace** each wording the verifier corrected with its correction, exactly as it gave
     it, changing that span and nothing around it;
   - **delete** each statement it flagged without a confirmed correction (delete; do not
     reword from memory);
   - **fill** the integers for `N` and `M` in the verification line.

   The page link at the top and the footer line at the end ([`pages.md`](pages.md)) are added after
   the pass; they are not claims and do not void it. **No new sentence (an opening line, a summary or a "short answer" included), no rewording
   of a sentence it did not flag, no re-ordering, no added section, no change of form** (a
   paragraph stays a paragraph, a table stays a table). If the answer needs an opening line,
   it is in the text before the pass. Before sending, compare the reply with the handed-over
   text: every line that is not one of the three edits is identical to it. A flag on a
   heading, on a sentence the skill requires or on a fact the user stated is not a defect:
   leave that text as it is.
4. **If anything else changed, the pass is void.** Give the whole changed text (not the changed
   fragments) to the verifier again as a new foreground call, once. One pass and at most one
   re-check: whatever is still flagged after the re-check is deleted.
5. **Make the page from that text** ([`pages.md`](pages.md)), then deliver, once, the text the
   verifier saw with only the step 3 edits.

### The inline pass

The same checks, done by you. Do it **on the final delivery text, last, and change nothing
after it** except to correct or delete what it found. Work claim by claim against the tool
results as received (not against your notes): recompute every count, sum, share, difference,
percentage, ranking and time difference from the rows; check every "none / all / only /
largest / oldest / stayed" statement against every row and against the coverage of the pull.
Correct in place: the delivered text never shows a correction, a struck-out figure or the word
"correction".

### Rules for either pass

- Anything that cannot be traced is **removed or marked "unverified"**. A claim of "none", "clean"
  or "complete" that rests on an incomplete, capped or 403 result is rewritten as a gap.
- **A share or "N of M" needs both numbers from tool results with the same scope** (core
  rules, section 2). Never work out a denominator by subtracting or adding fields; where the
  matching total is not in a result, give the count alone.
- **A headline number from a capped pull says "of the N read" in the same sentence** ("19 expired
  of the 112 read; Bitsight lists 865"), never the bare number.
- **A result the client did not show you in full is a gap.** If a tool result came back as a
  stored file or a preview (for example "Output too large" or a persisted-output notice), you
  have not read those rows: do not say you did, ask again for smaller pages (a lower `limit`),
  and anything that still rests on the unread part makes the verification line "no".
- Figures the user supplied are labelled "supplied by the user", not verified.

### The verification line

It is the last line of the appendix, in one of exactly four forms. Any closing offer or question
goes above the appendix; only the footer line of [`pages.md`](pages.md) follows it.

- `Verified against tool results: yes, by evidence-verifier (N claims checked, M results re-pulled)`
- `Verified against tool results: yes, inline (no verifier available)`
- `Verified against tool results: yes, inline (independent check not run; say "verify" for one)`
- `Verified against tool results: no: <the reason>`

Which form:

- **By evidence-verifier**: the verifier ran and every correction was applied or the flagged
  statement deleted. Corrections applied are the pass working, not a reason for "no". `N` and
  `M` are the integers in its verdict, never "about 70". Where the text relies on more results
  than it re-pulled, write "M of K results re-pulled", K being the results the text relies on.
- **Inline (independent check not run; say "verify" for one)**: an on-request skill, the agent
  is available, and the user has not asked for it.
- **Inline (no verifier available)**: no such agent exists in the session.
- **No**: only for a real gap left in the delivered text: a flagged statement kept, a pass that
  could not be run or finished, text changed after the pass and not re-checked, or a result not
  read in full that the text still rests on. Never "partly", "mostly" or "not fully".

## 4. When there is no ledger

If `bitscore_evidence_ledger` is unavailable (for example when running over Bitsight's own MCP
connector, see [`transport.md`](transport.md)), head the appendix **"Evidence and coverage
(self-reported)"**, say no server-side ledger was available, and list each call made: endpoint or
tool, time, rows returned, whether paging reached the end. Number them S1, S2, ... and cite them
the same way. The verification pass still applies.

## 5. Never in an appendix

Never the API token, in any form. The appendix is part of the deliverable, so the confidentiality
rules in [`../core-rules.md`](../core-rules.md) section 4 and [`data-handling.md`](data-handling.md)
apply to it in full.

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight.

<!-- provenance
mirrors: the plugin's own server behaviour — not a bitscore.in registry
verified: 2026-12-20
next-review: 2027-03-20
-->
