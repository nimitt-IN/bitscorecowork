# IFSCA: GIFT City IFSC entities

Entities licensed by IFSCA file with the Authority, **not** with the RBI, SEBI or IRDAI. Six instruments, a four-step clock, two exemption tiers and an MII layer. Mapping tables are in [`ifsca-mapping.md`](ifsca-mapping.md).

Part of the India library: [`index.md`](index.md) routes between the files, and the reading rules there
(a drafting aid, not legal advice; applicability is the entity's determination) apply to this file.

**Confidence: Primary.** All six instruments read directly from the published PDFs: the 2025
Guidelines on 18 August 2026, the three 2026 instruments of March to June on **7 September 2026**, the
certification circular of 27 October 2026 on **4 November 2026**, and the CERT-In advisories circular of
25 November 2026 on **20 December 2026**. Every clause quoted below is verbatim.

## IFSCA is six instruments, and which ones you read depends on the entity

| # | Instrument | Reference | Issued | Who reads it |
| --- | --- | --- | --- | --- |
| 1 | Guidelines on Cyber Security and Cyber Resilience for Regulated Entities in IFSCs | IFSCA-CSD0MSC/13/2025-DCS | 10 Mar 2025, in force **1 Apr 2025** | **Every** IFSC RE — the baseline |
| 2 | Amendment to those Guidelines | IFSCA-CSD0MSC/1/2026-DCS | 10 Mar 2026, immediate effect | Every IFSC RE — it **substitutes** para 21 and **inserts** para 23 |
| 3 | Guidelines on Cyber Security and Cyber Resilience for **MIIs** in IFSC | IFSCA-CSD/MSC/2/2026-DCS | 20 Apr 2026, in force **1 Apr 2026** | IFSC stock exchanges incl. the bullion exchange, clearing corporations, depositories — **on top of** #1 |
| 4 | Advisory on Heightened Cyber Security Risks arising from Frontier AI Models | IFSCA-CSD/MSC/3/2026-DCS | 4 Jun 2026, immediate effect | Every IFSC RE — it "does not dilute any obligation" under #1–#3 |
| 5 | Certification on Cyber Security and Cyber Resilience for Designated Officers and other specified employees of REs in the IFSCs | IFSCA-CSD/MSC/4/2026-DCS | 27 Oct 2026, immediate effect | **Every** IFSC RE, **exempt or not** — named roles must certify |
| 6 | Adherence to advisories and vulnerability notes issued by the Indian Computer Emergency Response Team (CERT-In) | IFSCA-CSD/MSC/05/2026-DCS | 25 Nov 2026, in force on issue; the tracking mechanism due within thirty days (**25 Dec 2026**) | **Every** IFSC RE, MIIs included |

**Retrieval note, because it defeats the obvious approach.** The 2026 documents are not at the
`/Document/Legal/*.pdf` path the 2025 Guidelines use and cannot be reached by guessing a URL. Find them
through **Legal › Circular** on ifsca.gov.in — a client-rendered table behind a POST search, so `curl`
on the listing page returns a shell. The document links themselves are
`/CommonDirect/DownloadFile?id=…&fileName=…`, which **does** serve the PDF to `curl` once a session
cookie has been picked up from the listing page; the sibling `/CommonDirect/GetFileView?…` link is a
viewer route and returns the site shell instead.

**The reference-number trap.** Each instrument prints its own form — `CSD0MSC/1/` on the March
amendment, `CSD/MSC/2/` on the April MII Guidelines. The June advisory then cites the March one back as
`IFSCA-CSD/MSC/1/2026-DCS`, with a slash, so IFSCA's own later document disagrees with the earlier one's
header. Record what the instrument prints on itself, and treat `CSD0MSC` and `CSD/MSC` as
interchangeable when matching.

## The baseline — Guidelines, 10 March 2025

| | |
| --- | --- |
| **Instrument** | Guidelines on Cyber Security and Cyber Resilience for Regulated Entities in IFSCs |
| **Reference** | IFSCA-CSD0MSC/13/2025-DCS |
| **Issued** | 10 March 2025, signed by the General Manager & Chief Information Security Officer |
| **In force** | **1 April 2025** |
| **Statutory basis** | Sections 12 and 13, International Financial Services Centres Authority Act, 2019 |
| **Source** | https://ifsca.gov.in/Document/Legal/guidelines-on-cyber-security-and-cyber-resilience-for-regulated-entities-in-ifscs-1-10032025064412.pdf |

> ### ⚠️ An IFSC licence displaces the mainland regulator
>
> This is the fact the whole section turns on, and it is the one most likely to be missed, because
> nothing about a GIFT City entity's *business* announces it. A banking unit in the IFSC is a bank. It
> is not an RBI-regulated bank for this purpose: it is **licensed, recognised, registered or authorised
> by IFSCA**, and it files here. A GIFT City fund does not take a CSCRF category. A GIFT City insurance
> entity is not on the IRDAI clock.
>
> So the entity question in `incident-notify` is not "bank, NBFC, intermediary or insurer" — it is
> **"where is it licensed?"** first, and the sectoral question second. Getting this wrong produces a
> DAKSH filing under an instrument that does not bind the entity, while the six-hour clock that does
> bind it runs out. **CERT-In still binds it**, as it binds nearly everyone.

**Who it binds.** *"REs shall include any entity which is licensed, recognised, registered or authorised
by IFSCA."* Deliberately wide, and it reaches entity types with no mainland analogue at all. The
Guidelines are applied on a **principle of proportionality**, taking into account the scale and
complexity of operations, the nature of the activity, interconnectedness with the financial ecosystem,
and the corresponding cyber risks — so two REs of different size owe the same obligations at different
depths. Proportionality is not an exemption; the express exemptions — two tiers since March 2026 — are
below.

**The clock — four steps, and the tail is unique among the Indian instruments.**

| Step | Deadline | From | Goes to |
| --- | --- | --- | --- |
| Report the particulars of the incident | **6 hours** | **Detection** | `cyber-incidents@ifsca.gov.in`, **copied to the CISO, IFSCA** |
| Interim report | **3 days** | Detection | IFSCA |
| **Mitigation measures taken** | **7 days** | Detection | Internal, evidenced to IFSCA |
| Detailed root cause analysis report | **30 days** | Detection | IFSCA |

Para 19, verbatim: *"In case of occurrence of any cyber incident, the REs are required to report the
particulars of the incident to the Authority on cyber-incidents@ifsca.gov.in with a copy to CISO,
IFSCA, not later than six (6) hours from the detection of the incident."*

Para 20, verbatim: *"Additionally, the REs shall submit the interim report within 3 days followed by a
detailed root cause analysis report within 30 days. The REs shall take mitigation measures for the same
within 7 days."*

**Two things about this clock that are true of no other Indian instrument here.**

1. **It runs from *detection*, not from noticing.** CERT-In, CSCRF and IRDAI all run from "noticing *or
   being brought to notice*". IFSCA does not use that formula. Where both bind — and CERT-In always
   does — a vendor's phone call can start the CERT-In clock before the entity has detected anything,
   so the two are not necessarily running from the same moment. Record both.
2. **Seven days is a deadline on the fix, not on a filing.** No other Indian cyber instrument puts a
   clock on the remediation itself. It changes what the first week looks like: the technical work is
   on a regulatory deadline, not merely on an internal one, and the thirty-day RCA means the incident
   file stays open a month after the notifications stop. Build the timeline for a month, not a day.

## The exemptions — two tiers since 10 March 2026, not one list of four

**This is the position most likely to be got wrong, because the pre-amendment version is the one in
circulation.** The March 2026 amendment (IFSCA-CSD0MSC/1/2026-DCS) **substituted** para 21 and
**inserted** a new para 23. Foreign universities *moved between tiers*; Credit Rating Agencies and
newly incorporated standalone REs became exempt for the first time. The tiers are **not**
interchangeable, because their conditions differ in a way that matters: a para 23 RE exists precisely
because it has **no parent**, so telling one to adopt "the parent's framework and CISO" asks for
something it cannot do by definition.

| | **Para 21 — leans on a parent** | **Para 23 — has no parent** |
| --- | --- | --- |
| Who | a. branch of a regulated Indian or foreign entity · b. RE serving its group entities only, e.g. a GIC · c. RE with fewer than 10 employees | a. foreign university set up in the IFSC · b. newly incorporated standalone RE in the IFSC with no parent organisation · c. **Credit Rating Agency** |
| Conditions during the exempted period | adopt the parent's (or its holding company's) cyber security framework and IS Policy · the **parent's CISO acts as Designated Officer** · that parent is **regulated by a regulator/Government Body** in its home jurisdiction | certify that the RE "has implemented adequate cybersecurity measures **proportionate to its risk exposure**" |
| Annual certification | Designated Officer certifies within **90 days of each financial-year end** | Designated Officer certifies within **90 days of each financial-year end** |
| Annual cyber security audit report to IFSCA | **Yes — new in the 2026 amendment** | No |

