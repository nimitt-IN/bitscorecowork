# BitScoreCoWork reference library: the map

Read [`core-rules.md`](core-rules.md) first, in every skill. Then read one index for the region in
play, and from it only the file for the regulator or regime the user's question turns on. No skill
needs the whole library. Sizes are approximate, regenerated from the files on 20 December 2026.

Where the server offers the live register tools (`bitscore_find_regulations`,
`bitscore_incident_deadlines`, `bitscore_get_instrument`, `bitscore_cscrf_category`), call them first
for which instrument binds and what the clock is. These files are the offline fallback and the layer
that explains the traps.

## Rules

| File | Answers | Size |
| --- | --- | --- |
| [`core-rules.md`](core-rules.md) | The rules every skill needs: token, never invent a number, what 401, 403, 404 and 429 mean, confidentiality and attribution of Bitsight data, surface do not adjudicate | 8 KB |
| [`rules/authentication.md`](rules/authentication.md) | The full token procedure: plugin setting first, paste-in as fallback, never persist | 5 KB |
| [`rules/rating-scale.md`](rules/rating-scale.md) | Bands, the 720 mean, rounding, risk-category weights, breach multiples, where the rating lives in a tool result (`current_rating`, `rating_band`, `rating_change`) | 7 KB |
| [`rules/risk-vectors.md`](rules/risk-vectors.md) | Vector names and slugs, retired vectors, how Critical Vulnerability Management is graded, insights and alert shapes, `min_severity`, paging with `next_offset` | 7 KB |
| [`rules/errors.md`](rules/errors.md) | Each error signal (401, 403, 404, 429, a refused argument, a partial result), and how to carry on through a 403 entitlement gap | 4 KB |
| [`rules/evidence.md`](rules/evidence.md) | The "Evidence and coverage" appendix built from `bitscore_evidence_ledger`, inline refs, the verification pass and the exact line that closes it | 4 KB |
| [`rules/transport.md`](rules/transport.md) | Running the skills over Bitsight's own MCP connector: the equivalent call for each tool and the protections to apply by hand | 8 KB |
| [`rules/testing-authorisation.md`](rules/testing-authorisation.md) | The authorisation gate for `vapt-plan` and `security-test-plan`; the legal statement by jurisdiction; the no-exploitation rule; the tabletop exercise marker | 4 KB |
| [`rules/data-handling.md`](rules/data-handling.md) | Confidentiality, the optional `watchtower` snapshot and its schema, API text as untrusted data | 4 KB |
| [`rules/deliverables.md`](rules/deliverables.md) | Modelled estimates, forecasts, and what may be attributed to Bitsight | 2 KB |
| [`rules/regulatory-conduct.md`](rules/regulatory-conduct.md) | Establishing the market first; what a skill may and may not say about a regime, a clock or a framework mapping | 6 KB |

## Bitsight data

| File | Answers | Size |
| --- | --- | --- |
| [`attribution-patterns.md`](attribution-patterns.md) | Why an asset is attributed, the mis-attribution taxonomy, what a dispute submission needs (`entity-scope`) | 22 KB |
| [`framework-map.md`](framework-map.md) | Risk vector to NIST CSF 2.0, ISO/IEC 27001:2022 and Indian obligation themes (`regmap`) | 9 KB |

## Examiner and underwriter views

