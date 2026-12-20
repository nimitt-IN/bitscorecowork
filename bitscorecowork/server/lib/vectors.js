"use strict";
const { shownName } = require("./names");
/**
 * Risk-vector names, severity categories and the other Bitsight vocabularies this server
 * enforces. Everything here is pure: no I/O, no state.
 */

// ---- Severity filtering ----------------------------------------------
//
// Filter on Bitsight's severity *categories*, not the numeric score: round
// numeric thresholds (9 / 8 / 6) do not line up with the category bands.
// Verified against the live API on 8 October 2026:
//
//   severe >= 9 · material >= 7 · moderate >= 4 · minor below
//   severity_gte=8 -> 11,698   severity_category=severe,material -> 11,707
//
// so "material and above" by the old filter silently dropped every material
// finding scored 7.x. `severity_category` takes a comma-separated list and
// matches bitsight_get_findings_summary exactly. Two traps make it worth
// validating here: an unrecognised category value is ignored and returns
// every finding with HTTP 200, and a repeated parameter keeps only the last.
//
// The hidden numeric `severity_gte` argument that 0.4–0.9 still accepted is gone:
// the validator rejects unknown argument names, so a stale prompt gets a clear error
// instead of a silently reinterpreted number.

const SEVERITY_ORDER = ["severe", "material", "moderate", "minor"];

/** Comma list for `severity_category`, or undefined for no filter. */
function severityCategoryFilter(minSeverity) {
  if (minSeverity === undefined || minSeverity === null || minSeverity === "") return undefined;
  const i = SEVERITY_ORDER.indexOf(String(minSeverity).trim().toLowerCase());
  if (i < 0) {
    throw new Error(`min_severity must be one of ${SEVERITY_ORDER.join(", ")}.`);
  }
  // "minor" and above is everything; sending no filter is the same and cheaper.
  if (i === SEVERITY_ORDER.length - 1) return undefined;
  return SEVERITY_ORDER.slice(0, i + 1).join(",");
}

// ---- Risk-vector slug compatibility -----------------------------------
//
// Bitsight retired the Patching Cadence risk vector on 16 July 2026 and
// replaced it with Critical Vulnerability Management. The *product* renamed;
// the *API* did not. Verified against the live API on 3 August 2026:
//
//   risk_vector=critical_vulnerability_management -> HTTP 200, count 0
//   risk_vector=patching_cadence                  -> HTTP 200, count 210
//   risk_vector=not_a_real_vector                 -> HTTP 200, count 0
//
// on a company whose rating_details grades that very vector an F. An
// unrecognised slug is not rejected — it returns an empty set that is
// indistinguishable from "this company is clean". That is the dangerous
// failure: a skill would report no vulnerability findings for a company
// with hundreds of them.
//
// Bitsight has since said so in writing: its "API Impact Report for PC To CVM
// Rename" (KB 40948268699799, read 8 October 2026) calls the slug
// `patching_cadence` "stable — never changes" and lists `?risk_vector=
// patching_cadence` under "no changes needed". So the wire slug is fixed, and
// this layer owns the difference. Skills, prompts and outputs use exactly one
// name — `critical_vulnerability_management` — and never see the legacy one.

const CVM = "critical_vulnerability_management";
const CVM_LEGACY = "patching_cadence";

// Mobile Application Security was retired on 16 August 2026 (KB 41454413928599;
// "Mobile App Security Deprecation Guide", KB 43154355988887). Its slug is "no
// longer valid": findings?risk_vector=mobile_application_security returns 200 with
// count 0, the same silent empty set as any unknown slug. It never affected the
// rating. Refuse it with the reason rather than report an empty result as clean.
const MAS_RETIRED = new Set([
  "mobile_application_security", "mobile_app_security", "mobile_appsec", "mas",
]);
const MAS_RETIRED_MESSAGE =
  "Mobile Application Security was retired by Bitsight on 16 August 2026 and its slug is no longer valid; its grades and findings have been removed and it never affected the rating. Do not report this as a clean result. For mobile endpoint software use risk_vector 'mobile_software' (Mobile Software), which is still graded.";