**Two changes inside para 22 that a reader of the 2025 text will state wrongly.** The substituted
condition says the parent must be regulated by *"a regulator/ Government Body in its home
jurisdiction"* — **not** a *financial-sector* regulator, as the 2025 text had it. And the 2025
requirement that the parent's framework **include the IFSC RE within its scope** is simply gone. Both
widen the exemption; neither is a paraphrase difference.

**The annual audit report is a live obligation, not a formality.** Para 22(e) — *"The RE shall submit
the annual cyber security audit report to IFSCA"* — is new. An RE that read the 2025 text, concluded it
was exempt and has filed nothing since is behind on it.

**The exemptions expire.** Both tiers run *"for a period of three (3) years from the date of its
issuance"*. In para 21 that plainly means the 2025 Circular, so **10 March 2028**. Para 23 was inserted
by the 2026 amendment and uses the same words, so it *could* be read as running to 10 March 2029; the
natural reading is that "this Circular" is the 2025 one throughout. **The ambiguity is IFSCA's.** State
10 March 2028 and say the para 23 reading is unsettled — an RE relying on a para 23 exemption in 2028
should ask the Authority rather than take either date from us.

**And CERT-In binds an exempt RE anyway.** Para 21 exempts the RE from *these Guidelines*. It has no
effect on the CERT-In Directions, which reach body corporates generally. An exempt GIFT City RE that
suffers a reportable incident still owes CERT-In six hours from noticing.

