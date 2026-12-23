# India: which instrument binds whom, the shortest clock, and which file to read

The one-page entry to the India library, for **`incident-notify`**, **`regmap`**, **`tabletop`** and any
skill asked what an Indian regulator requires. It sets out who owes a notification after a cyber
incident, how long they have and where it goes, then points to the one file that holds the detail.
Read this page, then only the file for the regulator in play.

Where the server offers them, call the live register tools first (`bitscore_find_regulations`,
`bitscore_incident_deadlines`, `bitscore_get_instrument`, `bitscore_cscrf_category`): they carry
bitscore.in's current register. These files are the offline fallback and the explanatory layer.

> ## Read this before drafting anything
>
> This is a **drafting aid, not legal advice, and not a determination that any instrument applies.**
>
> - **Applicability is entity-specific and belongs to the user's compliance and legal team.** Whether
>   an entity is a commercial bank, a Middle-Layer NBFC, a SEBI-regulated intermediary, a Significant
>   Data Fiduciary, or the operator of a protected system changes which rows below bind it. Ask.
>   Never rule. ([`../rules/regulatory-conduct.md`](../rules/regulatory-conduct.md))
> - **The clocks below are short and they run from *noticing*, not from confirming.** "We are still
>   investigating" does not pause a six-hour clock. This is the single most common failure.
> - **Verify every citation against the published text before a notification is filed.** Instruments
>   are amended; portals and formats change. Each file carries its source URLs and the date
>   it was verified.
> - Confidence is marked per instrument. **Primary** means the published text was read directly.
>   **Secondary** means the position is drawn from reliable summaries and has *not* been confirmed
>   against the instrument itself — treat those clocks as indicative and confirm before filing.
> - Nothing here certifies compliance, and no draft produced from it has been filed or sent.

**Confidence.** Every sectoral instrument in this library is **Primary**. Two sections are
**Secondary** and say so where they sit: **NCIIPC** ([`nciipc.md`](nciipc.md)), whose terms come from the
protected-system declaration rather than from a general instrument, and the **RBI IT Governance Master
Direction, 2023** (in [`rbi.md`](rbi.md)), retained only as a historical pointer. Instruments carried from
bitscore.in's register without a fresh source reading are marked as such in the file that carries them.

---

## The clocks at a glance, and which file to read

| Instrument | Clock | Starts from | Goes to | Read next |
| --- | --- | --- | --- | --- |
| CERT-In Directions, 2022 | **6 hours** | Noticing, or being brought to notice | CERT-In | [`cert-in.md`](cert-in.md) |
| RBI Cyber Directions, 2026 — **seven instruments, one per entity class** | **6 hours** | Detection | DAKSH, plus CERT-In | [`rbi.md`](rbi.md) |
| RBI non-bank PSO Master Directions, 2026 — payment aggregators, card networks, NPCI, PPI issuers, WLAOs and others (small PSOs from 1 Apr 2028) | **6 hours** — and the trigger includes outages and settlement delays, not only cyber | Detection | RBI, in the Annex 1 format (no portal named), plus CERT-In | [`rbi-pso.md`](rbi-pso.md) |
| RBI IT Governance MD, 2023 | Superseded for the classes covered above — **check before using** | Detection | RBI, plus CERT-In | [`rbi.md`](rbi.md) |
| SEBI CSCRF | **6 hours**, then **24 hours** — and the 24-hour filing is **staged**, not final | Noticing/detecting, or being brought to notice | `mkt_incidents@sebi.gov.in` + CERT-In; then the SEBI Incident Reporting Portal at `https://siportal.sebi.gov.in` | [`sebi.md`](sebi.md), [`cscrf-categories.md`](cscrf-categories.md) |
| SEBI LODR, Reg. 30(6) (listed entities) | **12 hours** for a cyber incident (30 min for board decisions; 24h only if the event arises *outside* the entity) | Occurrence of a *material* event | Stock exchanges | [`listed-lodr.md`](listed-lodr.md) |
| SEBI LODR, Reg. 27(2)(ba) (listed entities) | Next **quarterly** CG report — no materiality test | Any cyber incident, breach or data loss | Stock exchanges | [`listed-lodr.md`](listed-lodr.md) |
| IRDAI Cyber Guidelines, **2026** (replaced the 2023 Guidelines) | **6 hours** — *no 24-hour step in the 2026 text* | Noticing, or being brought to notice | CERT-In, copied to IRDAI | [`irdai.md`](irdai.md) |
| PFRDA Cyber Guidelines, 2024 — NPS intermediaries (CRAs, pension funds, PoPs, trustee bank, custodian, non-individual RAs) | **6 hours** to both; Category I adds a **48-hour** subscriber-impact report and a **quarterly** return | Noticing, or being brought to notice — but the 48-hour report runs from **occurrence** | CERT-In **and** PFRDA (the PFRDA report through the compliance officer) | [`pfrda.md`](pfrda.md) |
| IFSCA Cyber Security Guidelines, 2025 (as amended 10 Mar 2026) — **GIFT City, and it replaces the mainland filing** | **6 hours**, then **3 days**, then **7 days** to mitigate, then **30 days** | Detection | `cyber-incidents@ifsca.gov.in`, copied to the CISO, IFSCA | [`ifsca.md`](ifsca.md) |
| IFSCA **MII** Guidelines, 2026 — IFSC exchanges, clearing corporations, depositories | Same four steps — but the trigger is **wider** and the first filing has **two recipients** | Noticing/detecting, **or being brought to notice** | IFSCA (`cyber-incidents@ifsca.gov.in`) **and** CERT-In; NCIIPC too for Protected Systems | [`ifsca.md`](ifsca.md) |
| DPDP — Data Principals | ⚠️ **Not in force until 13 May 2027** | — | Each affected Data Principal | [`dpdp.md`](dpdp.md) |
| DPDP — the Board | ⚠️ **Not in force until 13 May 2027** | — | Data Protection Board of India | [`dpdp.md`](dpdp.md) |
| NCIIPC (protected systems) | **6 hours** | Noticing | NCIIPC | [`nciipc.md`](nciipc.md) |

