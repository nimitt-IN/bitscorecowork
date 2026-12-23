# BitScoreCoWork: help guide

A practical guide for a CISO, a third-party-risk lead or a compliance lead: when to use each of
the 31 skills, what to say, what comes back and what it needs. Then troubleshooting and the FAQ.

Run `/bitscorecowork:start` first. It tells you which skills are ready on your Bitsight
subscription. Ask in plain words or call a skill by name (`/bitscorecowork:<skill>`).

"Needs" lists the Bitsight capabilities a skill depends on, in the names `start` reports. Where a
capability is outside your subscription the skill carries on without it and says what is missing.
"Register" means BitScore's public regulation register at bitscore.in, which needs no token.
Every deliverable ends with an "Evidence and coverage" appendix, and comes with an interactive page
saved on your computer in `bitscorecowork-reports/`. Say "chat only" to make none, or "show me a
sample" to see the designs with an invented company.

> **Beta.** This release is a beta: outputs are drafts for a qualified person to review, and nothing in them is legal advice. Send feedback to <nimitt@bitscore.ai.in>, from the link on any page the plugin makes, or through [GitHub issues](https://github.com/Bitscore-Cybertech/bitscorecowork/issues). Leave out Bitsight data and your token. Report a vulnerability to the security contact in [`SECURITY.md`](https://github.com/Bitscore-Cybertech/bitscorecowork/blob/main/SECURITY.md).

## Begin

**`start`** Use it after installing, or when a skill says "not entitled". Say: "get started",
"which skills can I use". Returns: token source, your organisation, each skill marked ready,
limited or needs input, and three to begin with. Needs: nothing; works without a token.

## Every day

**`today`** The one-minute check. Say: "what needs me today", "good morning". Returns: the one thing
to do first, or "nothing needs you today" with what was checked; your rating, and up to four
changes since your last visit. It can remember your last visit in a small file on your computer, if
you agree. Needs: token; alerts, findings, company details. Without one: the day's threat reading.

## Know my posture

**`attack-paths`** How someone could get in. Say: "uncover our attack paths", "which one fix closes
the most paths". Returns: signs of infection first, then an interactive map from what is visible
outside to what matters most, each step marked seen, told or assumed, and what each fix closes. It
reasons over what Bitsight has already seen and tests nothing. Needs: token; findings, assets. Your
own organisation and subsidiaries only. Optional: what matters most to you, and how your network is
divided.

**`mycompany`** Your own rating at working level. Say: "check our Bitsight rating", "why did our
score drop". Returns: rating, band, 30, 90 and 365-day change, weakest risk vectors, findings by
severity, what drove a move. Needs: token; company details, findings summary.

**`peer-index`** Benchmarking. Say: "how do we compare to other banks", "rank us against these
competitors". Returns: rating, percentile, 12-month trend and risk-vector standing against the
sector and a cohort, peers anonymised by default. Needs: token; company details, industries.
Input: peer names for a named cohort.

**`cyber-weather`** The morning read. Say: "today's cyber weather", "what's being exploited this
week". Returns: the day's condition, advisories, exploited CVEs, watch list, patch calendar, 72
hours of headlines; with a token, a check of those CVEs against your company and portfolio.
Needs: nothing for the reading; threats for the check.

**`credential-exposure`** Leaked accounts. Say: "which vendors have leaked credentials", "new leaks
since last month". Returns: leaks by company, date, data types and record counts, triaged into act
now, review and background. Needs: token; exposed credentials.

**`cert-expiry`** A renewal calendar. Say: "which certificates are expiring". Returns: certificates
expired and due within 7, 30 and 90 days, with hostnames, endpoint and issuer. It is what Bitsight
observed, not a full inventory. Needs: token; findings.

**`entity-scope`** Footprint validation. Say: "those IPs aren't ours", "why is this domain
attributed to us". Returns: Bitsight's stated attribution evidence, likely mis-attributions, a
dispute submission and an inventory for sign-off. Needs: token; attribution reasons, assets,
findings. Input: the contested assets.

## Watch my vendors

**`myportfolio`** The estate in one read. Say: "which vendors are high risk", "pull our portfolio
ratings". Returns: companies per band, median and mean, movement over 30, 90 or 365 days, weakest
vectors, companies below a threshold. Needs: token; portfolio, portfolio statistics.

**`watchtower`** The recurring digest. Say: "what changed since last week". Returns: band changes,
movers and their drivers, alerts and breach events, triaged into act now, watch and ignore. Needs:
token; portfolio statistics, alerts, portfolio, insights. Optional: an earlier snapshot file.

**`vendor-brief`** One vendor, before contract or renewal. Say: "run due diligence on <vendor>".
Returns: rating in context, material findings, breach history, exposed credentials, your
dependence on them, a go, conditional or no-go recommendation, clauses to negotiate. Needs: token;
portfolio, company details, findings. Input: the vendor's name (it must be in your portfolio).

**`concentration-risk`** Fourth parties. Say: "which vendors use this provider", "what if this
supplier goes down". Returns: the providers and products most of the portfolio depends on, single
points of dependence, a "what if" for a named one. Needs: token; service providers; product
dependencies for the product view.

**`blast-radius`** What stops if they stop. Say: "what happens to us if this vendor fails". Returns: a
map from shared providers to your vendors to the services you named; switch one off to see what you
would lose, and the questions to ask. Needs: token; service providers, portfolio. Input: the
services you cannot do without, and who runs them.

**`cve-sweep`** After an advisory. Say: "are any of our vendors exposed to CVE-XXXX". Returns:
companies observed exposed and mitigated, the evidence, a triage order and a draft vendor note.
Needs: token; threats. Input: the CVE.

**`threat-attestation`** The follow-up. Say: "who still needs chasing after the sweep", "our
attestation backlog". Returns: what each company has stated against what Bitsight observes, as a
chase list with draft notes. Needs: token; attestations, threats.

## Fix

**`remediation-roadmap`** What to fix, in order. Say: "we're at 690, how do we get to 740".
Returns: a 30/60/90-day plan by risk vector and asset, with owners, effort and expected direction
(never a points forecast). Needs: token; company details, findings summary, findings.

**`remediation-plan`** Bitsight's own plan. Say: "how many fixes to get TLS to a B". Returns:
Bitsight's fix order on a risk vector, fixes per grade step and, for Critical Vulnerability
Management, projected grades at 30, 60 and 90 days. Needs: token; remediation plans. Your own
organisation and subsidiaries only.

**`remediation-velocity`** Pace. Say: "are we fixing faster than new findings arrive". Returns:
remediation tracking by status, the month-end trend of findings by grade, and the rating changes
over the same months. Needs: token; remediation tracking, company details, findings summary.

**`patch-race`** Say: "are we patching fast enough", "which of our CVEs are being exploited". Returns:
your open flaws sorted into overtaken (attackers use it), close (exploit code is public or
likely) and ahead, with how long each has been seen. Needs: token; findings; threats for what
attackers are doing.

**`vapt-plan`** Say: "build a VAPT plan". Returns: a vulnerability assessment plan and a
prioritised findings report. Planning only. Needs: token; findings summary, assets, findings.
Input: written authorisation and a scope.

**`security-test-plan`** Say: "pen test engagement pack", "scope a BAS exercise". Returns: test
plan, methodology, ATT&CK-mapped scenarios, rules of engagement and report templates. No exploit
code, no scanning. Needs: as `vapt-plan`, with the same authorisation and scope.

## Report

**`boardpack`** Say: "create a board pack". Returns: a 5-slide deck (or 12-slide deep dive) and an
optional one-page brief: your rating and trend, the portfolio, the third parties needing a
decision, the actions asked. Needs: token; company details, findings summary, portfolio,
portfolio statistics.

**`quantify`** Say: "quantify our cyber risk". Returns: three scenarios as ranges in your currency,
with every input, assumption and sensitivity shown. A transparent model, not a Bitsight figure.
Needs: token; company details, findings summary. Input: your own financial figures.

**`underwriter-view`** Before a cyber insurance renewal. Say: "what will the underwriter see".
Returns: outside-in evidence against common proposal-form themes, draft answers the evidence
appears to contradict, and what no outsider can see. Not underwriting advice. Needs: token;
company details, findings summary, findings. Optional: your draft answers.

**`assurance-pack`** Say: "answer this security questionnaire". Returns: each answer in the
asker's structure, marked evidenced, partly evidenced, not evidenced or routed to an owner. Needs:
token; company details, findings summary. Input: the questionnaire.

## Regulate

**`regmap`** Say: "which regulations apply to us", "which CSCRF category are we". Returns: the
instruments that can bind the entity, from the live register, then an evidence map to NIST CSF 2.0,
ISO/IEC 27001:2022 and the regulator's obligation areas. Needs: register (no token) for the
instruments; token for the evidence map. Input: market and entity class.

**`examiner-view`** Before an inspection. Say: "what would an examiner cite", "map our findings to
DORA articles". Returns: finding group, count, worst severity, clause, strength (direct or
indicative), the evidence that closes it, and the three highest-leverage fixes. Mapped: RBI 2026
Directions, SEBI CSCRF, DORA, NYDFS Part 500. Needs: token; findings summary, company details,
findings. Input: your binding instrument.