**Care point:** do not rule on whether an entity is inside an exemption, and in particular do not read
"branch" or "group entities only" loosely — both are drafted narrowly and both are conditional on the
tests above. Put paras 21, 22 and 23 in front of the entity's compliance team and let them determine it
([`../rules/regulatory-conduct.md`](../rules/regulatory-conduct.md)).

---

## The MII layer — Guidelines of 20 April 2026, and the clock is *not* the baseline's

**Confidence: Primary.** IFSCA-CSD/MSC/2/2026-DCS read from the published PDF on 7 September 2026.

**Who reads it.** IFSC stock exchanges **including the bullion exchange**, clearing corporations and
depositories. It sits **on top of** the 2025 baseline rather than replacing it — para 1 recites the
baseline and para 2 says a "more robust, granular and prescriptive" framework is warranted for
institutions that are "systemically critical". So an IFSC MII is reading two instruments, not one.

**The date is the trap.** Para 6: *"These Guidelines shall come into effect from April 01, 2026"* — but
they were **issued on 20 April 2026**, twenty days later. Any account that treats the issue date as the
commencement date is wrong by three weeks in the wrong direction.

**The clock — same four steps, wider trigger, two recipients.**

| Step | Deadline | From | Goes to |
| --- | --- | --- | --- |
| Notify the incident (para 104) | **6 hours** | Noticing / detecting, **or being brought to notice** | **IFSCA and CERT-In**, IFSCA via `cyber-incidents@ifsca.gov.in` |
| Interim report (para 105) | **3 days** | Detection | IFSCA |
| Mitigation measures (para 105) | **7 days** | Detection | Internal, evidenced to IFSCA |
| Root cause analysis (para 105) | **30 days** | Detection | IFSCA |
| **Protected Systems** (para 106) | per NCIIPC | — | **NCIIPC as well**, making three recipients |
| **Quarterly incident report** (para 107) | **15 days** from each quarter end (Jun · Sep · Dec · Mar) | Cadence, not an incident | IFSCA |

