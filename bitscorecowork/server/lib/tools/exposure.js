"use strict";
/**
 * One join, done here so that nobody does it by hand: the weaknesses and the signs of
 * infection Bitsight reports for the user's own organisation, grouped by the host they sit on.
 */

const { READ_ONLY, companyGuid, limit, offset, ownEstate, rowId } = require("./common");
const { pathSegment, ValidationError } = require("../validate");
const { severityCategoryFilter, wireRiskVector, normalizeRiskVectorSlugs, CVM } = require("../vectors");
const { fitPage } = require("../compact");
const { fetchAllPages, UpstreamError } = require("../http");
const { notePull } = require("./threats");

/** Evidence that something is already inside: read first, listed first. */
const INFECTION = ["botnet_infections", "malware_servers", "potentially_exploited", "spam_propagation", "unsolicited_comm"];
/** Weaknesses reachable from the Internet that sit on a host. */
const ENTRY = ["open_ports", CVM, "server_software", "insecure_systems", "web_appsec"];
const VECTORS = [...INFECTION, ...ENTRY];
const ROWS_PER_VECTOR = 500;
const FINDINGS_PER_HOST = 12;
const HOSTS_PER_PAGE = 10;
const HOSTS_MAX = 20;
const RANK = { severe: 3, material: 2, moderate: 1, minor: 0 };

/**
 * Addresses that belong to well-known public services, not to a customer. A host
 * here is kept and marked, never dropped: ownership is for the user to confirm.
 */
const PUBLIC_SERVICES = new Map([
  ["1.1.1.1", "Cloudflare public DNS"], ["1.0.0.1", "Cloudflare public DNS"],
  ["8.8.8.8", "Google public DNS"], ["8.8.4.4", "Google public DNS"],
  ["9.9.9.9", "Quad9 public DNS"], ["149.112.112.112", "Quad9 public DNS"],
  ["208.67.222.222", "OpenDNS public DNS"], ["208.67.220.220", "OpenDNS public DNS"],
]);

const text = (v, max = 160) => (typeof v === "string" && v.trim() ? (v.length > max ? `${v.slice(0, max)}…` : v.trim()) : null);
const list = (v) => (Array.isArray(v) ? v.filter((x) => x !== null && typeof x === "object") : []);

/** One short row for a finding: what it is, in Bitsight's words, and when it was seen. */
function brief(f) {
  const d = f.details && typeof f.details === "object" ? f.details : {};
  const notes = d.diligence_annotations && typeof d.diligence_annotations === "object" ? d.diligence_annotations : {};
  const cves = [...new Set([d.vulnerability_name, ...list(d.vulnerabilities).map((v) => v.name)].filter((v) => typeof v === "string" && /^cve-\d{4}-\d{4,}$/i.test(v)).map((v) => v.toUpperCase()))];
  const out = {
    risk_vector: f.risk_vector,
    severity_category: f.severity_category,
    severity: f.severity,
    what:
      text(d.infection?.family) ??
      (cves.length ? cves.slice(0, 3).join(", ") : null) ??
      text(notes.message) ??
      text(list(d.remediations).map((r) => r.message).find((m) => typeof m === "string")) ??
      text(f.risk_vector_label),
    first_seen: f.first_seen,
    last_seen: f.last_seen,
  };
  if (cves.length) out.cves = cves.slice(0, 5);
  if (Number.isInteger(d.dest_port) && !d.infection) out.port = d.dest_port;
  if (typeof notes.server === "string") out.software = text([notes.server, notes.version].filter((x) => typeof x === "string").join(" "), 80);
  if (d.infection) out.platforms = Array.isArray(d.infection.target_platforms) ? d.infection.target_platforms.slice(0, 4) : [];
  return out;
}

