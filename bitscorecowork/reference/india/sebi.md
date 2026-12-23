# SEBI: the Cybersecurity and Cyber Resilience Framework (CSCRF) and the circulars beside it

SEBI-regulated entities: the three CSCRF filings, the FIRE-aligned portal, and the circulars that bind MIIs alone. Categories are in [`cscrf-categories.md`](cscrf-categories.md); the listed-entity obligations (LODR) are in [`listed-lodr.md`](listed-lodr.md).

Part of the India library: [`index.md`](index.md) routes between the files, and the reading rules there
(a drafting aid, not legal advice; applicability is the entity's determination) apply to this file.

## CSCRF: the incident clock

**Confidence: Primary.** Circular text read directly on 13 August 2026; clauses quoted below are
verbatim from the published PDF.

| | |
| --- | --- |
| **Instrument** | Cybersecurity and Cyber Resilience Framework (CSCRF) for SEBI Regulated Entities |
| **Reference** | SEBI/HO/ITD-1/ITD_CSC_EXT/P/CIR/2024/113 |
| **Issued** | 20 August 2024 |
| **Source** | https://www.sebi.gov.in/sebi_data/attachdocs/aug-2024/1724326790365.pdf |

**Who it binds.** SEBI-regulated entities across the board — AIFs, bankers to an issue and SCSBs,
clearing corporations, collective investment schemes, credit rating agencies, custodians, debenture
trustees, depositories and depository participants, DDPs, investment advisers and research analysts,
KYC registration agencies, merchant bankers, mutual funds and AMCs, portfolio managers, RTAs, stock
brokers, stock exchanges and venture capital funds. Obligations are graded by RE category (MIIs,
Qualified REs, Mid-size, Small-size, Self-certification).

**The category is not stable, and the thresholds have been replaced twice.** Do not determine one from
the August 2024 circular alone — the criteria were rewritten in April 2025 and again in August 2025,
and two entity types were re-categorised in both rounds. The current tables, the amendment circulars
and the April re-fixing rule are in [`cscrf-categories.md`](cscrf-categories.md). For incident
reporting the category matters less than it does for the control obligations — the six-hour clock below
is common to all REs — but a broker or DP owes an extra leg, so establish the registration type.

**The clock — and it is more than one filing.** Verbatim: *"Any cyber-attack, cyber security incident
and / or breach falling under CERT-In Cybersecurity directions shall be notified to SEBI and CERT-In
within 6 hours of noticing/ detecting such incidents or being brought to notice about such
incidents."*

| What | When | Where |
| --- | --- | --- |
| Initial notification | **6 hours** | `mkt_incidents@sebi.gov.in` **and** CERT-In |
| Necessary details | **24 hours** | SEBI Incident Reporting Portal — `https://siportal.sebi.gov.in` |
| **Stock brokers / depository participants** — additional leg | **6 hours** | Stock Exchanges / Depositories, *alongside* SEBI and CERT-In |
| **All other** cybersecurity incidents | **24 hours** | SEBI, CERT-In and NCIIPC as applicable |

Note the trigger wording: **"noticing/ detecting … or being brought to notice"** — the same
three-limbed trigger as CERT-In, not detection alone.

Classification thresholds for what must go in the six-hour bucket are in **Annexure-O** (Classification
and Handling of Cybersecurity Incidents), which lists severe-nature incidents (DoS/DDoS, intrusion,
ransomware and other contaminants) on public information infrastructure, **data breaches or data
leaks**, and large-scale or frequent intrusions.

**Non-reporting is itself actionable.** The circular states that where an RE does not report an
incident it was aware of, *"appropriate regulatory action may be taken"*.

**Care point:** CSCRF's six hours and CERT-In's six hours are two filings, not one. Neither discharges
the other — and the 24-hour portal submission is a third step, not a substitute for either.

### The FIRE realignment — 24 hours now *opens* the filing

**Confidence: Primary.** Circular `HO/(449)2026-ITD-5_DIV1/I/19448/2026`, **24 August 2026**, read from
the published PDF on 7 September 2026. Source:
https://www.sebi.gov.in/legal/circulars/aug-2026/alignment-of-sebi-s-cyber-incident-reporting-portal-with-fire-format_103915.html

**It moved no deadline, and that is the first thing to say** — para 2 restates the same six hours to
`mkt_incidents@sebi.gov.in` and the same twenty-four hours to the portal. Anyone who reads "new incident
reporting circular" as "new clock" is wrong; the table above is unchanged by it.

**What it did change is the shape of the filing.** The portal is now aligned to the Financial Stability
Board's **Format for Incident Reporting Exchange (FIRE)**, and para 4 is the operative sentence:

> *"The portal will facilitate reporting of incidents in stages to reflect incident life cycle from
> initial reporting to intermediate updates and final closure, while acknowledging that certain
> information may not be available at the time of initial reporting."*

So the twenty-four-hour submission **opens** a staged filing rather than closing one. An RE that files
once at hour twenty-three and stops has met the clock and missed the obligation: intermediate updates
and a final closure are part of the same duty. Two practical consequences for a draft:

- **Say what is unknown rather than waiting for it.** The circular expressly contemplates incomplete
  information at initial reporting, which removes the usual argument for filing late.
- **Put the closure step on the incident plan.** The file stays open on the portal until the RE closes
  it, which is a task nobody owns unless it is written down.

Portal: `https://siportal.sebi.gov.in`. Para 6 requires the circular to be read *with* CSCRF rather than
instead of it — it is a portal and format change, not a replacement framework.

### SEBI IT Resilience Index — not an incident clock, and it binds MIIs alone

**Confidence: Primary.** Circular `HO/47/18/11(1)2026-MRD-TPD1/I/19509/2026`, **24 August 2026**, read
from the published PDF on 7 September 2026.

Issued the same day as the FIRE circular, on the same subject area, to an **entirely different
population** — which is the trap. It creates no notification duty and belongs on no incident timeline.
It is here so that `incident-notify` does not cite it and `tabletop` does not inject it.

- **Binds stock exchanges, clearing corporations and depositories only**, and the addressee list carves
  out **AMC Repo Clearing Ltd by name**. No other SEBI-regulated entity owes anything under it.
- Nine parameters to 100: Availability 20 · Security 20 · Integrity 10 · Governance 10 · Reliability and
  Monitoring 10 · Business Continuity 10 · Modularity and Flexibility 10 · Scalability 5 · Others
  (incident handling etc.) 5.
- **Computation must be system-driven** — para 5.5 requires it to run automatically from IT systems
  "without manual intervention", so that it stays "non-discretionary and fool proof"; manual retrieval
  only after the exception is discussed with the MII's SCOT **in advance**. That makes it an engineering
  obligation rather than a reporting one.
- Half-yearly within 60 days of each half-year end, as a rolling comparison of two consecutive
  half-years with corrective actions, to the SCOT and the Governing Board.
- Dates: ISF finalises sub-parameters **30 Nov 2026** → SOP to SEBI **31 Jan 2027** → operationalised
  **28 Feb 2027** → first submission for the half-year ending **31 Mar 2027**.

**ITRI is not the CCI.** Same shape — weighted parameters totalling 100 — and nothing else. The CCI is a
maturity score under CSCRF Annexure-K for categorised REs generally
([`cscrf-categories.md`](cscrf-categories.md)); ITRI is resilience across nine parameters for MIIs alone.
An MII computes both, and conflating them in a pack misstates what either measures.

---

## For a mapping pack

SEBI runs two separate tracks, and a listed SEBI-regulated entity is in both: CSCRF here, and LODR in
[`listed-lodr.md`](listed-lodr.md). CSCRF is the cybersecurity and cyber-resilience framework for
regulated market entities, including third-party and vendor-risk provisions, **graded by RE
category**. The category decides which obligations bind, so it is the first thing to establish for a
CSCRF pack: see [`cscrf-categories.md`](cscrf-categories.md).

**Do not map a rating onto ITRI:** its Security parameter is a **20% weighting in an index the MII
computes from its own systems**, not something an external observer contributes to.

---

## Two circulars of December 2026 that bind MIIs alone

**Confidence: Primary.** Both read from SEBI's published PDFs on 20 December 2026 (bitscore.in's
register, which first carried them, read them on the dates shown). Both are addressed to all stock
exchanges, clearing corporations and depositories, and issued by the Market Regulation Department
under section 11(1) of the SEBI Act. Neither creates an incident-notification clock, so neither
belongs on an incident timeline.

