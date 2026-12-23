# CERT-In Directions, 2022: the baseline that reaches nearly everyone

The six-hour clock that binds almost every Indian entity, whatever its sector, and the standing log and clock-synchronisation directions.

Part of the India library: [`index.md`](index.md) routes between the files, and the reading rules there
(a drafting aid, not legal advice; applicability is the entity's determination) apply to this file.

**Confidence: Primary.** Published text read directly.

| | |
| --- | --- |
| **Instrument** | Directions under sub-section (6) of section 70B of the Information Technology Act, 2000 relating to information security practices, procedure, prevention, response and reporting of cyber incidents for Safe & Trusted Internet |
| **Reference** | No. 20(3)/2022-CERT-In, Ministry of Electronics and Information Technology (MeitY) |
| **Dated** | 28 April 2022 |
| **In force** | 60 days after issue, i.e. from 27 June 2022 |
| **Source** | https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf |

**Who it binds.** "Any service provider, intermediary, data centre, body corporate and Government
organisation." That is deliberately wide — most Indian entities operating IT systems fall inside it,
which is why this is the baseline row for almost every incident.

**The clock.** Incidents of the kinds listed in Annexure I must be reported to CERT-In **within 6
hours of noticing such incidents or being brought to notice about such incidents**. Note both limbs:
a vendor, a researcher or a regulator telling you starts the clock exactly as your own detection does.

**Channel.** Email `incident@cert-in.org.in`; phone 1800-11-4949; fax 1800-11-6969. Current formats
are published on cert-in.org.in and change from time to time — check before filing.

**Annexure I — the 20 reportable categories** (cited to Rule 12(1)(a) of the CERT-In Rules, 2013):

1. Targeted scanning/probing of critical networks/systems
2. Compromise of critical systems/information
3. Unauthorised access of IT systems/data
4. Website defacement, or intrusion and unauthorised changes such as inserting malicious code or
   links to external websites
5. Malicious code attacks — virus, worm, Trojan, Bots, Spyware, Ransomware, Cryptominers
6. Attacks on servers (database, mail, DNS) and network devices such as routers
7. Identity theft, spoofing and phishing attacks
8. Denial of Service (DoS) and Distributed Denial of Service (DDoS) attacks
9. Attacks on critical infrastructure, SCADA and operational technology systems, and wireless networks
10. Attacks on applications such as E-Governance and E-Commerce
11. Data breach
12. Data leak
13. Attacks on Internet of Things (IoT) devices and associated systems, networks, software, servers
14. Attacks or incidents affecting digital payment systems
15. Attacks through malicious mobile apps
16. Fake mobile apps
17. Unauthorised access to social media accounts
18. Attacks or malicious/suspicious activities affecting cloud computing systems, servers, software,
    applications
19. Attacks or malicious/suspicious activities affecting systems, servers, networks, software or
    applications related to Big Data, Blockchain, virtual assets, virtual asset exchanges, custodian
    wallets, robotics, 3D and 4D printing, additive manufacturing, drones
20. Attacks or malicious/suspicious activities affecting systems, servers, software or applications
    related to Artificial Intelligence and Machine Learning

**Standing obligations that bite during an incident.** Two directions are usually discovered too
late, both worth checking *before* an incident rather than during one:

- **Logs.** All ICT system logs enabled and maintained securely for a **rolling 180 days**, and
  **maintained within Indian jurisdiction**. They must be provided to CERT-In with an incident report
  or when directed. CERT-In's own FAQ (May 2022) reads the location rule more loosely than the
  Directions' text: logs may be stored outside India provided they can be produced to CERT-In within
  a reasonable time (Q35), but logs and records of financial transactions for services offered in
  India stay within Indian jurisdiction (Q36). A logging pipeline that ends abroad therefore rests on
  a clarification, not on the Directions, and on being able to produce the logs quickly. Keeping a
  copy in India removes the argument. (Carried from bitscore.in, which read the FAQ on 23 Sep 2026.)
- **Clock synchronisation.** All ICT system clocks synchronised to the NTP servers of NIC or NPL, or
  to servers traceable to them. Entities spanning multiple geographies may use another accurate
  source provided it does not deviate from NPL/NIC. An incident timeline assembled from unsynchronised
  clocks is very hard to defend.
- **Point of Contact.** A designated PoC must be registered with CERT-In in the Annexure II format
  (to `info@cert-in.org.in`) and kept current. CERT-In directs all communications to the PoC.

**Penalty.** Failure to furnish information or non-compliance "may invite punitive action under
sub-section (7) of section 70B of the IT Act, 2000 and other laws as applicable."

**Care point:** the categories are broad and several — *targeted scanning/probing*, *data leak* — are
triggered well below the threshold most organisations think of as "a breach". Do not let a narrow
internal definition of "incident" quietly override Annexure I. The determination is still the
entity's to make, with its legal team; the skill's job is to put the category list in front of them.

## For a mapping pack

Covered entities must report specified cyber incidents within
**6 hours** of noticing them, and retain ICT logs for a rolling 180 days (within Indian jurisdiction, subject to CERT-In's FAQ Q35 and Q36, above). Ratings data
can evidence *monitoring*; it does not discharge a reporting obligation and does not tell you
whether one has arisen.

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight. Regulatory references are
indicative, are not legal advice, and must be confirmed against the current published text by the
user's compliance and legal team.

<!-- provenance
mirrors: bitscore.in lib/incident-clocks.ts, lib/regulations.ts
verified: 2026-12-23
next-review: 2027-03-23
carried-from-site: CERT-In FAQ Q35 and Q36 on log location (site read 2026-09-23)
-->
