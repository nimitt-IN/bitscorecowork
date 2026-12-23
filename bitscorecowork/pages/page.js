(function () {
  "use strict";
  var D = JSON.parse(document.getElementById("data").textContent);
  var NS = "http://www.w3.org/2000/svg";
  var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Every word from the data goes in as text, never as markup. */
  function h(tag, props) {
    var el = document.createElement(tag), i, k;
    for (k in props || {}) {
      if (props[k] === undefined || props[k] === null || props[k] === false) continue;
      if (k === "on") for (i in props.on) el.addEventListener(i, props.on[i]);
      else if (k === "cls") el.className = props[k];
      else el.setAttribute(k, props[k] === true ? "" : props[k]);
    }
    for (i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, kid) {
    if (kid === undefined || kid === null || kid === false || kid === "") return;
    if (Array.isArray(kid)) kid.forEach(function (x) { add(el, x); });
    else el.appendChild(typeof kid === "object" ? kid : document.createTextNode(String(kid)));
  }
  function s(tag, props) {
    var el = document.createElementNS(NS, tag), k, i;
    for (k in props || {}) if (props[k] !== undefined) el.setAttribute(k, props[k]);
    for (i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function wipe(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }
  function sign(n) { return n > 0 ? "+" + n : n < 0 ? "\u2212" + Math.abs(n) : "0"; }
  var MONTHS = "January February March April May June July August September October November December".split(" ");
  function day(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ""); return m ? Number(m[3]) + " " + MONTHS[m[2] - 1] + " " + m[1] : iso; }
  function stampText(iso) {
    var m = /T(\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.exec(iso);
    return day(iso) + (m ? ", " + m[1] + (m[2] === "Z" || m[2] === "+00:00" ? " UTC" : m[2] === "+05:30" ? " IST" : " (UTC" + m[2] + ")") : "");
  }
  function ref(r) { return r ? " [" + r + "]" : ""; }

  /* ---- Dial ---- */
  function dial(d) {
    var box = h("div", { cls: "dial" }), R = 160, C = 200, Y = 190;
    function at(v, r) { var a = Math.PI * (1 - (v - 250) / 650); return [C + r * Math.cos(a), Y - r * Math.sin(a)]; }
    function arc(from, to, stroke) {
      var a = at(from, R), b = at(to, R);
      return s("path", { d: "M" + a + " A" + R + " " + R + " 0 0 1 " + b, fill: "none", stroke: stroke, "stroke-width": 25 });
    }
    var known = typeof d.rating === "number";
    var svg = s("svg", { viewBox: "0 0 400 216", role: "img", "aria-label": known ? "Bitsight rating " + d.rating + " of 900, " + d.band : "Rating not available" },
      s("defs", {}, s("pattern", { id: "hatch", width: 7, height: 7, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, s("line", { x1: 0, y1: 0, x2: 0, y2: 7, stroke: "#9fb6c6", "stroke-width": 3 }))),
      arc(250, 299, "url(#hatch)"), arc(301, 638, "#c23024"), arc(642, 738, "#dda92a"), arc(742, 819, "#239563"), arc(821, 900, "url(#hatch)"));
    [[300, "end"], [820, "start"]].forEach(function (t) {
      var p = at(t[0], R + 23);
      svg.appendChild(s("text", { x: p[0], y: p[1] + 5, "class": "tick", "text-anchor": t[1] }, t[0]));
    });
    if (known) {
      var col = d.band === "Advanced" ? "#239563" : d.band === "Intermediate" ? "#dda92a" : "#ea5a4d";
      var ptr = s("g", {}, s("path", { d: "M" + (C - R - 8) + " " + Y + " l-17 -11 v22 z", fill: "#fff" }));
      var angle = (d.rating - 250) / 650 * 180, start = null;
      var turn = function (a) { ptr.setAttribute("transform", "rotate(" + a + " " + C + " " + Y + ")"); };
      turn(angle);
      if (!still) {
        turn(0);
        requestAnimationFrame(function step(t) { start = start || t; var k = Math.min(1, (t - start) / 900); turn(angle * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); });
        window.addEventListener("beforeprint", function () { turn(angle); });
        setTimeout(function () { turn(angle); }, 1200);
      }
      svg.appendChild(ptr);
      svg.appendChild(s("text", { x: C, y: Y - 34, "class": "num" }, d.rating));
      svg.appendChild(s("rect", { x: C - (d.band.length * 9.4) / 2 - 14, y: Y - 17, width: 14, height: 14, rx: 2, fill: col }));
      svg.appendChild(s("text", { x: C + 8, y: Y - 4, "class": "band" }, d.band));
    } else svg.appendChild(s("text", { x: C, y: Y - 30, "class": "band" }, "Rating not available"));
    box.appendChild(svg);

    var side = h("div", {}), any = false;
    if ((d.changes || []).length) {
      any = true;
      side.appendChild(h("div", { cls: "moves" }, d.changes.map(function (c) {
        var n = c.change;
        return h("div", {}, h("b", { cls: typeof n !== "number" ? "none" : n < 0 ? "bad" : n > 0 ? "good" : "" }, typeof n === "number" ? (n < 0 ? "\u25BC " : n > 0 ? "\u25B2 " : "") + sign(n) : "Not available"), h("span", {}, c.label));
      })));
    }
    var hist = (d.history || []).slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    if (hist.length > 1) {
      any = true;
      var lo = Math.min.apply(0, hist.map(function (p) { return p.rating; })) - 10, hi = Math.max.apply(0, hist.map(function (p) { return p.rating; })) + 10;
      var t0 = Date.parse(hist[0].date), t1 = Date.parse(hist[hist.length - 1].date), prev = null;
      var path = hist.map(function (p) {
        var x = (Date.parse(p.date) - t0) / ((t1 - t0) || 1) * 600, y = 140 - (p.rating - lo) / (hi - lo) * 130, seg = prev === null ? "M" + x + " " + y : "H" + x + " V" + y;
        prev = y; return seg;
      }).join(" ");
      side.appendChild(h("figure", { cls: "trend" },
        s("svg", { viewBox: "0 0 600 150", preserveAspectRatio: "none", role: "img", "aria-label": "Rating from " + hist[0].rating + " on " + day(hist[0].date) + " to " + hist[hist.length - 1].rating + " on " + day(hist[hist.length - 1].date) }, s("path", { d: path })),
        h("figcaption", { cls: "cap" }, h("span", {}, day(hist[0].date) + ": " + hist[0].rating), h("span", {}, "lowest " + (lo + 10) + ", highest " + (hi - 10)), h("span", {}, day(hist[hist.length - 1].date) + ": " + hist[hist.length - 1].rating))));
    }
    return h("div", { cls: "dial-grid" + (any ? "" : " solo") }, box, any && side);
  }

  /* ---- Map ---- */
  function map(m) {
    var G = window.BSGraph, on = {}, picked = null, fail = m.mode === "fail", view = m.mode === "view";
    var all = fail || view ? { list: [], capped: false } : G.paths(m);
    var byId = Object.create(null), els = Object.create(null), lines = [];
    m.nodes.forEach(function (n) { byId[n.id] = n; });
    var targets = m.nodes.filter(function (n) { return n.kind === "target"; });
    var options = fail ? G.summary(m).effects.slice(0, 14) : m.fixes || [];
    var num = h("b", {}), say = h("span", {}), live = h("div", { cls: "count", role: "status" }, num, " ", say);
    var detail = h("div", { cls: "detail", "aria-live": "polite" });
    var buttons = options.map(function (o) {
      var closes = fail ? null : all.list.filter(function (p) { return G.cuts(o, p, m); }).length;
      return h("button", { cls: "tg", type: "button", "aria-pressed": "false", on: { click: function () { on[o.id] = !on[o.id]; draw(); } } }, o.label, " ",
        h("small", {}, fail ? "" : "closes " + closes));
    });
    var clear = h("button", { cls: "tg clear", type: "button", on: { click: function () { on = {}; picked = null; draw(); } } }, "Clear all");
    var svg = s("svg", { "aria-hidden": "true" });
    var tall = m.columns.some(function (l, c) { return m.nodes.filter(function (n) { return n.column === c; }).length > 9; });
    var cols = h("div", { cls: "cols" + (tall ? " tall" : ""), style: "grid-template-columns:repeat(" + m.columns.length + ",minmax(150px," + (m.columns.length < 4 ? "340px" : "1fr") + "))" }, m.columns.map(function (label, c) {
      return h("div", { cls: "col" }, h("h2", {}, label), h("div", { cls: "stack" }, m.nodes.filter(function (n) { return n.column === c; }).map(function (n) {
        return (els[n.id] = h("button", { cls: "node", type: "button", "aria-pressed": "false", on: { click: function () { picked = picked === n.id ? null : n.id; draw(); } } }, n.label, n.note && h("small", {}, n.note)));
      })));
    }));
    var board = h("div", { cls: "map", style: "min-width:min(100%," + m.columns.length * 205 + "px)" }, svg, cols);
    m.edges.forEach(function (e) { var p = s("path", {}); svg.appendChild(p); lines.push(p); });
    var plist = h("ol", { cls: "pathlist" });

    function draw() {
      var used = Object.create(null), usedE = {}, open = [], hit = Object.create(null);
      if (fail) {
        hit = G.down(m, Object.keys(on).filter(function (k) { return on[k]; }));
        var n = targets.filter(function (t) { return hit[t.id]; }).length;
        num.textContent = n; say.textContent = "of " + targets.length + " " + (m.count_label || "affected");
      } else if (!view) {
        open = all.list.filter(function (p) { return !(m.fixes || []).some(function (f) { return on[f.id] && G.cuts(f, p, m); }); });
        open.forEach(function (p) { p.nodes.forEach(function (x) { used[x] = 1; }); p.edges.forEach(function (x) { usedE[x] = 1; }); });
        num.textContent = open.length; say.textContent = (all.capped ? "of the first " : "of ") + all.list.length + " " + (m.count_label || "paths open");
      }
      buttons.forEach(function (b, i) { b.setAttribute("aria-pressed", String(!!on[options[i].id])); });
      var near = Object.create(null), nearE = {};
      if (picked) {
        near[picked] = 1;
        if (fail || view) m.edges.forEach(function (e, i) { if (e.from === picked || e.to === picked) { nearE[i] = 1; near[e.from] = near[e.to] = 1; } });
        else open.forEach(function (p) { if (p.nodes.indexOf(picked) >= 0) { p.nodes.forEach(function (x) { near[x] = 1; }); p.edges.forEach(function (x) { nearE[x] = 1; }); } });
      }
      m.nodes.forEach(function (n) {
        var shut = fail || view || all.capped ? false : !used[n.id];
        if (picked && !near[n.id]) shut = true;
        els[n.id].className = "node" + (n.infected ? " infected" : "") + (n.kind === "target" ? " target" : "") + (n.status === "assumed" ? " assumed" : "") + (shut ? " shut" : "") + (hit[n.id] ? " down" : "");
        els[n.id].setAttribute("aria-pressed", String(picked === n.id));
      });
      m.edges.forEach(function (e, i) {
        var cls = e.status === "seen" ? "" : e.status, lit = fail ? hit[e.from] : picked ? nearE[i] : false, shut = fail ? false : view ? picked && !nearE[i] : picked ? !nearE[i] : !all.capped && !usedE[i];
        lines[i].setAttribute("class", cls + (lit ? " live" : "") + (shut ? " shut" : ""));
      });
      wipe(detail);
      var x = byId[picked];
      if (x) {
        var through = open.filter(function (p) { return p.nodes.indexOf(picked) >= 0; }).length;
        add(detail, [h("h3", {}, x.label), x.detail && h("p", {}, x.detail),
          h("p", {}, (x.status === "seen" ? "Seen by Bitsight" : x.status === "told" ? "Told to us by the company" : "Assumed: needs checking") + ref(x.ref) + "." + (fail || view ? "" : " " + plural(through, "open path passes", "open paths pass") + " through it."))]);
      } else add(detail, h("p", { cls: "hint" }, fail ? "Choose what fails, and see who goes down with it. Select any box for its evidence." : view ? "Select any box for its evidence." : open.length ? "Tick a fix to see which paths close. Select any box for its evidence." : all.capped ? "This map has more paths than were counted, so others may still be open." : all.list.length ? "Every path on this map is closed. That covers only what is on the map." : "No path was found in the data read. That is not proof that none exists."));
      wipe(plist);
      if (!fail && !view) all.list.slice(0, 60).forEach(function (p) {
        plist.appendChild(h("li", { cls: open.indexOf(p) < 0 ? "shut" : "" }, p.nodes.map(function (id) { return byId[id].label; }).join(" \u2192 "), p.seen ? "" : " (includes an assumed or reported step)"));
      });
    }
    function place() {
      var b = board.getBoundingClientRect();
      if (!b.width) return;
      svg.setAttribute("viewBox", "0 0 " + b.width + " " + b.height);
      svg.setAttribute("preserveAspectRatio", "none");
      m.edges.forEach(function (e, i) {
        var a = els[e.from].getBoundingClientRect(), z = els[e.to].getBoundingClientRect(), x1 = a.right - b.left, y1 = a.top + a.height / 2 - b.top, x2 = z.left - b.left, y2 = z.top + z.height / 2 - b.top;
        if (x2 < x1) { x1 = a.right - b.left; x2 = z.right - b.left; lines[i].setAttribute("d", "M" + x1 + " " + y1 + " C" + (x1 + 34) + " " + y1 + " " + (x2 + 34) + " " + y2 + " " + x2 + " " + y2); return; }
        var k = (x2 - x1) / 2;
        lines[i].setAttribute("d", "M" + x1 + " " + y1 + " C" + (x1 + k) + " " + y1 + " " + (x2 - k) + " " + y2 + " " + x2 + " " + y2);
      });
    }
    // A failure map opens on the worst case, so the point is made before anything is clicked.
    if (fail && options.length) {
      var worst = G.summary(m).effects[0];
      if (worst && worst.takes_down > 0 && options.some(function (o) { return o.id === worst.id; })) on[worst.id] = true;
    }
    draw();
    if (window.ResizeObserver) new ResizeObserver(place).observe(board);
    window.addEventListener("resize", place); window.addEventListener("beforeprint", place); requestAnimationFrame(place);
    if (window.matchMedia) matchMedia("print").addEventListener("change", place);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
    function keyLine(dash, text) { return h("span", {}, s("svg", { viewBox: "0 0 36 8", "aria-hidden": "true" }, s("line", { x1: 0, y1: 4, x2: 36, y2: 4, "stroke-dasharray": dash })), text); }
    var root = h("div", {}, !view && live,
      options.length > 0 && h("div", { cls: "toggles", role: "group", "aria-label": m.question || "Options" }, h("span", { cls: "q" }, m.question || (fail ? "What if this fails?" : "What if we fix this?")), buttons, clear),
      h("div", { cls: "mapbox" }, board),
      h("div", { cls: "key" }, keyLine("", "Seen by Bitsight"), keyLine("3 7", "Assumed, needs checking"), keyLine("12 5", "Told to us by the company")), detail);
    if (!fail && !view && all.list.length) after.push(h("section", {}, h("details", {}, h("summary", {}, "Every path, step by step (" + (all.list.length > 60 ? "first 60 of " + all.list.length : all.list.length) + ")"), h("div", {}, plist))));
    return root;
  }

  /* ---- Clock ---- */
  function clocks(items) {
    var ticking = [];
    var list = items.map(function (c, i) { return { c: c, i: i, t: c.due ? Date.parse(c.due.length === 10 ? c.due + "T23:59:59" : c.due) : Infinity }; }).sort(function (a, b) { return a.t - b.t || a.i - b.i; });
    function left(c, t) {
      if (t === Infinity) return [c.when || "No fixed time", ""];
      if (c.due.length === 10) {
        var now = new Date(), d = Math.round((Date.UTC(+c.due.slice(0, 4), c.due.slice(5, 7) - 1, +c.due.slice(8, 10)) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
        return d === 0 ? ["Today", "warn"] : d > 0 ? [plural(d, "day", "days"), d <= 7 ? "bad" : d <= 30 ? "warn" : "good"] : [plural(-d, "day ago", "days ago"), "bad", true];
      }
      var ms = t - Date.now(), past = ms < 0, min = Math.floor(Math.abs(ms) / 6e4), dd = Math.floor(min / 1440), hh = Math.floor(min % 1440 / 60), mm = min % 60;
      var txt = dd ? dd + "d " + hh + "h" : hh ? hh + "h " + mm + "m" : mm + "m";
      return [past ? txt + " past" : txt, past ? "bad" : ms < 216e5 ? "bad" : ms < 864e5 ? "warn" : "good", past];
    }
    var root = h("div", { cls: "clocks" }, list.map(function (x) {
      var b = h("span", {}), c = x.c;
      ticking.push(function () { var l = left(c, x.t); b.textContent = l[0]; b.className = l[2] ? "bad" : c.tone || l[1]; });
      return h("article", { cls: "clock" }, h("div", { cls: "t" }, b, c.due && h("small", {}, (c.due.length === 10 ? "" : "by ") + stampText(c.due))),
        h("div", {}, h("h2", {}, c.what), c.who && h("p", {}, "To: " + c.who), c.trigger && h("p", {}, "Runs from: " + c.trigger), c.note && h("p", {}, c.note),
          c.cite && h("p", {}, c.url ? h("a", { href: c.url, rel: "noopener noreferrer" }, c.cite) : c.cite, ref(c.ref))));
    }));
    var asAt = h("p", { cls: "asat" });
    if (items.some(function (c) { return c.due; })) root.appendChild(asAt);
    function tick() { ticking.forEach(function (f) { f(); }); asAt.textContent = "Time left as at " + new Date().toLocaleString("en-IN", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }) + " on this computer's clock."; }
    tick(); setInterval(tick, 2e4);
    return root;
  }

  /* ---- Wall ---- */
  function wall(w) {
    var order = { bad: 0, warn: 1, none: 2, good: 3 }, shown = 240, picked = null, q = "", group = "", tone = "";
    var tiles = w.tiles.map(function (t, i) { return { t: t, i: i }; }).sort(function (a, b) { return order[a.t.tone || "none"] - order[b.t.tone || "none"] || a.i - b.i; });
    var groups = w.tiles.map(function (t) { return t.group; }).filter(function (g, i, a) { return g && a.indexOf(g) === i; });
    var names = w.legend || {};
    var grid = h("div", { cls: "wall" }), detail = h("div", { cls: "detail", "aria-live": "polite" }), count = h("span", { role: "status" });
    var more = h("button", { cls: "tg more", type: "button", on: { click: function () { shown += 480; draw(); } } }, "Show more");
    var tones = Object.keys(order).filter(function (k) { return w.tiles.some(function (t) { return (t.tone || "none") === k; }); });
    function draw() {
      var list = tiles.filter(function (x) { return (!group || x.t.group === group) && (!tone || (x.t.tone || "none") === tone) && (!q || (x.t.name + " " + (x.t.note || "")).toLowerCase().indexOf(q) >= 0); });
      wipe(grid);
      list.slice(0, shown).forEach(function (x) {
        var t = x.t;
        grid.appendChild(h("button", { type: "button", cls: "tile " + (t.tone || "none"), "aria-pressed": String(picked === x.i), on: { click: function (ev) { picked = picked === x.i ? null : x.i; grid.querySelectorAll("[aria-pressed=true]").forEach(function (e) { e.setAttribute("aria-pressed", "false"); }); if (picked !== null) ev.currentTarget.setAttribute("aria-pressed", "true"); say(); } } },
          h("span", {}, t.name), h("span", { cls: "row" }, h("b", {}, t.value === null ? "Not available" : t.value), h("span", {}, t.change !== undefined ? (t.change < 0 ? "\u25BC " : t.change > 0 ? "\u25B2 " : "") + sign(t.change) : ""))));
      });
      count.textContent = list.length === tiles.length ? plural(list.length, w.unit || "company", w.units || "companies") : list.length + " of " + tiles.length;
      more.style.display = list.length > shown ? "" : "none";
      if (!list.length) grid.appendChild(h("p", {}, "Nothing matches. Clear the search to see all of them."));
    }
    function say() {
      wipe(detail);
      if (picked === null) return add(detail, h("p", {}, "Select a tile for the reason behind its colour."));
      var t = w.tiles[picked];
      add(detail, [h("h3", {}, t.name), t.note && h("p", {}, t.note), (t.group || t.ref) && h("p", {}, (t.group || "") + ref(t.ref))]);
    }
    draw(); say();
    return h("div", {}, h("div", { cls: "tools" },
      tiles.length > 12 && h("input", { type: "search", placeholder: "Find by name", "aria-label": "Find by name", on: { input: function (e) { q = e.target.value.trim().toLowerCase(); draw(); } } }),
      groups.length > 1 && h("select", { "aria-label": "Group", on: { change: function (e) { group = e.target.value; draw(); } } }, h("option", { value: "" }, "All groups"), groups.map(function (g) { return h("option", { value: g }, g); })),
      tones.length > 1 && h("select", { "aria-label": "Colour", on: { change: function (e) { tone = e.target.value; draw(); } } }, h("option", { value: "" }, "All colours"), tones.map(function (k) { return h("option", { value: k }, names[k] || { bad: "Red: act", warn: "Orange: watch", good: "Green: steady", none: "Blue: no data or unrated" }[k]); })), count),
      grid, more, h("div", { cls: "key" }, tones.filter(function (k) { return names[k]; }).map(function (k) { return h("span", {}, { bad: "Red", warn: "Orange", good: "Green", none: "Blue" }[k] + ": " + names[k]); })), detail);
  }

  /* ---- Route ---- */
  function route(r) {
    var done = 0, bar = h("i", {}), text = h("p", { cls: "progt", role: "status" });
    function set() { bar.style.width = done / r.length * 100 + "%"; text.textContent = done ? done + " of " + r.length + " ticked. Ticks are for this screen only and are not saved." : r.length + (r.length === 1 ? " step. Start here." : " steps, in order. Start with the first."); }
    set();
    return h("div", {}, h("div", { cls: "prog", "aria-hidden": "true" }, bar), text, h("ol", { cls: "route" }, r.map(function (x, i) {
      var li = h("li", { cls: "stop" + (i ? "" : " first") });
      add(li, [x.when && h("span", { cls: "window" }, x.when), h("h2", {}, x.title), x.why && h("p", {}, x.why, ref(x.ref)),
        h("dl", {}, [["Owner", x.owner], ["Effort", x.effort], ["Effect", x.effect], ["Where", (x.where || []).slice(0, 8).join(", ") + ((x.where || []).length > 8 ? " and " + (x.where.length - 8) + " more" : "")]].map(function (p) { return p[1] && h("div", {}, h("dt", {}, p[0] + ":"), h("dd", {}, p[1])); })),
        h("label", {}, h("input", { type: "checkbox", on: { change: function (e) { done += e.target.checked ? 1 : -1; li.classList.toggle("done", e.target.checked); set(); } } }), "Done")]);
      return li;
    })));
  }

  /* ---- Front page ---- */
  function front(points) {
    return h("ul", { cls: "points" + (points.length === 2 || points.length === 4 ? " even" : "") }, points.map(function (p) { return h("li", { cls: p.tone || "none" }, h("b", {}, p.title), p.text && h("p", {}, p.text, ref(p.ref))); }));
  }

  /* ---- Sections ---- */
  function cell(c) {
    if (c === null || c === undefined) return "Not available";
    if (typeof c !== "object") return String(c);
    var t = c.url ? h("a", { href: c.url, rel: "noopener noreferrer" }, c.text) : c.text;
    return c.tone ? h("span", { cls: "pill " + c.tone }, t) : t;
  }
  function bars(b) {
    var top = b.max || Math.max.apply(0, b.rows.map(function (r) { return r.high; })) || 1;
    return h("div", { cls: "bars" }, b.rows.map(function (r) {
      var lo = r.low || 0;
      return h("div", { cls: "barrow" }, h("span", {}, r.label), h("span", { cls: "track", "aria-hidden": "true" }, h("i", { cls: r.tone || "", style: "left:" + Math.min(98, lo / top * 100) + "%;width:" + Math.max(0, Math.min(100, (r.high - lo) / top * 100)) + "%" })), h("b", {}, r.text));
    }));
  }
  function lines(l) {
    var colours = { good: "var(--good)", bad: "var(--bad)", warn: "var(--warn)", none: "var(--none)" }, base = ["var(--accent)", "var(--bad)", "var(--good)", "var(--warn)"], dashes = ["", "9 6", "2 5", "14 5 3 5"];
    var vals = [].concat.apply([], l.series.map(function (x) { return x.values; })).filter(function (v) { return v !== null; });
    var hi = Math.max.apply(0, vals), least = Math.min.apply(0, vals), lo = l.zero === false || (l.zero === undefined && least > hi * 0.6) ? least : Math.min(0, least), n = l.labels.length;
    if (!vals.length) { lo = 0; hi = 1; }
    if (hi === lo) hi = lo + 1;
    function xy(v, i) { return [n > 1 ? i / (n - 1) * 1000 : 500, 250 - (v - lo) / (hi - lo) * 240]; }
    return h("figure", { cls: "lines" }, h("div", { cls: "leg" }, l.series.map(function (x, k) { var last = x.values[x.values.length - 1]; return h("span", {}, h("i", { style: "border-color:" + (colours[x.tone] || base[k % 4]) + (k ? ";border-top-style:dashed" : "") }), x.name + ": " + (last === null ? "not available" : last) + " at the end"); })),
      s("svg", { viewBox: "0 0 1000 260", preserveAspectRatio: "none", role: "img", "aria-label": l.series.map(function (x) { return x.name + " " + x.values.map(function (v) { return v === null ? "no data" : v; }).join(", "); }).join("; ") },
        [0, 0.5, 1].map(function (k) { return s("path", { "class": "grid", d: "M0 " + (10 + k * 240) + " H1000" }); }),
        l.series.map(function (x, k) { var pen = false; return s("path", { stroke: colours[x.tone] || base[k % 4], "stroke-dasharray": dashes[k % 4], d: x.values.map(function (v, i) { if (v === null) { pen = false; return ""; } var p = xy(v, i), c = (pen ? "L" : "M") + p[0] + " " + p[1]; pen = true; return c; }).join(" ") || "M0 0" }); })),
      h("figcaption", { cls: "cap" }, h("span", {}, l.labels[0]), h("span", {}, vals.length ? "Scale " + lo + " to " + hi + (l.unit ? " " + l.unit : "") : "No data"), h("span", {}, l.labels[n - 1])));
  }
  function body(x) {
    return [x.text && String(x.text).split(/\n\n+/).map(function (p) { return h("p", {}, p); }), x.lines && lines(x.lines), x.bars && bars(x.bars),
      x.items && h("ul", { cls: "items" }, x.items.map(function (i) { return h("li", {}, cell(i)); })),
      x.table && h("div", { cls: "scroll", tabindex: "0", role: "region", "aria-label": x.table.caption || x.heading }, h("table", {}, x.table.caption && h("caption", {}, x.table.caption), h("thead", {}, h("tr", {}, x.table.columns.map(function (c) { return h("th", { scope: "col" }, c); }))), h("tbody", {}, x.table.rows.map(function (r) { return h("tr", {}, r.map(function (c) { return h("td", {}, cell(c)); })); }))))];
  }

  /* ---- The page ---- */
  var after = [], stage = { dial: function () { return dial(D.dial); }, map: function () { return map(D.map); }, clock: function () { return clocks(D.clock); }, wall: function () { return wall(D.wall); }, route: function () { return route(D.route); }, front: function () { return front(D.front); } }[D.design]();
  var app = document.getElementById("app");
  function tlp() { return h("span", { cls: "tlp tlp-" + D.tlp.split("+")[0].toLowerCase() }, "TLP:" + D.tlp); }
  var logo = document.getElementById("mark").content.cloneNode(true);
  add(app, [
    h("header", { cls: "hero" }, h("div", { cls: "wrap" },
      h("div", { cls: "bar" }, h("span", { cls: "mark" }, logo, h("span", {}, h("b", {}, D.company || "BitScoreCoWork"), D.as_of ? " \u00B7 " + day(D.as_of) : "")), tlp()),
      D.sample && h("p", { cls: "stamp" }, "Sample: invented company and data"), D.exercise && h("p", { cls: "stamp" }, "EXERCISE: NOT A REAL INCIDENT"),
      h("div", { cls: "head" }, h("h1", {}, D.title), D.subtitle && h("p", {}, D.subtitle)),
      h("div", { cls: "stage" }, stage),
      (D.facts || []).length > 0 && h("ul", { cls: "facts" }, D.facts.map(function (f) { return h("li", {}, h("b", { cls: f.tone || "" }, f.value), h("span", {}, f.label, ref(f.ref))); })))),
    h("main", {}, h("div", { cls: "wrap" },
      (D.actions || []).length > 0 && h("section", {}, h("h2", {}, D.actions.length === 1 ? "Do this next" : "What to do next"), h("ol", { cls: "do" }, D.actions.map(function (a, i) { return h("li", {}, h("b", {}, i + 1), h("div", {}, a.text, (a.when || a.owner) && h("span", {}, [a.when, a.owner].filter(Boolean).join(" \u00B7 ")))); }))),
      after,
      (D.sections || []).map(function (x) { return x.folded ? h("details", {}, h("summary", {}, x.heading), h("div", {}, body(x))) : h("section", {}, h("h2", {}, x.heading), body(x)); }),
      (D.gaps || []).length > 0 && h("section", { cls: "gaps" }, h("h2", {}, "What this does not show"), h("ul", {}, D.gaps.map(function (g) { return h("li", {}, g); }))),
      h("details", {}, h("summary", {}, "Evidence and coverage"), h("div", {}, (D.evidence || []).length ? body({ heading: "Evidence", table: { columns: ["Ref", "Read from", "Fetched (UTC)", "Rows", "Complete?"], rows: D.evidence.map(function (e) { return [e.ref, e.source, e.fetched_at, e.rows, e.complete === true ? "Yes" : e.complete === false ? "No" : e.complete]; }) } }) : h("p", {}, D.sample ? "Invented data: there is no evidence to list." : "No tool results were used."), D.verification && h("p", { style: "margin-top:12px" }, D.verification),
        h("p", { style: "margin-top:12px" }, "Any rating or finding here is Bitsight's, as seen from outside. \"Bitsight\" is a registered trademark of Bitsight Technologies, Inc.; BitScoreCoWork is an independent integration and is not published by Bitsight."))))),
    h("footer", {}, h("div", { cls: "wrap" }, h("span", {}, D.meta.copyright), tlp(), h("strong", {}, D.meta.disclaimer), h("a", { cls: "feedback", href: D.meta.feedback }, "Send feedback")))
  ]);

  /* Paper cannot be unfolded: everything folded is opened for printing, then put back. */
  var opened = [];
  window.addEventListener("beforeprint", function () {
    opened = Array.prototype.filter.call(document.querySelectorAll("details:not([open])"), function (d) { d.open = true; return true; });
  });
  window.addEventListener("afterprint", function () { opened.forEach(function (d) { d.open = false; }); opened = []; });
})();
