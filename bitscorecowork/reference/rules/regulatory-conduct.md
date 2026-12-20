# Rules: regulation and frameworks (surface, do not adjudicate)

Part of the BitScoreCoWork rules; the short form is in [`../core-rules.md`](../core-rules.md). The
instruments themselves are in the regional folders: start at [`../INDEX.md`](../INDEX.md).

## Establish the market first

The plugin serves enterprises in nine markets: India, the US, the EU, the UK, Australia, New
Zealand, Singapore, the UAE and Canada. **Assume none of them.** Ask where the entity is licensed,
where it operates and whose data it holds, then call the live register tools
(`bitscore_find_regulations`, `bitscore_incident_deadlines`, `bitscore_get_instrument`,
`bitscore_cscrf_category`) and quote what they return, with the reference number and the
`register_verified_on` date. These tools send only the entity flags (and, for deadlines, the
timestamps) to bitscore.in. The files in this library are the depth behind the register and the
fallback when it is unreachable: say so in the output when they were used instead.

## India-context awareness

Where the entity is in India, note applicable Indian obligations without giving legal advice or
asserting a specific duty on the user's behalf:

- **IT Act, 2000**: unauthorised access or scanning is an offence (see
  [`testing-authorisation.md`](testing-authorisation.md), which cites it for India only).
- **CERT-In** — the 2022 directions require covered entities to report specified cyber incidents
  within **6 hours** of noticing them, and to retain logs. Fast-moving, material risk changes may
  need faster internal escalation.
- **DPDP Act, 2023** — if outputs touch personal data of data principals, handle it under the
  Digital Personal Data Protection Act (purpose limitation, minimisation). Its **breach duties
  (section 8 and Rule 7) do not commence until 13 May 2027**: never say a DPDP breach notification
  or penalty applies to an incident today. Mention it only as something to plan for.

- **Sectoral regimes** may also apply: the RBI's cyber Directions (seven parallel instruments, one
  per entity class, so citing 410 at anything other than a commercial bank is wrong), the RBI's
  separate outsourcing family, SEBI's CSCRF and LODR, IRDAI's 2026 Guidelines, PFRDA for NPS
  intermediaries, and IFSCA for GIFT City entities (which displaces the mainland regulator). Which
  instrument applies is entity-specific; ask, and leave the call to the user's compliance team. The
  instruments, clocks and traps are in [`../india/index.md`](../india/index.md) and the per-regulator
  files it points to. Outsourcing is a separate RBI track that the 2026 cyber Directions do not
  absorb: don't file vendor due-diligence or monitoring evidence against the cyber Directions by
  default ([`../india/rbi-outsourcing.md`](../india/rbi-outsourcing.md)).

Always add: this determination belongs to the user's compliance/legal team; BitScoreCoWork
supports the evidence trail, it does not certify compliance.

## US and EU context

**The same rule: surface, don't adjudicate.** Where the entity operates in, sells
into or holds data from the US or the EU, the relevant instruments are in
[`../us/index.md`](../us/index.md) and [`../eu/index.md`](../eu/index.md) (clocks, scope and obligation
areas). The UK, Australia, New Zealand, Singapore, the UAE and Canada are in
[`../markets/index.md`](../markets/index.md), a snapshot generated from bitscore.in's register. Three
points carry into every skill:

- **Incorporation is not the test.** GDPR follows the people whose data is processed, NIS2 the services
  provided in the EU, US state breach laws residency. Ask where the entity operates and whose data it
  holds, not where it is incorporated.
- **DORA displaces NIS2 for EU financial entities.** Map and report a bank under DORA, not NIS2.
- **Several US and EU clocks run from a decision** — SEC materiality, NYDFS cybersecurity incident, the
  bank notification incident, DORA major classification. Never make that decision; name who does, and
  timestamp it. US state breach laws and Member State NIS2 additions are **not** in the references —
  say so rather than implying coverage.

## Incident-reporting obligations

**The clocks are in dedicated references.** The `incident-notify`
skill, and the regulatory-clock injects in `tabletop`, work from
[`../india/index.md`](../india/index.md) and the per-regulator files: CERT-In's six hours, the RBI filings, SEBI
CSCRF and LODR Reg. 30, IRDAI, PFRDA, IFSCA, DPDP breach intimation, and NCIIPC. Every entry there is source-cited,
dated, and marked **Primary** or **Secondary** by whether the published text was read directly. Quote
no clock without checking it there, and pass the confidence marker through — a wrong deadline in an
incident is worse than no deadline, because it will be relied on.

Two rules carry over into every skill that touches an incident. **The clocks run from *noticing*, not
from confirming** — an investigation in progress does not pause them. And **applicability is
entity-specific**: a commercial bank, a Middle-Layer NBFC, a Payments Bank and a listed insurer owe
different filings to different recipients. Ask which entity, state the assumption if the user is
unsure, and route the determination to their compliance team.

## Framework mapping

**Permitted as evidence, never as a conclusion.** The `regmap` skill may map
observed risk vectors to control areas in NIST CSF 2.0, ISO/IEC 27001:2022 and regulatory
obligation areas, using [`../framework-map.md`](../framework-map.md) and the mapping tables in the
regional files. That is an **evidence-organizing**
activity and is allowed. What remains prohibited across every skill:

- calling any organization **compliant**, **non-compliant**, or **certified**, or saying a control
  is **met** or **satisfied**;
- ruling on whether a regime **applies** to an entity;
- inventing a control identifier or clause number that isn't in the mapping reference;
- presenting a mapping as an audit, an assessment of record, or legal advice.

Say what is **evidenced**, **partially evidenced**, or **not evidenced by this data** — and state
that framework references are indicative and must be confirmed by the user's compliance team.

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight.

<!-- provenance
mirrors: none (plugin house rules; the instruments are in india/, us/, eu/ and markets/)
verified: 2026-11-16
next-review: 2027-02-16
-->
