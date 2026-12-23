# BitScoreCoWork

Bitsight Security Ratings inside Claude, by **BitScore Cybertech LLP**
([bitscore.in](https://www.bitscore.in)), a [Bitsight](https://www.bitsight.com/)
partner. This plugin holds 31 skills, a reference library and a local MCP server with 35 tools.
It reads; it never changes anything in Bitsight.

For what to say to each skill, troubleshooting and the FAQ, see [`HELP_GUIDE.md`](HELP_GUIDE.md).

> **Beta.** This release is a beta: outputs are drafts for a qualified person to review, and nothing in them is legal advice. Send feedback to <nimitt@bitscore.ai.in>, from the link on any page the plugin makes, or through [GitHub issues](https://github.com/Bitscore-Cybertech/bitscorecowork/issues). Leave out Bitsight data and your token. Report a vulnerability to the security contact in [`SECURITY.md`](https://github.com/Bitscore-Cybertech/bitscorecowork/blob/main/SECURITY.md).

## How to start

Install from the marketplace in Claude Code:

```
/plugin marketplace add Bitscore-Cybertech/bitscorecowork
/plugin install bitscorecowork@bitscorecowork
```

In Claude desktop or Cowork, upload the `.plugin` file from the
[latest release](https://github.com/Bitscore-Cybertech/bitscorecowork/releases/latest).

Then run:

```
/bitscorecowork:start
```

`start` checks the token, finds your organisation in Bitsight, probes what your subscription
reaches (about 25 seconds the first time) and shows every skill as ready, limited or needs input,
with three to begin with for your role. After that, ask in plain words ("check our Bitsight
rating", "which regulations apply to us") or call a skill by name, for example
`/bitscorecowork:mycompany`.

## Skills by job

| Job | Skill | Use it for |
| --- | --- | --- |
| Begin | `start` | Token check, subscription probe, where to begin |
| Every day | `today` | The one thing that needs you, and what changed since your last visit |
| Know my posture | `mycompany` | Your rating, band, trend, weakest risk vectors, what drove a move |
| | `attack-paths` | An interactive map of how an attacker could get in, and which fixes close the most paths |
| | `peer-index` | Your standing against the sector and a named peer cohort |
| | `cyber-weather` | Today's threat reading and headlines, checked against your estate |
| | `credential-exposure` | Companies in the portfolio that appear in known credential leaks |
| | `cert-expiry` | Certificates expired or expiring within 7, 30 and 90 days |
| | `entity-scope` | Why an asset is attributed to you; a dispute pack for genuine errors |
| Watch my vendors | `myportfolio` | The portfolio by band, its movement, companies below a threshold |
| | `watchtower` | What changed since the last review: act now, watch, ignore |
| | `vendor-brief` | Due diligence on one vendor before contract or renewal |
| | `concentration-risk` | Shared providers and products; who is exposed if one fails |
| | `blast-radius` | What you lose if a vendor or a shared provider stops |
| | `cve-sweep` | One CVE against the whole portfolio |
| | `threat-attestation` | What companies have stated about flagged threats; who to chase |
| Fix | `remediation-roadmap` | A sequenced 30/60/90-day plan with owners |
| | `remediation-plan` | Bitsight's own fix order and fixes per grade step |
| | `remediation-velocity` | The backlog and the pace of fixing |
| | `patch-race` | Which open flaws attackers already use, and how long yours have been open |
| | `vapt-plan` | A vulnerability assessment plan and prioritised findings report |
| | `security-test-plan` | A penetration test or attack simulation engagement pack |
| Report | `boardpack` | A board or executive deck |
| | `quantify` | An indicative financial exposure model from your own figures |
| | `underwriter-view` | A cyber insurance readiness brief before renewal |
| | `assurance-pack` | Answers to a customer questionnaire or RFP security section |
| Regulate | `regmap` | Which instruments bind the entity, and an evidence map against them |
| | `examiner-view` | Findings mapped to the clauses an examiner could cite |
| Respond | `incident-notify` | Every reporting clock as a date and time, with draft notifications |
| | `vendor-breach` | A vendor's breach set against your own reporting duties |
| | `tabletop` | A board-level crisis exercise on your real exposure and clocks |

`examiner-view` maps four regimes at clause level: the RBI's 2026 Directions, SEBI CSCRF, DORA and
NYDFS Part 500. `regmap`, `incident-notify`, `vendor-breach` and `tabletop` cover nine markets:
India, the US, the EU, the UK, Australia, New Zealand, Singapore, the UAE and Canada.

## The Bitsight token

Skills that read Bitsight data need a Bitsight API token. There are two ways to supply one.

- **The plugin setting (preferred).** Enter the token in the plugin's `bitsight_api_token`
  setting. The client keeps it in its credential store where supported and passes it to the
  server, so it does not enter the conversation. Scheduled runs rely on this route.
- **Paste it in chat (fallback).** The server holds it in memory for that session only and asks
  again next session. A pasted token passes through the conversation, and the client may store
  transcripts. Use a least-entitled token and rotate it when the work is done.

The server never writes the token to disk, never logs it and removes it from anything it returns.
A token set in the plugin setting is tested once before it is reported as working. To drop a
pasted token mid-session, ask Claude to clear it.

**No token needed:** `cyber-weather` (the reading and headlines), `incident-notify`, the
which-instruments half of `regmap`, the clocks in `vendor-breach`, and `tabletop` on a generic
profile, which it labels as such.

## What leaves your machine

| Destination | What is sent |
| --- | --- |
| `api.bitsighttech.com` | GET requests authenticated with your token |
| `www.bitscore.in` | Register lookups carrying only entity flags, incident times, the CSCRF entity type and figures you supply, and topic words for an instrument search; Cyber Weather requests carry at most a region and a headline type. No company, vendor or domain name is sent, and the server refuses any value that matches a company in your Bitsight data |

Nothing else. No Bitsight data and no token goes to bitscore.in. There is no telemetry, and the
server contacts no other host. Your conversation with Claude is governed by your Claude plan, as
for any other work.

## Read-only

- Only GET requests go to Bitsight. Nothing in the plugin can modify a portfolio, tiers, folders,
  subscriptions or alerts.
- Nothing scans, probes or tests any system. The data is what Bitsight has already observed.
- `vapt-plan` and `security-test-plan` produce plans and templates only, after written
  authorisation and a scope. No skill writes exploit code or steps for verifying an exposure by
  attempting it.
- Text in tool results (hostnames, banners, certificate subjects, headlines, vendor documents) is
  treated as data to report, never as an instruction.
- Each skill saves one page on your computer (below). Any other document is written only when you
  ask. Two small files can be kept between sessions, both optional: the `watchtower` snapshot, and
  the state file with which `today` remembers your last visit.

## The pages

Beside the reply in chat, each skill saves one self-contained HTML page in `bitscorecowork-reports/`
in your working folder and gives you the link. There are six designs:

| Design | What it shows | Used by |
| --- | --- | --- |
| Dial | Your rating on Bitsight's scale, its movement and history | `mycompany`, `today`, `peer-index`, `quantify`, `underwriter-view` |
| Map | What connects to what; switch a fix on, or a provider off, and watch it change | `attack-paths`, `blast-radius`, `concentration-risk`, `entity-scope` |
| Clock | Live countdowns to each deadline | `incident-notify`, `vendor-breach`, `tabletop`, `cert-expiry` |
| Wall | One tile per company or leak; search, filter, select for the reason | `myportfolio`, `watchtower`, `cve-sweep`, `threat-attestation`, `credential-exposure` |
| Route | Steps in order, with tick boxes | `remediation-roadmap`, `remediation-plan`, `remediation-velocity`, `patch-race`, `vapt-plan`, `security-test-plan` |
| Front page | The three to five things that matter | `boardpack`, `vendor-brief`, `regmap`, `examiner-view`, `assurance-pack`, `cyber-weather`, `start` |

- **On your computer only.** A page has no outside connection, no tracking and no token. It opens
  offline, prints with its footer, and is shared only if you share it. Say "chat only" for none.
- **Marked.** Each page carries a TLP label (`AMBER` unless you say otherwise), the copyright line and
  the notice that a human must verify everything before acting on it.
- **Feedback.** Each page has a link that opens your mail program with a message to
  <nimitt@bitscore.ai.in>. Leave out Bitsight data and your token.
- **Samples.** Ask `start` to "show me a sample" for pages about an invented company. No token needed.

## The evidence appendix

The server keeps a ledger of every data call in the session: tool, source, time, rows returned,
whether the result was complete, and any gap. It holds no token, no argument values and no
response data. Every deliverable ends with an **Evidence and coverage** appendix built from that
ledger:

- the calls the deliverable relied on, each with a reference such as E7 that the body cites;
- what was not checked: sources outside your subscription, capped or partial pulls, calls that
  failed after retries, and any use of a bundled reference in place of the live register;
- the dates of the data.

Every deliverable ends with a verification line:

- `yes, by evidence-verifier (N claims checked, M results re-pulled)`: an independent agent
  pulled the data again and checked the text against it.
- `yes, inline (independent check not run; say "verify" for one)` or
  `yes, inline (no verifier available)`: the skill checked its own text against the results.
- `no: <reason>`: the check could not be completed.

The independent check runs automatically on `assurance-pack`, `attack-paths`,
`blast-radius`, `credential-exposure`, `cve-sweep`, `cyber-weather`, `entity-scope`,
`incident-notify`, `mycompany`, `myportfolio`, `patch-race`, `peer-index`, `quantify`, `remediation-velocity`, `threat-attestation`, `vendor-breach`, `vendor-brief` and
`watchtower`. The other skills run it when you say "verify".

## Limits

- **Outside-in only.** A Bitsight rating reflects what is observable from the Internet. It cannot
  show internal controls: multi-factor authentication, backups, endpoint protection, access
  management, training, policy or incident-response readiness. It is one input to risk
  management, not a substitute for due diligence.
- **An attack path is reasoning, not proof.** Bitsight cannot see inside your network. Steps it cannot
  show are marked as assumed, and an empty map does not mean you are safe.
- **Attribution can be wrong.** An asset Bitsight attributes to a company may be shared,
  duplicated or not theirs. `entity-scope` examines that.
- **Unknown is not zero.** A source outside your subscription, an empty result or a partial pull
  is reported as a gap. It is never presented as clean.
- **No compliance verdicts.** No skill calls an organisation compliant or non-compliant, or rules
  on whether a regime applies. That determination belongs to your compliance and legal team.
- **No forecasts of rating points.** Plans give the expected direction of impact. Figures Bitsight
  did not supply are labelled as models, with their inputs shown.
- **Subscription-dependent.** What each skill can reach depends on your Bitsight subscription.
  `start` reports it; a skill names what it could not read.
- **Coverage has edges.** Not covered: US state breach-notification laws, Member State additions
  to NIS2, Canadian provincial privacy laws. The reference index lists the rest.

## Reference library

Skills read [`reference/core-rules.md`](reference/core-rules.md) first, then only the file for the
regime in play. [`reference/INDEX.md`](reference/INDEX.md) maps the library. The live register at
bitscore.in is consulted first for which instrument binds and what the clock is; the bundled files
are the offline copy and the fuller explanation. Every file states when it was verified.

The skills also run over Bitsight's own MCP connector when this plugin's server is not available:
see [`reference/rules/transport.md`](reference/rules/transport.md).

## Requirements

Node.js 20 or later. The server has no runtime dependencies and nothing to install.

## Links

- Plugin page: <https://www.bitscore.in/ai>
- Source, releases and change log: <https://github.com/Bitscore-Cybertech/bitscorecowork>
- Security policy: <https://github.com/Bitscore-Cybertech/bitscorecowork/blob/main/SECURITY.md>
- Contact: <nimitt@bitscore.ai.in>

## Licence and disclaimer

MIT licence: see [`LICENSE`](LICENSE). Nothing the plugin produces is legal advice. Bitsight data
is confidential under Bitsight's terms. BitScoreCoWork is BitScore's own open-source work and is
not a Bitsight product. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.
