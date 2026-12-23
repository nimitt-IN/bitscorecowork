# RBI: the Cybersecurity, Technology: Risk, Resilience and Assurance Framework Directions, 2026

The **seven** parallel cyber Directions of 31 July 2026 (banks, NBFCs, AIFIs, CICs): which one binds, the six-hour DAKSH clock, and how external evidence maps to their chapters. Payment system operators are in [`rbi-pso.md`](rbi-pso.md); vendor oversight is in [`rbi-outsourcing.md`](rbi-outsourcing.md).

Part of the India library: [`index.md`](index.md) routes between the files, and the reading rules there
(a drafting aid, not legal advice; applicability is the entity's determination) apply to this file.

## The seven instruments and the incident clock

**Confidence: Primary.** All seven verified at the RBI source URLs on 13 August 2026 — the instrument,
its reference number, its notification Id, and the incident-reporting paragraph, each read directly
from the published text.

**Note the paragraph numbers differ between instruments.** They are not a common numbering: commercial
banks 182, SFBs and Payments Banks 181, UCBs 88. Quote the number from the entity's own instrument.

> **The single most important point in this file.** This is **not one instrument for
> commercial banks.** The RBI issued **seven parallel Directions on 31 July 2026, one per entity
> class**. A commercial bank, an SFB, a Payments Bank, a UCB, an AIFI, an NBFC and a CIC each file
> under **their own instrument**. Citing 410 at an NBFC is wrong.

| Entity class | Reference | RBI notification Id | Reporting paragraph |
| --- | --- | --- | --- |
| Commercial Banks | RBI/DoS/2026-27/**410** | 13643 | Ch. V, §Z.1, **para 182** |
| Small Finance Banks | RBI/DoS/2026-27/**419** | 13634 | **para 181** |
| Payments Banks | RBI/DoS/2026-27/**428** | 13625 | **para 181** |
| Urban Co-operative Banks | RBI/DoS/2026-27/**437** | 13616 | **para 88** |
| All India Financial Institutions | RBI/DoS/2026-27/**456** | 13597 | **para 177** |
| Non-Banking Financial Companies | RBI/DoS/2026-27/**461** | 13592 | Ch. IV **para 28** / Ch. V **para 141** |
| Credit Information Companies | RBI/DoS/2026-27/**470** | 13583 | **para 177** |

URL pattern: `https://rbi.org.in/scripts/NotificationUser.aspx?Mode=0&Id=<Id>`

**410, 419 and 428 now read "Updated as on October 01, 2026".** Re-read 16 November 2026: each carries
one substitution, w.e.f. 1 October 2026, consequent to that class's *Governance* Amendment Directions —
the board's annual review of policies (para 8 in 410). Nothing in the applicability or the reporting
paragraph moved; the other four instruments are unchanged.

**The clock — the same in every one of them.** Six hours from **detection**, on the **DAKSH** platform
(https://daksh.rbi.org.in), plus proactive notification to **CERT-In**. The RBI filing does not
discharge the CERT-In obligation. Verbatim from 410, para 182: *"The bank shall report cyber incidents
within six hours of detection on DAKSH platform."* From 461, para 141: *"The NBFC shall report cyber
incidents to RBI within six hours of detection on DAKSH platform."*

**Within 410 (commercial banks).** State Bank of India is covered. Foreign banks operating in India
through branch mode are covered, with modified "comply or explain" treatment on certain chapters.

**Read 410's own scope wording, not the usual gloss.** It covers *"banking companies (other than Small
Finance Banks, Payments Banks, and **Local Area Banks**)"*. The natural summary — "each excluded class
has its own Directions" — is true of SFBs and Payments Banks and **false of Local Area Banks**, which
have none in this family. **Urban Co-operative Banks are not in that carve-out at all**: they are
Primary Co-operative Banks rather than banking companies, so they were never inside 410's definition to
be excluded from it. They file under 437 because 437 is addressed to them, not because 410 sent them
there. The distinction matters when someone asks *why* an entity files where it does.

**Two entity classes with no instrument in this family.** **Regional Rural Banks** and **Local Area
Banks** have none — LABs got a separate *(Local Area Banks – Miscellaneous) Supervisory Directions,
2026* on the same day, which is a different instrument. Do not stretch 410 to cover either.

**NBFCs — read the chapter, not just the instrument.** 461 binds **all** NBFCs registered with RBI
(RBI Act 1934, Factoring Regulation Act 2011, NHB Act 1987), but its chapters are graded and **the
reporting obligation is not in all of them**:

| Chapter | Applies to | Six-hour DAKSH clause? |
| --- | --- | --- |
| Ch. III | Base Layer **below ₹500 crore**, and CICs | **No such clause** |
| Ch. IV | Base Layer **₹500 crore and above** | **Yes — para 28** |
| Ch. V | Top, Upper and Middle Layer, **excluding CICs** | **Yes — para 141** |

So "Base Layer NBFCs are outside it" is **wrong**. A small Base
Layer NBFC is inside the instrument but carries no DAKSH clause; **CERT-In's six hours still binds it.**
CICs are addressed by Ch. III here *and* have their own instrument at 470 — establish which governs
before drafting.

**A parallel family issued the same day.** *RBI (… – Digital Payment Security Controls) Directions,
2026* were issued on 31 July 2026 for the same entity classes. **Different instruments — never cite
them interchangeably with the cyber Directions.**

**Follow-up.** In 410, paragraph 181 requires the bank to analyse cyber incidents — "including through
forensic analysis, if necessary" — for severity, impact and root cause; 461 carries the equivalent
duty immediately before para 141. The Directions do not set a separate deadline for the root-cause
report; expect the supervisor to ask, and build the timeline from the start.

**Care point:** these Directions do **not** absorb outsourcing governance. Vendor oversight sits in a
separate 2025 family (**nine Directions, one per entity class**) which the 2026 cyber Directions
expressly preserve and carve around. Regional Rural Banks have none. If the incident originated at a
service provider, the applicable outsourcing instrument's notification and oversight terms are in play
alongside the cyber Directions' reporting paragraph: see [`rbi-outsourcing.md`](rbi-outsourcing.md).

---

## Mapping evidence to the commercial-bank Directions (410)

**Reserve Bank of India (Commercial Banks – Cybersecurity, Technology: Risk, Resilience and
Assurance Framework) Directions, 2026**

| | |
| --- | --- |
| **Reference** | RBI/DoS/2026-27/410 · DoS.CO.CSITEG.4/31.01.015/2026-27 |
| **Issued** | 31 July 2026, Department of Supervision |
| **In force** | Immediately upon issuance |
| **Source** | https://rbi.org.in/scripts/NotificationUser.aspx?Mode=0&Id=13643 |

**Who it covers.** Commercial banks under the Banking Regulation Act, 1949, **excluding** Small
Finance Banks, Payments Banks and Local Area Banks. Foreign banks operating in branch mode follow a
comply-or-explain approach on selected provisions. It **repeals** the previous cybersecurity and
IT-governance instructions for the banks it covers — so for a covered bank this is the current
instrument, and the older circulars are the wrong thing to cite.

**The other six.** 410 is one of the seven parallel Directions tabled above. Small Finance Banks and
Payments Banks are excluded from 410 because they have their own instrument, **not** because they are
outside the framework; Local Area Banks are excluded and have none in this family. For an NBFC, map evidence to the chapter of 461 that binds the entity (Ch. III, IV or V,
as above).

**Ask the user which RBI instrument applies to them; never decide it for them.** Applicability is a
determination for their compliance and legal team ([`../rules/regulatory-conduct.md`](../rules/regulatory-conduct.md)).

**What it does *not* replace: outsourcing.** Map vendor-oversight evidence to the outsourcing
instrument, not to Chapter IV, unless the arrangement genuinely sits outside it, and say which you
have assumed. The reasoning is in [`rbi-outsourcing.md`](rbi-outsourcing.md).

**Chapters** — cite at this level. Chapter I Preliminary · II Role of the Board · III Information
Technology Governance and Oversight · IV IT and Information Security Risk Management · V Baseline
Cybersecurity and Resilience Requirements · VI Cyber Security Operations Centre · VII Information
Systems Audit · VIII Repeal and Other Provisions.

> **Chapter-level only, for mapping.** Reference these Directions by chapter and obligation theme. The
> reporting paragraphs tabled above were read at source for the incident clock alone. Do **not**
> quote paragraph numbers into an audit file from this reference — read them off the published text
> at the source URL above and have the compliance team confirm them. A wrong paragraph number in a
> supervisory response costs more than an absent one.

### Risk vector → RBI 2026 obligation area

| Risk vector | RBI 2026 chapter | Obligation area it speaks to | What it cannot show |
| --- | --- | --- | --- |
| Critical Vulnerability Management | V | Vulnerability management and remediation within defined timeframes; secure configuration and patch management | The VA/PT programme itself — six-monthly VA and annual PT on critical systems, by independent trained assessors, is an internal record |
| TLS/SSL Certificates · TLS/SSL Configurations | V | Protection of data in transit | Data-at-rest and endpoint DLP, which are internal |
| Open Ports · DNSSEC (beta; does not affect the rating) | V | Secure configuration; network security of internet-facing infrastructure | Internal segmentation and the internal network entirely |
| SPF · DKIM · DMARC | V | Secure configuration of email; protection of customers and staff against spoofed mail and phishing | Inbound mail filtering, and whether phishing awareness reaches staff and customers |
| Web Application Security | V | Application security controls on customer-facing channels | Application source, SDLC and pre-release testing |
| Insecure Systems · Server Software · Desktop / Mobile Software | IV, V | Information asset inventory and criticality classification; software currency; unauthorised-software controls | Whether whitelisting or blocking of unauthorised installation is actually enforced |
| Botnet Infections · Malware Servers · Potentially Exploited · Spam Propagation · Unsolicited Communications | VI | Continuous surveillance; detection capability of the Cyber Security Operations Centre | The CSOC's own design, staffing, SIEM coverage and L1/L2/L3 escalation |
| Exposed Credentials (informational; does not affect the rating) | V | Multi-factor authentication and credential protection; customer and staff awareness | Whether MFA is enforced on privileged and critical systems — internal only |
| Security Incidents (public disclosure) | V | Cyber incident response and recovery; reporting of incidents | Whether an incident was reported to DAKSH within six hours of detection, or notified to CERT-In |
| Domain Squatting (Bitsight module; does not affect the rating) | V, VI | Brand-abuse and phishing monitoring; customer education on phishing | Take-down action actually taken |

### Portfolio and vendor activity → RBI 2026 obligation area

| Activity | RBI 2026 chapter | Obligation area it speaks to |
| --- | --- | --- |
| Continuous external monitoring of third parties | IV | Ongoing oversight of service providers, proportionate to materiality |
| Pre-contract vendor due diligence (`vendor-brief`) | IV | Vendor risk assessment commensurate with materiality |
| Retained, dated evidence packs for supervisory review | III, VII | IT governance oversight; risk-based Information Systems Audit |
| Board-level reporting of external posture (`boardpack`) | II, III | Board approval and oversight of IT, cybersecurity and resilience strategy |

**Care point.** These Directions are dense on things Bitsight cannot see — Board composition and the
IT Strategy Committee, the CISO's reporting line, CSOC staffing, DR drills and RTO/RPO, training,
IS Audit, DAKSH reporting. An RBI-scoped pack that does not say so plainly is misleading. Bitsight
evidences the **external surface** of Chapter V and the **detection outcomes** relevant to Chapter VI,
and it evidences third-party monitoring under Chapter IV as an activity in its own right. Nothing
more.

### Supplementary material that strengthens an RBI pack, by chapter

Everything outside that external surface rests on the entity's own records. When building an RBI
pack, **invite, never require**, the material below, in one message. Record what is supplied as its
own row (that it exists, its date, what it covers): do not assess it against the Directions. If the
user says "just the Bitsight data", build on that alone and let the "cannot evidence" section carry
the rest.

| Chapter | Material to invite |
| --- | --- |
| II | The board-approved IT, cybersecurity and continuity strategy; minutes; IT Strategy Committee composition |
| III | The IT governance framework; the standalone cybersecurity policy; IT Steering Committee terms of reference; the CISO's appointment and reporting line |
| IV | The IT and information-security risk register; the asset inventory with criticality |
| Outsourcing (the 2025 family, not the 2026 Directions: see [`rbi-outsourcing.md`](rbi-outsourcing.md)) | The outsourcing register; due-diligence files; audit rights; concentration analysis; exit plans |
| V | VA and PT reports; patch and configuration records; MFA coverage; DLP; anti-malware coverage; DR drill results |
| VI | CSOC scope and staffing; SIEM log coverage; sample investigations |
| Incident handling | The response policy; DAKSH and CERT-In submissions with timestamps; root-cause analyses |
| VII | The IS Audit charter, plan, latest report and open observations |
| Across chapters | Previous inspection findings; KPIs already reported to the board |

---

## RBI Master Direction on IT Governance, Risk, Controls and Assurance Practices, 2023 (largely superseded)

**Confidence: Secondary**, and **retained only as a historical pointer.** Do not draft against this
without first confirming it still governs the entity.

| | |
| --- | --- |
| **Reference** | RBI/DoS/2023-24/107 |
| **Issued** | 7 November 2023, in force from 1 April 2024 |
| **Source** | https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx |

**Why this section is short.** The seven 2026 Directions each carry a **Repeal and Other Provisions**
chapter and displace the earlier cyber and IT-governance instructions for the classes they cover.
Commercial banks, SFBs, Payments Banks, UCBs, AIFIs, **NBFCs** and CICs are all now addressed by their
own 2026 instrument. Route to the table of seven above first; come here only for an entity class demonstrably
outside that family, and confirm against the published Master Direction before filing.

**Care point: the most common error on this subject.** "RBI requires 2–6 hour reporting for
banks and NBFCs" is wrong twice over: it conflates instruments, and it quotes a window the 2026
family does not use. **Every one of the seven 2026 Directions sets six hours from detection, on
DAKSH.** What changes between entity classes is *which instrument* and, for NBFCs, *which chapter* —
not the clock. **Establish the entity type first**, and if the user is unsure, say which instrument
you have drafted against, label the assumption at the top of the draft, and route it to their
compliance team. Never rule on applicability yourself.

---

## RBI Guidance of December 2026 on AI and model risk: not Directions

Two RBI documents of December 2026 are cited as though they were rules. Neither is a Direction, and
bitscore.in keeps both out of its register of binding instruments for that reason. Carried here from
bitscore.in's `lib/regulations.ts`, which records them as read in full on 11 December 2026; they were
not re-read at the RBI for this file.

| Document | Reference | Issued | Standing |
| --- | --- | --- | --- |
| Guidance on Responsible Adoption of Artificial Intelligence (RAAI Guidance) in the Financial Sector, 2026 | RBI/2026-27/327 · CO.FD.PSD.No.S208/08-13-193/2026-2027 | 10 December 2026 | Calls itself "voluntary and non-prescriptive" (para 4). Paragraph 13 and the press release reserve formal regulation for later. Its glossary's "Entity" takes in fintechs, technology service providers and AI model developers, not only regulated entities |
| Guidance on Regulatory Principles for Model Risk Management, 2026 | DoR.ORG.REC.271/26-01-001/2026-27 | 3 December 2026 | Never calls itself voluntary: the press release says it "lays down broad regulatory expectations". Drafted in "should", states no commencement date, and yields to the RBI's Directions wherever the two differ (para 5). Paragraph 4 lists the eleven classes it applies to; payment system operators are not among them. Paragraphs 48 to 59 are the AI chapter, and paragraph 56(ii) names kill-switch arrangements |

Sources: https://rbi.org.in/scripts/NotificationUser.aspx?Id=13782&Mode=0 (RAAI) ·
https://rbi.org.in/scripts/Bs_viewcontent.aspx?Id=5240 (model risk).

**Care point:** do not write that the RBI "requires" anything on the strength of either document, and
do not map a rating or a finding to them as an obligation. If either is restated as Directions, it
becomes an instrument then.

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight. Regulatory references are
indicative, are not legal advice, and must be confirmed against the current published text by the
user's compliance and legal team.

<!-- provenance
mirrors: bitscore.in lib/incident-clocks.ts, lib/regulations.ts
verified: 2026-11-16
next-review: 2027-02-16
carried-from-site: RBI AI and model-risk Guidance, December 2026 (bitscore.in readOn 2026-12-11; not in its register)
partial-reread: 2026-12-23, the seven 2026 Directions at rbi.org.in: each cybersecurity reporting paragraph; 410, 419 and 428 still updated as on 1 October 2026; references and dates against the register
-->
