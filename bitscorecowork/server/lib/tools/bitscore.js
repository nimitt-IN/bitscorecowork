"use strict";
/**
 * BitScore's own public data on bitscore.in: Cyber Weather and the regulation register.
 * No Bitsight token is needed or sent. Each call sends only the arguments shown in the
 * tool's schema; nothing about the user's Bitsight portfolio goes to bitscore.in.
 *
 * The input schemas below are written out from https://www.bitscore.in/api/connector/openapi.json
 * (version 1.0.0, read 20 December 2026): same argument names, types and enums. Descriptions
 * are shortened, and arguments the API requires are given their "does not apply" value here
 * (false / "none") when omitted, so a caller states only what applies. Nothing is fetched
 * from the spec at run time.
 */

const { out } = require("./common");
const { ValidationError } = require("../validate");
const { fitPage } = require("../compact");

const ANNOTATIONS = { readOnlyHint: true };
const en = (values) => ({ type: "string", enum: values });
const ROLE = ["none", "controller", "processor"];
// The stamp is spread LAST in every result, after anything the site returned, so a response
// that carries its own `source` or `fetched_at` cannot overwrite where the data came from.
const stamp = (call) => ({ source: "bitscore.in", fetched_at: new Date(call.ctx.now()).toISOString() });
// Times the caller states (when an incident was noticed, and so on): ISO 8601 only.
const when = (description) => ({ type: "string", _datetime: true, _maxLen: 40, ...(description ? { description } : {}) });
const HEADLINES_MAX = 60;
/** The wire's own cap when it does not state one (`window.max`): what it was on 20 December 2026. */
const WIRE_CAP_SEEN = 25;
const opts = (call) => ({ signal: call.signal, record: call.record });

// Most arguments of these lookups are yes/no flags that default to false. At the top level
// of a tool each one is a typed property of its own (`typed`), so a client sends a real
// boolean or number. Inside the nested `india` and `global` objects of the incident tool
// they are declared by name in `_flags` (see lib/validate.js) and published compactly.
const typed = (names, spec) => Object.fromEntries(names.map((name) => [name, { ...spec }]));

// find_global_cyber_regulations: every flag defaults to false, sizes and sectors to none.
const GLOBAL_ENUMS = {
  sec: en(["none", "domestic", "fpi"]),
  nis2_sector: en(["none", "annex-i", "annex-ii"]),
  size: en(["small", "medium", "large"]),
  uk_nis: en(["none", "oes", "rdsp"]),
  uk_financial: en(["none", "pra", "fca"]),
};
const GLOBAL_FLAGS = [
  "india_operations", "india_personal_data", "india_listed", "india_financial_regulated",
  "nydfs", "us_bank", "ftc_safeguards", "hipaa", "us_personal_data", "us_critical_infrastructure", "eu_personal_data",
  "dora_financial_entity", "ict_provider_to_eu_finance", "cra_manufacturer", "uk_personal_data",
  "ict_provider_to_uk_finance", "au_business", "au_critical_infrastructure", "au_apra", "service_provider_to_au_apra",
  "nz_business", "nz_rbnz", "sg_personal_data", "sg_cii", "sg_mas_bank", "sg_mas_other", "service_provider_to_sg_fi",
  "ae_personal_data", "ae_difc", "ae_dfsa", "ae_cbuae", "ae_adgm", "ca_personal_data", "ca_frfi",
  "service_provider_to_ca_frfi", "ca_vital_service",
];

const INDIA_ENTITY_CLASSES = [
  "commercial-bank", "sfb", "payments-bank", "ucb", "aifi", "nbfc", "cic", "rrb", "lab", "pso", "pso-small", "sebi-re",
  "insurer", "nps-intermediary", "ifsca-re", "ifsca-mii", "other",
];

