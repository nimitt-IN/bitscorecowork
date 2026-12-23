# United Kingdom: instruments and incident clocks

> **Generated from bitscore.in's register. Do not edit by hand: re-run `node scripts/sync-register.mjs`.**
> Generated: 2026-12-23 (UTC). Each row carries the date bitscore.in last verified it at the issuing body's
> own text. Nothing here was re-read for the plugin, and nothing has been added to what the register
> returned.

Indicative, not legal advice, and not a determination that any instrument applies: applicability is
the entity's call, with its compliance and legal team. Where the server offers them, the live tools
(`bitscore_find_regulations`, `bitscore_incident_deadlines`) return the current register; this file
is the offline snapshot.

## Instruments that can bind

One block per instrument the register returns for this market. "Returned for" is the connector input
that produces it; "status" is the register's own word (`applies`, `check` or `pending`).

### UK GDPR and the Data Protection Act 2018

- **Reference:** Retained Regulation (EU) 2016/679
- **Register id:** `uk-gdpr`
- **Source:** https://www.legislation.gov.uk/eur/2016/679/article/3
- **Verified by bitscore.in:** 2026-12-13
- **Returned for** `uk_personal_data` (status: `applies`)
  - Why: Article 3 of the UK GDPR reaches processing by an establishment in the UK, and by a business outside the UK that offers goods or services to people in the UK or monitors their behaviour there.
  - Caution: 72 hours from becoming aware of a personal data breach, where feasible. Since 30 September 2026 the report goes to the Information Commission, which the Data (Use and Access) Act 2025 put in place of the Information Commissioner.

### NIS Regulations 2018: operator of essential services

- **Reference:** SI 2018/506, regulations 8 and 11
- **Register id:** `uk-nis-oes`
- **Source:** https://www.legislation.gov.uk/uksi/2018/506/regulation/11
- **Verified by bitscore.in:** 2026-12-13
- **Returned for** `uk_nis: oes` (status: `applies`)
  - Why: Schedule 2 names the essential services and their thresholds: electricity, oil and gas; air, water, rail and road transport; healthcare; drinking water; and digital infrastructure.
  - Caution: Notify your competent authority without undue delay and no later than 72 hours after becoming aware of a NIS incident (regulation 11).

### Cyber Security and Resilience (Network and Information Systems) Bill

- **Reference:** Bill 201 2026-27
- **Register id:** `uk-csr-bill`
- **Source:** https://bills.parliament.uk/bills/4035
- **Verified by bitscore.in:** 2026-12-13
- **Returned for** `uk_nis: oes` (status: `pending`)
  - Why: It amends the NIS Regulations 2018. On 21 December 2026 Parliament’s bill page showed it through both Houses and awaiting Royal Assent, so it was not yet law.
  - Caution: Scope and reporting duties change once it is in force and commenced. Read the Act, not the Bill, when it lands.
- **Returned for** `uk_nis: rdsp` (status: `pending`)
  - Why: It amends the NIS Regulations 2018. On 21 December 2026 Parliament’s bill page showed it through both Houses and awaiting Royal Assent, so it was not yet law.
  - Caution: Scope and reporting duties change once it is in force and commenced. Read the Act, not the Bill, when it lands.

### NIS Regulations 2018: relevant digital service provider

- **Reference:** SI 2018/506, regulation 12
- **Register id:** `uk-nis-rdsp`
- **Source:** https://www.legislation.gov.uk/uksi/2018/506/regulation/12
- **Verified by bitscore.in:** 2026-12-13
- **Returned for** `uk_nis: rdsp` (status: `applies`)
  - Why: An online marketplace, online search engine or cloud computing service provided in the UK, with a UK head office or a nominated UK representative, that is not a micro or small enterprise.
  - Caution: Notify the Information Commission without undue delay and no later than 72 hours after first becoming aware of an incident (regulation 12).

### Operational resilience: PRA SS1/21 and FCA PS21/3

- **Reference:** PRA SS1/21; FCA PS21/3
- **Register id:** `uk-op-res`
- **Source:** https://www.bankofengland.co.uk/prudential-regulation/publication/2021/march/operational-resilience-impact-tolerances-for-important-business-services-ss
- **Verified by bitscore.in:** 2026-12-13
- **Returned for** `uk_financial: pra` (status: `applies`)
  - Why: Banks, building societies, PRA-designated investment firms and insurers must keep important business services within impact tolerances. In force since 31 March 2022; mapping and testing were due by 31 March 2025.
  - Caution: Today the PRA must be told immediately of any matter that could stop you providing adequate services and seriously harm customers (Notifications rule 2.1).
- **Returned for** `uk_financial: fca` (status: `check`)
  - Why: For FCA solo-regulated firms it reaches enhanced-scope SM&CR firms, recognised investment exchanges, and payment and e-money institutions. Others are outside it.

### Outsourcing and third-party risk management