// The web vector has the opposite trap. Bitsight's 10 July 2025 algorithm
// update moved Web Application Headers' 5% weight to Web Application
// Security. The rated vector's slug is `web_appsec`; the retired Headers
// vector keeps the slug `application_security` and is still served, as an
// informational vector. Verified on the live API on 8 October 2026:
//
//   rating_details.web_appsec           -> "Web Application Security", graded
//   rating_details.application_security -> "Web Application Headers", grade N/A, beta
//   findings?risk_vector=web_appsec           -> affects_rating true
//   findings?risk_vector=application_security -> affects_rating false
//   web_application_security / web_application_headers -> HTTP 200, count 0
//
// So a caller asking for "application security" by its natural slug gets the
// vector that no longer counts. Plain-language names resolve to the right
// slug here, and anything carrying the Headers slug is marked informational.

const WEB_APPSEC = "web_appsec";
const WEB_HEADERS = "application_security";
const WEB_APPSEC_ALIASES = new Set([
  "web_application_security", "web_app_security", "webappsec", "web_app_sec", "web-appsec",
]);
const WEB_HEADERS_ALIASES = new Set([
  "web_application_headers", "web_app_headers", "security_headers", "headers",
]);
const WEB_HEADERS_NOTE =
  "Web Application Headers: informational only since Bitsight's 10 Jul 2025 algorithm update; it does not affect the rating. The rated vector is web_appsec (Web Application Security).";

// Headers is not the only graded vector that doesn't count. Bitsight flags
// beta vectors with `beta: true` in rating_details and still serves a letter
// grade for them. On 10 October 2026 that was
// DNSSEC (grade A) and Web Application Headers (N/A); the other 19 vectors are
// the ones that move the rating, matching Bitsight's KB guide 360007320574.
// A grade with no weight behind it reads like any other, so every beta entry
// is marked informational, whatever Bitsight adds to the list later.
const INFORMATIONAL_VECTORS = new Set([WEB_HEADERS, "dnssec"]);
const INFORMATIONAL_FINDINGS_NOTE =
  "Rows marked informational_vector belong to a vector that carries no weight in the security rating (DNSSEC, Web Application Headers). Their `affects_rating: true` means they count towards that vector's own grade only: do not report them as moving the rating.";
const BETA_VECTOR_NOTE =
  "Beta vector: Bitsight grades it but it does not affect the rating. Don't report it as a rated weakness or as a fix that moves the score.";

// Every risk-vector slug the API serves, by the name this server uses for it.
// Read from GET /v1/defaults (risk_vectors.details_by_name[].slug) on 20 December 2026:
// 21 slugs, and the same 21 keys as rating_details on the company object that day. The
// one difference is deliberate: Bitsight's wire slug `patching_cadence` is listed here
// under its canonical name (see above).
//
// Because an unknown slug answers 200 with count 0 (above), a `risk_vector` argument is
// checked against this list before anything is sent, and a value outside it is refused
// with the list. If Bitsight adds a vector, this list must gain it: the refusal names
// the list so the gap is visible rather than a silent empty result.
const KNOWN_RISK_VECTORS = [
  "botnet_infections", "spam_propagation", "malware_servers", "unsolicited_comm",
  "potentially_exploited", "spf", "dkim", "dmarc", "ssl_certificates", "ssl_configurations",
  "open_ports", WEB_APPSEC, CVM, "file_sharing", "insecure_systems", "dnssec",
  "server_software", "desktop_software", "mobile_software", "data_breaches", WEB_HEADERS,
];
const KNOWN_RISK_VECTOR_SET = new Set(KNOWN_RISK_VECTORS);

/** Wire slugs to try, in order, for a caller-supplied risk vector. */
function riskVectorWireCandidates(riskVector) {
  if (!riskVector) return [undefined];
  const v = String(riskVector).trim().toLowerCase();
  if (MAS_RETIRED.has(v)) throw new Error(MAS_RETIRED_MESSAGE);
  if (v === CVM || v === CVM_LEGACY || v === "cvm" || v === "patching-cadence") {
    // The canonical slug returns 200-empty, so only the stable wire slug is sent.
    return [CVM_LEGACY];
  }
  if (WEB_APPSEC_ALIASES.has(v)) return [WEB_APPSEC];
  if (WEB_HEADERS_ALIASES.has(v)) return [WEB_HEADERS];
  return [v];
}

/**
 * The canonical name for a caller-supplied risk vector, or throw naming the valid list.
 * Aliases resolve (cvm, patching_cadence, web_application_security, headers…); the retired
 * Mobile Application Security vector is refused with its own reason.
 */
