# SEC: Form 8-K Item 1.05, Form 6-K and Regulation S-K Item 106

SEC registrants and foreign private issuers.

Read [`index.md`](index.md) first: its reading rules (a drafting aid, not legal advice; a determination is a
clock event; scope is the entity's call) apply to this file.

## Form 8-K, Item 1.05 (domestic registrants)

- **Clock.** General Instruction B.1: "A report pursuant to Item 1.05 is to be filed within four
  business days after the registrant determines that it has experienced a material cybersecurity
  incident." An event on a Saturday, Sunday or holiday on which the Commission is closed starts the
  count on, and includes, the next business day. Count in **New York**; the SEC is closed on US federal
  holidays.
- **The determination cannot wait.** Instruction 1: the materiality determination "must be made without
  unreasonable delay after discovery of the incident."
- **Content.** The material aspects of the nature, scope and timing of the incident, and its material
  impact or reasonably likely material impact, including on financial condition and results of
  operations (Item 1.05(a)). Not required: specific technical information about the planned response or
  systems (Instruction 4).
- **Amendment.** Where required information is not determined or unavailable at filing, say so, then file
  an 8-K/A within four business days after it is determined or becomes available (Instruction 2).
- **Delay.** Only where the US Attorney General determines disclosure poses a substantial risk to
  national security or public safety and notifies the Commission in writing: up to 30 days, a further
  30, and in extraordinary circumstances a final 60 (Item 1.05(c)).
- **Never determine materiality.** It is the registrant's determination on advice.
- **Source.** Form 8-K — https://www.sec.gov/files/form8-k.pdf · **Primary**

## Form 6-K (foreign private issuers)

- A foreign private issuer does not file Item 1.05. Form 6-K General Instruction B requires it to furnish
  what it makes public under home-country law, files with an exchange that makes it public, or
  distributes to security holders — the listed topics include a **material cybersecurity incident** —
  "promptly after the material contained in the report is made public".
- **So the home clock sets the American one.** An Indian issuer's SEBI LODR disclosure at twelve hours
  is what pulls the 6-K; see [`../india/listed-lodr.md`](../india/listed-lodr.md).
- **Source.** Form 6-K — https://www.sec.gov/files/form6-k.pdf · **Primary**

## Mapping evidence: Regulation S-K, Item 106

| Evidence | Paragraph |
| --- | --- |
| Continuous rating history; findings workflow | 106(b)(1) — processes for assessing, identifying and managing material cyber risk |
| Portfolio monitoring | **106(b)(1)(iii)** — whether processes exist to oversee and identify cyber risk from **third-party service providers** |
| Rating and trend in board materials | 106(c)(1) — the board's oversight, and the processes by which it is informed (evidence of information flow, not of oversight quality) |

**Never map a rating movement to Item 1.05.** Bitsight does not observe incidents, and materiality is the
registrant's determination.

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight. Regulatory references are
indicative, are not legal advice, and must be confirmed against the current published text by the
user's compliance and legal team.

<!-- provenance
mirrors: bitscore.in lib/incident-clocks-us-eu.ts, lib/tools/global-regulation-finder.ts
verified: 2026-12-23
next-review: 2027-03-23
-->
