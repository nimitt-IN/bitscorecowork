# DORA: Regulation (EU) 2022/2554 and Delegated Regulation (EU) 2025/301

EU financial entities, and ICT third-party service providers to them.

Read [`index.md`](index.md) first: its reading rules (a drafting aid, not legal advice; a determination is a
clock event; scope is the entity's call) apply to this file.

## Incident reporting

- **Initial notification (RTS Art. 5(1)(a)).** "As early as possible, but in any case, within four hours
  from the classification of the ICT-related incident as a major ICT-related incident and no later than
  24 hours from the moment the financial entity has become aware". **Both limbs bind** — classify at
  hour 22 and two hours remain.
- **Late classification (Art. 5(2)).** Classified as major only after 24 hours: within four hours of the
  classification.
- **Intermediate report (5(1)(b)).** Within **72 hours of submitting the initial notification**, "even
  where the status or the handling of the incident have not changed"; updated when regular activities are
  recovered.
- **Final report (5(1)(c)).** Within **one month** of the latest intermediate report.
- **Late filings (5(3)).** Inform the authority, with reasons, no later than the missed deadline.
- **Weekend relief (5(4)–(6)).** A deadline on a weekend or bank holiday in the entity's Member State may
  be met by noon of the next working day — **except** the initial and intermediate reports of credit
  institutions, central counterparties, operators of trading venues and entities identified as essential
  or important under NIS2, and other significant or systemic entities that the competent authority has
  told it are excluded (5(6)).
- **Not covered here: an incident at an ICT third-party provider** (what the financial entity owes
  when the incident is at its provider, and what the provider owes its customers). Do not answer
  that from memory: use the register's answer for the entity's own flags, and send the question
  to counsel.
- **Sources.** DORA — https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32022R2554 ·
  RTS 2025/301 — https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32025R0301 · **Primary**

## DORA displaces NIS2

**DORA displaces NIS2 for financial entities.** NIS2 Recital 28 names DORA as the sector-specific act
for financial entities; its ICT risk management, incident reporting, testing, information-sharing and
third-party provisions apply **instead of** NIS2's (Art. 4). A bank is mapped to DORA, not to NIS2 Art. 21.

## Mapping evidence, by chapter

| Evidence | DORA chapter |
| --- | --- |
| Diligence and User Behavior vectors | **Chapter II — ICT risk management** |
| Compromised Systems vectors; public Security Incidents | **Chapter III — ICT-related incident management, classification and reporting** (context only — a rating change is never itself a major ICT-related incident) |
| Portfolio monitoring of ICT providers; pre-contract posture checks; dated vendor history | **Chapter V — Managing of ICT third-party risk.** Art. 28 keeps the entity "fully responsible"; requires due diligence and a concentration assessment before contracting (28(4)); termination rights for "circumstances identified throughout the monitoring of ICT third-party risk" (28(7)(b)); exit strategies for critical or important functions (28(8)) |
| — | Chapter IV (testing) and Chapter VI (information sharing): **not evidenced** |

**An ICT provider to EU financial entities** meets DORA mostly through its customers' contracts. Map
its pack as evidence the provider can hand those customers, and say that is what it is.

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
