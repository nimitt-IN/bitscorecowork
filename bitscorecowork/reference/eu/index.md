# European Union: which instrument reaches whom, the first deadline, and which file to read

The one-page entry to the EU library, for **`incident-notify`** and **`regmap`**. Read this page, then
only the file for the regime in play. India is in [`../india/index.md`](../india/index.md), the US in
[`../us/index.md`](../us/index.md), six further markets (the UK among them) in
[`../markets/index.md`](../markets/index.md); an entity in more than one jurisdiction reads each.

Where the server offers them, call the live register tools first (`bitscore_find_regulations`,
`bitscore_incident_deadlines`): they carry bitscore.in's current register. These files are the offline
fallback and the explanatory layer. The NIST CSF 2.0 and ISO/IEC 27001:2022 columns are in
[`../framework-map.md`](../framework-map.md); its opening caveats apply here unchanged.

> ## Read this before drafting anything
>
> This is a **drafting aid, not legal advice, and not a determination that any instrument applies.**
>
> - **Applicability is entity-specific and belongs to the user's compliance and legal team.** Ask.
>   Never rule. ([`../rules/regulatory-conduct.md`](../rules/regulatory-conduct.md))
> - **Half of these clocks do not run from the incident.** GDPR, NIS2, the Cyber Resilience Act, HIPAA
>   and the FTC run from *becoming aware* or *discovery*. The SEC, NYDFS and the US bank rule run from a
>   **determination the entity makes**. DORA runs from **classification**, capped by awareness. A table
>   of durations read without its triggers is a queue that is not one.
> - **A determination is a clock event.** None of these regimes lets the decision wait: the SEC requires
>   the materiality determination "without unreasonable delay after discovery", and DORA caps
>   classification at 24 hours from awareness. Timestamp every decision, with who made it and why.
> - **Verify every citation against the published text before a notification is filed.**
> - Nothing here certifies compliance, and no draft produced from it has been filed or sent.

> ## Read this before mapping anything or answering "which of these applies to us?"
>
> - **Scope is the user's determination, not yours.** The scope notes below say what the text reaches,
>   so the right questions get asked. They are not a ruling that an instrument binds anyone.
>   ([`../rules/regulatory-conduct.md`](../rules/regulatory-conduct.md))
> - **Incorporation is not the test.** GDPR follows the people whose data is processed; NIS2 follows the
>   services provided in the EU; US state laws follow residency. A company incorporated in India can
>   carry obligations in all three.
> - **Obligation areas here are indicative.** Mapping a risk vector to a NIS2 measure or a DORA chapter
>   says the evidence *speaks to* that area. It never says the area is met. The banned words in `regmap`
>   apply.
> - **Chapter or article level only.** Do not invent sub-paragraph references. Where the text below
>   quotes a letter or subsection, it was read at source; anything finer must be read off the published
>   text by the user's compliance team.

**Verified on 25 September 2026; re-verified 16 November and 23 December 2026.** No amendment or repeal
of an instrument here was found in between. The re-read used the Official Journal's amendment record for GDPR, NIS2, DORA, RTS 2025/301, the CRA and
2026/881, and Commission Recommendation 2003/361/EC. Every row is **Primary**: read from the issuing
body's own text in the Official Journal (EUR-Lex and the Publications Office). One thing is deliberately **not** covered, and the skill must say so rather
than imply otherwise: **Member State additions to NIS2** (a directive, so the recipient and channel
come from national transposing law).

> ## Proposed, not law — do not draft against these
>
> Two European Commission proposals would change clocks in these files. **Neither has been adopted**
> (European Parliament Legislative Observatory, 23 December 2026), so the rows in these files are the law in force.
>
> - **Digital omnibus, COM(2025) 837** (19 November 2025, procedure 2025/0360/COD). Would amend GDPR
>   Art. 33(1) so that a breach is notified to the authority **only where it is likely to result in a
>   high risk**, within **96 hours** of becoming aware, through a **single entry point** to be set up
>   under a new NIS2 Art. 23a; the same entry point would carry NIS2, DORA, eIDAS and CER reports.
> - **NIS2 simplification, COM(2026) 13** (20 January 2026, procedure 2026/0012/COD), proposed alongside
>   a Cybersecurity Act 2.
>
> If a user cites "96 hours" for GDPR, say it is a proposal and keep the 72-hour clock in the matrix.

---

## The clocks at a glance