function canonicalRiskVector(riskVector) {
  const [wire] = riskVectorWireCandidates(riskVector);
  const canonical = wire === CVM_LEGACY ? CVM : wire;
  if (!canonical || !KNOWN_RISK_VECTOR_SET.has(canonical)) {
    throw new Error(
      `"${shownName(String(riskVector))}" is not a Bitsight risk vector. Bitsight answers an unknown slug with an empty result, which would read as a clean company, so it is refused here. Valid values: ${KNOWN_RISK_VECTORS.join(", ")}.`
    );
  }
  return canonical;
}

/** The slug Bitsight's API takes for a canonical risk-vector name. */
function wireRiskVector(canonical) {
  return canonical === CVM ? CVM_LEGACY : canonical;
}

/**
 * Rewrite the legacy slug to the canonical one anywhere it appears as a
 * risk-vector identifier in a response, so no skill ever reads it.
 * Mutates and returns `obj`.
 */
function normalizeRiskVectorSlugs(obj) {
  if (!obj || typeof obj !== "object") return obj;

  // rating_details is keyed by slug.
  const rd = obj.rating_details;
  if (rd && typeof rd === "object" && CVM_LEGACY in rd) {
    const detail = rd[CVM_LEGACY];
    if (detail && typeof detail === "object") detail.legacy_slug = CVM_LEGACY;
    rd[CVM] = detail;
    delete rd[CVM_LEGACY];
  }
  if (rd && typeof rd === "object") {
    for (const [slug, detail] of Object.entries(rd)) {
      if (!detail || typeof detail !== "object") continue;
      if (slug === WEB_HEADERS) {
        detail.informational = true;
        detail.note = WEB_HEADERS_NOTE;
      } else if (detail.beta === true) {
        detail.informational = true;
        detail.note = BETA_VECTOR_NOTE;
      }
    }
  }

  // findings_risk_vector_counts is a list of { risk_vector: { slug }, count }.
  const counts = obj.findings_risk_vector_counts;
  if (Array.isArray(counts)) {
    for (const row of counts) {
      if (row && row.risk_vector && row.risk_vector.slug === CVM_LEGACY) {
        row.risk_vector.slug = CVM;
        row.risk_vector.legacy_slug = CVM_LEGACY;
      }
      if (row && row.risk_vector && row.risk_vector.slug === WEB_HEADERS) {
        row.risk_vector.informational = true;
      }
    }
  }

  // Individual findings carry risk_vector / risk_vector_label.
  const results = obj.results;
  if (Array.isArray(results)) {
    for (const f of results) {
      if (f && f.risk_vector === CVM_LEGACY) {
        f.risk_vector = CVM;
        f.legacy_risk_vector = CVM_LEGACY;
        if (typeof f.risk_vector_label === "string") {
          f.risk_vector_label = "Critical Vulnerability Management";
        }
      }
      // Findings of an informational vector say `affects_rating: true` all the same: verified
      // against the live API on 20 December 2026, DNSSEC findings carry it beside
      // `impacts_security_rating: false` (the flag is about the vector's own grade). The
      // set is the one rating_details marks `beta` (DNSSEC and Web Application Headers on
      // that date, as on 10 October 2026), written out here because a page of findings
      // does not carry rating_details.
      if (f && INFORMATIONAL_VECTORS.has(f.risk_vector)) f.informational_vector = true;
    }
  }

  return obj;
}

// The insights endpoints name each reason's vector by Bitsight's internal id,
// not by the slug every other endpoint uses: Critical Vulnerability Management
// arrives as "pc", File Sharing as "torrent", Desktop Software as "endpoint_pc".
// Read from GET /v1/defaults (details_by_name[].id) and seen in live insights on
// 8 October 2026. "event" is a public-disclosure event, with a null name.
// (GET /v1/portfolio/statistics uses the same ids in `risk_vector_id`, alongside the
// slug; seen 20 December 2026.)
const INSIGHT_ID_TO_SLUG = {
  botnet: "botnet_infections",
  spam: "spam_propagation",
  mal_server: "malware_servers",
  unexp_comm: "unsolicited_comm",
  pot_exploited: "potentially_exploited",
  spf: "spf",
  dkim: "dkim",
  dmarc: "dmarc",
  certificate: "ssl_certificates",
  ssl: "ssl_configurations",
  open_port: "open_ports",
  web_appsec: "web_appsec",
  pc: CVM,
  torrent: "file_sharing",
  insecure_sys: "insecure_systems",
  dnssec: "dnssec",
  server_software: "server_software",
  endpoint_pc: "desktop_software",
  endpoint_mobile: "mobile_software",
  breach: "data_breaches",
  event: "public_disclosure_event",
  http_headers: WEB_HEADERS,
};

