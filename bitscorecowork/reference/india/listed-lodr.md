# Listed entities: SEBI LODR Regulations 30, 27(2)(ba) and 21(4)

The market-disclosure and governance obligations that bind **every listed entity, in any sector**, and that are missed most often.

Part of the India library: [`index.md`](index.md) routes between the files, and the reading rules there
(a drafting aid, not legal advice; applicability is the entity's determination) apply to this file.

## Regulation 30: the parallel obligation that gets missed

**Confidence: Primary.** Regulation 30(6), 27(2)(ba) and 21(4) read directly from the consolidated
text on 13 August 2026 and quoted verbatim below.

*Retrieval note:* SEBI's regulation pages render the text in a
**PDF viewer iframe**, so the HTML carries no regulation content. The consolidated PDF is at
`sebi.gov.in/sebi_data/attachdocs/jul-2026/1784630770711.pdf` — read the iframe `src`, not the page.

| | |
| --- | --- |
| **Instrument** | SEBI (Listing Obligations and Disclosure Requirements) Regulations, 2015 — Reg. 30 and Schedule III Part A; also **Reg. 27(2)(ba)** and **Reg. 21(4)** |
| **Current version** | Last amended **15 October 2026**. The text quoted here was read in the consolidation last amended 14 July 2026; Regulations 21, 27(2) and 30 are the same in both |
| **Source** | https://www.sebi.gov.in/sebi_data/attachdocs/jul-2026/1784630770711.pdf (consolidated PDF) · [landing page](https://www.sebi.gov.in/legal/regulations/jul-2026/securities-and-exchange-board-of-india-listing-obligations-and-disclosure-requirements-regulations-2015-last-amended-on-july-14-2026-_102974.html) |

**Who it binds.** Listed entities — regardless of sector. A listed manufacturer with no financial-sector
regulator at all still owes this one.

**The clock — Reg. 30(6), verbatim.** *"The listed entity shall first disclose to the stock exchange(s)
all events or information which are material in terms of the provisions of this regulation as soon as
reasonably possible and in any case not later than the following:"*

| Limb | Deadline | Applies to |
| --- | --- | --- |
| **(i)** | **thirty minutes** from closure of the meeting | Events decided at a **board meeting**. Provisos: **three hours** where the meeting closes after normal trading hours but more than three hours before the next trading day opens; for multi-day meetings, results are disclosed within 30 minutes or 3 hours of the close of the day they were considered |
| **(ii)** | **twelve hours** from occurrence | Event **emanating from within** the listed entity |
| **(iii)** | **twenty-four hours** from occurrence | Event **not** emanating from within the listed entity |

> ### ⚠️ Plan on limb (ii) — **twelve hours, not twenty-four**
>
> SEBI has not said which limb a cyber incident falls in, and LODR has no cyber-specific item. BitScore's
> reading is that a ransomware event, data breach, customer-data leak or IT outage **originates within
> the listed entity**, so it falls in limb (ii). Present that as the conservative reading, never as
> settled law: planning on "24 hours" (the figure most commonly repeated) risks a late disclosure if the shorter
> limb applies.
>
> Note also that limb (i), for board decisions, is **thirty minutes**, not twelve hours.

**The 72-hour figure is narrower than usually reported.** It is **not** a general limb. It applies only
to claims made against the listed entity **under litigation or dispute (other than tax)** falling under
Schedule III Part A Para B sub-para 8, **and only where** the relevant information is maintained in the
entity's structured digital database under the PIT Regulations, 2015 — then 72 hours from receipt of
notice. Do not offer it for a cyber incident.

**Two further provisos.** Events with timelines specified in Part A of Schedule III follow **those**
timelines. And where disclosure is made after the deadline, the entity must **provide an explanation
for the delay along with the disclosure** — so a late filing is visible on its face.

**Materiality.** Determined under Reg. 30(4); the board authorises **Key Managerial Personnel** for the
purpose of determining materiality and making the disclosures, and the KMP's contact details and the
materiality policy are both website disclosures under Reg. 46(2).

**Cyber incidents are not named in Schedule III.** They reach Reg. 30 through the materiality test
rather than by being listed. The nearest express entry is Part A Para B sub-para 6 — disruption of
operations of a unit or division due to natural calamity, force majeure, strikes or lockouts. Do not
tell a client a cyber incident is a listed Schedule III event; it is a materiality judgement.

**Why it matters here.** This is a **disclosure to the market**, drafted to a different audience and a
different standard than a regulatory incident report, and it is routinely forgotten in the first six
hours while the security team works the technical clocks. On a twelve-hour limb it can fall due
*before* some of them.

## The standing LODR obligation nobody puts in an incident plan

**Reg. 27(2)(ba):** *"Details of cyber security incidents or breaches or loss of data or documents
shall be disclosed along with the report mentioned in clause (a) of sub-regulation (2), as may be
specified."* — i.e. **in the quarterly corporate governance report.**

This is separate from Reg. 30 and **does not depend on materiality**. An incident that was correctly
judged immaterial for Reg. 30 can still be reportable here. It is a recurring obligation, so it also
outlives the incident: put it on the post-incident checklist, not just the first-24-hours one.

**Reg. 21(4)** additionally requires the **Risk Management Committee's** role to *"specifically cover
cyber security"* — a governance hook regmap can evidence against.

**Care point:** never assert that an incident *is* material. Materiality is the authorised KMP's
determination on advice, and it carries securities-law consequences in both directions — disclosing
an immaterial event and failing to disclose a material one are both problems. Surface the obligation,
name who decides, and stop there.

**The current consolidation.** bitscore.in's register (read at SEBI's own index on 21 December 2026:
"Last amended on October 15, 2026") records the consolidated text last amended **15 October 2026**, at
https://www.sebi.gov.in/sebi_data/attachdocs/oct-2026/1792664915776.pdf, with Regulations 21, 27(2)
and 30 unchanged from the 14 July 2026 consolidation quoted here. The later PDF was not re-read for
this file.