/** The same thing seen on one host again and again is one row: how often, first seen, last seen. */
function merge(findings) {
  const rows = new Map();
  for (const f of findings) {
    const key = JSON.stringify([f.risk_vector, f.severity_category, f.what, f.port ?? null]);
    const held = rows.get(key);
    if (!held) {
      rows.set(key, { ...f, times_reported: 1 });
      continue;
    }
    held.times_reported += 1;
    if (f.first_seen && (!held.first_seen || f.first_seen < held.first_seen)) held.first_seen = f.first_seen;
    if (f.last_seen && (!held.last_seen || f.last_seen > held.last_seen)) held.last_seen = f.last_seen;
  }
  return [...rows.values()];
}

/** Who hosts it, which subsidiaries it came through, and what is out of support on it. */
async function describe(call, path, host) {
  const data = await call.get(path, { q: host, limit: 20 }, "list");
  const rows = data.results.filter((a) => a && String(a.asset).toLowerCase() === host);
  if (!rows.length) return { asset_row: false };
  const products = list(rows[0].products);
  const obsolete = products.filter((p) => /^obsolete/.test(String(p.support)));
  return {
    asset_row: true,
    hosted_by: text(rows[0].hosted_by?.name),
    attributed_through: [...new Set(rows.map((a) => text(a.origin_subsidiary?.name)).filter(Boolean))].slice(0, 6),
    services: Array.isArray(rows[0].services) ? rows[0].services.filter((s) => typeof s === "string").slice(0, 8).map((s) => text(s, 60)) : [],
    out_of_support: obsolete.slice(0, 5).map((p) => text([p.vendor, p.product, p.version].filter((x) => typeof x === "string").join(" "), 80)),
  };
}