// india_incident_reporting_deadlines
const INDIA_CLOCK = {
  type: "object",
  properties: {
    sector: en(["rbi", "rbi-pso", "sebi", "irdai", "pfrda", "ifsca", "none"]),
    rbi_class: { ...en(["commercial-bank", "sfb", "payments-bank", "ucb", "aifi", "nbfc", "cic"]), description: "Required when sector is rbi." },
    nbfc_layer: en(["base-below-500", "base-500-plus", "middle-upper-top"]),
    noticed_at: when("ISO 8601 with offset."),
    occurred_at: when(),
  },
  _flags: ["sebi_broker_or_dp", "ifsca_exempt", "ifsca_mii", "pfrda_category_i", "pso_small", "listed", "protected_system", "personal_data"],
  required: ["sector"],
};

// us_eu_incident_reporting_deadlines: US, EU, UK, Australia, New Zealand, Singapore, UAE, Canada.
const GLOBAL_CLOCK = {
  type: "object",
  properties: {
    sec: en(["none", "domestic", "fpi"]),
    hipaa: en(["none", "covered-entity", "business-associate"]),
    dora: en(["none", "financial-entity", "no-weekend-relief"]),
    gdpr: en(ROLE),
    uk_gdpr: en(ROLE),
    uk_nis: en(["none", "oes", "rdsp"]),
    uk_financial: en(["none", "pra", "fca"]),
    sg_pdpa: en(["none", "organisation", "intermediary"]),
    ae_difc: en(ROLE),
    ae_adgm: en(ROLE),
    aware_at: when(),
    decided_at: when(),
  },
  _flags: [
    "nydfs", "us_bank", "bank_service_provider", "ftc_safeguards", "nis2", "cra_manufacturer",
    "au_privacy", "au_critical_infrastructure", "au_apra", "au_ransomware", "nz_privacy", "nz_rbnz",
    "sg_cii", "sg_mas_bank", "ca_pipeda", "ca_osfi", "ca_critical_cyber",
  ],
};

const CSCRF_FIGURES = ["registered_clients", "clientele_trading_volume", "collateral_with_ccs", "aum", "corpus", "auc", "folios"];

