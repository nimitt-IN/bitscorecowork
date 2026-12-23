# IFSCA: mapping evidence for a GIFT City entity

Where a ratings pack maps unusually well. The instruments, clocks and exemptions are in [`ifsca.md`](ifsca.md); read that first.

Part of the India library: [`index.md`](index.md) routes between the files, and the reading rules there
(a drafting aid, not legal advice; applicability is the entity's determination) apply to this file.

**Guidelines on Cyber Security and Cyber Resilience for Regulated Entities in IFSCs** — the baseline,
and **one of six IFSCA cyber instruments**. Verified at source 7 September 2026.

| | |
| --- | --- |
| **Reference** | IFSCA-CSD0MSC/13/2025-DCS |
| **Issued** | 10 March 2025 · **in force 1 April 2025** |
| **Binds** | *"any entity which is licensed, recognised, registered or authorised by IFSCA"* |
| **Source** | https://ifsca.gov.in/Document/Legal/guidelines-on-cyber-security-and-cyber-resilience-for-regulated-entities-in-ifscs-1-10032025064412.pdf |

**Establish the licence before the sector.** An IFSC licence **displaces** the mainland regulator: a
GIFT City banking unit is not mapped to the RBI's 2026 Directions and a GIFT City fund does not take a
CSCRF category. Ask where the entity is licensed before asking what it does.

**Then ask whether it is an MII**, because a second regime sits on top of this one:

| Instrument | Reference | Issued | Adds |
| --- | --- | --- | --- |
| Amendment to the baseline Guidelines | IFSCA-CSD0MSC/1/2026-DCS | 10 Mar 2026 | Substitutes para 21 and inserts para 23 — **two exemption tiers**, not one list of four. See [`ifsca.md`](ifsca.md) |
| Guidelines for **MIIs** in IFSC | IFSCA-CSD/MSC/2/2026-DCS | 20 Apr 2026, **in force 1 Apr 2026** | A prescriptive regime for IFSC exchanges, clearing corporations and depositories, layered on the baseline |
| Advisory on **Frontier AI** Models | IFSCA-CSD/MSC/3/2026-DCS | 4 Jun 2026 | Seven of the eleven Annexure A items say *shall*, despite the "advisory" label |

A `regmap` pack for an IFSC MII maps to **both** the baseline's five components and the MII Guidelines'
seven functions — Govern, Identify, Protect, Detect, Respond, Recover, Resilience. Say which you have
used.

**Five key components**, and the pack should be organised on them: **I** Governance · **II** Cyber
security and cyber resilience framework · **III** Third party risk management · **IV** Communication &
awareness · **V** Audit.

**Why this instrument suits a ratings pack better than most.** Two provisions are unusually close to
what Bitsight actually observes:

- **Para 9(a) — asset inventory.** The IS Policy must maintain a detailed inventory of IT assets
  *"including system configurations, their interconnections with internal and external systems"*, risk
  assessed and classified by business criticality. The **externally** facing half of that is exactly
  what the attributed footprint evidences — see [`../attribution-patterns.md`](../attribution-patterns.md)
  and the `entity-scope` skill.
- **Para 11 — six-monthly third-party review, on an express cadence.** For third parties the RE depends
  on for core operations, or to whom it has granted access to critical systems, the RE must assess for
  vulnerabilities or compliance gaps *"through audit, review or feedback **every six months**"*. This is
  the clearest cadence obligation in any of the Indian instruments in this reference, and a dated
  portfolio pack maps onto it directly. **Para 13 keeps the ultimate responsibility with the RE**, so
  evidence of the review is evidence the RE performed it — not evidence the vendor is secure.

## Risk vector → IFSCA obligation area

| Risk vector | Component | Obligation area it speaks to | What it cannot show |
| --- | --- | --- | --- |
| Critical Vulnerability Management | II, §9(b) | Protection — security controls aligned with NIST / ISO 27000 to minimise likelihood and impact | The control selection process itself, and everything internal |
| TLS/SSL Certificates · TLS/SSL Configurations · Open Ports · DNSSEC (beta; does not affect the rating) | II, §9(b) | Protection of IT assets and data; secure configuration of internet-facing infrastructure | Internal segmentation, key management, data at rest |
| SPF · DKIM · DMARC | II, §9(b) | Protection — secure configuration of email against spoofing and phishing | Inbound mail filtering and awareness training |
| Insecure Systems · Server Software · Desktop / Mobile Software | II, §9(a) | Identification and classification of IT assets, and their configurations | Whether the inventory itself is complete — Bitsight sees what is externally observable, not what the RE has listed |
| Web Application Security | II, §9(b) | Protection of customer-facing channels | SDLC, source review, pre-release testing |
| Botnet Infections · Malware Servers · Potentially Exploited · Spam Propagation · Unsolicited Communications | II | Ability to anticipate, withstand, contain and recover from cyber-attacks — detection outcomes | The detection capability itself, and the incident-response process |
| Exposed Credentials (informational; does not affect the rating) | II, IV | Credential protection; employee awareness and reporting channels | Whether MFA is enforced, and whether training happened |
| Security Incidents (public disclosure) | II, and the para 19–20 clocks | Incident response and the reporting obligation | Whether the RE actually filed within six hours of detection |
| Domain Squatting (Bitsight module; does not affect the rating) | II, IV | Brand-abuse monitoring; customer and employee phishing awareness | Take-down action taken |

## Portfolio and vendor activity → IFSCA obligation area

| Activity | Component | Obligation area it speaks to |
| --- | --- | --- |
| Six-monthly assessment of third parties supporting core operations or holding critical-system access | III, **para 11** | The express six-month review cadence — a dated `watchtower` or `myportfolio` pack is direct evidence of the review having been carried out |
| Pre-contract vendor due diligence (`vendor-brief`) | III, paras 10 and 11 | Collaborative security approach; risk-based identification of dependent third parties |
| Board-level reporting of external posture (`boardpack`) | I | Oversight Body's governance of cyber risk |
| Retained, dated evidence for the annual audit | V | Independent assurance — the audit is **annual**, by a CERT-In empanelled auditor or one holding CISA, CISM, GSNA or CISSP, with the report to IFSCA **within 90 days of the financial-year end**. Brokers, bullion and clearing members and DPs who file a cyber audit report to an MII may submit that same report to IFSCA within 7 days of filing it |

**Care point.** Proportionality runs through the whole instrument — *"the scale and complexity of
operations, the nature of the activity … its interconnectedness … and the corresponding cyber risks"*.
A pack that presents these as a flat checklist misrepresents the Guidelines. Say what the observed
evidence shows and let the RE and its auditor set the depth. And note that Bitsight sees none of
components I, IV or V at all: governance, training and audit are entirely internal records.

## The MII layer, where it changes the mapping

For an IFSC stock exchange, clearing corporation or depository, the MII Guidelines of 20 April 2026 are
prescriptive where the baseline is principles-based, and three of their obligations change what a
ratings pack can honestly claim:

| Obligation (MII Guidelines) | What the pack can evidence | What it cannot |
| --- | --- | --- |
| Annual cyber security audit by a **CERT-In empanelled** IS auditor, to IFSCA within **120 days** of the financial-year end, with an **MD/CEO declaration** — one firm for at most three consecutive years, then a two-year cooling-off | Dated external evidence the auditor can take in evidence. Note the **120 days**, against the baseline's 90 — a pack built for a non-MII RE states the wrong deadline | The audit itself, the auditor's empanelment, and the declaration |
| **ISO 27001 within two years of issuance** — **20 April 2028**, measured from issue, not from the 1 April commencement | Nothing. Certification status is a fact about a certificate | Everything |
| **Annual Cryptographic Risk Assessment** with express **post-quantum** readiness | The TLS/SSL Configurations vector shows *deployed* protocol versions and cipher suites externally — the observable input to that assessment, and the only place in this map where Bitsight touches the PQC question at all | Key management, internal crypto inventory, and the assessment itself |
| **Bi-annual VAPT** for NCIIPC-designated systems | Nothing — VAPT is an internal record | Everything |

## The frontier-AI advisory, and the two items a ratings pack actually speaks to

The advisory of 4 June 2026 is drafted as an advisory and reads as an instrument: seven of its eleven
Annexure A items say *shall*. Two of those seven are unusually close to what Bitsight observes, and are
worth mapping rather than summarising:

| Annexure A item | Risk vector | What the evidence shows | What it cannot show |
| --- | --- | --- | --- |
| **§1** — presume newly disclosed critical vulnerabilities are exploitable **within hours**, and prepare for patch waves | Critical Vulnerability Management | Observed remediation latency against disclosed vulnerabilities, weighted by severity — the closest external proxy there is for whether an RE could survive a compressed window | Whether the RE has *planned* for a patch wave. The plan is internal |
| **§7** — require **critical service providers** to assess frontier-AI risk and furnish evidence of preparedness | Portfolio monitoring (`watchtower`, `myportfolio`, `vendor-brief`) | That the RE monitors those providers' external posture, dated. Evidence the RE performed oversight | Whether the provider actually assessed frontier-AI risk. That is a document the provider furnishes, not an observable |

The remaining five *shall* items — SBOM coverage, the API inventory with rate-limiting and whitelist,
frontier AI as a **board-level named risk scenario** (the Standing Committee on Technology at an MII),
monitoring tuned for attack sequences beyond human-operated timelines, and human oversight of
AI-generated remediation code — are **entirely internal**. A pack that gestures
at them is overclaiming. Name them as out of scope and say who holds the evidence.

**One thing worth telling a client**, because it is true and few know it: this is, as far as this
reference is aware, the first Indian financial-sector instrument to require frontier AI as a defined
scenario put before a board.

---

The two later circulars add no mapping tables of their own: the certification circular of 27 October
2026 (IFSCA-CSD/MSC/4/2026-DCS) is a people obligation, and the CERT-In advisories circular of
25 November 2026 (IFSCA-CSD/MSC/05/2026-DCS) is covered at the end of [`ifsca.md`](ifsca.md).

**Proportionality is worth saying in a pack.** The Guidelines are applied on a principle of
proportionality, so the same obligation binds two REs at different depths; say so rather than
presenting a flat checklist. Do not state the pre-2026 "four exemptions at para 21": it is wrong about
the count, the paragraph and the conditions.

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight. Regulatory references are
indicative, are not legal advice, and must be confirmed against the current published text by the
user's compliance and legal team.

<!-- provenance
mirrors: bitscore.in lib/regulations.ts
verified: 2026-11-16
next-review: 2027-02-16
partial-reread: 2026-12-23, instrument references against the register only
-->
