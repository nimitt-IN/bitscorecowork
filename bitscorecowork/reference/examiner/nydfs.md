# Examiner crosswalk: US, NYDFS 23 NYCRR Part 500

> Part of the examiner crosswalk. Read the rules and the presentation template in
> [`../examiner-crosswalk.md`](../examiner-crosswalk.md) before using this file. An external finding is
> evidence, not a finding of non-compliance: say "an examiner could cite this under clause X".
> Strength labels: **direct** = the clause names the control; **indicative** = the finding suggests
> weakness in a broader obligation. Vector groups: **Compromised Systems** = Botnet Infections,
> Malware Servers, Potentially Exploited, Spam Propagation, Unsolicited Communications.

**Instrument mapped.** 23 NYCRR Part 500 as amended by the Second Amendment, effective 1 November
2023. Text read: the Department's published full text of the Second Amendment, which it marks as
not the official version of the regulation:
https://www.dfs.ny.gov/system/files/documents/2023/12/rf23_nycrr_part_500_amend02_20231101.pdf
(Cybersecurity Resource Center: https://www.dfs.ny.gov/industry_guidance/cybersecurity). The
official compilation is the NYCRR; confirm section text there before a filing. All transitional
periods in section 500.22 had ended by 1 November 2025.

**Applicability.** Covered entities are those operating under a licence, registration, charter or
similar authorisation under New York's Banking, Insurance or Financial Services Law. Ask about
exemptions first: a **limited exemption** under 500.19(a) (fewer than 20 employees and independent contractors,
under US$7.5 million gross annual revenue or under US$15 million year-end total assets, each as
the section defines it) removes 500.5, 500.14(a)(1),
(a)(2) and (b), 500.15 and 500.16 among others, so the rows citing those sections fall away.
**Class A companies** (500.1) carry extra duties in 500.7(c) and 500.14(b). Part 500 protects
"nonpublic information" and "information systems"; several sections bite only where nonpublic
information is involved, which outside-in data cannot establish.

| Risk vector(s) | Clause | What the clause requires | Why an outside-in finding is evidence | Strength |
| --- | --- | --- | --- | --- |
| Compromised Systems (all five) | 500.14(a)(2) | Risk-based controls "designed to protect against malicious code", including web and email filtering | An infected or spam-emitting host shows malicious code got past those controls | direct |
| Compromised Systems (all five) | 500.2(b)(3); 500.14(b) (Class A) | The programme must detect cybersecurity events; Class A companies need endpoint detection and response and centralised logging and alerting | Compromise visible to outsiders raises the question of whether it was detected | indicative |
| SPF, DKIM, DMARC | No specific clause | Part 500 does not name email authentication. 500.14(a)(2) covers filtering inbound mail for malicious content, which is a different control. Do not cite it for SPF, DKIM or DMARC | n/a | no specific clause |
| TLS/SSL Configurations, TLS/SSL Certificates | 500.15(a) | A written policy requiring "encryption that meets industry standards" for nonpublic information in transit over external networks and at rest | Deprecated protocols or weak ciphers on a public endpoint fall short of industry standards. Whether nonpublic information crosses that endpoint is internal | direct for protocol and cipher weakness; indicative for certificate expiry |
| Open Ports (remote-administration services such as RDP, VNC, Telnet) | 500.7(a)(5) | "disable or securely configure all protocols that permit remote control of devices" | A remote-control protocol reachable from the internet is the thing the clause names | direct |
| Open Ports (other services) | 500.2(b)(2); 500.3(g) | Defensive infrastructure against unauthorised access; a policy on systems and network security | An exposed database or legacy service suggests a perimeter gap. Ports are not named | indicative |
| Web Application Security | 500.8(a); 500.5(a) | Secure development practices for in-house applications and procedures to test externally developed ones; penetration testing and scanning | Weak controls on a live application are what such testing reports | indicative |
| Critical Vulnerability Management | 500.5(c) | "timely remediate vulnerabilities", prioritised by the risk they pose | A known-exploited CVE long open on a public asset speaks directly to timeliness | direct |
| Critical Vulnerability Management | 500.5(a)(2), (b) | Automated scans at a risk-based frequency and after material changes; a process to be promptly informed of new vulnerabilities | A CVE visible to an outside scanner should have been visible to the entity's own | direct |
| Server Software, Desktop Software, Mobile Software | 500.13(a)(1)(iv); 500.3(c) | Asset inventory tracking each asset's "support expiration date"; a policy covering end of life management | Unsupported software in service should appear in that inventory. The clause requires tracking, not removal | indicative |
| Insecure Systems; File Sharing | 500.3(a), (g); 500.14(a)(1) | Policies on information security and network security; monitoring of authorised users' activity | Unexpected endpoint software or peer-to-peer traffic suggests policy is not enforced. Neither is named | indicative |
| Public Disclosures (security incidents) | 500.16(a)(1) | An incident response plan covering response, remediation of identified weaknesses and root cause analysis | A disclosed incident is a prompt to ask for that analysis | indicative |
| Vendor findings (portfolio use) | 500.11(a)(3), (a)(4) | Due diligence on third-party service providers' cybersecurity practices and periodic assessment based on risk | A provider's external posture is evidence for both | indicative |

**Context only (informational vectors).** Exposed Credentials: no clause names leaked
credentials; 500.12 (multi-factor authentication for any individual accessing any information
system) is the control that limits their value, and it is internal. DNSSEC, Web Application
Headers, Domain Squatting: no specific clause.

**Cannot be seen from outside.** MFA (500.12), access privilege reviews (500.7), the asset
inventory itself (500.13), training, the annual penetration test, backups and their testing
(500.16), notices to the superintendent and the annual certification (500.17).

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight. Regulatory names and
texts belong to their issuing bodies; references here are indicative only and not legal advice.

<!-- provenance
mirrors: the issuing regulator's own text (dfs.ny.gov, Second Amendment to 23 NYCRR 500) — not a bitscore.in registry
verified: 2026-12-20
next-review: 2027-03-20
-->
