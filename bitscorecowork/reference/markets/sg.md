# Singapore: instruments and incident clocks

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

### Personal Data Protection Act 2012: data breach notification

- **Reference:** PDPA 2012, ss 26B to 26D
- **Register id:** `sg-pdpa`
- **Source:** https://sso.agc.gov.sg/Act/PDPA2012
- **Verified by bitscore.in:** 2026-12-13
- **Returned for** `sg_personal_data` (status: `applies`)
  - Why: The PDPA binds any organisation that collects, uses or discloses personal data in Singapore, whether or not it is formed there or has an office there (s 2).
  - Caution: Assess a suspected breach in a reasonable and expeditious manner. If it is notifiable (significant harm, or significant scale), tell the PDPC no later than 3 calendar days after that assessment, and then the people at risk of harm.

### Cybersecurity Act 2018

- **Reference:** Cybersecurity Act 2018, ss 14, 16I, 17F and 18F
- **Register id:** `sg-cybersecurity-act`
- **Source:** https://sso.agc.gov.sg/Act/CA2018
- **Verified by bitscore.in:** 2026-12-13
- **Returned for** `sg_cii` (status: `applies`)
  - Why: Binds the owner of a designated critical information infrastructure. The 2024 amendments, in force from 31 October 2025 and 30 October 2026, add third-party-owned CII, systems of temporary cybersecurity concern and entities of special cybersecurity interest.
  - Caution: Notify the Commissioner of Cybersecurity of a prescribed incident within the period the regulations set, from becoming aware of it.

### MAS Notice FSM-N05: Technology Risk Management

- **Reference:** MAS Notice FSM-N05
- **Register id:** `sg-mas-fsm-n05`
- **Source:** https://www.mas.gov.sg/regulation/notices/notice-fsm-n05
- **Verified by bitscore.in:** 2026-12-13
- **Returned for** `sg_mas_bank` (status: `applies`)
  - Why: Binds every bank in Singapore since 10 May 2024, when it replaced Notice 644. Critical systems may be down for no more than 4 hours in any 12 months, with a recovery time objective of 4 hours.
  - Caution: Notify MAS as soon as possible, and no later than 1 hour, after discovering a relevant incident. The root cause and impact report is due within 14 days.

### MAS Notice FSM-N06: Cyber Hygiene

- **Reference:** MAS Notice FSM-N06
- **Register id:** `sg-mas-fsm-n06`
- **Source:** https://www.mas.gov.sg/regulation/notices/notice-fsm-n06
- **Verified by bitscore.in:** 2026-12-13
- **Returned for** `sg_mas_bank` (status: `applies`)
  - Why: Binds every bank in Singapore since 10 May 2024, when it replaced Notice 655: administrative accounts, security patching, baseline standards, network security devices, anti-malware and user authentication.

### MAS Notice 658: Management of Outsourced Relevant Services

- **Reference:** MAS Notice 658
- **Register id:** `sg-mas-notice-658`
- **Source:** https://www.mas.gov.sg/regulation/notices/notice-658
- **Verified by bitscore.in:** 2026-12-13
- **Returned for** `sg_mas_bank` (status: `applies`)
  - Why: Binds every bank in Singapore from 11 December 2024, for the services it outsources.
  - Caution: Notify MAS as soon as possible of circumstances that could lead to terminating a material outsourcing arrangement.

### MAS Technology Risk Management Guidelines

- **Reference:** MAS TRM Guidelines, January 2021
- **Register id:** `sg-mas-trmg`
- **Source:** https://www.mas.gov.sg/regulation/guidelines/technology-risk-management-guidelines
- **Verified by bitscore.in:** 2026-12-13
- **Returned for** `sg_mas_bank` (status: `check`)
  - Why: Guidelines for every MAS-regulated financial institution. They are not law, but MAS says how far an institution observes them is a matter it takes into account.
  - Caution: MAS’s December 2025 circular asks institutions to notify it as soon as possible after discovering a reportable incident, within the time their own instruments set.
- **Returned for** `sg_mas_other` (status: `check`)
  - Why: Guidelines for every MAS-regulated financial institution. They are not law, but MAS says how far an institution observes them is a matter it takes into account.
  - Caution: MAS’s December 2025 circular asks institutions to notify it as soon as possible after discovering a reportable incident, within the time their own instruments set.

### MAS outsourcing rules, through your customers

- **Reference:** MAS Notice 658; Guidelines on Outsourcing
- **Register id:** `sg-mas-supplier`
- **Source:** https://www.mas.gov.sg/regulation/notices/notice-658
- **Verified by bitscore.in:** 2026-12-13
- **Returned for** `service_provider_to_sg_fi` (status: `check`)
  - Why: The rules bind your Singapore financial institution customers. A bank must manage the risk of what it outsources to you, and will pass its requirements on in the contract, including on access to customer information.

## Incident clocks

"Runs from" is the register's trigger word. A clock marked not in force must not be put in a matrix
as though it were running.

