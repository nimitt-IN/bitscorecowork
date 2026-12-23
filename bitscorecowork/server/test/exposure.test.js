"use strict";
/** The exposure map: findings joined by host, infected first, own estate only, gaps said aloud. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { response, makeServer } = require("./helpers");

const OWN = "5a3b1e00-0000-4000-8000-000000000001";
const SUB = "5a3b1e00-0000-4000-8000-000000000002";
const VENDOR = "5a3b1e00-0000-4000-8000-000000000003";
const R = "/ratings";
let n = 0;
const finding = (host, severity, category, extra = {}) => ({
  temporary_id: `t${++n}`, severity, severity_category: category, first_seen: "2026-11-01", last_seen: "2026-12-20", affects_rating: true,
  assets: host ? [{ asset: host, is_ip: false, category: "high" }] : [], details: {}, ...extra,
});

function world(byVector, { assets = [], broken = [], user, mine } = {}) {
  return makeServer({
    handler: (url) => {
      const list = (rows) => response(200, { count: rows.length, links: { next: null }, results: rows.slice(Number(url.searchParams.get("offset") ?? 0)) });
      if (url.pathname === `${R}/v1/users/current`) return user ?? response(200, { customer: { name: "Own", my_company_guid: OWN, my_company_subsidiaries: [SUB] } });
      if (mine && url.pathname.endsWith("/my-company")) return response(200, { company_guid: mine });
      if (url.pathname.endsWith("/findings")) {
        const v = url.searchParams.get("risk_vector");
        return broken.includes(v) ? response(403, { detail: "no" }) : list(byVector[v] ?? []);
      }
      if (url.pathname.endsWith("/assets")) return list(assets.filter((a) => a.asset === url.searchParams.get("q")));
      if (url.pathname === `${R}/v1/companies/${OWN}`) return response(200, { guid: OWN, name: "Own" });
      return list([]);
    },
  });
}

test("hosts are joined across vectors, infected first, repeats merged with their dates", async () => {
  const s = world(
    {
      open_ports: [finding("Door.example", 10, "severe", { details: { dest_port: 3389 } }), finding("both.example", 8, "material")],
      botnet_infections: [
        finding("both.example", 10, "severe", { details: { infection: { family: "Testbot", target_platforms: ["Win32"] } }, first_seen: "2026-10-01", last_seen: "2026-10-02" }),
        finding("both.example", 10, "severe", { details: { infection: { family: "Testbot", target_platforms: ["Win32"] } }, first_seen: "2026-12-01", last_seen: "2026-12-19" }),
      ],
    },
    { assets: [{ asset: "both.example", hosted_by: { name: "Hoster" }, origin_subsidiary: { name: "Sub A" }, products: [{ product: "Old", version: "1", support: "obsolete-version" }], services: ["HTTP"] }] }
  );
  const r = await s.call("bitsight_get_exposure_map", { company_guid: OWN });
  assert.equal(r.isError, false, r.text);
  assert.deepEqual(r.data.hosts.map((h) => h.host), ["both.example", "door.example"]);
  assert.deepEqual([r.data.hosts_total, r.data.infected_hosts_total, r.data.next_offset, r.data.findings_read_complete], [2, 1, null, true]);
  const [both, door] = r.data.hosts;
  assert.equal(both.infected, true);
  assert.deepEqual([both.findings_total, both.distinct_findings], [3, 2]);
  assert.deepEqual([both.findings[0].what, both.findings[0].times_reported, both.findings[0].first_seen, both.findings[0].last_seen], ["Testbot", 2, "2026-10-01", "2026-12-19"]);
  assert.deepEqual([both.hosted_by, both.attributed_through, both.out_of_support], ["Hoster", ["Sub A"], ["Old 1"]]);
  assert.equal(door.findings[0].port, 3389);
  for (const c of s.fetch.calls.filter((c) => c.url.pathname.endsWith("/findings"))) {
    assert.equal(c.url.searchParams.get("affects_rating"), "true");
    const infection = /botnet|malware|potentially|spam|unsolicited/.test(c.url.searchParams.get("risk_vector"));
    assert.equal(c.url.searchParams.get("severity_category"), infection ? null : "severe,material", "an infection counts at any severity");
  }
});

test("it is refused for a vendor, allowed for a subsidiary, and says when the estate is unknown", async () => {
  const s = world({});
  const v = await s.call("bitsight_get_exposure_map", { company_guid: VENDOR });
  assert.equal(v.isError, true);
  assert.match(v.text, /own organisation and its subsidiaries only/);
  assert.equal(s.fetch.calls.filter((c) => c.url.pathname.includes(VENDOR)).length, 0, "nothing was asked about it");
  assert.equal((await s.call("bitsight_get_exposure_map", { company_guid: SUB })).data.own_estate, true);
  const unknown = await world({}, { user: response(403, { detail: "no" }) }).call("bitsight_get_exposure_map", { company_guid: OWN });
  assert.equal(unknown.isError, true);
  assert.match(unknown.text, /did not confirm/);
  const fallback = await world({}, { user: response(403, { detail: "no" }), mine: OWN }).call("bitsight_get_exposure_map", { company_guid: OWN });
  assert.equal(fallback.data.own_estate, true, fallback.text);
});

test("nothing found, a finding with no host, a pass and a public address are each said for what they are", async () => {
  const empty = await world({}).call("bitsight_get_exposure_map", { company_guid: OWN });
  assert.deepEqual([empty.data.hosts_total, empty.data.hosts], [0, []]);
  assert.match(empty.data.scope_note, /not proof of safety/);
  const r = await world({ open_ports: [finding(null, 10, "severe"), finding("8.8.8.8", 10, "severe"), finding("fine.example", 8, "material", { details: { grade: "GOOD" } })] }).call("bitsight_get_exposure_map", { company_guid: OWN });
  assert.deepEqual(r.data.hosts.map((h) => h.host), ["8.8.8.8"]);
  assert.match(r.data.hosts[0].ownership_check, /Google public DNS.*Confirm ownership/);
  assert.ok(r.data.gaps.some((g) => /1 findings? names? no host/.test(g)), JSON.stringify(r.data.gaps));
});

test("a vector that cannot be read never turns into a clean map", async () => {
  const r = await world({ open_ports: [finding("a.example", 10, "severe")] }, { broken: ["botnet_infections"] }).call("bitsight_get_exposure_map", { company_guid: OWN });
  assert.ok(r.isError || (r.data.findings_read_complete === false && r.data.gaps.length > 0), r.text.slice(0, 300));
});

test("pages follow on without a gap or a repeat", async () => {
  const s = world({ open_ports: Array.from({ length: 23 }, (_, i) => finding(`h${String(i).padStart(2, "0")}.example`, 10, "severe")) });
  const seen = [];
  for (let offset = 0; offset !== null; ) {
    const r = await s.call("bitsight_get_exposure_map", { company_guid: OWN, limit: 7, offset });
    seen.push(...r.data.hosts.map((h) => h.host));
    offset = r.data.next_offset;
  }
  assert.equal(seen.length, 23);
  assert.equal(new Set(seen).size, 23);
});

test("the latest infection comes first, and a host with more than it can show says so", async () => {
  const inf = (host, last_seen, i = 0) => finding(host, 5, "moderate", { last_seen, details: { infection: { family: `F${i}` } } });
  const s = world({ botnet_infections: [inf("a.example", "2026-10-01"), inf("z.example", "2026-12-22"), ...Array.from({ length: 14 }, (_, i) => inf("m.example", "2026-11-01", i))] });
  const r = await s.call("bitsight_get_exposure_map", { company_guid: OWN });
  assert.deepEqual(r.data.hosts.map((h) => h.host), ["z.example", "m.example", "a.example"]);
  assert.deepEqual([r.data.hosts[1].distinct_findings, r.data.hosts[1].findings.length], [14, 12]);
  assert.ok(r.data.gaps.some((g) => /more distinct findings than the 12 shown/.test(g)));
  assert.equal(s.ledger?.at?.(-1)?.complete ?? false, false);
});