- **Reference:** PRA SS2/21
- **Register id:** `uk-outsourcing`
- **Source:** https://www.bankofengland.co.uk/prudential-regulation/publication/2021/march/outsourcing-and-third-party-risk-management-ss
- **Verified by bitscore.in:** 2026-12-13
- **Returned for** `uk_financial: pra` (status: `applies`)
  - Why: Covers PRA-regulated firms, including UK branches of overseas banks and insurers: how material outsourcing and other third-party arrangements are governed, contracted and exited.
  - Caution: A revised version takes effect on 18 March 2027, alongside the new reporting rules.

### Operational incident and third-party reporting

- **Reference:** FCA PS26/2; PRA PS7/26
- **Register id:** `uk-incident-2027`
- **Source:** https://www.bankofengland.co.uk/prudential-regulation/publication/2026/march/operational-incident-and-third-party-reporting-policy-statement
- **Verified by bitscore.in:** 2026-12-13
- **Returned for** `uk_financial: pra` (status: `pending`)
  - Why: One FCA, PRA and Bank of England regime from 18 March 2027, for every firm with a Part 4A permission, payment service providers and recognised investment exchanges, among others.
  - Caution: The PRA expects the initial report within 24 hours of the firm determining an incident meets the threshold, and the final report within 30 working days of resolving it.
- **Returned for** `uk_financial: fca` (status: `pending`)
  - Why: One FCA, PRA and Bank of England regime from 18 March 2027, for every firm with a Part 4A permission, payment service providers and recognised investment exchanges, among others.
  - Caution: The PRA expects the initial report within 24 hours of the firm determining an incident meets the threshold, and the final report within 30 working days of resolving it.

### Critical third parties to the UK financial sector

- **Reference:** PRA PS16/24; FCA PS24/16
- **Register id:** `uk-ctp`
- **Source:** https://www.bankofengland.co.uk/prudential-regulation/publication/2024/november/operational-resilience-critical-third-parties-to-the-uk-financial-sector-policy-statement
- **Verified by bitscore.in:** 2026-12-13
- **Returned for** `ict_provider_to_uk_finance` (status: `check`)
  - Why: The rules have applied since 1 January 2025 but bind only a supplier HM Treasury designates. None had been designated when the regulators published them in November 2024.
  - Caution: Until a designation, a supplier meets UK expectations through its customers’ outsourcing and third-party contracts.

## Incident clocks

"Runs from" is the register's trigger word. A clock marked not in force must not be put in a matrix
as though it were running.

