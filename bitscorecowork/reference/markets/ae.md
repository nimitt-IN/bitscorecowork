# United Arab Emirates: instruments and incident clocks

> **Generated from bitscore.in's register. Do not edit by hand: re-run `node scripts/sync-register.mjs`.**
> Generated: 2026-12-21 (UTC). Each row carries the date bitscore.in last verified it at the issuing body's
> own text. Nothing here was re-read for the plugin, and nothing has been added to what the register
> returned.

Indicative, not legal advice, and not a determination that any instrument applies: applicability is
the entity's call, with its compliance and legal team. Where the server offers them, the live tools
(`bitscore_find_regulations`, `bitscore_incident_deadlines`) return the current register; this file
is the offline snapshot.

## Instruments that can bind

One block per instrument the register returns for this market. "Returned for" is the connector input
that produces it; "status" is the register's own word (`applies`, `check` or `pending`).

### Federal Personal Data Protection Law

- **Reference:** Federal Decree-Law No. 45 of 2021
- **Register id:** `ae-pdpl`
- **Source:** https://u.ae/en/about-the-uae/digital-uae/data/data-protection-laws
- **Verified by bitscore.in:** 2026-12-13
- **Returned for** `ae_personal_data` (status: `check`)
  - Why: In force since 2 January 2022, it applies to processing of personal data inside or outside the UAE, according to the government’s own summary. The DIFC and ADGM have their own data protection laws; tick them separately below.
  - Caution: The breach notification article and any executive regulations could not be read at source for this tool. Confirm the timing and recipient before relying on it.

### DIFC Data Protection Law

- **Reference:** DIFC Law No. 5 of 2020, Articles 6 and 41
- **Register id:** `ae-difc-dpl`
- **Source:** https://www.difc.com/business/laws-and-regulations/legal-database/difc-laws/data-protection-law-difc-law-no-5-2020
- **Verified by bitscore.in:** 2026-12-13
- **Returned for** `ae_difc` (status: `applies`)
  - Why: Article 6 applies it to a controller or processor incorporated in the DIFC, wherever it processes, and to processing in the DIFC by one incorporated elsewhere as part of stable arrangements.
  - Caution: Notify the Commissioner of Data Protection as soon as practicable of a breach that compromises a data subject’s confidentiality, security or privacy. A processor tells the controller without undue delay.

### DFSA Cyber Risk Management Rules

- **Reference:** DFSA Rulebook, GEN Module
- **Register id:** `ae-dfsa-cyber`
- **Source:** https://www.dfsa.ae/what-we-do/supervision/cyber-risk-supervision/summary
- **Verified by bitscore.in:** 2026-12-13
- **Returned for** `ae_dfsa` (status: `applies`)
  - Why: Authorised Firms, Credit Rating Agencies and Authorised Market Institutions in the DIFC must follow the cyber risk management rules in the GEN Module: a framework to identify and mitigate cyber risks, and to detect, respond to and recover from incidents.
  - Caution: The DFSA expects regulators, customers and other stakeholders to be notified of a cyber incident in a timely way.

### CBUAE Operational Risk Management Regulation

- **Reference:** CBUAE Circular C 1/2026, Articles 8 and 9
- **Register id:** `ae-cbuae-orm`
- **Source:** https://rulebook.centralbank.ae/en/rulebook/operational-risk-management-regulation
- **Verified by bitscore.in:** 2026-12-13
- **Returned for** `ae_cbuae` (status: `applies`)
  - Why: In force since 14 September 2026 for every licensed financial institution that is a juridical person. Article 8 requires an ICT and cybersecurity risk framework; Article 9 requires incident response and recovery plans for critical operations.
  - Caution: Incident plans must cover reporting to the Central Bank and other authorities where required. The regulation itself sets no hour figure.

### ADGM Data Protection Regulations 2021

- **Reference:** ADGM Data Protection Regulations 2021, ss 3, 32 and 33
- **Register id:** `ae-adgm-dpr`
- **Source:** https://en.adgm.thomsonreuters.com/sites/default/files/net_file_store/ADGM1547_23167_VER992025.pdf
- **Verified by bitscore.in:** 2026-12-14
- **Returned for** `ae_adgm` (status: `applies`)
  - Why: Section 3 applies them to processing in the context of the activities of an establishment of a controller or processor in ADGM, whether or not the processing takes place in ADGM.
  - Caution: Notify the Commissioner of Data Protection without undue delay and, where feasible, within 72 hours of becoming aware of a breach, with reasons if later. Tell data subjects without undue delay where the risk to them is high. A processor tells the controller without undue delay.

## Incident clocks

"Runs from" is the register's trigger word. A clock marked not in force must not be put in a matrix
as though it were running.