| Instrument | Who it binds | First deadline | Runs from | Goes to |
| --- | --- | --- | --- | --- |
| NIS2, Article 23 | EU essential and important entities | **24 h** early warning · **72 h** notification · **1 month** final | **becoming aware** of a significant incident | national CSIRT or competent authority |
| DORA, RTS 2025/301 Art. 5 | EU financial entities | **4 h** from classification, **never later than 24 h** from awareness | **classification** as major | competent authority |
| GDPR, Article 33 | Controllers | **72 hours**, where feasible | **becoming aware** | supervisory authority |
| GDPR, Article 33(2) | Processors | without undue delay | becoming aware | the controller |
| Cyber Resilience Act, Article 14 | Manufacturers of products with digital elements | **24 h** early warning · **72 h** notification | **becoming aware** | coordinating CSIRT and ENISA, via the single reporting platform |

| Read next | For |
| --- | --- |
| [`nis2.md`](nis2.md) | NIS2 Article 23 clocks, sectors, size, essential or important, Article 21(2) mapping |
| [`dora.md`](dora.md) | DORA and RTS 2025/301 clocks, and mapping by chapter |
| [`gdpr.md`](gdpr.md) | GDPR Articles 33 and 34 |
| [`cra.md`](cra.md) | Cyber Resilience Act Article 14 and Delegated Regulation 2026/881 |

## Scope: who each instrument reaches

| Instrument | Reaches | Source |
| --- | --- | --- |
| **GDPR**, Art. 3 | (1) processing in the context of an EU establishment, wherever it happens; (2) a non-EU controller or processor whose processing relates to **offering goods or services** to people in the EU, paid or not, or **monitoring their behaviour** there | [2016/679](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32016R0679) |
| **NIS2**, Art. 2(1) | Entities of a type in **Annex I or II** that are at least **medium-sized** (or exceed the medium-sized ceilings) and provide services or carry out activities in the EU | [2022/2555](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32022L2555) |
| **NIS2**, Art. 2(2) | Regardless of size: public electronic communications, trust service providers, TLD registries and DNS providers, sole providers of an essential service, and entities whose disruption would have significant public-safety, security, health or systemic impact, among others | same |
| **DORA**, Art. 2(1)–(2) | "Financial entities": credit institutions; payment and e-money institutions; account information service providers; investment firms; crypto-asset service providers and issuers of asset-referenced tokens; CSDs; CCPs; trading venues; trade repositories; AIF managers; management companies; data reporting service providers; insurance and reinsurance undertakings; insurance intermediaries; IORPs; credit rating agencies; administrators of critical benchmarks; crowdfunding providers; securitisation repositories. Point (u) also names **ICT third-party service providers** | [2022/2554](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32022R2554) |
| **DORA**, Art. 2(3) | Excludes, among others, insurance intermediaries that are micro, small or medium-sized, and IORPs with 15 members or fewer | same |
| **Cyber Resilience Act** | Manufacturers of products with digital elements made available on the EU market; Art. 14 reporting from **11 Sep 2026**, most other obligations from **11 Dec 2027** | [2024/2847](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32024R2847) |

**DORA displaces NIS2 for financial entities.** NIS2 Recital 28 names DORA as the sector-specific act
for financial entities; its ICT risk management, incident reporting, testing, information-sharing and
third-party provisions apply **instead of** NIS2's (Art. 4). A bank is mapped to DORA, not to NIS2 Art. 21.

## One incident, many clocks: working order

1. **Fix the moment of awareness**, with its time zone and its source. Five of these regimes run from it.
2. **Start the determinations at once** — SEC materiality, NYDFS cybersecurity incident, bank
   notification incident, DORA major classification. Separate questions, often separate owners. Log when
   each is answered.
3. **Resolve DORA before NIS2** for a financial entity. Filing both duplicates effort; filing only NIS2
   misses the tighter clock.
4. **Check the third-party direction.** A bank service provider's notice starts its customers' analysis;
   a HIPAA business associate's starts the covered entity's; a GDPR processor's starts the controller's.
5. **Decide on any extortion payment with the NYDFS clock in view.**
6. **Name what is not covered** — US state breach laws, Member State NIS2 additions — in every matrix.

The list is shared with the US index: an entity reporting in both works it once.

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight. Regulatory references are
indicative, are not legal advice, and must be confirmed against the current published text by the
user's compliance and legal team.

<!-- provenance
mirrors: bitscore.in lib/incident-clocks-us-eu.ts, lib/tools/global-regulation-finder.ts
verified: 2026-12-23
next-review: 2027-03-23
-->
