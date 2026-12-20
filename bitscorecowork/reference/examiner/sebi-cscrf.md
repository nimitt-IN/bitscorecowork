# Examiner crosswalk: India, SEBI CSCRF

> Part of the examiner crosswalk. Read the rules and the presentation template in
> [`../examiner-crosswalk.md`](../examiner-crosswalk.md) before using this file. An external finding is
> evidence, not a finding of non-compliance: say "an examiner could cite this under clause X".
> Strength labels: **direct** = the clause names the control; **indicative** = the finding suggests
> weakness in a broader obligation. Vector groups: **Compromised Systems** = Botnet Infections,
> Malware Servers, Potentially Exploited, Spam Propagation, Unsolicited Communications.

**Instrument mapped.** Cybersecurity and Cyber Resilience Framework (CSCRF) for SEBI Regulated
Entities, SEBI/HO/ITD-1/ITD_CSC_EXT/P/CIR/2024/113, 20 August 2024 (205 pages).
Source: https://www.sebi.gov.in/sebi_data/attachdocs/aug-2024/1724326790365.pdf
Also read: clarifications of 31 December 2024 (2024/184) and technical clarifications of
28 August 2025 (2025/119). The April 2025 circular (2025/60) changes categorisation, not controls.

**How CSCRF is cited.** Standards are numbered per category (for example `PR.MA.S3`). Guidelines
sit in Part II under the standard(s) they implement and carry their own item numbers and an
**applicability column** (All REs; all except small-size and self-certification REs; MIIs and
Qualified REs; MIIs). Cite both, with the page. Establish the entity's category for the year first
([`cscrf-categories.md`](../india/cscrf-categories.md)): a guideline marked for MIIs and Qualified REs is
not an obligation of a small-size RE.

**Amendments that change how to cite.** PR.DS.S2 (data localisation) is in abeyance (2024/184).
Mobile application guidelines under PR.AA.S16 are recommendatory, and ISO 27001 for Qualified REs
is recommended, not mandatory (2025/119, paras 6.3, 6.11). The CSCRF definition of critical
systems (p. 26, restated in 2025/119 para 6.1) includes "Internet facing applications/ systems",
which is why outside-in findings usually sit on critical systems. An RE whose primary regulator is another body
(a bank acting as custodian or DP, say) is scoped by the principles of exclusivity and equivalence
in 2025/119 Part A: ask before applying CSCRF to shared infrastructure.