/** Give each insight reason the slug the other tools take, newest insight first. */
function normalizeInsights(list) {
  if (!Array.isArray(list)) return list;
  for (const insight of list) {
    for (const r of Array.isArray(insight?.reasons) ? insight.reasons : []) {
      if (!r || typeof r.risk_vector !== "string") continue;
      // Keyed by text from Bitsight: own entries only, so "constructor" or "__proto__" is
      // an unknown id like any other, not a function or an object.
      const slug = Object.hasOwn(INSIGHT_ID_TO_SLUG, r.risk_vector) ? INSIGHT_ID_TO_SLUG[r.risk_vector] : undefined;
      r.risk_vector_slug = slug ?? r.risk_vector;
      if (slug === CVM) r.risk_vector_name = "Critical Vulnerability Management";
      if (slug === WEB_HEADERS) r.informational_vector = true;
      if (r.risk_vector === "event" && !r.risk_vector_name) r.risk_vector_name = "Public disclosure event";
    }
    if (insight && typeof insight.start_score === "number" && typeof insight.end_score === "number") {
      insight.delta = insight.end_score - insight.start_score;
    }
  }
  return list.sort((a, b) => String(b?.date ?? "").localeCompare(String(a?.date ?? "")));
}

// Which rating changes bitsight_get_rating_change_insights returns. Bitsight's own
// default is drops of more than 10 points only; on 8 October 2026 that returned 1
// of one company's 29 explained changes, and none of its 12 rises. `score_delta_lt`
// keeps changes whose delta (end - start) is below the value.
const INSIGHT_CHANGES = {
  all: 1000,
  drops: 0,
  large_drops: undefined,
};

/** Asset importance categories the assets endpoint filters on server-side. */
const ASSET_IMPORTANCE = ["critical", "high", "medium", "low"];

// Product support states on the assets endpoint, filter `product.support` (comma list).
// Verified against the live API on 20 December 2026, each with a non-zero count:
//   obsolete-version 94 · obsolete-package 34 · current-version 12 · current-package 37
//   possible-backports 85 · unknown 3,773 · "obsolete-version,obsolete-package" 123
// Any other value (bogus, obsolete, eol, end-of-life, obsolete-os-release, current-os-release)
// answers 200 with count 0, so the list is enforced. `obsolete-os-release` appears in
// Bitsight's wording elsewhere but matched nothing when checked, so it could not be told
// apart from an unknown value and is left out until it can be.
const PRODUCT_SUPPORT = [
  "obsolete-version", "obsolete-package", "possible-backports", "current-version", "current-package", "unknown",
];

/** Threat exposure states; anything else returns 200-empty rather than an error. */
const THREAT_EXPOSURE = ["EXPOSED", "MITIGATED"];

/**
 * True when a threat name is exactly the searched identifier, or carries it as a
 * whole token. `q` is a substring search: "CVE-2024-3400" also returns
 * CVE-2024-34000 to 34009, and POODLE is named "POODLE (CVE-2014-3566)".
 */