## Respond

**`incident-notify`** During an incident. Say: "we've had an incident", "draft our CERT-In report".
Returns: every reporting clock as an absolute date and time, shortest first, with trigger,
recipient, channel and citation, then marked drafts for compliance and legal. Needs: register; no
token. Input: the facts, when you noticed, your entity class.

**`vendor-breach`** Say: "our vendor was breached, what are our deadlines". Returns: what is known
and how reliable, which of your clocks could start and when each falls due, what to ask the
vendor, the vendor's posture since. Needs: token; portfolio, breach intelligence. The clocks work
without a token. Input: the vendor, your entity, when you became aware.

**`tabletop`** Say: "run a tabletop exercise". Returns: scenario, timed injects, decision points,
media and regulator questions, facilitator guide and report template, every page marked as an
exercise. Needs: register; a token to build on your real exposure, otherwise a generic profile.

## Troubleshooting

**401, token rejected.** The message names the fix by where the token came from. A token from the
plugin setting: correct it in the setting; do not paste one. A token pasted this session: paste a
new one. A network failure during the check is reported separately and is not a bad token.

**403, not entitled.** The token is valid. That endpoint, often for that one company, is outside
your Bitsight subscription. Do not rotate the token. The skill carries on and names the gap. To
add the capability, speak to your Bitsight account team or a Bitsight partner.