| Risk vector(s) | Clause | What the clause requires | Why an outside-in finding is evidence | Strength |
| --- | --- | --- | --- | --- |
| Botnet Infections, Malware Servers, Potentially Exploited | RS.MA.S5 and its guideline 1 (pp. 71, 123). MIIs and Qualified REs | Onboard to CERT-In's Cyber Swachhta Kendra to trace "bots and vulnerable service(s)" on public IP addresses, and close its alerts in a time-bound manner | Bitsight's botnet and exploited-host observations are the same class of signal on the same public addresses | direct |
| Compromised Systems (all five) | PR.AA.S15 guideline 1(a), (b) (p. 100). All REs except small-size and self-certification | Endpoint protection (EPP, EDR, XDR, anti-malware) to detect and respond; IPS to monitor the network for malicious activity | An infected or spam-emitting host shows malicious code ran on an endpoint or server | direct |
| Compromised Systems (all five) | DE.CM.S1 to S3 and guideline 1(a) (pp. 68, 118). All REs | SOC coverage and continuous monitoring for "timely detection of unauthorized or malicious activities", including on internet-exposed systems | Compromise visible to outsiders raises the question of whether monitoring detected it | indicative |
| Compromised Systems (all five) | PR.AA.S1/S2/S3/S7/S9 guideline 4(i) (p. 96) | Block malicious domains and IPs; refer to CSIRT-Fin and CERT-In advisories for C&C addresses | Traffic to known command-and-control addresses suggests the block lists are not applied | indicative |
| SPF, DKIM, DMARC | PR.AA.S1/S2/S3/S7/S9 guideline 4(g) (p. 96) | "REs shall implement SPF, DMARC, and DKIM for email security" | Presence and policy of all three records are directly observable in DNS | direct |
| TLS/SSL Configurations | PR.DS.S1 (p. 63); PR.DS.S1/S2/S3 guideline 1(a) (p. 105) | Protect data in transit with industry-standard encryption algorithms; data "encrypted in motion" using strong methods | Weak protocols or ciphers on a public endpoint show how data in transit is actually protected | direct |
| TLS/SSL Certificates | PR.DS.S4 guideline 5 (p. 108). All REs | "renew their digital certificates used in IT systems well in time" | An expired certificate on a public host is directly observable | direct |
| TLS/SSL Certificates, TLS/SSL Configurations | Annexure-I, items 1 to 3 (p. 161) | Illustrative measures: TLS for sensitive data over the internet; a valid, properly configured certificate; avoid insecure protocols such as FTP | The annexure describes the observed weakness, but it is illustrative, not a standard | indicative |
| Open Ports | PR.IP.S1 guideline "Hardening of Hardware and Software", items (c), (d) (p. 110). All REs | Block open ports not in use or exploitable; monitor all open ports; whitelist ports at the firewall by business use | An exposed, unneeded service port is the thing the guideline names | direct |
| Open Ports | PR.AA.S1/S2/S3/S7/S9 guideline 4(d) (p. 96); PR.AA.S10 to S12 guideline 2(b) (p. 99) | Whitelist IPs, ports and services for inbound and outbound traffic; RDP only on a need-to-use basis, with MFA, from whitelisted IPs | RDP or other remote-administration ports open to the internet contradict a whitelist approach | direct |
| Web Application Security | PR.IP.S15 guideline 1(a) (p. 113). All REs; PR.DS.S5 guideline 3 (p. 108; MIIs and Qualified REs) | Application security testing (DAST, SAST) against OWASP Top 10 and similar for software used on critical systems | Weak browser-side controls on a live application are what dynamic testing reports | indicative |
| Critical Vulnerability Management | PR.MA.S3 (p. 67) | Categorise patches by severity; "Critical patches shall be implemented at the earliest" | A known critical CVE unpatched on a public asset speaks directly to this standard | direct |
| Critical Vulnerability Management | PR.MA.S3 guideline 11 (p. 117). MIIs and Qualified REs | Maximum patch timelines: High 1 week, Moderate 2 weeks, Low 1 month; emergency patches per OEM timelines | Bitsight's first-seen and last-seen dates can be set against the stated limits | direct |
| Critical Vulnerability Management | PR.MA.S3 guidelines 1, 2 (p. 116). All REs; DE.CM.S5 guideline 5 (p. 121) | A timeframe for each patch category; operating systems and applications updated regularly; VAPT revalidation after closure, time-bound | Persistent CVEs suggest the timeframes are not met or closure is not revalidated | indicative |
| Server Software, Desktop Software, Mobile Software | PR.MA.S3 guidelines 5, 6 (p. 116). All REs | Replace hardware and software of critical systems before end-of-life or end-of-support; virtual patching for legacy systems for at most 6 months | Unsupported software on internet-facing (hence critical) systems is the thing the guideline names | direct |
| Insecure Systems | PR.IP.S1 (p. 65) and guideline 2 (p. 109) | A maintained baseline configuration applying least functionality; disable unnecessary functions, ports, protocols and services | Endpoints running misconfigured or unexpected software suggest baseline drift | indicative |
| File Sharing | PR.IP.S1 guideline 3 (p. 109), all REs except small-size and self-certification; PR.AA guideline 3(c) (p. 95) | Application whitelisting so unauthorised software cannot run; an internet access policy | Peer-to-peer file-sharing traffic implies unauthorised software ran | indicative |
| Public Disclosures (security incidents) | RS.MA.S1, S4 (pp. 71 to 72); RS.MA.S1 guideline 3 (p. 122) | A CCMP with an incident response plan triggered when an incident occurs; incidents contained and mitigated | A disclosed incident is a prompt to ask for the response record | indicative |
| Vendor findings (portfolio use) | GV.SC.S4 (p. 57) and guideline 3 (p. 88); GV.SC.S8 | Monitor and review third-party providers performing critical activities; providers to follow similar security standards | A critical provider's external posture is evidence for periodic monitoring | indicative |

**Context only (informational vectors).** Exposed Credentials and Domain Squatting: ID.RA.S3
guidelines 1 and 2 (p. 92; MIIs and Qualified REs) require dark-web monitoring for brand abuse and
"data/credentials leak", takedown services and anti-phishing services; ID.RA.S4 guideline 1(a)
(all REs) requires monitoring for phishing websites on the RE's domains. DNSSEC: PR.AA guideline
4(e) (p. 96) says DNS security extension "shall be used". Web Application Headers: no specific
clause.

**Cannot be seen from outside.** The entity's category, cyber audit and VAPT reports, SOC model
and efficacy score, SBOMs, MFA (PR.AA.S7), CCI score, incident reports to SEBI within six hours.

**Limits.** Page numbers are the framework's own printed page numbers. Guideline item numbers were
read from extracted table text: confirm the item letter and the applicability column on the page
cited before relying on it.

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight. Regulatory names and
texts belong to their issuing bodies; references here are indicative only and not legal advice.

<!-- provenance
mirrors: the issuing regulator's own text (sebi.gov.in, CSCRF and amending circulars) — not a bitscore.in registry
verified: 2026-12-20
next-review: 2027-03-20
-->
