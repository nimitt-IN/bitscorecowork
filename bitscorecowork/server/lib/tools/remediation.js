"use strict";
/** Bitsight's remediation plans, and how remediation is progressing. */

const { READ_ONLY, guid, companyGuid, limit, offset, out } = require("./common");
const { pathSegment, SAFE_SEGMENT, ValidationError } = require("../validate");
const { UpstreamError } = require("../http");
const { CVM, RRP_VECTORS, rrpVector, summariseGradeSteps, DILIGENCE_TREND_VECTORS, canonicalRiskVector } = require("../vectors");
const { round, fitPage, ownKey, pageState, rowsOf } = require("../compact");

/** CVM plans are scenario projections, not an item list; keep what a reader can use. */
function summariseCvmPlan(body, lim, off, budget) {
  const scenarios = (Array.isArray(body.plan) ? body.plan : []).map((s) => ({
    scenario_id: s?.findings_subset?.scenario_id,
    findings_remediated: s?.findings_count,
    projection: (Array.isArray(s?.grade) ? s.grade : []).map((g) => ({
      days: g.days,
      grade: g.letter,
      score: round(g.score),
      percentile: round(g.percentile, 1),
    })),
  }));
  const results = rowsOf(body.results);
  const head = {
    shape: "scenarios",
    date: body.date,
    total_unremediated_findings: body.total_unremediated_findings,
    total_remediated_findings: body.total_remediated_findings,
    scenarios,
    findings_total: results.length,
  };
  // The page is fitted with the header in the measure, so what is returned and what
  // `next_offset` says always agree.
  const { body: page, kept } = fitPage(
    results.slice(off, off + lim),
    (rows) => ({ ...head, findings: rowsOf(rows).map(({ rolledup_observation_id, bucket, ...rest }) => rest) }),
    budget
  );
  return { ...page, returned: kept, next_offset: off + kept < results.length ? off + kept : null };
}

const PLAN_NOTE =
  "A plan is Bitsight's model of the grade, not a promise of the rating. Observations must age out or be rescanned before a grade moves. 'Maintain' steps are upkeep, not fixes.";

const latestCompleted = (page) =>
  (page.results || [])
    .filter((p) => p.status === "completed")
    .sort((a, b) => String(b.created_date).localeCompare(String(a.created_date)))[0];

/**
 * The newest completed plan run for one vector.
 *
 * GET …/risk-remediation-plan/?risk_vector=…&base_plans_only=true, verified against the
 * live API on 20 December 2026 (dmarc: 178 base runs, one a day):
 *   - runs come NEWEST `created_date` FIRST, and offset paging continues that order
 *     (offset=170 returned runs from May and June);
 *   - there is no way to ask for completed runs only, or for another order: `status=`
 *     (completed, failed, a made-up value) and `sort=` (-created_date, created_date, a
 *     made-up value) were all ignored, each returning the same 178 runs in the same order.
 * So the newest completed run is found by reading the list from the top until one turns up
 * or the list ends, a page at a time, up to `maxRuns`. If that limit is reached first, the
 * answer is "none among the newest N of M": inconclusive, and reported as a gap, never as
 * "Bitsight has no plan".
 *
 * Returns { plan, count, searched, conclusive }.
 */
const PLAN_RUNS_PAGE = 25;
async function findLatestCompleted(call, base, wire, maxRuns) {
  let count = 0;
  let searched = 0;
  while (searched < maxRuns) {
    const page = await call.get(base, { risk_vector: wire, base_plans_only: "true", limit: PLAN_RUNS_PAGE, offset: searched || undefined }, "list");
    count = page.count;
    searched += page.results.length;
    const plan = latestCompleted(page);
    if (plan) return { plan, count, searched, conclusive: true };
    // More runs than Bitsight's own count says exist: the list and its count disagree, so
    // "every run was seen" cannot be claimed from it.
    if (searched > count) return { plan: null, count, searched, conclusive: false, inconsistent: true };
    if (page.results.length === 0 || searched >= count) return { plan: null, count, searched, conclusive: searched >= count };
  }
  return { plan: null, count, searched, conclusive: false };
}

