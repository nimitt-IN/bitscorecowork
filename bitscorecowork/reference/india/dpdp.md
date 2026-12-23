# DPDP Act, 2023 and the DPDP Rules, 2025: personal data breach

The personal-data track. **Not in force until 13 May 2027**: plan and rehearse against it; do not file against it today.

Part of the India library: [`index.md`](index.md) routes between the files, and the reading rules there
(a drafting aid, not legal advice; applicability is the entity's determination) apply to this file.

**Confidence: Primary.** Both gazette notifications read directly on 13 August 2026; the commencement
provisions and Rule 7 are quoted verbatim below. Re-read 23 December 2026: MeitY's own listing for the
Rules shows one later change to their text, the corrigendum **G.S.R. 892(E)** of 10 December 2025
([PDF](https://www.meity.gov.in/static/uploads/2025/12/3c7ebbae0e5456f493f486e6845df86b.pdf)). It corrects
wording and cross-references and changes no commencement date and nothing in Rule 7.

| | |
| --- | --- |
| **Instruments** | Digital Personal Data Protection Act, 2023; Digital Personal Data Protection Rules, 2025 (Rule 7 — Intimation of Personal Data Breach) |
| **Rules reference** | **G.S.R. 846(E)**, notified **13 November 2025** |
| **Act commencement** | **G.S.R. 843(E)**, same date — a *separate* notification, easily confused with the Rules |
| **Source** | https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf (Rules) · https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf (Act commencement) |

> ## ⚠️ Rule 7 is **not in force**. It commences **13 May 2027**.
>
> This is the single most important fact in this section, and it inverts how the DPDP track is usually
> presented. **Rule 1 of the Rules, verbatim:**
>
> - *"(2) Rules 1, 2 and 17 to 21 shall come into force on the date of their publication in the Official Gazette."*
> - *"(3) Rule 4 shall come into force one year after the date of publication of this Gazette."*
> - *"(4) **Rules 3, 5 to 16, 22 and 23 shall come into force eighteen months after the date of publication of this Gazette.**"*
>
> **Rule 7 falls in sub-rule (4)** — the eighteen-month tranche. Eighteen months from 13 November 2025
> is **13 May 2027**.
>
> The Act agrees. **G.S.R. 843(E)** commences **section 8** — which carries the breach-notification
> duty — in its own eighteen-month tranche (*"sections 7 to 10"*), while only sections 1(2), 2, 18–26,
> 35, 38–43 and 44(1) and (3) took effect on 13 November 2025. Those early sections establish the
> **Data Protection Board**; they do not impose the breach duty.
>
> **So until 13 May 2027 there is no DPDP breach-intimation clock running on a live incident.** Do not
> put one in an escalation matrix as though there were, and do not tell a client they owe the Board a
> 72-hour report today. Say it is **not yet in force, commencing 13 May 2027**, and that the CERT-In
> and sectoral clocks are the ones actually running. Getting this wrong in the optimistic direction
> invents an obligation; getting it wrong in the other direction leaves a client unprepared for a
> deadline that is coming.

> **Date trap.** The Rules PDF carries **two dates**, and the wrong one circulates widely.
> G.S.R. 846(E) is dated **13 November 2025**; the 14th is only the e-gazette upload stamp
> (`CG-DL-E-14112025`). The 13th is operative — the eighteen-month clock to **13 May 2027** runs from
> it, so "notified 14 Nov" and "13 May 2027" cannot both be right.

**Everything below describes the regime as it will operate from 13 May 2027.** It is the right thing
to plan and rehearse against, and the wrong thing to file today.

**Who it binds.** Data Fiduciaries — anyone determining the purpose and means of processing digital
personal data. This is orthogonal to sector: it can bind alongside RBI, SEBI or IRDAI obligations on
the same incident.

**Two recipients, two different clocks.**

**To each affected Data Principal — without delay.** In a "concise, clear and plain manner", through
the fiduciary's registered communication channel, covering:
- a description of the breach, including its nature, extent and the timing of its occurrence;
- the consequences relevant to that individual;
- the mitigation measures being implemented;
- safety measures the individual can take to protect their own interests;
- contact details of a person able to respond to their questions.

**To the Data Protection Board of India — in two stages.**
1. **Without delay**, on becoming aware: the nature, extent, timing and location of the breach, and
   its likely impact.
2. **Within 72 hours** (or longer, if the Board permits): a detailed report covering the circumstances
   and reasons for the breach, mitigation measures implemented or proposed, findings about who was
   responsible, measures to prevent recurrence, and **a summary of the intimations already given to
   affected Data Principals**.

**Penalty.** Failure to notify carries a financial penalty of up to **₹200 crore** under the Act's
Schedule.

**Care point:** "without delay" is genuinely stricter than the 72-hour figure it is usually reported
alongside, and the two-stage structure means the 72-hour report is a *follow-up*, never the first
step. Note also that the Data Principal intimations must be summarised back to the Board — so the
notification to individuals has to be tracked from the outset, not reconstructed later.

**Apply DPDP minimisation to the drafts themselves.** Report categories and counts of affected
records. Never put credential values, account numbers or named individuals into a draft notification
or an incident file that will circulate.

---

## The Removal of Difficulties Order, 2026: it moves no date

Carried from bitscore.in's register (`lib/regulations.ts`, verified there 16 November 2026, read from
the e-gazette copy on 13 November 2026); not re-read for this file.

| | |
| --- | --- |
| **Instrument** | Digital Personal Data Protection (Removal of Difficulties) Order, 2026, under section 43(1) of the Act |
| **Reference** | S.O. 5458(E) |
| **Dated** | 5 October 2026; published in the Gazette of 6 October 2026 (the upload stamp reads 7 October, `CG-DL-E-07102026-276885`) |
| **Source** | https://egazette.gov.in/WriteReadData/2026/276885.pdf |

It amends the **Act**, not the Rules, in two places: "of" inserted in section 9(1), and "audit" made
"data audit" in section 10(2)(c)(ii). The Order calls both "textual, editorial in nature". It sets no
date and moves none: sections 9 and 10 still commence on 13 May 2027 under G.S.R. 843(E), and the DPDP
Rules, 2025 are untouched. Do not mistake it for an amendment to the Rules.

## For a mapping pack

The Act is engaged wherever outputs touch personal data of data principals. Purpose limitation and
minimisation apply to what you extract and retain from findings, especially exposed-credential data.

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight. Regulatory references are
indicative, are not legal advice, and must be confirmed against the current published text by the
user's compliance and legal team.

<!-- provenance
mirrors: bitscore.in lib/incident-clocks.ts, lib/regulations.ts
verified: 2026-12-23
next-review: 2027-03-23
carried-from-site: dpdp-removal-of-difficulties-order-2026 (bitscore.in verifiedOn 2026-11-16)
-->