Para 104, verbatim: *"Any cyber-attack, cyber security incident, and/ or breach shall be notified to
IFSCA and CERT-In within 6 hours of noticing/ detecting such incidents or being brought to notice about
such incidents."*

**Compare that with the baseline and the difference is operational, not cosmetic.** The baseline runs
from **detection** to **IFSCA alone**; the MII Guidelines add the **brought-to-notice** limb — the same
one CERT-In uses — and name CERT-In in the same breath. For an MII a vendor's phone call starts the
six-hour clock. Do not carry the baseline's narrower trigger onto an MII draft.

**Para 107 is the one nobody puts in an incident plan.** A quarterly report on incidents, breaches and
the mitigations taken, to IFSCA within 15 days of each quarter end — a cadence obligation that outlives
the incident, and the IFSC counterpart of SEBI LODR Reg. 27(2)(ba).

**Beyond the clocks**, and worth knowing because it changes what a pack should claim: annual audit by a
**CERT-In empanelled** IS auditor, report to IFSCA within **120 days** of the financial-year end — note
that this is 120, against the baseline's 90 — with an **MD/CEO declaration** alongside it; a maximum of
three consecutive years per audit firm and a two-year cooling-off; **ISO 27001 within two years of
issuance**, so **20 April 2028**, not two years from the 1 April commencement; **bi-annual VAPT** for
NCIIPC-designated systems; and an **annual Cryptographic Risk Assessment** with express **post-quantum**
readiness, which no other instrument in this library asks for.

---

## The frontier-AI advisory — 4 June 2026, and the label understates it

**Confidence: Primary.** IFSCA-CSD/MSC/3/2026-DCS read from the published PDF on 7 September 2026.

It creates **no notification clock**, so it belongs in no incident timeline — it is here because it
changes what "prepared" means for every IFSC RE, and because the covering page misleads. The circular
says REs are *"encouraged to comply"* with Annexure A and *"shall come into force with immediate
effect"*, and it states expressly that it *"does not dilute any obligation"* under the Guidelines it
sits alongside.

**Read the annexure, not the covering page.** Of its eleven items, **seven are drafted with *shall*** (two more wrap a *shall* inside an encouragement):
presume newly disclosed critical vulnerabilities are exploitable **within hours**; carry frontier AI as
a **defined scenario** in the cyber risk assessment, reviewed periodically and placed **before the
Board — before the Standing Committee on Technology at an MII**; maintain an **SBOM** covering
open-source components; hold a **comprehensive API inventory** with rate-limiting, throttling and a
whitelist of authorised entities; require **critical service providers** to assess frontier-AI risk and
furnish evidence of preparedness; and tune monitoring for **"attack sequences that exceed plausible
human-operated timelines"**. Where AI is used for vulnerability identification or remediation,
AI-generated code **shall** get human oversight and security testing before production.

Phishing-resistant MFA, prioritised patching and minutes-not-hours credential response are the
*encouraged* half. An RE reading only the covering paragraph takes the whole annexure as optional and is
wrong about two-thirds of it.

**Why `incident-notify` cares.** Item 1 compresses the assumed exploit window to hours, which is a
statement about how fast a patch wave becomes an incident. Item 7 puts an evidence duty on **critical
service providers** — the third-party direction in [`incident-working-order.md`](incident-working-order.md).

---

## The certification circular — 27 October 2026, and the exemptions do not reach it

**Confidence: Primary.** IFSCA-CSD/MSC/4/2026-DCS read from the published PDF on 4 November 2026.
Source: https://ifsca.gov.in/CommonDirect/ViewFile?id=850da50e42b9c192894a42a7d2a1cd1d&fileName=Circular_DCS_Mandating_IFSCA_NISM_Cyber_Security_Certification_F_20261027_0536.pdf

It sets **no notification clock**, so it belongs in no incident timeline. It is here because it is a
people obligation on every IFSC RE, and a post-incident review will ask whether the people named in it
held the certificate.

- The **Designated Officer** (para 6 of the baseline Guidelines) — at an MII, the **CISO** appointed
  under para 7 of Annexure A to the MII Guidelines — must hold **both** NISM-IFSCA-02A (Basic) and
  NISM-IFSCA-02B (Advanced).
