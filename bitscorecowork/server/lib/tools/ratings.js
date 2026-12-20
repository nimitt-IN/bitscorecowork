"use strict";
/** Why a rating moved, and how an industry rates. */

const { READ_ONLY, companyGuid, guid, limit, offset, date, bool, today } = require("./common");
const { ValidationError } = require("../validate");
const { pathSegment } = require("../validate");
const { INSIGHT_CHANGES, normalizeInsights } = require("../vectors");
const { fitPage, pageEnd, monthlySample, newestFirst, seriesGaps, ratingChange } = require("../compact");

module.exports = [
  {
    name: "bitsight_get_rating_change_insights",
    title: "Rating-change insights",
    annotations: READ_ONLY,
    description:
      "Why a company's rating changed, newest first. Use each reason's `risk_vector_slug`, not the internal `risk_vector` id. Default `changes`: all, rises included.",
    inputSchema: {
      type: "object",
      properties: {
        company_guid: companyGuid,
        start: date(),
        end: date(),
        changes: { type: "string", enum: Object.keys(INSIGHT_CHANGES) },
        limit: limit(100, 50),
        offset,
      },
      required: ["company_guid"],
    },
    handler: async ({ company_guid, start, end, changes, limit: lim, offset: off }, call) => {
      const mode = changes ?? "all";
      const data = await call.get("/v1/insights", {
        company: company_guid,
        start,
        end,
        score_delta_lt: INSIGHT_CHANGES[mode],
      }, "array");
      // Bitsight returns a bare array (40 changes and 23 KB for one company on 20 December 2026).
      // It is wrapped in an object here so the result can carry a count, paging and its
      // evidence stamp; the rows themselves are unchanged.
      const all = normalizeInsights(data);
      const start_ = off ?? 0;
      const slice = all.slice(start_, start_ + (lim ?? 50));
      const { body, kept } = fitPage(slice, (page) => ({ results: page }));
      return {
        count: all.length,
        changes: mode,
        returned: kept,
        next_offset: pageEnd(call, start_, kept, all.length).next_offset,
        ...body,
      };
    },
  },
  {
    name: "bitsight_get_industry_benchmark",
    title: "Industry benchmark",
    annotations: READ_ONLY,
    description:
      "No arguments: every industry's rating. With `industry_slug` (not the display name): rating, percentiles, 30/90/365-day change, monthly `ratings`, `company_distribution`.",
    inputSchema: {
      type: "object",
      properties: {
        industry_slug: guid(),
        add_sub_industries: bool(),
        show_all: bool(),
        full_history: bool(),
        offset,
      },
    },
    handler: async ({ industry_slug, add_sub_industries, show_all, full_history, offset: off }, call) => {
      if (industry_slug) {
        if (off !== undefined) throw new ValidationError("offset applies to the list of industries only; omit it with industry_slug.");
        const data = await call.get(`/v1/industries/${pathSegment(industry_slug, "industry_slug")}`, undefined, ["ratings"]);
        // An industry's history is a year of daily points (382 entries, 31.5 KB for
        // Technology on 20 December 2026), each with percentile_10 and percentile_90.
        const seriesStats = {};
        const daily = newestFirst(data?.ratings, { today: today(call.ctx.now()), stats: seriesStats });
        for (const gap of seriesGaps(seriesStats)) call.gap(gap);
        call.meta({ rows: 1, complete: true });
        return {
          name: data?.name,
          industry_slug,
          current: daily[0] ?? null,
          rating_change: { d30: ratingChange(daily, 30), d90: ratingChange(daily, 90), d365: ratingChange(daily, 365) },
          ratings_sampling: full_history ? "daily" : "monthly",
          ratings: full_history ? daily : monthlySample(daily),
          company_distribution: data?.company_distribution ?? null,
        };
      }
      const data = await call.get("/v1/industries", {
        add_sub_industries: add_sub_industries === undefined ? undefined : add_sub_industries ? "true" : "false",
        show_all: show_all === undefined ? undefined : show_all ? "true" : "false",
      }, ["industries"]);
      const all = (Array.isArray(data?.industries) ? data.industries : []).filter((i) => i !== null && typeof i === "object").map(({ href, id, ...rest }) => rest);
      // Nine industries when checked; with sub-industries and show_all the list is a few
      // hundred short rows at most. fitPage is the guard if it is ever more.
      const start = off ?? 0;
      const { body, kept } = fitPage(all.slice(start), (page) => ({ industries: page }));
      const { next_offset, complete } = pageEnd(call, start, kept, all.length);
      call.meta({ rows: kept, complete });
      return {
        rating_date: typeof data?.rating_date === "string" ? data.rating_date.slice(0, 40) : null,
        count: all.length,
        returned: kept,
        next_offset,
        ...body,
      };
    },
  },
];
