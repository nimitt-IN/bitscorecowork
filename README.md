# BitScoreCoWork

BitScoreCoWork is a Claude plugin that reads Bitsight Security Ratings data and turns it into the
documents a security, third-party-risk or compliance team has to produce. It ships 31 skills and a
local MCP server with 35 tools, none of which changes anything in Bitsight. It is published by
**BitScore Cybertech LLP** ([bitscore.in](https://www.bitscore.in)), a
[Bitsight](https://www.bitsight.com/) partner, under the MIT licence.

Plugin page: <https://www.bitscore.in/ai>. Guides: [`bitscorecowork/README.md`](bitscorecowork/README.md)
(the in-plugin guide) and [`bitscorecowork/HELP_GUIDE.md`](bitscorecowork/HELP_GUIDE.md) (each skill,
troubleshooting, FAQ).

> **Beta.** This release is a beta: outputs are drafts for a qualified person to review, and nothing in them is legal advice. Send feedback to <nimitt@bitscore.ai.in>, from the link on any page the plugin makes, or through [GitHub issues](https://github.com/Bitscore-Cybertech/bitscorecowork/issues). Leave out Bitsight data and your token. Report a vulnerability to the security contact in [`SECURITY.md`](https://github.com/Bitscore-Cybertech/bitscorecowork/blob/main/SECURITY.md).

## What it does

1. **A page with every answer.** Beside the reply in chat, each skill saves one interactive page on
   your computer: a rating dial, an attack-path map with fixes you can switch on, live countdowns,
   a wall of vendors, a step-by-step route or a one-page brief. It works offline and prints.
2. **Attack paths.** How an attacker could get from what is visible outside to what matters most,
   each step marked seen, told or assumed, and which fix closes the most paths.
3. **`today`.** The one thing that needs you this morning, in a minute.
4. **Examiner view.** Maps externally observable findings to the clauses a supervisor or auditor
   could cite under the RBI's 2026 Directions, SEBI CSCRF, DORA and NYDFS Part 500. Each crosswalk
   was read at the regulator's own text and marks a mapping as direct or indicative.
5. **Incident clocks and regulation mapping across nine markets.** India, the US, the EU, the UK,
   Australia, New Zealand, Singapore, the UAE and Canada, from BitScore's live register at
   bitscore.in, with bundled references as the offline copy.
6. **Vendor breach to your clocks.** When a vendor is breached: what is known and how reliable it
   is, which of your own reporting clocks could start, and what to ask the vendor.
7. **An evidence ledger.** The server records every data call. Each deliverable ends with an
   "Evidence and coverage" appendix listing the calls it relied on and what was not checked, and
   a line saying how the text was checked against the tool results (see
   [the in-plugin guide](bitscorecowork/README.md#the-evidence-appendix)).
8. **Underwriter view.** A pre-renewal brief setting outside-in evidence against the themes cyber
   insurance proposal forms commonly ask.
9. **Concentration risk, blast radius, remediation velocity, certificate expiry.** Fourth parties and product
   dependencies across the portfolio, the pace of fixing against the backlog, and a certificate
   renewal calendar.
10. **`start`.** A first-run probe: checks the token, finds your organisation, tests what the
   subscription reaches and marks each skill ready, limited or needs input.
11. **Cyber Weather with headlines.** BitScore's daily threat reading and the last 72 hours of
   headlines, checked against your own estate when a token is present.

## The skills

| Job | Skill | What it gives you |
| --- | --- | --- |
| Begin | `start` | Token check, subscription probe and a map of what is ready for you |
| Every day | `today` | The one thing that needs you, and what changed since your last visit |
| Know my posture | `mycompany` | Your rating, band, 30, 90 and 365-day change, weakest risk vectors |
| | `attack-paths` | An interactive map of how an attacker could get in, and which fixes close the most paths |
| | `peer-index` | Your standing against your sector and a named peer cohort |
| | `cyber-weather` | Today's threat reading and headlines, then a check against your estate |
| | `credential-exposure` | Which companies in the portfolio appear in known credential leaks |
| | `cert-expiry` | TLS certificates that have expired or are about to |
| | `entity-scope` | Why assets are attributed to you, and a dispute pack for genuine errors |
| Watch my vendors | `myportfolio` | The whole portfolio by band, with movement and companies below a threshold |
| | `watchtower` | A recurring change digest: act now, watch, ignore |
| | `vendor-brief` | Due diligence on one vendor, with a go, conditional or no-go recommendation |
| | `concentration-risk` | Shared providers and products, single points of dependence, "what if" |
| | `blast-radius` | What you lose if a vendor or a shared provider stops |
| | `cve-sweep` | A named CVE checked against the whole portfolio |
| | `threat-attestation` | What companies have stated about flagged threats, as a chase list |
| Fix | `remediation-roadmap` | A sequenced 30/60/90-day plan with owners |
| | `remediation-plan` | Bitsight's own fix order and fixes per grade step |
| | `remediation-velocity` | Backlog and pace of fixing over time |
| | `patch-race` | Which open flaws attackers already use, and how long yours have been open |
| | `vapt-plan` | A vulnerability assessment plan and prioritised findings report |
| | `security-test-plan` | A penetration test or attack simulation engagement pack |
| Report | `boardpack` | A board or executive briefing deck |
| | `quantify` | An indicative financial exposure model with every input shown |
| | `underwriter-view` | A cyber insurance readiness brief |
| | `assurance-pack` | Answers to a customer questionnaire or RFP security section |
| Regulate | `regmap` | Which instruments bind the entity, and an evidence map against them |
| | `examiner-view` | Findings mapped to the clauses an examiner could cite |
| Respond | `incident-notify` | Every reporting clock as a date and time, with draft notifications |
| | `vendor-breach` | A vendor's breach set against your own reporting duties |
| | `tabletop` | A board-level crisis exercise built on your real exposure and clocks |

The two testing skills plan only. They never scan or exploit, and they ask for written
authorisation and a scope first.

## Install

**Claude Code.** Add the repository as a marketplace, then install:

```
/plugin marketplace add Bitscore-Cybertech/bitscorecowork
/plugin install bitscorecowork@bitscorecowork
```

**Claude desktop and Cowork.** Download the `.plugin` file from the
[latest release](https://github.com/Bitscore-Cybertech/bitscorecowork/releases/latest) and upload it as a
plugin.

The server starts by itself. There is nothing to install or build.

## First run

```
/bitscorecowork:start
```

`start` checks the token, identifies your organisation, probes the subscription (about 25 seconds
the first time) and recommends three skills for your role. It fetches no ratings and no findings.

## The Bitsight token

- **Preferred: the plugin setting.** The plugin declares a sensitive `bitsight_api_token` setting.
  The client keeps it in its credential store where supported and passes it to the server, so it
  does not enter the conversation.
- **Fallback: paste it in chat.** It is held in the server's memory for that session only. A pasted
  token passes through the conversation, and the client may store transcripts, so use a
  least-entitled token and rotate it afterwards.

The server never writes the token to disk and removes it from anything it returns. Cyber Weather,
incident clocks, regulation mapping and a generic tabletop need no token.

## See it without a token

Ask `start` to "show me a sample". It makes example pages for an invented company, so you can see
every design before connecting anything.

## What data goes where

| Destination | What is sent | When |
| --- | --- | --- |
| `api.bitsighttech.com` | GET requests authenticated with your token | Any skill that reads Bitsight data |
| `www.bitscore.in` | Register lookups carrying only entity flags, incident times, the CSCRF entity type and figures you supply, and topic words for an instrument search; Cyber Weather requests carry at most a region and a headline type. No company, vendor or domain name is sent, and the server refuses any value that matches a company in your Bitsight data | Regulation, incident and Cyber Weather skills |

Nothing else. Bitsight data and the token are never sent to bitscore.in. There is no telemetry,
and the server contacts no other host. Pages are saved in `bitscorecowork-reports/` in your working
folder; they have no outside connection, and nothing uploads them. Say "chat only" to make none.

## Requirements

- Claude with plugin support (Claude Code, Claude desktop or Cowork).
- Node.js 20 or later on the machine that runs the plugin. The server has no runtime dependencies.
- A Bitsight API token for the Bitsight-backed skills. What each skill can reach depends on your
  Bitsight subscription; `start` reports it.

## Running over Bitsight's own MCP connector

The skills also run over Bitsight's own MCP connector when this plugin's server is not available.
[`reference/rules/transport.md`](bitscorecowork/reference/rules/transport.md) gives the equivalent
call for each tool and the checks to apply by hand.

## Repository layout

| Path | What it is |
| --- | --- |
| `bitscorecowork/` | The plugin: skills, agents, page designs, reference library, server. This folder is the bundle |
| `.claude-plugin/marketplace.json` | Marketplace manifest, so the repository URL installs the plugin |
| `.claude-plugin/plugin.json` | Root manifest for tools that read only the repository root. `check-version` keeps it equivalent to the inner one |
| `scripts/` | Checks, the register sync and the bundle build |
| `regulation-question-set/` | Known-answer questions on regulation, each with its source line in the reference library |

## Development

```bash
# Server tests: no network, no token
cd bitscorecowork/server && node --test test/*.test.js

# The four checks (run from the repository root)
node scripts/check-version.mjs      # versions, manifests and the counts quoted in the docs agree
node scripts/check-skills.mjs       # skills, agents, references and server tool names line up
node scripts/check-provenance.mjs   # every reference is within its review date
node scripts/sync-register.mjs --check   # the bundled references match bitscore.in's register (network)

# Regenerate the six generated market snapshots
node scripts/sync-register.mjs

# Build and verify the release bundle into dist/
node scripts/build-bundle.mjs
```

The bundle is `dist/bitscorecowork-<version>.plugin`: a zip of `bitscorecowork/` without the
server's tests. It is attached to each GitHub release and never committed.
`scripts/live-smoke.mjs` exercises every tool once against a real tenant and is run by hand.

## Keeping the regulatory references current

The library under [`bitscorecowork/reference/`](bitscorecowork/reference/) is the offline copy of
what the live register returns, plus the explanation a skill needs. Start at
[`INDEX.md`](bitscorecowork/reference/INDEX.md).

**Provenance blocks.** Every `.md` file under `reference/`, at any depth and index files included,
ends with a block naming what it mirrors, when it was verified and when it is next due:

```
<!-- provenance
mirrors: RBI notifications index
verified: 2026-11-16
next-review: 2027-02-16
-->
```

**The recursive check.** `scripts/check-provenance.mjs` walks the whole tree and fails when a block
is missing or malformed, when `verified` is in the future, or when `next-review` has passed. It runs
on every push and on a weekly schedule, because a reference goes stale while nobody is touching the
repository. It proves that someone has claimed to look recently, not that the reference is right:
moving a date without re-reading the source defeats it.

**Hand-written files** (`india/`, `us/`, `eu/`, `examiner/` and the rules) are re-verified at the
regulator's own text:

1. Enumerate the regulator's index; do not compare against the last reading. The indexes: RBI
   notifications (`rbi.org.in/scripts/SearchResults.aspx?search=cybersecurity` and
   `search=cyber%20resilience`), SEBI circulars
   (`sebi.gov.in/sebiweb/home/HomeAction.do?doListing=yes&sid=1&ssid=7&smid=0`), IFSCA under
   Legal, Circular, and the IRDAI circular listing.
2. Re-read at source; do not copy a figure across from bitscore.in.
3. Stamp the date you read it, and mark a row Secondary where the text was not read directly.
4. Review quarterly at the latest.

**Generated files.** `reference/markets/` (the UK, Australia, New Zealand, Singapore, the UAE and
Canada) is written by `node scripts/sync-register.mjs` from bitscore.in's public register. Do not
edit those files by hand: re-run the script and commit what it writes.

**The weekly drift check.** `node scripts/sync-register.mjs --check` runs in CI every week. It
fails when the generated files differ from what the register returns that day, or when the register
lists an Indian instrument that `reference/india/` does not cite. If the register cannot be reached
the job warns and does not fail, since that says nothing either way.

## Security

See [`SECURITY.md`](SECURITY.md) for the security model and how to report a vulnerability.

## Licence

Released under the [MIT Licence](LICENSE).

## Disclaimer

Nothing the plugin produces is legal advice. Regulation and deadline answers are indicative:
confirm applicability with your compliance and legal team. Bitsight data is confidential under
Bitsight's terms and reflects externally observable signals only. BitScoreCoWork is BitScore's own
open-source work and is not a Bitsight product. "Bitsight" is a registered trademark of Bitsight
Technologies, Inc.