---

## For a mapping pack: the listed-entity obligations `regmap` is usually asked about last

**Verified Primary against the consolidated text (last amended 14 July 2026) on 13 August 2026.**

These bind **every listed entity, in any sector** — a listed manufacturer with no financial-sector
regulator owes them. They are easy to miss because they sit in the *listing* regulations rather than in
a cybersecurity framework, and a SEBI-regulated entity that is also listed is in **both** these and
CSCRF.

| Provision | What it requires | What Bitsight can evidence |
| --- | --- | --- |
| **Reg. 21(4)** | The Risk Management Committee's role shall *"specifically cover cyber security"* | Dated external-posture packs and trend put in front of the RMC (`boardpack`, `watchtower`) evidence the **committee having cyber material to review** — not that the committee exists or met |
| **Reg. 27(2)(ba)** | Details of **cyber security incidents or breaches or loss of data or documents** disclosed with the **quarterly corporate governance report** — **no materiality test** | **Nothing.** Bitsight does not observe incidents. Say so plainly; this comes from the entity's own incident register |
| **Reg. 30(6)** | Market disclosure of material events — **12 hours** for an event emanating from within the entity, 24 for one arising outside it. SEBI has not said which a cyber incident is; plan on 12 (BitScore's conservative reading) | **Nothing directly.** Ratings are not a disclosure trigger and must never be presented as one |

**Care point, and it is the important one for this section.** Two of these three rows are *"Bitsight
evidences nothing"*, and that is the correct output. The temptation is to map a rating movement onto
Reg. 30 or Reg. 27(2)(ba) because both mention incidents. **A rating change is not an incident, is not
a disclosable event, and must never be presented as either.** Where a client asks, say what the
provision requires, say the evidence comes from their incident register, and stop.

**Never opine on materiality.** Reg. 30(4) makes it the authorised KMP's determination on advice, and
it carries securities-law consequences in both directions. regmap surfaces the obligation and names
who decides.

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight. Regulatory references are
indicative, are not legal advice, and must be confirmed against the current published text by the
user's compliance and legal team.

<!-- provenance
mirrors: bitscore.in lib/incident-clocks.ts, lib/regulations.ts
verified: 2026-11-16
next-review: 2027-02-16
carried-from-site: LODR consolidation last amended 2026-10-15 (bitscore.in verifiedOn 2026-12-21)
partial-reread: 2026-12-23, reporting clocks and the 15 October 2026 consolidation against the register only
-->