**404, not found.** The company is not in this token's portfolio, or the identifier is wrong.
Give the name again; the skills look it up for you.

**Refused arguments.** The server checks every argument before sending anything: an unknown risk
vector, a date that is not `YYYY-MM-DD`, an out-of-range number. Nothing was sent. The message
names the argument and the allowed values; Claude corrects the call.

**Partial results.** A large result arrives in pages. When a pull was capped, incomplete or cut
off (rate limits, timeouts and network errors are retried by the server first), the skill reports
"read N of M" as a gap. It never presents a partial pull as complete or as "none found".

**Register unreachable.** If bitscore.in does not answer, regulation and incident skills use the
bundled reference files and state each file's verified date. Bitsight work is unaffected.

**The server did not start.** Check that Node.js 20 or later is installed, then restart Claude.

**An empty result.** "No data returned" is a valid answer. A surprising zero is cross-checked
against the findings summary before it is reported.

## FAQ

**Is anything written to Bitsight?** No. Only GET requests go to Bitsight. Nothing changes a
portfolio, tiers, folders, subscriptions or alerts, and nothing scans any system.

**What leaves my machine?** Requests to Bitsight with your token, and read-only lookups to
bitscore.in carrying only entity flags, incident times, CSCRF figures, topic words for an
instrument search, and a region or headline type. No company, vendor or domain name is sent: the
server refuses a value that matches a company in your Bitsight data. No Bitsight data and no token goes to bitscore.in. No telemetry.

**Can I use it without a Bitsight subscription?** Yes, for Cyber Weather, incident clocks,
regulation mapping and the tabletop in generic mode. Everything else needs a Bitsight token.

**Which markets?** India, the US, the EU, the UK, Australia, New Zealand, Singapore, the UAE and
Canada. Clause-level examiner mapping covers the RBI's 2026 Directions, SEBI CSCRF, DORA and NYDFS
Part 500. US state breach laws, Member State additions to NIS2 and Canadian provincial privacy
laws are not covered.

**Where are the pages saved, and who can see them?** In `bitscorecowork-reports/` in the folder Claude is
working in, on your computer. Nothing uploads them. They hold confidential data: share them with care,
and keep the folder out of version control.

**Can I change the TLP label?** Yes. Say "mark it TLP:RED", or any other level.

**No page appeared.** Pages need Claude to be able to run Node.js in your session. If it cannot, the
answer comes in chat only and says so.

**Is it legal advice?** No. Answers on regulation and deadlines are indicative. Whether an
instrument applies, and what is filed, is for your compliance and legal team.

**Where is the token kept?** In the plugin setting, held by the client's credential store where
supported; or, if pasted, in the server's memory for that session. The server never writes it to
disk. A pasted token passes through the conversation: use a least-entitled one and rotate it.

**Why does a skill say a number is a model?** Any figure Bitsight did not supply is labelled as a
model with its inputs shown. No skill forecasts rating points.

**Can I run it over Bitsight's own MCP connector?** Yes. The skills detect it and follow
`reference/rules/transport.md`.

**What does the last line of a deliverable mean?** It says how the text was checked against the
tool results. "By evidence-verifier" means an independent agent pulled the data again; "inline"
means the skill checked its own text; "no" gives the reason the check was not completed. The
independent check is automatic on `assurance-pack`, `attack-paths`, `blast-radius`,
`credential-exposure`, `cve-sweep`, `cyber-weather`, `entity-scope`, `incident-notify`, `mycompany`, `myportfolio`, `patch-race`, `peer-index`,
`quantify`, `remediation-velocity`, `threat-attestation`, `vendor-breach`, `vendor-brief` and
`watchtower`; on the other skills, say "verify".

**How do I send feedback?** Use the link at the foot of any page, or write to <nimitt@bitscore.ai.in>.
Please leave out Bitsight data and never include your token.

**Who do I contact?** <nimitt@bitscore.ai.in>, or <https://www.bitscore.in/ai>.