/** { total: {count}, "7_day": {count, from_date}, … } -> { total, d7, d30, d90, d365 } */
function windowCounts(c) {
  const n = (k) => (typeof c?.[k]?.count === "number" ? c[k].count : null);
  return { total: n("total"), d7: n("7_day"), d30: n("30_day"), d90: n("90_day"), d365: n("365_day") };
}

module.exports = [
  {
    name: "bitsight_get_remediation_plan",
    title: "Risk remediation plan",
    annotations: READ_ONLY,
    description:
      "Bitsight's own Risk Remediation Plan (latest completed; own organisation and subsidiaries): `grade_steps` and `items`, or CVM `scenarios`. Omit `risk_vector` to list plans.",
    inputSchema: {
      type: "object",
      properties: {
        company_guid: companyGuid,
        risk_vector: { type: "string", _maxLen: 60 },
        plan_guid: guid(),
        limit: limit(100, 50),
        offset,
      },
      required: ["company_guid"],
    },
    handler: async ({ company_guid, risk_vector, plan_guid, limit: lim, offset: off }, call) => {
      const base = `/v1/companies/${pathSegment(company_guid, "company_guid")}/risk-remediation-plan/`;

      if (!risk_vector && !plan_guid) {
        const available = [];
        const failed = [];
        let conclusive = true;
        for (const [canonical, wire] of Object.entries(RRP_VECTORS)) {
          // Seven vectors, one after another, each of which can take its own retries. Once
          // most of this call's time is spent the rest are not started: what was gathered
          // is returned, and the vectors not reached are marked, instead of the whole
          // listing being lost to the deadline.
          if (available.length && call.timeUp()) {
            available.push({ risk_vector: canonical, plan_runs: null, latest_completed: null, not_checked: true });
            call.gap(`${canonical}: not checked, this call's time budget was used up`);
            conclusive = false;
            continue;
          }
          // One vector failing (a 403 for a vector outside the subscription, a timeout) is
          // that vector's gap; the other six are still listed.
          let found;
          try {
            found = await findLatestCompleted(call, base, wire, 2 * PLAN_RUNS_PAGE);
          } catch (err) {
            if (err?.code === "CANCELLED" || err?.code === "NO_TOKEN" || err?.code === "TOKEN_CHANGED" || err?.status === 401) throw err;
            if (!(err instanceof UpstreamError)) throw err;
            call.gap(`${canonical}: ${err.gap}`);
            available.push({ risk_vector: canonical, plan_runs: null, latest_completed: null, error: err.gap });
            conclusive = false;
            failed.push(err);
            continue;
          }
          const row = {
            risk_vector: canonical,
            plan_runs: found.count,
            latest_completed: found.plan ? { plan_guid: found.plan.guid, created_date: found.plan.created_date } : null,
          };
          if (!found.plan && !found.conclusive) {
            row.searched_runs = found.searched;
            row.note = found.inconsistent
              ? `No completed run among the ${found.searched} read, but Bitsight's count says ${found.count}: the list is inconsistent, so this is not conclusive.`
              : `No completed run among the newest ${found.searched} of ${found.count}; older runs were not read.`;
            call.gap(
              found.inconsistent
                ? `${canonical}: Bitsight listed ${found.searched} runs but counted ${found.count}; whether a completed plan exists is not known`
                : `${canonical}: no completed plan among the newest ${found.searched} of ${found.count} runs; older runs were not read`
            );
            conclusive = false;
          }
          available.push(row);
        }
        // If nothing could be listed for ANY vector there is no listing to return: that is
        // the failure itself (a 403 for a vendor, a body that is not Bitsight's), not seven gaps.
        if (failed.length === available.length && failed.length) throw failed[0];
        call.meta({ rows: available.length, complete: conclusive });
        return { company_guid, available };
      }

      if (!risk_vector) throw new ValidationError("risk_vector is required with plan_guid, so the plan can be read in the right shape.");
      let canonical;
      try {
        canonical = rrpVector(risk_vector);
      } catch (err) {
        throw new ValidationError(err.message);
      }
      let meta = null;
      if (plan_guid) {
        meta = { guid: pathSegment(plan_guid, "plan_guid") };
      } else {
        const found = await findLatestCompleted(call, base, RRP_VECTORS[canonical], 8 * PLAN_RUNS_PAGE);
        meta = found.plan;
        if (!meta && !found.conclusive) {
          call.gap(
            found.inconsistent
              ? `Bitsight listed ${found.searched} runs but counted ${found.count}; whether a completed plan exists is not known`
              : `no completed plan among the newest ${found.searched} of ${found.count} runs; older runs were not read`
          );
          call.meta({ rows: 0, complete: false });
          return {
            company_guid,
            risk_vector: canonical,
            available: null,
            plan_runs: found.count,
            searched_runs: found.searched,
            message: found.inconsistent
              ? `None of the ${found.searched} plan runs read for this vector is completed, but Bitsight's own count of runs is ${found.count}: the list is inconsistent, so whether a completed plan exists is NOT known. Do not report "no plan". Use bitsight_get_findings for the vector, or pass a plan_guid.`
              : `None of the newest ${found.searched} of ${found.count} plan runs for this vector is completed; the older ones were not read, so whether a completed plan exists is NOT known. Do not report "no plan". Use bitsight_get_findings for the vector, or pass a plan_guid.`,
          };
        }
        // This GUID comes from Bitsight's answer, not from the caller, and is about to
        // become part of a request path. It gets the same check as an argument would: a
        // value such as "../../../v1/users/current?x#" must never be sent anywhere.
        if (meta && (typeof meta.guid !== "string" || !SAFE_SEGMENT.test(meta.guid))) {
          throw new UpstreamError(
            "Bitsight listed a remediation plan whose identifier is not a valid GUID, so it was not requested. The plan is UNAVAILABLE: say so; it is not a sign that no plan exists.",
            { status: "bad_shape", path: base }
          );
        }
        if (!meta) {
          call.meta({ rows: 0, complete: true });
          return {
            company_guid,
            risk_vector: canonical,
            available: false,
            message: "Bitsight has no completed remediation plan for this company and vector. That is not a clean result: use bitsight_get_findings for the vector instead.",
          };
        }
      }

      // One plan is one object: TLS plans hold thousands of items and run to megabytes. It is
      // read whole and sliced here; the 60-second cache means the next page does not download
      // it again.
      // A CVM plan is { plan: [scenarios], results: [findings] }; every other vector's is
      // { items: [steps] }. Anything else is not a plan.
      const body = await call.get(`${base}${pathSegment(meta.guid, "plan_guid")}`, undefined, canonical === CVM ? ["plan"] : ["items"]);
      const size = lim ?? 50;
      const start = off ?? 0;
      const header = {
        company_guid,
        risk_vector: canonical,
        plan_guid: meta.guid,
        created_date: meta.created_date,
        scheduled: meta.scheduled,
      };

      if (canonical === CVM) {
        const plan = summariseCvmPlan(body, size, start, call.budget - 600);
        call.meta({ rows: plan.returned, complete: plan.next_offset === null });
        return { ...header, ...plan, note: PLAN_NOTE };
      }

      const items = rowsOf(body.items);
      if (Array.isArray(body.items) && items.length !== body.items.length) call.gap(`${body.items.length - items.length} malformed item(s) in Bitsight's plan were skipped`);
      const head = {
        ...header,
        shape: "steps",
        start_date: body.start_date,
        end_date: body.end_date,
        findings: body.findings,
        observations: body.observations,
        grade_steps: summariseGradeSteps(items),
        items_total: items.length,
      };
      // Items run to a kilobyte each on some plans: the page is fitted (header included in
      // the measure), and `returned` / `next_offset` describe what was actually kept.
      const { body: page, kept } = fitPage(
        items.slice(start, start + size),
        (rows) => ({ ...head, items: rowsOf(rows).map(({ rolledup_observation_id, item_type, ...rest }) => rest) }),
        call.budget - 600
      );
      const next = start + kept < items.length ? start + kept : null;
      call.meta({ rows: kept, complete: next === null });
      return { ...page, returned: kept, next_offset: next, note: PLAN_NOTE };
    },
  },
  {
    name: "bitsight_get_remediation_progress",
    title: "Remediation progress",
    annotations: READ_ONLY,
    description:
      "Own organisation's remediation tracking by status. With `company_guid`: month-end `trend` of a Diligence vector's grade and finding counts (none for CVM).",
    inputSchema: {
      type: "object",
      properties: {
        company_guid: companyGuid,
        risk_vector: { type: "string", _vector: true },
      },
    },
    outputSchema: out(),
    handler: async ({ company_guid, risk_vector }, call) => {
      if (risk_vector && !company_guid) {
        throw new ValidationError("company_guid is required with risk_vector (bitsight_whoami returns your own organisation's).");
      }
      if (risk_vector && !DILIGENCE_TREND_VECTORS.includes(canonicalRiskVector(risk_vector))) {
        throw new ValidationError(
          `Bitsight serves this trend for Diligence vectors only: ${DILIGENCE_TREND_VECTORS.join(", ")}. "${risk_vector}" has none; use bitsight_get_rating_change_insights for how its grade moved.`
        );
      }

      if (company_guid) {
        // GET /v1/companies/{guid}/diligence/historical-statistics — see vectors.js for what
        // was verified (20 December 2026). Seven month-end points came back, newest first.
        const data = await call.get(`/v1/companies/${pathSegment(company_guid, "company_guid")}/diligence/historical-statistics`, {
          risk_type: risk_vector,
          lens: "grade",
          limit: 100,
        }, "list");
        // Each point is { date, grade, counts: { <category>: n } }. Bitsight's category names
        // (good, warn, neutral, fair, bad) sit under `counts`, never beside `date` and
        // `grade`, so a category called "grade" or "date" cannot overwrite the row's own.
        const trend = data.results.map((p) => {
          const counts = {};
          for (const c of rowsOf(p.counts)) if (typeof c.category === "string") counts[ownKey(c.category.slice(0, 40))] = c.count;
          return { date: p.date, grade: p.grade ?? null, counts };
        });
        // The shared completeness rule: Bitsight's own count, not the absence of a link.
        const state = pageState(0, trend.length, data.count);
        if (!state.complete) call.gap(state.gap ?? `Bitsight has ${data.count} points; the ${trend.length} newest are shown`);
        call.meta({ rows: trend.length, complete: state.complete });
        return { company_guid, risk_vector: risk_vector ?? null, points_total: data.count, returned: trend.length, complete: state.complete, trend };
      }

      // GET /v1/remediations/summaries (own organisation; 20 December 2026): `statuses[]`, each
      // with remediation_counts and finding_counts keyed total, since_previous_login, 7_day,
      // 30_day, 60_day, 90_day, 180_day, 365_day ({ count, from_date }). The response does
      // not say what a window count measures beyond its from_date, so the numbers are passed
      // through under their window and not interpreted.
      const data = await call.get("/v1/remediations/summaries", undefined, ["statuses"]);
      const statuses = (Array.isArray(data?.statuses) ? data.statuses : []).map((s) => ({
        status: s.status,
        remediations: windowCounts(s.remediation_counts),
        findings: windowCounts(s.finding_counts),
      }));
      call.meta({ rows: statuses.length, complete: true });
      return { scope: "own organisation", statuses };
    },
  },
];

module.exports.summariseCvmPlan = summariseCvmPlan;