**Care point:** these are not alternatives. A listed private-sector bank holding customer personal
data can owe CERT-In, DAKSH and the stock exchanges on the same incident, on different clocks, in
different formats. Work [`incident-working-order.md`](incident-working-order.md) before drafting.

**The IFSCA row is the exception to that, and it is the one to get right.** IFSCA does not stack on top
of the RBI, SEBI or IRDAI filing — it **replaces** it. Establish where the entity is licensed before
anything else, because "it is a bank" and "it is a bank in GIFT City" route to different regulators.

**Second care point — the DPDP rows are the exception.** They are the one track here that is **not yet
live**. Rule 7 and Act section 8 both commence on **13 May 2027**. Plan for them; do not file against
them today. See [`dpdp.md`](dpdp.md) for the verbatim commencement provisions.

**The displacement rule governs everything else here.** An entity licensed by **IFSCA** files with
the Authority, **not** with the RBI, SEBI or IRDAI — an IFSC licence displaces the mainland regulator even
for business those regulators supervise onshore. Routing a GIFT City banking unit to RBI/DoS/2026-27/410
is silent when it goes wrong: the draft looks right. IFSCA also runs the only Indian cyber clock that
continues past the first filing, to seven days for the fix and thirty for root cause.

**Five positions that circulate in an older form.** The RBI family is **seven
instruments**, not one; IRDAI's **2026** Guidelines replaced the 2023 ones and carry **no 24-hour step**;
CSCRF is **three filings**, not one; the DPDP breach obligations are **not in force until 13 May 2027**;
and for SEBI LODR's cyber disclosure, **plan on twelve hours, not twenty-four**.

## Not a clock, but routed from here

| Question | Read |
| --- | --- |
| Which of the seven RBI cyber Directions binds the entity; an NBFC's chapter; RRBs and LABs (no instrument in the family); mapping evidence to RBI chapters; the RBI's December 2026 AI and model-risk Guidance (voluntary) | [`rbi.md`](rbi.md) |
| Vendor oversight at an RBI-regulated entity: the 2025 outsourcing family of nine | [`rbi-outsourcing.md`](rbi-outsourcing.md) |
| Which CSCRF category a SEBI entity is in, and what the category owes | [`cscrf-categories.md`](cscrf-categories.md) |
| SEBI circulars that bind MIIs alone (IT Resilience Index, MII subsidiaries, BCP and DR), and SEBI's AI amendments | [`sebi.md`](sebi.md) |
| Mapping evidence to IFSCA components, the MII layer and the frontier-AI advisory | [`ifsca-mapping.md`](ifsca-mapping.md) |
| Several clocks on one incident, and what Bitsight can and cannot contribute | [`incident-working-order.md`](incident-working-order.md) |
| Risk vector to NIST CSF 2.0, ISO/IEC 27001:2022 and Indian themes | [`../framework-map.md`](../framework-map.md) |

## How to read the columns

- **Who it binds** — the class of entity, in the instrument's own terms.
- **Clock** — the deadline and, critically, *what starts it*.
- **Goes to** — the recipient and the channel, where the instrument names one.
- **Source** — reference number, date, and URL.
- **Confidence** — **Primary** (published text read) or **Secondary** (summaries only).

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight. Regulatory references are
indicative, are not legal advice, and must be confirmed against the current published text by the
user's compliance and legal team.

<!-- provenance
mirrors: the files under india/ (an index; no source of its own)
verified: 2026-11-16
next-review: 2027-02-16
partial-reread: 2026-12-23, routing clocks and references against the register
-->
