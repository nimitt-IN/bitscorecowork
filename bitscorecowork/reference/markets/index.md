# Six further markets: UK, Australia, New Zealand, Singapore, UAE, Canada

> **Generated from bitscore.in's register. Do not edit by hand: re-run `node scripts/sync-register.mjs`.**
> Generated: 2026-12-23 (UTC). Each row carries the date bitscore.in last verified it at the issuing body's
> own text. Nothing here was re-read for the plugin, and nothing has been added to what the register
> returned.

Indicative, not legal advice, and not a determination that any instrument applies: applicability is
the entity's call, with its compliance and legal team. Where the server offers them, the live tools
(`bitscore_find_regulations`, `bitscore_incident_deadlines`) return the current register; this file
is the offline snapshot.

Read this page, then only the file for the market in play. India, the United States and the European
Union are written by hand from each regulator's own text and live in [`../india/index.md`](../india/index.md),
[`../us/index.md`](../us/index.md) and [`../eu/index.md`](../eu/index.md).

| Market | File | Instruments | Incident clocks | Oldest verification |
| --- | --- | --- | --- | --- |
| United Kingdom | [`uk.md`](uk.md) | 8 | 8 | 2026-12-13 |
| Australia | [`au.md`](au.md) | 6 | 8 | 2026-12-13 |
| New Zealand | [`nz.md`](nz.md) | 2 | 2 | 2026-12-13 |
| Singapore | [`sg.md`](sg.md) | 7 | 7 | 2026-12-13 |
| United Arab Emirates | [`ae.md`](ae.md) | 5 | 6 | 2026-12-13 |
| Canada | [`ca.md`](ca.md) | 6 | 5 | 2026-12-13 |

## Clocks that state a period

Every clock in force for which the register gives a figure, as the register words it. Clocks worded
without one ("without undue delay", "as soon as practicable") are in the market files. Read the file
before quoting any of these.

| Market | Instrument | Window | Runs from | Goes to |
| --- | --- | --- | --- | --- |
| United Kingdom | UK GDPR, Article 33 | 72 hours | awareness | Information Commission |
| United Kingdom | NIS Regulations 2018, regulation 11 | 72 hours | awareness | Your competent authority |
| United Kingdom | NIS Regulations 2018, regulation 12 | 72 hours | awareness | Information Commission |
| Australia | Privacy Act 1988, Notifiable Data Breaches scheme | 30 calendar days | awareness | Internal: no filing |
| Australia | SOCI Act 2018, section 30BC | 12 hours | awareness | ASD |
| Australia | SOCI Act 2018, section 30BD | 72 hours | awareness | ASD |
| Australia | Cyber Security Act 2024, section 27 | 72 hours | payment | Department of Home Affairs (reported on cyber.gov.au) |
| Australia | APRA CPS 234 Information Security | 72 hours | awareness | APRA |
| Australia | APRA CPS 230 Operational Risk Management | 72 hours | awareness | APRA |
| Australia | APRA CPS 230 Operational Risk Management | 24 hours | awareness | APRA |
| New Zealand | RBNZ material cyber incident notification | 72 hours | materiality | Reserve Bank of New Zealand |
| Singapore | PDPA 2012, section 26D | 3 calendar days | determination | Personal Data Protection Commission |
| Singapore | MAS Notice FSM-N05, Technology Risk Management | 1 hour | discovery | MAS |
| Singapore | MAS Notice FSM-N05, Technology Risk Management | 14 calendar days | discovery | MAS |
| United Arab Emirates | ADGM Data Protection Regulations 2021, section 32 | 72 hours | awareness | ADGM Commissioner of Data Protection |
| Canada | OSFI Technology and Cyber Security Incident Reporting Advisory | 24 hours | awareness | OSFI Technology Risk Division and your Lead Supervisor |

## Connector inputs per market

The applicability questions the register asks, in its own words.

**United Kingdom**

- `uk_personal_data`: Established in the UK, or offers goods or services to people in the UK (UK GDPR).
- `uk_nis`: UK NIS Regulations 2018 role.
- `uk_financial`: UK financial regulator.
- `ict_provider_to_uk_finance`: Provides ICT or other services to UK financial firms (critical third parties regime).

**Australia**

- `au_business`: Carries on business in Australia (Privacy Act NDB scheme; ransomware payment reporting).
- `au_critical_infrastructure`: Responsible entity for an Australian critical infrastructure asset (SOCI Act).
- `au_apra`: APRA-regulated entity (CPS 234, CPS 230).
- `service_provider_to_au_apra`: Provides services to APRA-regulated entities.

**New Zealand**

- `nz_business`: Carries on business in New Zealand (Privacy Act 2020).
- `nz_rbnz`: A New Zealand registered bank, non-bank deposit taker or licensed insurer (Reserve Bank cyber resilience requirements).

**Singapore**

- `sg_personal_data`: Collects, uses or discloses personal data in Singapore (PDPA).
- `sg_cii`: Owns designated critical information infrastructure, or a system or entity designated under the Singapore Cybersecurity Act 2018.
- `sg_mas_bank`: A bank in Singapore (MAS Notices FSM-N05, FSM-N06, 658).
- `sg_mas_other`: Another MAS-regulated financial institution.
- `service_provider_to_sg_fi`: Provides services to Singapore financial institutions.

**United Arab Emirates**

- `ae_personal_data`: Processes personal data of people in the UAE outside the financial free zones (federal PDPL).
- `ae_difc`: Incorporated in, or processing personal data in, the DIFC (DIFC Data Protection Law).
- `ae_dfsa`: Regulated by the DFSA (GEN Module cyber risk rules).
- `ae_cbuae`: Licensed by the Central Bank of the UAE (Operational Risk Management Regulation).
- `ae_adgm`: Has an establishment in Abu Dhabi Global Market (ADGM Data Protection Regulations 2021).

**Canada**

- `ca_personal_data`: Handles personal information in Canada in the course of commercial activities (PIPEDA).
- `ca_frfi`: A federally regulated financial institution supervised by OSFI (B-13, B-10, incident reporting).
- `service_provider_to_ca_frfi`: Provides services to Canadian federally regulated financial institutions (OSFI B-10).
- `ca_vital_service`: Operates in a Canadian vital service (Critical Cyber Systems Protection Act, not yet in force).

---

<!-- provenance
mirrors: bitscore.in connector (generated)
verified: 2026-12-13
next-review: 2027-03-27
-->