| Instrument | Requirement | Window | Runs from | Goes to | Citation | Returned for | Verified |
| --- | --- | --- | --- | --- | --- | --- | --- |
| UK GDPR, Article 33 | Notify a personal data breach, unless it is unlikely to result in a risk to people’s rights and freedoms | 72 hours | awareness | Information Commission | [UK GDPR, Art. 33(1)](https://www.legislation.gov.uk/eur/2016/679/article/33) | `uk_gdpr: controller` | 2026-12-13 |
| UK GDPR, Article 34 | Tell the people affected | Without undue delay | awareness | Affected data subjects | [UK GDPR, Art. 34(1)](https://www.legislation.gov.uk/eur/2016/679/article/34) | `uk_gdpr: controller` | 2026-12-13 |
| UK GDPR, Article 33 | Notify the controller of a personal data breach | Without undue delay | awareness | Each controller whose data is affected | [UK GDPR, Art. 33(2)](https://www.legislation.gov.uk/eur/2016/679/article/33) | `uk_gdpr: processor` | 2026-12-13 |
| NIS Regulations 2018, regulation 11 | Notify a NIS incident that has a significant impact on the continuity of the essential service | 72 hours | awareness | Your competent authority | [SI 2018/506, reg. 11(3)(b)](https://www.legislation.gov.uk/uksi/2018/506/regulation/11) | `uk_nis: oes` | 2026-12-13 |
| NIS Regulations 2018, regulation 12 | Notify an incident with a substantial impact on the digital service | 72 hours | awareness | Information Commission | [SI 2018/506, reg. 12(6)(a)](https://www.legislation.gov.uk/uksi/2018/506/regulation/12) | `uk_nis: rdsp` | 2026-12-13 |
| PRA Rulebook, Notifications 2.1 | Notify any matter that could affect your ability to provide adequate services and could seriously harm a customer | Immediately | awareness | PRA | [PRA Rulebook, Notifications 2.1(3)](https://www.prarulebook.co.uk/rulebook/Content/Part/211499/17-08-2023) | `uk_financial: pra` | 2026-12-13 |
| PRA PS7/26, operational incident reporting | Initial operational incident report | From 18 March 2027: within 24 hours of determining the incident meets the threshold; final report within 30 working days of resolution | determination | PRA | [PRA PS7/26, para 2.41](https://www.bankofengland.co.uk/prudential-regulation/publication/2026/march/operational-incident-and-third-party-reporting-policy-statement) | `uk_financial: pra` | 2026-12-13 |
| FCA PS26/2, operational incident reporting | Operational incident report | From 18 March 2027, under one FCA, PRA and Bank of England regime | determination | FCA | [FCA PS26/2](https://www.fca.org.uk/publications/policy-statements/ps26-2-operational-incident-third-party-reporting) | `uk_financial: fca` | 2026-12-13 |

**Notes the register attaches to these clocks**

- UK GDPR, Article 33, notify a personal data breach, unless it is unlikely to result in a risk to people’s rights and freedoms (72 hours): The Information Commission replaced the Information Commissioner on 30 September 2026. “Where feasible”: a late report must give the reasons for the delay.
- UK GDPR, Article 34, tell the people affected (Without undue delay): The register marks this as not owed on the inputs given. Condition: Owed where the breach is likely to result in a high risk to them.
- NIS Regulations 2018, regulation 11, notify a nis incident that has a significant impact on the continuity of the essential service (72 hours): “Without undue delay and in any event no later than 72 hours”: 72 hours is the outer limit.
- NIS Regulations 2018, regulation 12, notify an incident with a substantial impact on the digital service (72 hours): Runs from when you are first aware of the incident, without undue delay.
- PRA Rulebook, Notifications 2.1, notify any matter that could affect your ability to provide adequate services and could seriously harm a customer (Immediately): Owed on information that “reasonably suggests” the matter has occurred, may have occurred or may occur.
- PRA PS7/26, operational incident reporting, initial operational incident report (From 18 March 2027: within 24 hours of determining the incident meets the threshold; final report within 30 working days of resolution): **Not in force:** From 18 March 2027: within 24 hours of determining the incident meets the threshold; final report within 30 working days of resolution The register marks this as not owed on the inputs given.
- FCA PS26/2, operational incident reporting, operational incident report (From 18 March 2027, under one FCA, PRA and Bank of England regime): **Not in force:** From 18 March 2027, under one FCA, PRA and Bank of England regime The register marks this as not owed on the inputs given.

## Gaps

What the register itself reports as unsettled, pending or absent for this market.

- `pending`: Cyber Security and Resilience (Network and Information Systems) Bill (for `uk_nis: oes`). It amends the NIS Regulations 2018. On 21 December 2026 Parliament’s bill page showed it through both Houses and awaiting Royal Assent, so it was not yet law. Scope and reporting duties change once it is in force and commenced. Read the Act, not the Bill, when it lands.
- `pending`: Cyber Security and Resilience (Network and Information Systems) Bill (for `uk_nis: rdsp`). It amends the NIS Regulations 2018. On 21 December 2026 Parliament’s bill page showed it through both Houses and awaiting Royal Assent, so it was not yet law. Scope and reporting duties change once it is in force and commenced. Read the Act, not the Bill, when it lands.
- `check`: Operational resilience: PRA SS1/21 and FCA PS21/3 (for `uk_financial: fca`). For FCA solo-regulated firms it reaches enhanced-scope SM&CR firms, recognised investment exchanges, and payment and e-money institutions. Others are outside it.
- `pending`: Operational incident and third-party reporting (for `uk_financial: pra`). One FCA, PRA and Bank of England regime from 18 March 2027, for every firm with a Part 4A permission, payment service providers and recognised investment exchanges, among others. The PRA expects the initial report within 24 hours of the firm determining an incident meets the threshold, and the final report within 30 working days of resolving it.
- `pending`: Operational incident and third-party reporting (for `uk_financial: fca`). One FCA, PRA and Bank of England regime from 18 March 2027, for every firm with a Part 4A permission, payment service providers and recognised investment exchanges, among others. The PRA expects the initial report within 24 hours of the firm determining an incident meets the threshold, and the final report within 30 working days of resolving it.
- `check`: Critical third parties to the UK financial sector (for `ict_provider_to_uk_finance`). The rules have applied since 1 January 2025 but bind only a supplier HM Treasury designates. None had been designated when the regulators published them in November 2024. Until a designation, a supplier meets UK expectations through its customers’ outsourcing and third-party contracts.
- The register states no fixed period: UK GDPR, Article 34, "Without undue delay".
- The register states no fixed period: UK GDPR, Article 33, "Without undue delay".
- The register states no fixed period: PRA Rulebook, Notifications 2.1, "Immediately". Owed on information that “reasonably suggests” the matter has occurred, may have occurred or may occur.
- Not in force: PRA PS7/26, operational incident reporting. From 18 March 2027: within 24 hours of determining the incident meets the threshold; final report within 30 working days of resolution
- Not in force: FCA PS26/2, operational incident reporting. From 18 March 2027, under one FCA, PRA and Bank of England regime
- The incident-clock endpoint takes no input for `uk_personal_data`, `ict_provider_to_uk_finance`: any reporting duty under the instruments those inputs return is in the cautions above, not in the clocks table.

---

<!-- provenance
mirrors: bitscore.in connector (generated)
verified: 2026-12-13
next-review: 2027-03-27
-->