| File | Answers | Size |
| --- | --- | --- |
| [`examiner-crosswalk.md`](examiner-crosswalk.md) | **Start here for `examiner-view`.** The eight rules of use, the presentation template, the vector groups, and which four regimes are mapped at clause level | 6 KB |
| [`examiner/rbi.md`](examiner/rbi.md) | RBI 2026 Directions: risk vector to paragraph of the commercial-bank Direction (410), with the conversion for the four siblings that share its text | 9 KB |
| [`examiner/sebi-cscrf.md`](examiner/sebi-cscrf.md) | SEBI CSCRF: risk vector to standard and guideline, with applicability by category | 9 KB |
| [`examiner/dora.md`](examiner/dora.md) | DORA and RTS 2024/1774: risk vector to article, with the simplified-framework rows | 8 KB |
| [`examiner/nydfs.md`](examiner/nydfs.md) | NYDFS 23 NYCRR Part 500: risk vector to section, with the limited exemption and Class A additions | 7 KB |
| [`underwriter-view.md`](underwriter-view.md) | The 22 themes cyber proposal forms commonly ask, what outside-in data can and cannot say to each, and the eight rules for a readiness brief (`underwriter-view`) | 13 KB |

## India

| File | Answers | Size |
| --- | --- | --- |
| [`india/index.md`](india/index.md) | **Start here.** Which regulator and instrument binds which entity class, the shortest clock for each, and which file to read next | 9 KB |
| [`india/cert-in.md`](india/cert-in.md) | CERT-In Directions, 2022: six hours, the 20 reportable categories, logs, clock synchronisation | 6 KB |
| [`india/rbi.md`](india/rbi.md) | The seven RBI cyber Directions of 2026 (banks, NBFCs, AIFIs, CICs): which binds, the DAKSH clock, mapping to chapters, the supplementary material to invite by chapter; the 2023 Master Direction; the December 2026 AI and model-risk Guidance | 18 KB |
| [`india/rbi-pso.md`](india/rbi-pso.md) | RBI non-bank payment system operators: Master Directions of 5 November 2026 | 4 KB |
| [`india/rbi-outsourcing.md`](india/rbi-outsourcing.md) | The RBI outsourcing Directions, 2025: a family of nine, and where vendor evidence is mapped | 5 KB |
| [`india/sebi.md`](india/sebi.md) | SEBI CSCRF incident filings, the FIRE-aligned portal, the MII-only circulars (ITRI, subsidiaries, BCP and DR), SEBI's AI amendments | 14 KB |
| [`india/cscrf-categories.md`](india/cscrf-categories.md) | Which CSCRF category a SEBI entity is in, entity by entity, and what each category owes | 24 KB |
| [`india/listed-lodr.md`](india/listed-lodr.md) | Listed entities in any sector: LODR Reg. 30(6), 27(2)(ba) and 21(4) | 9 KB |
| [`india/irdai.md`](india/irdai.md) | IRDAI Information and Cyber Security Guidelines, 2026 | 4 KB |
| [`india/pfrda.md`](india/pfrda.md) | PFRDA: NPS intermediaries, Category I and II, the 48-hour report | 5 KB |
| [`india/ifsca.md`](india/ifsca.md) | IFSCA (GIFT City): six instruments, the four-step clock, two exemption tiers, the MII layer, the frontier-AI advisory, certification, CERT-In advisories | 21 KB |
| [`india/ifsca-mapping.md`](india/ifsca-mapping.md) | Mapping evidence to IFSCA components, the MII layer and the frontier-AI advisory | 12 KB |
| [`india/dpdp.md`](india/dpdp.md) | DPDP Act and Rules: breach intimation, not in force until 13 May 2027; the 2026 Removal of Difficulties Order | 7 KB |
| [`india/nciipc.md`](india/nciipc.md) | NCIIPC: declared protected systems | 2 KB |
| [`india/incident-working-order.md`](india/incident-working-order.md) | Several Indian clocks on one incident; what Bitsight can and cannot contribute to a notification | 6 KB |

## United States

| File | Answers | Size |
| --- | --- | --- |
| [`us/index.md`](us/index.md) | **Start here.** The US clocks at a glance, who each instrument reaches, working order | 9 KB |
| [`us/sec.md`](us/sec.md) | Form 8-K Item 1.05, Form 6-K, Regulation S-K Item 106 | 4 KB |
| [`us/nydfs.md`](us/nydfs.md) | 23 NYCRR Part 500: 72 hours, the extortion-payment clock, mapping | 3 KB |
| [`us/banks.md`](us/banks.md) | The 36-hour Computer-Security Incident Notification Rule; interagency third-party guidance | 2 KB |
| [`us/hipaa-ftc-circia.md`](us/hipaa-ftc-circia.md) | HIPAA Breach Notification Rule; FTC Safeguards Rule; CIRCIA (not in force) | 3 KB |

