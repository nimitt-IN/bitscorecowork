# Examiner crosswalk: India, RBI Directions, 2026

> Part of the examiner crosswalk. Read the rules and the presentation template in
> [`../examiner-crosswalk.md`](../examiner-crosswalk.md) before using this file. An external finding is
> evidence, not a finding of non-compliance: say "an examiner could cite this under clause X".
> Strength labels: **direct** = the clause names the control; **indicative** = the finding suggests
> weakness in a broader obligation. Vector groups: **Compromised Systems** = Botnet Infections,
> Malware Servers, Potentially Exploited, Spam Propagation, Unsolicited Communications.

**Instrument mapped.** Reserve Bank of India (Commercial Banks – Cybersecurity, Technology: Risk,
Resilience and Assurance Framework) Directions, 2026, RBI/DoS/2026-27/410,
DoS.CO.CSITEG.4/31.01.015/2026-27, 31 July 2026, text "Updated as on October 01, 2026".
Source: https://rbi.org.in/scripts/NotificationUser.aspx?Mode=0&Id=13643

**Who it binds (para 3).** Banking companies other than Small Finance Banks, Payments Banks and
Local Area Banks, corresponding new banks and the State Bank of India. A foreign bank operating
through branches is on "comply or explain" for Chapters II, III, IV and VII and for listed
Chapter V paragraphs (para 4), including 98, 110, 114, 126, 140 and 151 to 155. Say so when the
subject is a foreign bank branch.

**The other six Directions of 31 July 2026.** Paragraph numbers below are for 410 only. All six
siblings were read the same day and compared paragraph by paragraph:

| Entity class | Reference | Same provisions? | How to convert a 410 paragraph cited below |
| --- | --- | --- | --- |
| Small Finance Banks | RBI/DoS/2026-27/419 | Yes, same text | Subtract 1 (410 has an extra para 4 for foreign banks) |
| Payments Banks | RBI/DoS/2026-27/428 | Yes, same text | Subtract 1 |
| All India Financial Institutions | RBI/DoS/2026-27/456 | Yes, near-identical text; no ATM-switch paras | Subtract 1 for paras 37 to 129; subtract 5 for paras 140 to 194; subtract 6 for paras 214 to 216 |
| Credit Information Companies | RBI/DoS/2026-27/470 | Yes, near-identical text; no ATM-switch paras | As for AIFIs |
| Urban Co-operative Banks | RBI/DoS/2026-27/437 | **No.** Organised by Level I to IV, different numbering | Not mapped at paragraph level in 1.0 |
| NBFCs | RBI/DoS/2026-27/461 | **No.** Three alternative chapters by layer and asset size | Not mapped at paragraph level in 1.0 |

Regional Rural Banks and Local Area Banks have no instrument in this family. For UCBs and NBFCs
cite the chapter theme from [`../india/rbi.md`](../india/rbi.md) and say the paragraph must be read off the
instrument. Always tell the user to confirm a converted paragraph number against their own
Direction.