| Circular | Reference | Issued | Read by bitscore.in | Source |
| --- | --- | --- | --- | --- |
| Technology Governance framework of Subsidiaries of Market Infrastructure Institutions (MIIs) | HO/47/17/12(39)2026-MRD-POD4/I/26896/2026 | 1 December 2026 | 2 December 2026 | https://www.sebi.gov.in/legal/circulars/dec-2026/technology-governance-framework-of-subsidiaries-of-market-infrastructure-institutions-miis-_99682.html |
| Additional measures to strengthen Business Continuity Plan (BCP) and Disaster Recovery (DR) of Market Infrastructure Institutions (MIIs) | HO/47/17/12(55)2026-MRD/POD4/I/27007/2026 | 3 December 2026 | 9 December 2026 | https://www.sebi.gov.in/legal/circulars/dec-2026/additional-measures-to-strengthen-business-continuity-plan-bcp-and-disaster-recovery-dr-of-market-infrastructure-institutions-miis-_83903.html |

**MII subsidiaries (1 December 2026).** Paragraph 6.2 applies the IT framework and CSCRF that bind the
parent MII to a subsidiary "in its entirety" on any one of three tests: the subsidiary does work in
the MII's own domain, handles data the MII is supposed to handle, or shares infrastructure with the
MII. "Subsidiary" takes its meaning from section 2(87) of the Companies Act, 2013. A clearing
corporation that is a stock exchange's subsidiary is an MII in its own right and stays under its own
framework (para 7). The exemption route in para 8 is open only to a subsidiary caught by the
shared-infrastructure test alone: the MII must have compensating controls, take the views of its
Standing Committee on Technology and its Board, and then apply to SEBI. MIIs amend bye-laws and
policies to implement it with effect from **1 April 2027**. It widens who CSCRF reaches without
amending CSCRF's text.

