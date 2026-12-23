# United States: which instrument reaches whom, the first deadline, and which file to read

The one-page entry to the US library, for **`incident-notify`** and **`regmap`**. Read this page, then
only the file for the regime in play. India is in [`../india/index.md`](../india/index.md), the EU in
[`../eu/index.md`](../eu/index.md), six further markets in [`../markets/index.md`](../markets/index.md); an entity
in more than one jurisdiction reads each.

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

**Verified on 25 September 2026; re-verified 16 November and 23 December 2026.** No clock below changed
in between. The 23 December re-read used the eCFR text and version history for 12 CFR 53, 225 and 304,
16 CFR 314, 45 CFR 164 and 17 CFR 229.106; the Federal Register; the SEC's Form 8-K and Form 6-K;
NYDFS's Part 500 text and cybersecurity page; CISA's CIRCIA page and reginfo.gov. (45 CFR 164 changed
only in the Privacy Rule, subpart E, published 19 November 2026: the breach subpart did not change.) Every row is **Primary**: read
from the issuing body's own text on sec.gov, dfs.ny.gov, the eCFR and cisa.gov. One thing is
deliberately **not** covered, and the skill must say so rather than imply otherwise: **US state
breach-notification laws** (every state has one, with its own thresholds and windows).

---

## The clocks at a glance

| Instrument | Who it binds | First deadline | Runs from | Goes to |
| --- | --- | --- | --- | --- |
| SEC Form 8-K, Item 1.05 | SEC registrants | **4 business days** | **determining** the incident is material | SEC, via EDGAR — public |
| SEC Form 6-K | Foreign private issuers | **promptly** | the home-country disclosure | SEC, via EDGAR |
| NYDFS, 23 NYCRR 500.17(a) | NYDFS-regulated entities | **72 hours** | **determining** a cybersecurity incident occurred | NYDFS Superintendent |
| NYDFS, 23 NYCRR 500.17(c) | NYDFS-regulated entities | **24 hours**, then **30 days** | making an **extortion payment** | NYDFS Superintendent |
| Computer-Security Incident Notification Rule | US banking organisations | **36 hours** | **determining** a notification incident occurred | OCC, Federal Reserve or FDIC |
| Same rule, service-provider limb | Bank service providers | **as soon as possible** | determining covered services were materially disrupted or degraded, or are reasonably likely to be, for ≥ 4 hours | each affected bank's designated contact |
| HIPAA Breach Notification Rule | Covered entities | **60 calendar days** at the outside | **discovery** | individuals; HHS; media over 500 in a State |
| HIPAA, business-associate limb | Business associates | **60 calendar days** at the outside | **discovery** | the covered entity |
| FTC Safeguards Rule, 16 CFR 314.4(j) | Non-bank financial institutions (FTC) | **30 days** | **discovery** | FTC |
| CIRCIA | Covered critical-infrastructure entities | 72 hours — **not in force** | reasonable belief the incident occurred | CISA |

| Read next | For |
| --- | --- |
| [`sec.md`](sec.md) | Form 8-K Item 1.05, Form 6-K, Regulation S-K Item 106 |
| [`nydfs.md`](nydfs.md) | 23 NYCRR Part 500 |
| [`banks.md`](banks.md) | The Computer-Security Incident Notification Rule; interagency third-party guidance |
| [`hipaa-ftc-circia.md`](hipaa-ftc-circia.md) | HIPAA Breach Notification Rule; FTC Safeguards Rule; CIRCIA (not in force) |

## Scope: who each instrument reaches

| Instrument | Reaches | Source |
| --- | --- | --- |
| **SEC Form 8-K, Item 1.05** | SEC registrants — material cybersecurity incidents | [Form 8-K](https://www.sec.gov/files/form8-k.pdf) |
| **SEC Regulation S-K, Item 106** | SEC registrants — annual disclosure of cyber risk management, strategy and governance | [17 CFR 229.106](https://www.ecfr.gov/current/title-17/chapter-II/part-229/subpart-229.100/section-229.106) |
| **SEC Form 6-K** | Foreign private issuers — furnishes what is made public at home | [Form 6-K](https://www.sec.gov/files/form6-k.pdf) |
| **NYDFS, 23 NYCRR Part 500** | Entities licensed or regulated by the New York Department of Financial Services | [Part 500](https://www.dfs.ny.gov/system/files/documents/2023/12/rf23_nycrr_part_500_amend02_20231101.pdf) |
| **Computer-Security Incident Notification Rule** | US banking organisations (OCC, Fed, FDIC) and their bank service providers | [12 CFR 53](https://www.ecfr.gov/current/title-12/chapter-I/part-53) |
| **Interagency Guidance on Third-Party Relationships** | US banks — OCC, Federal Reserve, FDIC, 6 June 2023 | [OCC Bulletin 2023-17](https://www.occ.gov/news-issuances/bulletins/2023/bulletin-2023-17.html) |
| **FTC Safeguards Rule** | Non-bank financial institutions under FTC jurisdiction | [16 CFR 314](https://www.ecfr.gov/current/title-16/chapter-I/subchapter-C/part-314) |
| **HIPAA** | Covered entities and business associates | [45 CFR 164](https://www.ecfr.gov/current/title-45/subtitle-A/subchapter-C/part-164) |
| **State breach-notification laws** | Anyone holding personal information of a state's residents | Not resolved here — say so |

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

The list is shared with the EU index: an entity reporting in both works it once.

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
