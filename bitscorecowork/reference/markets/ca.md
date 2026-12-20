# Canada: instruments and incident clocks

> **Generated from bitscore.in's register. Do not edit by hand: re-run `node scripts/sync-register.mjs`.**
> Generated: 2026-12-19 (UTC). Each row carries the date bitscore.in last verified it at the issuing body's
> own text. Nothing here was re-read for the plugin, and nothing has been added to what the register
> returned.

Indicative, not legal advice, and not a determination that any instrument applies: applicability is
the entity's call, with its compliance and legal team. Where the server offers them, the live tools
(`bitscore_find_regulations`, `bitscore_incident_deadlines`) return the current register; this file
is the offline snapshot.

## Instruments that can bind

One block per instrument the register returns for this market. "Returned for" is the connector input
that produces it; "status" is the register's own word (`applies`, `check` or `pending`).

### Personal Information Protection and Electronic Documents Act (PIPEDA)

- **Reference:** PIPEDA, ss 10.1 to 10.3
- **Register id:** `ca-pipeda`
- **Source:** https://laws-lois.justice.gc.ca/eng/acts/P-8.6/
- **Verified by bitscore.in:** 2026-11-16
- **Returned for** `ca_personal_data` (status: `applies`)
  - Why: It binds organisations handling personal information in the course of commercial activities. A breach of security safeguards that creates a real risk of significant harm is reported to the Privacy Commissioner of Canada, and affected individuals are told, as soon as feasible after you determine the breach has occurred (s 10.1).
  - Caution: Keep a record of every breach, reportable or not (s 10.3); the Commissioner’s guidance puts the period at two years. Some provinces, Quebec among them, have their own private-sector privacy laws, which this tool does not cover.

### OSFI Technology and Cyber Security Incident Reporting

- **Reference:** OSFI Advisory, August 2021
- **Register id:** `ca-osfi-incident`
- **Source:** https://www.osfi-bsif.gc.ca/en/guidance/guidance-library/technology-cyber-security-incident-reporting
- **Verified by bitscore.in:** 2026-11-16
- **Returned for** `ca_frfi` (status: `applies`)
  - Why: A federally regulated financial institution reports a technology or cyber security incident to OSFI’s Technology Risk Division and its Lead Supervisor within 24 hours, or sooner if possible.
  - Caution: When in doubt, OSFI asks you to report anyway, and to send regular updates until the incident is contained.

### OSFI Guideline B-13, Technology and Cyber Risk Management

- **Reference:** Guideline B-13
- **Register id:** `ca-osfi-b13`
- **Source:** https://www.osfi-bsif.gc.ca/en/guidance/guidance-library/technology-cyber-risk-management
- **Verified by bitscore.in:** 2026-11-16
- **Returned for** `ca_frfi` (status: `applies`)
  - Why: It applies to all federally regulated financial institutions, foreign bank and foreign insurance branches included, and sets expectations for technology and cyber risk governance, operations, resilience and incident response.

### OSFI Guideline B-10, Third-Party Risk Management

- **Reference:** Guideline B-10
- **Register id:** `ca-osfi-b10`
- **Source:** https://www.osfi-bsif.gc.ca/en/guidance/guidance-library/third-party-risk-management-guideline
- **Verified by bitscore.in:** 2026-11-16
- **Returned for** `ca_frfi` (status: `applies`)
  - Why: It applies to all federally regulated financial institutions. The institution stays accountable for services it outsources, and its agreements must require third parties to report events to it in a timely manner.

### OSFI Guideline B-10, as a third party

- **Reference:** Guideline B-10, 2.3.3.2
- **Register id:** `ca-osfi-supplier`
- **Source:** https://www.osfi-bsif.gc.ca/en/guidance/guidance-library/third-party-risk-management-guideline
- **Verified by bitscore.in:** 2026-11-16
- **Returned for** `service_provider_to_ca_frfi` (status: `check`)
  - Why: B-10 binds your customer, and reaches you through your contract: expect terms requiring you to report events to them in a timely manner, and to support their oversight.

### Critical Cyber Systems Protection Act

- **Reference:** S.C. 2026, c. 9 (Bill C-8), Part 2
- **Register id:** `ca-ccspa`
- **Source:** https://www.parl.ca/DocumentViewer/en/45-1/bill/C-8/royal-assent
- **Verified by bitscore.in:** 2026-11-16
- **Returned for** `ca_vital_service` (status: `pending`)
  - Why: Assented to on 15 June 2026. It covers telecommunications, interprovincial pipelines and power lines, nuclear energy, federally regulated transport, banking, and clearing and settlement. A designated operator will report a cyber security incident to the Communications Security Establishment within a prescribed period of no more than 72 hours.
  - Caution: Part 2 comes into force on a day fixed by order, and the classes of designated operators are set by order too. Check both before treating it as binding.

## Incident clocks

"Runs from" is the register's trigger word. A clock marked not in force must not be put in a matrix
as though it were running.