**MII BCP and DR (3 December 2026).** Operational resilience, not CSCRF: it amends neither the CSCRF
text nor the ITRI. Section B (paras 3 and 4) moves the DR drill to an intraday switch on a non-working
day: operations start at the primary site, are disrupted, move to the DR site and run there for at
least four hours, inside SEBI's RTO and RPO (para 3.3). Depositories are outside paras 3.1 to 3.5 until SEBI sets
their equivalent after consultation. Section C (para 5) asks for planned fault-tolerance tests,
monitored boundary conditions, wider stress testing, application-level error logs and checks that the
primary and DR configurations have not drifted apart. Section D (paras 6 and 7) has stock exchanges
build a framework to recover lost trade data from the clearing corporations. Sections B and D are due
by **1 March 2027**, Section C by **1 June 2027** (para 8).

## SEBI and AI: three amendment regulations, and an advisory

Carried from bitscore.in's `lib/regulations.ts` (verified there 16 November 2026); not re-read at SEBI
for this file. bitscore.in holds the three regulations outside its published register dataset by
choice, pending SEBI's final guidelines on AI/ML use, so the live register tools do not return them.

SEBI's AI accountability rule is **three parallel amendments notified the same day, not one**. All
three are dated 6 February 2025 and were published in the Gazette on **10 February 2025**, which is
when each came into force.

| Amendment | Reference | Inserts | Binds |
| --- | --- | --- | --- |
| SEBI (Intermediaries) (Amendment) Regulations, 2025 | SEBI/LAD-NRO/GN/2025/226 | Chapter IIIB and regulation 16C | Every person regulated by the Board, as defined in Explanation 1 to regulation 16A |
| Securities Contracts (Regulation) (Stock Exchanges and Clearing Corporations) (Amendment) Regulations, 2025 | SEBI/LAD-NRO/GN/2025/227 | Regulation 39B in Chapter VI | Recognised stock exchanges and recognised clearing corporations |
| SEBI (Depositories and Participants) (Amendment) Regulations, 2025 | SEBI/LAD-NRO/GN/2025/225 | Regulation 82AA in Chapter VII | Depositories: the depository itself, not its participants |

**The date trap.** The depositories amendment is widely reported as commencing 1 April 2025. Its own
regulation 2 carries a proviso putting the amendment in regulation 3(IV), which is the AI clause, into
force on gazette publication instead. So the AI provision commenced on 10 February 2025 with the other
two; 1 April 2025 is true of the fee clauses the same notification carries.

**Not instruments.** SEBI's consultation paper of 20 June 2025 on responsible AI/ML usage is a draft,
and the "kill switch" requirement reported from it has not been imposed. SEBI's *Advisory on Emerging
Advanced Artificial Intelligence (AI) Tools for Vulnerability Detection* (HO/13/19/12(1)2026-ITD-1_CIMGI/10873/2026,
5 May 2026; reference and date read by bitscore.in from SEBI's page on 3 November 2026) amends nothing
in CSCRF: treat it as an indication of supervisory attention, not as an obligation.

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight. Regulatory references are
indicative, are not legal advice, and must be confirmed against the current published text by the
user's compliance and legal team.

<!-- provenance
mirrors: bitscore.in lib/incident-clocks.ts, lib/regulations.ts
verified: 2026-11-16
next-review: 2027-02-16
partial-reread: 2026-12-20, the two SEBI MII circulars of December 2026 read at SEBI (bitscore.in verifiedOn 2026-12-02 and 2026-12-09)
carried-from-site: sebi-ai-intermediaries-2025, sebi-ai-secc-2025, sebi-ai-depositories-2025 (bitscore.in verifiedOn 2026-11-16)
partial-reread: 2026-12-23, references and reporting clocks against the register; SEBI circular listing read, no CSCRF amendment found
-->
