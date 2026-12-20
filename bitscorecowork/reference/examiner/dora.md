# Examiner crosswalk: EU, DORA and the RTS on ICT risk management

> Part of the examiner crosswalk. Read the rules and the presentation template in
> [`../examiner-crosswalk.md`](../examiner-crosswalk.md) before using this file. An external finding is
> evidence, not a finding of non-compliance: say "an examiner could cite this under clause X".
> Strength labels: **direct** = the clause names the control; **indicative** = the finding suggests
> weakness in a broader obligation. Vector groups: **Compromised Systems** = Botnet Infections,
> Malware Servers, Potentially Exploited, Spam Propagation, Unsolicited Communications.

**Instruments mapped.** Regulation (EU) 2022/2554 (DORA), applying from 17 January 2025, Articles
5 to 16, 17, 24, 25, 28: https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32022R2554
Commission Delegated Regulation (EU) 2024/1774 (RTS on ICT risk management tools, methods,
processes and policies): https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32024R1774
Both read in the Official Journal text.

**Applicability.** Establish that the entity is a financial entity within DORA Article 2 and
which framework applies. Entities under the **simplified framework** (DORA Art 16(1): small and
non-interconnected investment firms and the other classes listed there) are outside Articles 5 to
15 and RTS Title II; for them use the last row of the table (RTS Title III). Microenterprises are
exempt from several paragraphs cited here (for example Art 8(7), Art 24). DORA and the RTS mostly
require policies and procedures to contain specified elements, so most rows are "the procedure
must provide for X": the finding is evidence about how the procedure works in practice.

| Risk vector(s) | Clause | What the clause requires | Why an outside-in finding is evidence | Strength |
| --- | --- | --- | --- | --- |
| Compromised Systems (all five) | DORA Art 10(1), (3); RTS Art 23(2)(b) | Mechanisms to "promptly detect anomalous activities"; resources to monitor ICT anomalies and cyber-attacks; alerting tools at least for assets supporting critical or important functions | An infection visible to outsiders is an anomaly the mechanism should have caught | indicative |
| Compromised Systems (all five) | RTS Art 11(2)(d) | The data and system security procedure must identify security measures against malicious code | A host under external control suggests those measures did not hold on that system | indicative |
| SPF, DKIM, DMARC | No specific clause | Neither DORA nor the RTS names email authentication. The nearest general duty is DORA Art 9(2) (authenticity and integrity of data in transit). Do not cite it as an email-authentication requirement | n/a | no specific clause |
| TLS/SSL Configurations | RTS Art 6(2)(a), (c); DORA Art 9(2), 9(3)(a) | Encryption policy with rules for data in transit and for "traffic with external parties"; ensure the security of the means of transfer of data | Protocols and ciphers on public endpoints show how external traffic is actually encrypted | direct |
| TLS/SSL Configurations | RTS Art 6(3), (4) | Select cryptographic techniques by leading practices and standards; update cryptographic technology as cryptanalysis develops, or record mitigations with reasons (Art 6(5)) | Deprecated protocols or weak ciphers in service are the case these paragraphs address | direct |
| TLS/SSL Certificates | RTS Art 7(4), (5) | A register of certificates for at least assets supporting critical or important functions; "prompt renewal of certificates in advance of their expiration" | An expired certificate on a public host is directly observable | direct |
| TLS/SSL Configurations, TLS/SSL Certificates | RTS Art 13, point (e); Art 14(1)(a) | Encrypt network connections over public networks; protect availability, authenticity, integrity and confidentiality of data during network transmission | Plaintext or weakly protected public services bear on both | indicative |
| Open Ports | RTS Art 13, points (g), (h), (k) | Secure traffic between internal networks and the internet; defined process for and regular review of firewall rules; secure configuration baseline and hardening of network devices | An exposed administrative or database port suggests a rule that review should have removed. Ports are not named | indicative |
| Open Ports | RTS Art 4(2)(b)(vii) | Asset records must show whether each ICT asset is or can be "exposed to external networks, including the internet" | An exposed service the entity did not know of points to an inventory gap | indicative |
| Web Application Security | RTS Art 16(3); DORA Art 25(1) | Security testing for internet-exposed systems and applications; a testing programme including vulnerability assessments and scans and penetration testing | Weak controls on a live application are what such testing reports | indicative |
| Critical Vulnerability Management | DORA Art 9(4)(f); RTS Art 10(3), (4)(d) | Documented policies for patches and updates; patch procedures that set deadlines for installation and escalation when they cannot be met | Time-to-remediate observed from outside can be set against the entity's own deadlines | direct |
| Critical Vulnerability Management | RTS Art 10(2)(b), (f), (g) | Automated vulnerability scanning, at least weekly for assets supporting critical or important functions; prioritise patches; monitor and verify remediation | A long-open CVE on a public asset suggests scanning or verification is not effective | direct |
| Server Software, Desktop Software, Mobile Software | RTS Art 4(2)(b)(ix); RTS Art 8(2)(a)(iii); DORA Art 8(7) | Record support end dates for ICT assets; identify and control legacy ICT systems; assess legacy systems at least yearly | Unsupported software in service should appear in those records with a risk assessment | direct |
| Insecure Systems | RTS Art 11(2)(b) | A secure configuration baseline that minimises exposure, verified regularly | Misconfigured or unexpected endpoint software suggests baseline drift | indicative |
| File Sharing; Insecure Systems | RTS Art 11(2)(c) | Measures to ensure "only authorised software is installed" on systems and endpoints | Peer-to-peer file-sharing traffic implies unauthorised software ran | indicative |
| Public Disclosures (security incidents) | DORA Art 17(1), (2); Art 13(2) | An incident management process that records incidents and finds root causes; post-incident reviews after major incidents | A disclosed incident is a prompt to ask for the record and the review | indicative |
| Vendor findings (portfolio use) | DORA Art 28(4)(d), 28(5); RTS Art 10(2)(c) | Due diligence on prospective ICT providers; contract only with providers meeting appropriate information security standards; verify that providers handle vulnerabilities | A provider's external posture is evidence for due diligence and for ongoing monitoring | indicative |
| Simplified framework entities: Critical Vulnerability Management, Software currency, TLS, Open Ports | RTS Art 34(d), (e); Art 35(a), (c), (d) | Scan and deploy patches; "manage the risks related to outdated, unsupported, or legacy ICT assets"; protect data in transit; secure traffic between internal networks and the internet | As above, for entities within DORA Art 16(1) | direct for patching and unsupported assets; indicative for the rest |

**Context only (informational vectors).** Exposed Credentials: RTS Art 34(i) (simplified
framework) requires measures to identify "possible information leakages"; otherwise no specific
clause. DNSSEC, Web Application Headers, Domain Squatting: no specific clause.

**Cannot be seen from outside.** The ICT risk management framework and its review, the register
of information, TLPT, strong authentication (RTS Art 21, point (f)(ii)), backup and restoration,
incident classification and reporting under Articles 18 and 19.

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight. Regulatory names and
texts belong to their issuing bodies; references here are indicative only and not legal advice.

<!-- provenance
mirrors: the Official Journal texts on EUR-Lex (32022R2554, 32024R1774) — not a bitscore.in registry
verified: 2026-12-20
next-review: 2027-03-20
-->
