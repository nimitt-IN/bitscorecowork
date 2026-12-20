# PFRDA: NPS intermediaries

Central Recordkeeping Agencies, pension funds, Points of Presence, the trustee bank, the custodian and non-individual retirement advisers: six hours to CERT-In **and** PFRDA.

Part of the India library: [`index.md`](index.md) routes between the files, and the reading rules there
(a drafting aid, not legal advice; applicability is the entity's determination) apply to this file.

**Confidence: Primary.** Both instruments read from PFRDA's own PDFs on 4 November 2026. Every clause
below is quoted verbatim.

| | |
| --- | --- |
| **Instrument** | Information and Cyber Security Policy Guidelines – 2024 for Intermediaries/Regulated Entities |
| **Reference** | PFRDA/2024/14/ICS/01, dated 1 August 2024 |
| **Binds** | Every regulated entity and intermediary under the PFRDA Act, 2013, in two categories (para 2.2) |
| **Source** | https://www.pfrda.org.in/documents/33652/198544/18+PFRDA202414ICS01.pdf |
| **Companion** | Guidelines on Classification of Cybersecurity Incidents, PFRDA/2025/05/ICS/01, 4 September 2025 — https://www.pfrda.org.in/documents/33652/311487/Cybersecurity+Circular+-+04092025.pdf |

**The reference-number trap.** The PDF on pfrda.org.in is the Guidelines themselves and prints no
reference of its own. The reference and date come from PFRDA's 2025 circular, which opens *"with
reference to the circular no PFRDA/24/14/ICS/01 dated 01.08.2024"*, and from the PDF's filename
(`PFRDA202414ICS01`). Treat `PFRDA/24/14/` and `PFRDA/2024/14/` as the same instrument.

**The category decides everything after the first six hours.**
- **Category I** — Central Recordkeeping Agencies and pension funds, including pension funds also
  registered as Points of Presence. The whole Guidelines apply.
- **Category II** — Points of Presence (including APY service providers), the trustee bank, the
  custodian and retirement advisers other than individuals. Deemed compliant where a principal
  regulator's equivalent covers them (RBI, SEBI, IRDAI, NHB) and they certify compliance with it —
  *"provided they also comply with Sec 4.5 of these Guidelines"*, the reporting section.

**The clocks — section 4.5.**

| Step | Clock | Starts from | Goes to | Who owes it |
| --- | --- | --- | --- | --- |
| Report the incident | **6 hours** | Noticing, or being brought to notice | CERT-In **and** PFRDA — to PFRDA through the compliance officer, to the supervisory department dealing with the RE | Both categories |
| Specific report on incidents that, in the RE's opinion, affect subscribers and other stakeholders | **48 hours** | **Occurrence** of the incident | PFRDA | Category I |
| Every incident reported to CERT-In, with the remedial actions taken | **Quarterly** | — | PFRDA | Category I |
| Annual compliance report, with the Board-approved policy | **30 days** after the financial year closes | — | PFRDA | Both; Category II's carries the compliance officer's certification that the principal regulator was notified of incidents |

Verbatim: *"shall mandatorily report cyber incidents as mentioned below to CERT-In and PFRDA within 6
hours of noticing such incidents or being brought to notice about such incidents"*, and the Category I
report *"shall be made to PFRDA within 48 hours of occurrence of any such incident"*.

**Three things to get right.**
1. **A bank acting as a Point of Presence adds PFRDA; it does not swap.** Category II's deeming is
   conditional on section 4.5, so a commercial bank that is also an NPS PoP files with PFRDA within six
   hours as well as with the RBI on DAKSH and with CERT-In. PFRDA is not displaced by the principal
   regulator — the opposite of IFSCA, which displaces the mainland one.
2. **The 48-hour clock runs from occurrence, not noticing.** Part of it can be spent before anyone
   finds the incident. Whether the report is owed turns on the RE's own view of subscriber impact; once
   it is owed, the clock does not wait for that view. Write "within 48 hours", never "two days".
3. **An outage is High or Critical by rule.** The 2025 circular is mostly advisory — REs *"may"*
   classify incidents as Critical, High, Medium or Low — but one line is drafted as an obligation:
   *"Any cyber incident that results in disruption, stoppage or variance in the normal functions/
   operations of systems of the entity thereby impacting normal/ regular service delivery and
   functioning of the entity, must be classified as High or Critical incident."*

## For a mapping pack

**Category I** (CRAs and pension funds) takes the whole instrument. **Category II** (Points of Presence,
the trustee bank, the custodian, non-individual retirement advisers) may rely on its principal
regulator's equivalent, but only if it still meets section 4.5, the reporting section. So a bank that
is also a PoP is mapped to the RBI for its controls and to PFRDA for its incident reporting.

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight. Regulatory references are
indicative, are not legal advice, and must be confirmed against the current published text by the
user's compliance and legal team.

<!-- provenance
mirrors: bitscore.in lib/incident-clocks.ts, lib/regulations.ts
verified: 2026-11-16
next-review: 2027-02-16
-->