- The **Compliance Officer**, and employees *"responsible for IT operations or information security, or
  having privileged access to the critical systems"*, must hold the Basic.
- **Six months** from the examination going live — Basic on **18 November 2026**, Advanced on
  **30 December 2026** — or from appointment to the role, whichever is later, and held *"at all times"*
  while in the role (para 8). For people already in post that is **18 May 2027** and **30 June 2027**:
  derived from the circular, not printed in it.
- The RE keeps records of the certificates and produces them to IFSCA when asked (para 9).
- Addressed to *"All Regulated Entities in the International Financial Services Centres"*, with no
  carve-out, under sections 12 and 13 of the IFSCA Act and with immediate effect. **An RE exempt under
  para 21 or para 23 still has a Designated Officer, and that officer must certify.** Do not extend the
  exemptions to this circular.

---

## The CERT-In advisories circular: 25 November 2026, and no clock

**Confidence: Primary.** IFSCA-CSD/MSC/05/2026-DCS read from the published PDF on 20 December 2026
(bitscore.in's register, which first carried it, read it on 2 December 2026). Signed by the Chief
General Manager & CISO, Division of Cyber Security. Source:
https://ifsca.gov.in/CommonDirect/DownloadFile?id=fc2cfb582037f82d92801abc770f5f9e&fileName=Adherence_to_advisories_and_vulnerability_notes_issued_by_the_Indian_Computer_Emergency_Response_Team__CERT_In__20261125_0641.pdf

It sets **no notification clock**, so it belongs in no incident timeline. It turns CERT-In's
advisories and vulnerability notes into something an IFSC entity must act on, not merely read.

- **Who.** Every RE, MIIs included (para 4), across all its IT systems, applications, network
  infrastructure and services, expressly including those hosted, operated or managed for it by a
  parent, a group entity or a third-party service provider.
- **Five duties.** (a) a mechanism to receive, monitor and track the advisories; (b) an assessment of
  each for applicability without undue delay; (c) the recommended countermeasures within the RE's own
  patch-management timelines, with critical and high severity, actively exploited and internet-facing
  vulnerabilities first; (d) where a fix misses those timelines, documented reasons, risks,
  compensating controls and an expected date, approved by the Designated Officer (at an MII, the
  CISO); and (e) verifiable records of every assessment, available to IFSCA and to the cyber security
  auditor.
- **Dates.** Duties (b) to (e) reach only advisories issued on or after the circular's date (para 5);
  the mechanism in (a) is due within thirty days (para 9), so **25 December 2026**; the rest is in
  force on issue.
- **Group arrangements** may be relied on if they cover the IFSC systems and the records sit with the
  RE (para 6).
- **Audit.** Compliance is covered in the annual cyber security audit (para 8), except for REs exempt
  from that audit under para 23 of the 2025 Guidelines. The circular itself still binds them.
- **CERT-In still applies independently.** Paragraph 7 restates that the CERT-In Directions of 2022
  (No. 20(3)/2022-CERT-In) apply on their own terms: six-hour reporting and 180 days of logs. Logs
  kept for the RE by a parent, group entity or third-party provider must also be maintained, and be
  producible to CERT-In, in accordance with those Directions.
- Issued under sections 12 and 13 of the IFSCA Act, 2019, with immediate effect (para 10).

**What a ratings pack can say.** Duty (c) names internet-facing vulnerabilities as a priority class,
which is the part of an estate Bitsight observes. Observed remediation latency is evidence relevant to
it; whether each advisory was assessed and recorded is an internal record.

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight. Regulatory references are
indicative, are not legal advice, and must be confirmed against the current published text by the
user's compliance and legal team.

<!-- provenance
mirrors: bitscore.in lib/incident-clocks.ts, lib/regulations.ts
verified: 2026-11-16
next-review: 2027-02-16
partial-reread: 2026-12-20, IFSCA-CSD/MSC/05/2026-DCS read at IFSCA (that section only; bitscore.in verifiedOn 2026-12-02)
partial-reread: 2026-12-23, references, reporting clocks and the CERT-In circular against the register; IFSCA circular listing read
-->