| Instrument | Requirement | Window | Runs from | Goes to | Citation | Returned for | Verified |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DIFC Data Protection Law No. 5 of 2020, Article 41 | Notify a personal data breach that compromises a data subject’s confidentiality, security or privacy | As soon as practicable in the circumstances | awareness | DIFC Commissioner of Data Protection | [DIFC Law No. 5 of 2020, Art 41(1)](https://www.difc.com/business/laws-and-regulations/legal-database/difc-laws/data-protection-law-difc-law-no-5-2020) | `ae_difc: controller` | 2026-12-13 |
| DIFC Data Protection Law No. 5 of 2020, Article 42 | Tell each affected data subject | As soon as practicable; promptly if there is an immediate risk of damage | awareness | Affected data subjects | [DIFC Law No. 5 of 2020, Art 42(1)](https://www.difc.com/business/laws-and-regulations/legal-database/difc-laws/data-protection-law-difc-law-no-5-2020) | `ae_difc: controller` | 2026-12-13 |
| DIFC Data Protection Law No. 5 of 2020, Article 41 | Notify the controller of a personal data breach | Without undue delay | awareness | The controller | [DIFC Law No. 5 of 2020, Art 41(2)](https://www.difc.com/business/laws-and-regulations/legal-database/difc-laws/data-protection-law-difc-law-no-5-2020) | `ae_difc: processor` | 2026-12-13 |
| ADGM Data Protection Regulations 2021, section 32 | Notify a personal data breach, unless it is unlikely to result in a risk to the rights of natural persons | 72 hours | awareness | ADGM Commissioner of Data Protection | [ADGM Data Protection Regulations 2021, s 32(1)](https://en.adgm.thomsonreuters.com/sites/default/files/net_file_store/ADGM1547_23167_VER992025.pdf) | `ae_adgm: controller` | 2026-12-14 |
| ADGM Data Protection Regulations 2021, section 33 | Tell the people affected | Without undue delay | awareness | Affected data subjects | [ADGM Data Protection Regulations 2021, s 33(1)](https://en.adgm.thomsonreuters.com/sites/default/files/net_file_store/ADGM1547_23167_VER992025.pdf) | `ae_adgm: controller` | 2026-12-14 |
| ADGM Data Protection Regulations 2021, section 32 | Notify the controller of a personal data breach | Without undue delay | awareness | The controller | [ADGM Data Protection Regulations 2021, s 32(2)](https://en.adgm.thomsonreuters.com/sites/default/files/net_file_store/ADGM1547_23167_VER992025.pdf) | `ae_adgm: processor` | 2026-12-14 |

**Notes the register attaches to these clocks**

- DIFC Data Protection Law No. 5 of 2020, Article 41, notify a personal data breach that compromises a data subject’s confidentiality, security or privacy (As soon as practicable in the circumstances): Information you do not yet have may follow in phases, under Article 41(5).
- DIFC Data Protection Law No. 5 of 2020, Article 42, tell each affected data subject (As soon as practicable; promptly if there is an immediate risk of damage): The register marks this as not owed on the inputs given. Condition: Owed where the breach is likely to result in a high risk to their security or rights.
- ADGM Data Protection Regulations 2021, section 32, notify a personal data breach, unless it is unlikely to result in a risk to the rights of natural persons (72 hours): “Without undue delay and, where feasible, not later than 72 hours.” A late notification must carry the reasons for the delay, and the detail may follow in phases (s 32(4)).
- ADGM Data Protection Regulations 2021, section 33, tell the people affected (Without undue delay): The register marks this as not owed on the inputs given. Condition: Owed where the breach is likely to result in a high risk to their rights.

## Gaps

What the register itself reports as unsettled, pending or absent for this market.

- `check`: Federal Personal Data Protection Law (for `ae_personal_data`). In force since 2 January 2022, it applies to processing of personal data inside or outside the UAE, according to the government’s own summary. The DIFC and ADGM have their own data protection laws; tick them separately below. The breach notification article and any executive regulations could not be read at source for this tool. Confirm the timing and recipient before relying on it.
- The register states no fixed period: DIFC Data Protection Law No. 5 of 2020, Article 41, "As soon as practicable in the circumstances". Information you do not yet have may follow in phases, under Article 41(5).
- The register states no fixed period: DIFC Data Protection Law No. 5 of 2020, Article 42, "As soon as practicable; promptly if there is an immediate risk of damage".
- The register states no fixed period: DIFC Data Protection Law No. 5 of 2020, Article 41, "Without undue delay".
- The register states no fixed period: ADGM Data Protection Regulations 2021, section 33, "Without undue delay".
- The register states no fixed period: ADGM Data Protection Regulations 2021, section 32, "Without undue delay".
- The register says, of Federal Personal Data Protection Law: "The breach notification article and any executive regulations could not be read at source for this tool. Confirm the timing and recipient before relying on it."
- The incident-clock endpoint takes no input for `ae_personal_data`, `ae_dfsa`, `ae_cbuae`: any reporting duty under the instruments those inputs return is in the cautions above, not in the clocks table.

---

<!-- provenance
mirrors: bitscore.in connector (generated)
verified: 2026-12-13
next-review: 2027-03-27
-->