| Instrument | Requirement | Window | Runs from | Goes to | Citation | Returned for | Verified |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PIPEDA, section 10.1 | Report a breach of security safeguards that creates a real risk of significant harm | As soon as feasible | determination | Privacy Commissioner of Canada | [PIPEDA, s 10.1(1) and (2)](https://laws-lois.justice.gc.ca/eng/acts/P-8.6/) | `ca_pipeda` | 2026-11-16 |
| PIPEDA, section 10.1 | Notify each affected individual, directly and conspicuously | As soon as feasible | determination | Affected individuals | [PIPEDA, s 10.1(3) and (6)](https://laws-lois.justice.gc.ca/eng/acts/P-8.6/) | `ca_pipeda` | 2026-11-16 |
| PIPEDA, section 10.2 | Notify another organisation or government institution of the breach | As soon as feasible | determination | Organisations or government institutions that can reduce the harm | [PIPEDA, s 10.2(1) and (2)](https://laws-lois.justice.gc.ca/eng/acts/P-8.6/) | `ca_pipeda` | 2026-11-16 |
| OSFI Technology and Cyber Security Incident Reporting Advisory | Report a technology or cyber security incident, in writing on OSFI’s reporting form | 24 hours | awareness | OSFI Technology Risk Division and your Lead Supervisor | [OSFI Advisory, August 2021](https://www.osfi-bsif.gc.ca/en/guidance/guidance-library/technology-cyber-security-incident-reporting) | `ca_osfi` | 2026-11-16 |
| Critical Cyber Systems Protection Act | Report a cyber security incident affecting a critical cyber system, then tell your regulator | Assented to 15 June 2026; Part 2 comes into force by order, and designated operators are named by order. The period will be prescribed by regulation, at most 72 hours. | awareness | Communications Security Establishment | [S.C. 2026, c. 9, Part 2, s 17](https://www.parl.ca/DocumentViewer/en/45-1/bill/C-8/royal-assent) | `ca_critical_cyber` | 2026-11-16 |

**Notes the register attaches to these clocks**

- PIPEDA, section 10.1, report a breach of security safeguards that creates a real risk of significant harm (As soon as feasible): “As soon as feasible after the organization determines that the breach has occurred.” The Act sets no hour figure. Keep a record of every breach, reportable or not (s 10.3); the Commissioner’s guidance puts the period at two years.
- PIPEDA, section 10.1, notify each affected individual, directly and conspicuously (As soon as feasible): Runs from determining that the breach has occurred, unless the law prohibits notifying.
- PIPEDA, section 10.2, notify another organisation or government institution of the breach (As soon as feasible): The register marks this as not owed on the inputs given. Condition: Owed when you notify individuals and believe the other body may be able to reduce or mitigate the risk of harm.
- OSFI Technology and Cyber Security Incident Reporting Advisory, report a technology or cyber security incident, in writing on osfi’s reporting form (24 hours): “Within 24 hours, or sooner if possible.” The Advisory names no starting point, so the tool counts from awareness, the earliest. Regular updates follow until the incident is contained.
- Critical Cyber Systems Protection Act, report a cyber security incident affecting a critical cyber system, then tell your regulator (Assented to 15 June 2026; Part 2 comes into force by order, and designated operators are named by order. The period will be prescribed by regulation, at most 72 hours.): **Not in force:** Assented to 15 June 2026; Part 2 comes into force by order, and designated operators are named by order. The period will be prescribed by regulation, at most 72 hours. The register marks this as not owed on the inputs given.

## Gaps

What the register itself reports as unsettled, pending or absent for this market.

- `check`: OSFI Guideline B-10, as a third party (for `service_provider_to_ca_frfi`). B-10 binds your customer, and reaches you through your contract: expect terms requiring you to report events to them in a timely manner, and to support their oversight.
- `pending`: Critical Cyber Systems Protection Act (for `ca_vital_service`). Assented to on 15 June 2026. It covers telecommunications, interprovincial pipelines and power lines, nuclear energy, federally regulated transport, banking, and clearing and settlement. A designated operator will report a cyber security incident to the Communications Security Establishment within a prescribed period of no more than 72 hours. Part 2 comes into force on a day fixed by order, and the classes of designated operators are set by order too. Check both before treating it as binding.
- The register states no fixed period: PIPEDA, section 10.1, "As soon as feasible". “As soon as feasible after the organization determines that the breach has occurred.” The Act sets no hour figure. Keep a record of every breach, reportable or not (s 10.3); the Commissioner’s guidance puts the period at two years.
- The register states no fixed period: PIPEDA, section 10.1, "As soon as feasible". Runs from determining that the breach has occurred, unless the law prohibits notifying.
- The register states no fixed period: PIPEDA, section 10.2, "As soon as feasible".
- Not in force: Critical Cyber Systems Protection Act. Assented to 15 June 2026; Part 2 comes into force by order, and designated operators are named by order. The period will be prescribed by regulation, at most 72 hours.
- The register says, of Personal Information Protection and Electronic Documents Act (PIPEDA): "Keep a record of every breach, reportable or not (s 10.3); the Commissioner’s guidance puts the period at two years. Some provinces, Quebec among them, have their own private-sector privacy laws, which this tool does not cover."
- The incident-clock endpoint takes no input for `ca_personal_data`, `ca_frfi`, `service_provider_to_ca_frfi`, `ca_vital_service`: any reporting duty under the instruments those inputs return is in the cautions above, not in the clocks table.

---

<!-- provenance
mirrors: bitscore.in connector (generated)
verified: 2026-11-16
next-review: 2027-02-28
-->