| Instrument | Requirement | Window | Runs from | Goes to | Citation | Returned for | Verified |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PDPA 2012, section 26C | Assess whether a suspected data breach is notifiable | In a reasonable and expeditious manner | awareness | Internal: no filing | [PDPA 2012, s 26C(2)](https://sso.agc.gov.sg/Act/PDPA2012) | `sg_pdpa: organisation` | 2026-12-13 |
| PDPA 2012, section 26D | Notify a notifiable data breach (significant harm, or significant scale) | 3 calendar days | determination | Personal Data Protection Commission | [PDPA 2012, s 26D(1)](https://sso.agc.gov.sg/Act/PDPA2012) | `sg_pdpa: organisation` | 2026-12-13 |
| PDPA 2012, section 26D | Tell each affected individual | On or after notifying the Commission | determination | Affected individuals | [PDPA 2012, s 26D(2)](https://sso.agc.gov.sg/Act/PDPA2012) | `sg_pdpa: organisation` | 2026-12-13 |
| PDPA 2012, section 26C | Notify the organisation you process for of a data breach | Without undue delay | awareness | The organisation whose data it is | [PDPA 2012, s 26C(3)(a)](https://sso.agc.gov.sg/Act/PDPA2012) | `sg_pdpa: intermediary` | 2026-12-13 |
| Cybersecurity Act 2018, section 14 | Notify a prescribed cybersecurity incident in respect of the critical information infrastructure | Within the period the regulations prescribe | awareness | Commissioner of Cybersecurity | [Cybersecurity Act 2018, s 14(1)](https://sso.agc.gov.sg/Act/CA2018) | `sg_cii` | 2026-12-13 |
| MAS Notice FSM-N05, Technology Risk Management | Notify a relevant incident: a system malfunction or IT security incident with a severe and widespread impact | 1 hour | discovery | MAS | [MAS Notice FSM-N05, para 7](https://www.mas.gov.sg/regulation/notices/notice-fsm-n05) | `sg_mas_bank` | 2026-12-13 |
| MAS Notice FSM-N05, Technology Risk Management | Root cause and impact analysis report | 14 calendar days | discovery | MAS | [MAS Notice FSM-N05, para 8](https://www.mas.gov.sg/regulation/notices/notice-fsm-n05) | `sg_mas_bank` | 2026-12-13 |

**Notes the register attaches to these clocks**

- PDPA 2012, section 26C, assess whether a suspected data breach is notifiable (In a reasonable and expeditious manner): The register marks this as not owed on the inputs given. Starts when you have reason to believe a breach has occurred.
- PDPA 2012, section 26D, notify a notifiable data breach (significant harm, or significant scale) (3 calendar days): “As soon as is practicable, but in any case no later than 3 calendar days after the day” of the assessment. The time shown is 72 hours from the assessment, a little earlier than the law’s end of day.
- PDPA 2012, section 26D, tell each affected individual (On or after notifying the Commission): The register marks this as not owed on the inputs given. Condition: Owed where the breach results in, or is likely to result in, significant harm to them.
- Cybersecurity Act 2018, section 14, notify a prescribed cybersecurity incident in respect of the critical information infrastructure (Within the period the regulations prescribe): The Act leaves the period to regulations. Check the current Cybersecurity (Critical Information Infrastructure) Regulations.
- MAS Notice FSM-N05, Technology Risk Management, notify a relevant incident: a system malfunction or it security incident with a severe and widespread impact (1 hour): “As soon as possible, but not later than 1 hour” upon discovery. Filed on MAS-Tx using the template MAS updated from 1 February 2026.
- MAS Notice FSM-N05, Technology Risk Management, root cause and impact analysis report (14 calendar days): Or such longer period as MAS allows.

## Gaps

What the register itself reports as unsettled, pending or absent for this market.

- `check`: MAS Technology Risk Management Guidelines (for `sg_mas_bank`). Guidelines for every MAS-regulated financial institution. They are not law, but MAS says how far an institution observes them is a matter it takes into account. MAS’s December 2025 circular asks institutions to notify it as soon as possible after discovering a reportable incident, within the time their own instruments set.
- `check`: MAS Technology Risk Management Guidelines (for `sg_mas_other`). Guidelines for every MAS-regulated financial institution. They are not law, but MAS says how far an institution observes them is a matter it takes into account. MAS’s December 2025 circular asks institutions to notify it as soon as possible after discovering a reportable incident, within the time their own instruments set.
- `check`: MAS outsourcing rules, through your customers (for `service_provider_to_sg_fi`). The rules bind your Singapore financial institution customers. A bank must manage the risk of what it outsources to you, and will pass its requirements on in the contract, including on access to customer information.
- The register states no fixed period: PDPA 2012, section 26C, "In a reasonable and expeditious manner". Starts when you have reason to believe a breach has occurred.
- The register states no fixed period: PDPA 2012, section 26D, "On or after notifying the Commission".
- The register states no fixed period: PDPA 2012, section 26C, "Without undue delay".
- The register states no fixed period: Cybersecurity Act 2018, section 14, "Within the period the regulations prescribe". The Act leaves the period to regulations. Check the current Cybersecurity (Critical Information Infrastructure) Regulations.
- The incident-clock endpoint takes no input for `sg_personal_data`, `sg_mas_other`, `service_provider_to_sg_fi`: any reporting duty under the instruments those inputs return is in the cautions above, not in the clocks table.

---

<!-- provenance
mirrors: bitscore.in connector (generated)
verified: 2026-12-13
next-review: 2027-03-27
-->