| Risk vector(s) | Clause (410) | What the clause requires | Why an outside-in finding is evidence | Strength |
| --- | --- | --- | --- | --- |
| Botnet Infections, Malware Servers, Potentially Exploited | Paras 144, 145 | A defence against malicious code "at multiple points"; anti-malware with behavioural detection on endpoints, servers and gateways, centrally monitored | A host seen talking to command-and-control or serving malware shows malicious code ran or was hosted despite those defences | direct |
| Compromised Systems (all five) | Paras 75, 77 | Detect and remedy unusual activity on systems and endpoints; multi-layered boundary defences with "real-time filtering of inbound and outbound network traffic" | Infection, spam or scanning traffic leaving the bank's address space is outbound traffic that was not filtered or detected | indicative |
| Compromised Systems (all five) | Para 143; Ch VI paras 214, 215 | A CSOC for continuous surveillance; log collection, SIEM correlation and alerting on abnormal activity | Infections visible to outsiders for days raise the question of whether the CSOC saw them | indicative |
| DMARC | Para 120 | Implement a DMARC "solution for the email domains", and press vendors and partners to do the same | A domain with no DMARC record, or one not at enforcement, is directly observable | direct |
| SPF, DKIM | Para 117 | Secure mail with "measures to prevent email spoofing" and look-alike domain abuse | SPF and DKIM are the standard anti-spoofing measures; the clause names the outcome, not the two protocols | direct (control named; SPF and DKIM not named) |
| TLS/SSL Configurations; TLS/SSL Certificates only where the finding is a short key or a deprecated signature algorithm or protocol (never for expiry alone: next row) | Para 140 | "key length, algorithms, cipher suites and applicable protocols" in transmission channels must be strong and not deprecated | Weak protocols, cipher suites, short keys or deprecated signature algorithms on a public endpoint are exactly what the clause lists | direct |
| TLS/SSL Certificates that are expired, mismatched or otherwise invalid; plaintext services | Para 106 (also 51) | Protect data in transit using secure protocols; data-leak strategy covers data in transmission | An expired or mismatched certificate, or plaintext service, weakens protection in transit. Certificate expiry itself is not named | indicative |
| Open Ports | Paras 77, 71, 66 | Properly configured firewalls and boundary defences; network devices configured appropriately; documented secure baselines | An exposed database, remote-administration or legacy service port suggests a boundary rule or baseline gap. Ports are not named | indicative |
| Web Application Security | Paras 84 to 86, 150 | Address vulnerabilities against baselines such as OWASP; periodic security testing and VA/PT of internet-facing web applications | Missing or weak browser-side security controls on a live site are the kind of issue such testing is meant to catch | indicative |
| Critical Vulnerability Management | Para 58 | Apply security patches expeditiously; a mechanism to deploy patches for actively exploited critical vulnerabilities under an emergency process | A known-exploited CVE still present on an internet-facing asset speaks directly to patch speed | direct |
| Critical Vulnerability Management | Paras 99, 100 | Apply patches "in a timely manner" to minimise the number of vulnerable systems and "the duration of exposure"; track patch status | Bitsight's remediation timing is an outside measure of duration of exposure | direct |
| Critical Vulnerability Management | Para 153 (with 149 to 151) | Fix vulnerabilities identified by VA/PT in a time-bound manner and avoid recurrence of known CVEs; VA six-monthly and PT annually on critical and customer-facing systems | A CVE open across assessment cycles suggests closure is not sustained. The VA/PT records are internal | indicative |
| Server Software, Desktop Software, Mobile Software | Para 37 (also 38) | "avoid using outdated and unsupported hardware or software" and monitor end-of-support dates; technology refresh before end of support | Unsupported server, operating-system or browser versions observed in traffic are the thing the clause names | direct |
| Insecure Systems, Desktop Software, Mobile Software | Paras 66, 100 | Baseline configurations for endpoints and mobile devices; track patch status of software on internet-connected end-user devices | Endpoints seen with outdated or misconfigured software suggest baseline or patch tracking gaps | indicative |
| File Sharing | Paras 56, 57 | Inventory of authorised software; mechanism to block and identify unauthorised software on end-user devices | Peer-to-peer file-sharing traffic from the bank's network implies such software ran | indicative |
| Public Disclosures (security incidents) | Paras 175, 181 | Incident response and recovery policy; analyse incidents for severity, impact and root cause | A disclosed incident is a prompt to ask for the root-cause analysis and corrective actions | indicative |
| Vendor findings (portfolio use) | Paras 117, 120, 126 to 129 | Require partners and vendors to secure mail; vendor risk assessment and ongoing oversight. Paras 126 to 135 apply only to IT arrangements outside the 2025 outsourcing Directions | A vendor's external posture is evidence for ongoing oversight. State which instrument you assumed | indicative |

**Context only (informational vectors).** Exposed Credentials: para 107 (protect user access
credentials against leakage). Domain Squatting: para 148 (anti-phishing and anti-rogue app
services) and para 117 (look-alike domain abuse). DNSSEC, Web Application Headers: no specific
clause.

**Cannot be seen from outside.** Board and committee approvals, CISO reporting line, MFA for
privileged users (para 110), VA/PT reports and their quarterly closure status (para 161), DR
drills, backup restoration, whether an incident reached DAKSH within six hours of detection
(para 182), CSOC staffing, IS Audit.

**Limits.** The paragraph conversion table covers only the paragraphs cited in this file. This file
complements the chapter-level RBI table in [`../india/rbi.md`](../india/rbi.md); paragraph
references still need the entity's own confirmation against its Direction.

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight. Regulatory names and
texts belong to their issuing bodies; references here are indicative only and not legal advice.

<!-- provenance
mirrors: the issuing regulator's own text (rbi.org.in, all seven Directions of 31 July 2026) — not a bitscore.in registry
verified: 2026-12-20
next-review: 2027-03-20
-->
