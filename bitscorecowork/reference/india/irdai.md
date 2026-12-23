# IRDAI: Information and Cyber Security Guidelines, 2026

Insurers and insurance intermediaries: one six-hour step to CERT-In, copied to IRDAI. The 2026 Guidelines replaced the 2023 ones.

Part of the India library: [`index.md`](index.md) routes between the files, and the reading rules there
(a drafting aid, not legal advice; applicability is the entity's determination) apply to this file.

**Confidence: Primary.** The circular and the Guidelines themselves (Annexure B) were read directly on
13 August 2026; the clause below is quoted verbatim.

| | |
| --- | --- |
| **Instrument** | IRDAI Information and Cyber Security Guidelines, **2026** (Version 2.0) |
| **Reference** | IRDAI/GA&HR/CIR/MISC/51/4/2026 |
| **Issued** | 6 April 2026, signed by the Executive Director (GA & HR) |
| **Replaces** | IRDAI Information and Cyber Security Guidelines, **2023** (IRDAI/GA&HR/GDL/MISC/88/04/2023, dated 24 April 2023) |
| **Compliance** | *"…shall strictly adhere to the said guidelines and ensure compliance from the current financial year."* |
| **Source** | Circular and Annexure A/B: https://irdai.gov.in/en/document-detail?documentId=9189223 — the Guidelines are inside the **Annexure B ZIP** |

> **Trap — the superseded document page is still live.** IRDAI's document page
> `document-detail?documentId=3314780` **still serves the 2023 Guidelines PDF** (confirmed
> 13 August 2026). It does not carry a superseded notice. Landing on it and drafting from it is the
> obvious failure mode here. Check the year on the PDF you actually opened.
>
> A further practical note: the circular PDF is a **scanned image with no extractable text**, and the
> Guidelines are distributed inside a ZIP. Read the circular visually; the Guidelines PDF inside the
> ZIP does extract normally.

**Who it binds.** Named in the circular: all Insurers **including Foreign Reinsurance Branches**, and
Insurance Intermediaries covering **Brokers, Corporate Agents, Web Aggregators, TPAs, IMFs, Insurance
Repositories, ISNP, Corporate Surveyors, MISPs and CSCs**, plus the **Insurance Information Bureau of
India (IIB)**. Broader than the "insurers and intermediaries" shorthand usually used.

**The clock — one step, not two.** Guidelines §3.6 (*Notification to regulatory authorities*), verbatim:
*"Organization shall mandatorily report cyber incidents to Cert-In within 6 hours of noticing or being
brought to notice about such incidents with a copy to IRDAI and other concerned regulators /
authorities."* Methods and formats are those published on the CERT-In website.

> **No 24-hour step.** IRDAI is often described as
> *"6 hours, then details to the Authority within 24 hours"*. **That second step is from the 2023
> Guidelines and does not appear in the 2026 text** — a full-text search of the 2026 Guidelines returns
> no 24-hour incident-reporting obligation. Do not put a 24-hour IRDAI deadline in an escalation
> matrix. If a client's own internal standard keeps one, that is their policy, not the Guidelines.

Note the trigger: **"noticing or being brought to notice"** — matching CERT-In, not "detection".

**Standing obligations.** ICT infrastructure logs maintained for a **rolling 180 days and within
Indian jurisdiction**, per CERT-In's directions, and made available to Law Enforcement Agencies,
IRDAI, CERT-In and **CSIRT-Fin** on demand. The Guidelines also name CSIRT-Fin and Cyber Swachhta
Kendra among the external parties an incident-notification process must identify.

## For a mapping pack

The 2026 Guidelines cover outsourcing risk as well as information and cyber security. Vendor-oversight
evidence for an insurer is mapped to them, thematically (see [`../framework-map.md`](../framework-map.md)).

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight. Regulatory references are
indicative, are not legal advice, and must be confirmed against the current published text by the
user's compliance and legal team.

<!-- provenance
mirrors: bitscore.in lib/incident-clocks.ts, lib/regulations.ts
verified: 2026-11-16
next-review: 2027-02-16
partial-reread: 2026-12-23, reference, date and six-hour step against the register; no newer cyber circular in IRDAI's circular listing
-->