module.exports = [
  {
    name: "bitsight_get_exposure_map",
    title: "Exposure map",
    annotations: READ_ONLY,
    description: "Own organisation or subsidiary: infections and weaknesses in force, grouped by host, infected first.",
    inputSchema: {
      type: "object",
      properties: { company_guid: companyGuid, limit: limit(HOSTS_MAX, HOSTS_PER_PAGE), offset },
      required: ["company_guid"],
    },
    handler: async ({ company_guid, limit: lim, offset: off }, call) => {
      const base = `/v1/companies/${pathSegment(company_guid, "company_guid")}`;
      const estate = await ownEstate(call);
      // A map of how a company could be attacked is made for that company only.
      // When Bitsight does not list the estate, its answer to "which company is mine" decides;
      // with neither, nothing is mapped.
      if (!estate) {
        let mine = null;
        try {
          mine = (await call.get("/v1/company-recommendations/my-company")).company_guid;
        } catch (err) {
          if (["CANCELLED", "NO_TOKEN", "TOKEN_CHANGED"].includes(err?.code) || err?.status === 401) throw err;
        }
        if (mine !== company_guid) {
          throw new UpstreamError("Bitsight did not confirm that this company is the user's own organisation or a subsidiary, so no map was made. This is UNAVAILABLE, not empty. Try again in five minutes; bitsight_get_findings has the findings meanwhile.", { status: "own organisation not confirmed", path: "/v1/users/current" });
        }
      } else if (!estate.has(company_guid)) {
        throw new ValidationError("This tool covers the user's own organisation and its subsidiaries only, and this company is neither. For a third party use bitsight_get_findings_summary and the vendor-brief skill.");
      }
      const pulls = await Promise.all(
        VECTORS.map(async (vector) => {
          const pull = await fetchAllPages(
            call.get,
            `${base}/findings`,
            { risk_vector: wireRiskVector(vector), affects_rating: "true", ...(INFECTION.includes(vector) ? {} : { severity_category: severityCategoryFilter("material") }) },
            ROWS_PER_VECTOR,
            { timeUp: call.timeUp, idOf: (f) => rowId(f?.temporary_id) }
          );
          notePull(call, `${vector} findings`, pull);
          return { vector, pull };
        })
      );
      const hosts = new Map();
      const counts = {};
      let withoutHost = 0;
      for (const { vector, pull } of pulls) {
        normalizeRiskVectorSlugs({ results: pull.rows });
        const rows = pull.rows.filter((f) => f && typeof f === "object" && f.details?.grade !== "GOOD");
        counts[vector] = { findings: rows.length, complete: pull.complete };
        for (const f of rows) {
          const assets = list(f.assets).filter((a) => typeof a.asset === "string" && a.asset);
          if (!assets.length) withoutHost += 1;
          for (const a of assets) {
            const key = a.asset.toLowerCase();
            const h = hosts.get(key) ?? { host: key, is_ip: a.is_ip, importance: a.category ?? null, country_code: a.country_code ?? null, infected: false, findings: [] };
            if (INFECTION.includes(vector)) h.infected = true;
            h.findings.push(brief({ ...f, risk_vector: vector }));
            hosts.set(key, h);
          }
        }
      }
      const worst = (h) => Math.max(...h.findings.map((f) => RANK[f.severity_category] ?? 0));
      // Among infected hosts the latest sighting comes first: it is the one to act on today.
      const sighted = (h) => h.findings.reduce((d, f) => (INFECTION.includes(f.risk_vector) && f.last_seen > d ? f.last_seen : d), "");
      const kinds = (h) => new Set(h.findings.map((f) => f.risk_vector)).size;
      const ordered = [...hosts.values()].sort(
        (a, b) => Number(b.infected) - Number(a.infected) || (sighted(a) === sighted(b) ? 0 : sighted(a) > sighted(b) ? -1 : 1) || worst(b) - worst(a) || kinds(b) - kinds(a) || b.findings.length - a.findings.length || (a.host < b.host ? -1 : 1)
      );
      const start = off ?? 0;
      const page = ordered.slice(start, start + (lim ?? HOSTS_PER_PAGE));
      let undescribed = 0;
      const described = await Promise.all(
        page.map(async (h) => {
          let extra = {};
          try {
            if (call.timeUp()) throw new Error("time");
            extra = await describe(call, `${base}/assets`, h.host);
          } catch (err) {
            if (["CANCELLED", "NO_TOKEN", "TOKEN_CHANGED"].includes(err?.code) || err?.status === 401) throw err;
            undescribed += 1;
          }
          const sorted = merge(h.findings).sort((a, b) => Number(INFECTION.includes(b.risk_vector)) - Number(INFECTION.includes(a.risk_vector)) || (b.severity ?? 0) - (a.severity ?? 0));
          return {
            ...h,
            ...(PUBLIC_SERVICES.has(h.host) ? { ownership_check: `${PUBLIC_SERVICES.get(h.host)}: a public service address, unlikely to be the user's own host. Confirm ownership before using it.` } : {}),
            ...extra,
            findings_total: h.findings.length,
            distinct_findings: sorted.length,
            findings: sorted.slice(0, FINDINGS_PER_HOST),
          };
        })
      );
      if (undescribed) call.gap(`hosting and software details could not be read for ${undescribed} of ${page.length} hosts on this page`);
      const trimmed = page.length ? described.filter((h) => h.distinct_findings > h.findings.length).length : 0;
      if (trimmed) call.gap(`${trimmed} hosts on this page have more distinct findings than the ${FINDINGS_PER_HOST} shown: bitsight_get_findings with the asset filter has the rest`);
      if (withoutHost) call.gap(`${withoutHost} findings name no host and are not on the map`);
      const { body, kept } = fitPage(described, (hostsOnPage) => ({ hosts: hostsOnPage }), call.budget);
      const next = start + kept < ordered.length ? start + kept : null;
      const readAll = pulls.every((p) => p.pull.complete);
      call.meta({ rows: kept, complete: readAll && withoutHost === 0 && trimmed === 0 && next === null });
      return {
        own_estate: true,
        hosts_total: ordered.length,
        infected_hosts_total: ordered.filter((h) => h.infected).length,
        findings_by_vector: counts,
        findings_read_complete: readAll,
        returned: kept,
        next_offset: next,
        scope_note:
          "Signs of infection of any severity, and severe and material weaknesses, that affect the rating, seen by Bitsight from outside. It does not show what a host connects to inside the network, whether a control blocks the weakness, or that anyone has used it. Leaked logins are not tied to a host: bitsight_get_exposed_credentials has them. An empty map is not proof of safety.",
        ...body,
      };
    },
  },
];