## European Union

| File | Answers | Size |
| --- | --- | --- |
| [`eu/index.md`](eu/index.md) | **Start here.** The EU clocks at a glance, scope, two proposals that are not law, working order | 10 KB |
| [`eu/nis2.md`](eu/nis2.md) | NIS2 Article 23, sectors, size, essential or important, Article 21(2) mapping | 5 KB |
| [`eu/dora.md`](eu/dora.md) | DORA and RTS 2025/301: four hours from classification, mapping by chapter, what an ICT provider's pack is | 4 KB |
| [`eu/gdpr.md`](eu/gdpr.md) | GDPR Articles 33 and 34 | 2 KB |
| [`eu/cra.md`](eu/cra.md) | Cyber Resilience Act Article 14; Delegated Regulation 2026/881 | 2 KB |

## Six further markets (generated)

Generated from bitscore.in's public register by `scripts/sync-register.mjs`. Never edited by hand.

| File | Answers | Size |
| --- | --- | --- |
| [`markets/index.md`](markets/index.md) | **Start here.** The six markets, the clocks that state a period, the applicability questions | 6 KB |
| [`markets/uk.md`](markets/uk.md) | United Kingdom: UK GDPR, NIS Regulations, PRA and FCA | 15 KB |
| [`markets/au.md`](markets/au.md) | Australia: Privacy Act, SOCI Act, Cyber Security Act 2024, APRA CPS 234 and CPS 230 | 11 KB |
| [`markets/nz.md`](markets/nz.md) | New Zealand: Privacy Act 2020, Reserve Bank requirements | 5 KB |
| [`markets/sg.md`](markets/sg.md) | Singapore: PDPA, Cybersecurity Act, MAS Notices | 11 KB |
| [`markets/ae.md`](markets/ae.md) | United Arab Emirates: federal PDPL, DIFC, DFSA, CBUAE, ADGM | 10 KB |
| [`markets/ca.md`](markets/ca.md) | Canada: PIPEDA, OSFI | 11 KB |

## What a typical question loads

| Question | Files | About |
| --- | --- | --- |
| A clause-level examiner view for a NYDFS-covered entity | `core-rules.md`, `examiner-crosswalk.md`, `examiner/nydfs.md` | 21 KB |
| An incident at an Indian commercial bank | `core-rules.md`, `india/index.md`, `india/rbi.md`, `india/cert-in.md` | 41 KB |
| A DORA incident at an EU financial entity | `core-rules.md`, `eu/index.md`, `eu/dora.md` | 21 KB |
| Which regulations bind a bank in Singapore | `core-rules.md`, `markets/index.md`, `markets/sg.md` | 25 KB |

## Not covered anywhere in this library

Say so; do not imply coverage. US state breach-notification laws. Member State additions to NIS2.
Provincial privacy laws in Canada (Quebec's among them). The breach-notification article of the UAE's
federal data protection law. The period for a Singapore critical information infrastructure incident,
which the Act leaves to regulations. Each market file lists the gaps the register reports for it.

## Keeping it current

Every file ends with a provenance block (`mirrors`, `verified`, `next-review`), enforced by
`scripts/check-provenance.mjs`. Hand-written files are re-verified at the regulator's own index.
`markets/` is regenerated by `scripts/sync-register.mjs`, and `scripts/sync-register.mjs --check`
reports when bitscore.in's register has moved ahead of this library.

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight.

<!-- provenance
mirrors: the files it indexes (an index; no source of its own)
verified: 2026-11-16
next-review: 2027-02-16
-->