function threatNameMatches(name, q) {
  if (typeof name !== "string" || typeof q !== "string" || !q.trim()) return false;
  const needle = q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^A-Za-z0-9-])${needle}(?![A-Za-z0-9])`, "i").test(name);
}

// ---- Risk Remediation Plans ---------------------------------------------
//
// Bitsight's Risk Remediation Plan API (added 31 August 2026) orders a company's
// findings by the grade each fix unlocks. Plans are run on a schedule, so the
// latest completed one can be read without creating anything. Verified on
// 8 October 2026: plans exist for seven vectors only, and only for companies in
// the SPM portfolio (own organisation and subsidiaries); a vendor answers 403. Any other risk_vector,
// a bogus one included, returns 200 with count 0, so the list is enforced here.
// `patching_cadence_cvm` answers 404 "no longer supported".

const RRP_VECTORS = {
  ssl_certificates: "ssl_certificates",
  ssl_configurations: "ssl_configurations",
  web_appsec: "web_appsec",
  [CVM]: CVM_LEGACY,
  dmarc: "dmarc",
  desktop_software: "desktop_software",
  mobile_software: "mobile_software",
};

/** Canonical risk-vector name for an RRP request, or throw with the supported list. */
function rrpVector(riskVector) {
  const raw = String(riskVector ?? "").trim().toLowerCase();
  const [wire] = riskVectorWireCandidates(raw);
  const canonical = wire === CVM_LEGACY ? CVM : wire;
  if (!canonical || !Object.hasOwn(RRP_VECTORS, canonical)) {
    throw new Error(
      `Bitsight produces remediation plans only for: ${Object.keys(RRP_VECTORS).join(", ")}. "${shownName(String(riskVector))}" has none. Use bitsight_get_findings for other vectors.`
    );
  }
  return canonical;
}

/** "D (Fix to obtain B)" -> { from: "D", to: "B", maintain: false } */
function parseGradeStep(label) {
  const m = /^([A-F])\s*\((Fix|Maintain) to (?:obtain|keep) ([A-F])\)/i.exec(String(label ?? ""));
  if (!m) return { from: null, to: null, maintain: false };
  return { from: m[1], to: m[3], maintain: m[2].toLowerCase() === "maintain" };
}

/** Item-style plans: consecutive runs of the same grade step, in plan order. */
function summariseGradeSteps(items) {
  const steps = [];
  for (const it of items) {
    const last = steps.at(-1);
    if (last && last.grade_improvement === it.grade_improvement) {
      last.items += 1;
      last.last_order = it.order;
    } else {
      const g = parseGradeStep(it.grade_improvement);
      steps.push({
        grade_improvement: it.grade_improvement,
        from_grade: g.from,
        to_grade: g.to,
        kind: g.maintain ? "maintain" : "fix",
        items: 1,
        first_order: it.order,
        last_order: it.order,
      });
    }
  }
  let cumulative = 0;
  for (const s of steps) {
    if (s.kind === "fix") cumulative += s.items;
    s.cumulative_fixes = s.kind === "fix" ? cumulative : null;
  }
  return steps;
}

// ---- Diligence trend ----------------------------------------------------
//
// GET /v1/companies/{guid}/diligence/historical-statistics?risk_type=&lens=grade gives a
// vector's month-end grade and finding counts by finding grade (good / fair / warn / bad /
// neutral), about seven points back. Verified against the live API on 20 December 2026:
//   - `risk_type` takes Diligence vectors only. An unknown value answers 400 with the list:
//     mobile_software, ssl_certificates, dnssec, application_security, mobile_app_publications,
//     server_software, insecure_systems, desktop_software, ssl_configurations, open_ports,
//     dkim, spf, file_sharing, web_appsec, dmarc.
//   - `patching_cadence` is NOT in that list (400), nor is any Compromised Systems vector,
//     so there is no trend for Critical Vulnerability Management here.
//   - `lens` accepts only "grade"; omitting risk_type returns all-Diligence counts with a
//     null grade.
// `mobile_app_publications` is the retired Mobile Application Security vector and is not offered.
const DILIGENCE_TREND_VECTORS = [
  "spf", "dkim", "dmarc", "ssl_certificates", "ssl_configurations", "open_ports", WEB_APPSEC,
  "insecure_systems", "server_software", "desktop_software", "mobile_software", "dnssec",
  "file_sharing", WEB_HEADERS,
];

// ---- Threat attestations ------------------------------------------------
//
// A company's own statement about a threat: UNREVIEWED, UNDER_REVIEW,
// NOT_VULNERABLE or RISK_ACCEPTED, public or private. An unknown slug returns
// 200 with count 0 (verified 8 October 2026), so the values are enforced.

const ATTESTATION_SLUGS = ["UNREVIEWED", "UNDER_REVIEW", "NOT_VULNERABLE", "RISK_ACCEPTED"];

module.exports = {
  SEVERITY_ORDER,
  severityCategoryFilter,
  CVM,
  CVM_LEGACY,
  WEB_APPSEC,
  WEB_HEADERS,
  WEB_HEADERS_NOTE,
  BETA_VECTOR_NOTE,
  INFORMATIONAL_VECTORS,
  INFORMATIONAL_FINDINGS_NOTE,
  MAS_RETIRED_MESSAGE,
  KNOWN_RISK_VECTORS,
  riskVectorWireCandidates,
  canonicalRiskVector,
  wireRiskVector,
  normalizeRiskVectorSlugs,
  INSIGHT_ID_TO_SLUG,
  normalizeInsights,
  INSIGHT_CHANGES,
  ASSET_IMPORTANCE,
  PRODUCT_SUPPORT,
  THREAT_EXPOSURE,
  threatNameMatches,
  RRP_VECTORS,
  rrpVector,
  parseGradeStep,
  summariseGradeSteps,
  DILIGENCE_TREND_VECTORS,
  ATTESTATION_SLUGS,
};