module.exports = [
  {
    name: "bitscore_cyber_weather_today",
    title: "Cyber Weather today",
    annotations: ANNOTATIONS,
    source: "bitscore.in",
    description:
      "Today's BitScore Cyber Weather under `data`: global threat condition from public feeds (KEV, CVEs, exploits, outages). Heed `stale`/`missing`; change fields are fractions (2.369 = +237%).",
    inputSchema: { type: "object", properties: {} },
    handler: async (_args, call) => {
      const data = await call.ctx.bitscore.cyberWeatherToday(opts(call));
      call.meta({ rows: 1, complete: !(data?.stale === true || (Array.isArray(data?.missing) && data.missing.length)) });
      // By construction: everything the site sent is under `data`, and every top-level key
      // of this result is the server's own. The feed has dozens of fields and gains more
      // with each minor version, so it is nested whole, not copied field by field; nothing
      // it carries (a `source`, a `complete`, a `note`, a key nobody has thought of) can
      // then read as the server's statement about this call. `schema_version` and `stale`
      // are repeated at the top, as values the server has checked (a version number; a boolean).
      return { schema_version: data.schema_version, stale: data.stale === true, data, ...stamp(call) };
    },
  },
  {
    name: "bitscore_cyber_weather_headlines",
    title: "Cyber Weather headlines",
    annotations: ANNOTATIONS,
    source: "bitscore.in",
    description:
      "Last 72 hours of cyber security headlines from BitScore's Cyber Weather wire, plus confirmed breaches (`stormReports`).",
    inputSchema: {
      type: "object",
      properties: {
        region: en(["global", "americas", "europe", "asia-pacific", "india"]),
        type: en(["exploitation", "ransomware", "breach", "attack", "policy", "news"]),
      },
    },
    outputSchema: out(),
    // No free text: `region` and `type` are closed lists. The site also has a `vendor`
    // filter, which is deliberately not offered: a model could put one of the user's own
    // suppliers in it, and that would send a name from the user's Bitsight portfolio to
    // bitscore.in. Whoever wants one vendor's headlines filters the titles after they arrive.
    handler: async ({ region, type }, call) => {
      const data = await call.ctx.bitscore.cyberWeatherHeadlines({ region, type }, opts(call));
      // The wire is sliced to 60 headlines and then fitted to the size budget; the result
      // says how many there were and whether all of them are here.
      const all = data.headlines;
      // By construction, as for the reading above: the site's object (version, credit,
      // window, filter, headlines, stormReports, its own note…) is under `data`, and the
      // top level holds only what the server says about this call.
      const { body, kept } = fitPage(all.slice(0, HEADLINES_MAX), (page) => ({ data: { ...data, headlines: page } }), call.budget - 800);
      // The wire itself is capped: it says so in `window.max` (25 on 20 December 2026, with
      // exactly 25 headlines returned for the unfiltered, `global` and `news` views). A
      // wire that comes back full may have held more in its 72 hours, so it is not called
      // complete; a filter (`region`, `type`) narrows it.
      const cap = Number.isInteger(data.window?.max) && data.window.max > 0 ? data.window.max : WIRE_CAP_SEEN;
      const atCap = all.length >= cap;
      const complete = kept === all.length && !atCap;
      if (atCap) call.gap(`the headline wire returns at most ${cap} headlines and returned ${all.length}: there may be more in the window`);
      call.meta({ rows: kept, complete });
      return {
        headlines_total: all.length,
        returned: kept,
        complete,
        wire_cap: cap,
        ...(atCap ? { wire_cap_note: `The wire returns at most ${cap} headlines, newest first, and it came back full: older headlines of the 72 hours may be missing. Narrow with \`region\` or \`type\` to see more of one kind.` } : {}),
        ...body,
        ...stamp(call),
      };
    },
  },
  {
    name: "bitscore_find_regulations",
    title: "Which cyber regulations apply",
    annotations: ANNOTATIONS,
    source: "bitscore.in",
    description:
      "Cyber and data-protection regimes applying to an organisation in India, US, EU, UK, AU, NZ, SG, UAE, CA, from BitScore's register. `india_entity_class` adds Indian instruments. Sends only these flags.",
    inputSchema: {
      type: "object",
      properties: { india_entity_class: en(INDIA_ENTITY_CLASSES), ...GLOBAL_ENUMS, ...typed(GLOBAL_FLAGS, { type: "boolean" }) },
    },
    outputSchema: out(),
    handler: async ({ india_entity_class, ...globalFlags }, call) => {
      const { bitscore } = call.ctx;
      const global = await bitscore.lookup("find_global_cyber_regulations", globalFlags, opts(call));
      let india = null;
      if (india_entity_class) {
        india = await bitscore.lookup(
          "find_applicable_regulations",
          {
            entity_class: india_entity_class,
            listed: globalFlags.india_listed === true,
            handles_personal_data: globalFlags.india_personal_data === true,
          },
          opts(call)
        );
      }
      const rows = (global.data?.findings?.length ?? 0) + (india?.data?.instruments?.length ?? 0);
      call.meta({ rows, complete: true });
      return { register_verified_on: india?.register_verified_on ?? global.register_verified_on, global, india, ...stamp(call) };
    },
  },
  {
    name: "bitscore_incident_deadlines",
    title: "Incident-reporting deadlines",
    annotations: ANNOTATIONS,
    source: "bitscore.in",
    description:
      "Incident-reporting clocks from BitScore's register. Pass `india`, `global` (US, EU, UK, AU, NZ, SG, UAE, CA) or both; omitted flags are false/none. Sends only these flags.",
    inputSchema: { type: "object", properties: { india: INDIA_CLOCK, global: GLOBAL_CLOCK } },
    outputSchema: out(),
    handler: async ({ india, global }, call) => {
      if (!india && !global) throw new ValidationError("Give `india`, `global`, or both.");
      const { bitscore } = call.ctx;
      const result = { ...stamp(call), register_verified_on: null, india: null, global: null };
      if (india) {
        if (india.sector === "rbi" && !india.rbi_class) throw new ValidationError("india.rbi_class is required when india.sector is rbi.");
        result.india = await bitscore.lookup(
          "india_incident_reporting_deadlines",
          { listed: false, protected_system: false, personal_data: false, ...india },
          opts(call)
        );
      }
      if (global) {
        result.global = await bitscore.lookup(
          "us_eu_incident_reporting_deadlines",
          {
            sec: "none", nydfs: false, us_bank: false, bank_service_provider: false, hipaa: "none",
            ftc_safeguards: false, nis2: false, dora: "none", gdpr: "none", cra_manufacturer: false,
            ...global,
          },
          opts(call)
        );
      }
      result.register_verified_on = result.india?.register_verified_on ?? result.global?.register_verified_on ?? null;
      call.meta({
        rows: (result.india?.data?.obligations?.length ?? 0) + (result.global?.data?.obligations?.length ?? 0),
        complete: true,
      });
      return result;
    },
  },
  {
    name: "bitscore_get_instrument",
    title: "Regulation register lookup",
    annotations: ANNOTATIONS,
    source: "bitscore.in",
    description:
      "BitScore's register of Indian cyber instruments. `id`: one entry with reference, status, deadlines, `verified_on`; otherwise search. Sends only these arguments.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", _slug: true, _maxLen: 100 },
        // The one free-text argument that goes to bitscore.in. It is held to topic words
        // (lib/validate.js topicWords) and checked against the companies seen in Bitsight
        // data this session (lib/seen.js) before anything is sent.
        query: { type: "string", _free: true, _topic: true, _maxLen: 60, description: "Sent to bitscore.in: topic words only; never a company, vendor or domain name." },
        issuer: en(["RBI", "SEBI", "IRDAI", "PFRDA", "IFSCA", "CERT-In", "MeitY"]),
        status: en(["in-force", "partly-in-force", "superseded"]),
        limit: { type: "integer", _max: 50, _min: 1 },
      },
    },
    outputSchema: out(),
    handler: async ({ id, query, issuer, status, limit }, call) => {
      const { bitscore } = call.ctx;
      if (id) {
        const entry = await bitscore.lookup("get_instrument", { id }, opts(call));
        call.meta({ rows: 1, complete: true });
        return { verified_on: entry.data?.verified_on ?? null, ...entry, ...stamp(call) };
      }
      const found = await bitscore.lookup("search_instruments", { query, issuer, status, limit }, opts(call));
      call.meta({ rows: found.data?.count ?? null, complete: found.data?.has_more !== true });
      return { ...found, ...stamp(call) };
    },
  },
  {
    name: "bitscore_cscrf_category",
    title: "SEBI CSCRF category",
    annotations: ANNOTATIONS,
    source: "bitscore.in",
    description:
      "A SEBI entity's CSCRF category and obligations. Only `entity_type`: the figures that type needs (₹ crore in crore). Sends only these figures.",
    inputSchema: {
      type: "object",
      properties: {
        entity_type: en([
          "mii", "stock-broker", "proprietary-stock-broker", "depository-participant", "portfolio-manager", "merchant-banker",
          "aif-vcf-manager", "mutual-fund-amc", "custodian", "rta", "kra", "investment-adviser", "research-analyst", "ddp",
          "debenture-trustee", "credit-rating-agency", "collective-investment-scheme", "banker-to-issue", "excluded",
        ]),
        ...typed(CSCRF_FIGURES, { type: "number", _min: 0 }),
      },
      required: ["entity_type"],
    },
    outputSchema: out(),
    handler: async (args, call) => {
      const answer = await call.ctx.bitscore.lookup("sebi_cscrf_category", args, opts(call));
      call.meta({ rows: 1, complete: answer.data?.result !== "incomplete" });
      return { ...answer, ...stamp(call) };
    },
  },
];
