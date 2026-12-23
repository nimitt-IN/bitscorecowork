/* The arithmetic of a map. Used by render.cjs (Node) and by the page, so both give the same numbers. */
(function (root) {
  "use strict";
  var CAP = 2000, STEPS = 200000;
  function paths(map) {
    var next = Object.create(null), back = Object.create(null), reaches = Object.create(null), queue = [], steps = 0, out = [], capped = false, byId = Object.create(null);
    map.nodes.forEach(function (n) { byId[n.id] = n; next[n.id] = []; back[n.id] = []; if (n.kind === "target") { reaches[n.id] = 1; queue.push(n.id); } });
    map.edges.forEach(function (e, i) { next[e.from].push({ to: e.to, i: i, edge: e }); back[e.to].push(e.from); });
    // Only nodes from which a target can be reached are walked: a dense dead end costs nothing.
    while (queue.length) back[queue.shift()].forEach(function (id) { if (!reaches[id]) { reaches[id] = 1; queue.push(id); } });
    function walk(id, seen, nodes, edges) {
      if (capped) return;
      if (++steps > STEPS) { capped = true; return; }
      if (byId[id].kind === "target") {
        if (out.length >= CAP) { capped = true; return; }
        out.push({
          nodes: nodes.slice(), edges: edges.slice(),
          seen: nodes.every(function (n) { return byId[n].status === "seen"; }) && edges.every(function (i) { return map.edges[i].status === "seen"; })
        });
        return;
      }
      next[id].forEach(function (step) {
        if (seen[step.to] || !reaches[step.to]) return;
        seen[step.to] = 1; nodes.push(step.to); edges.push(step.i);
        walk(step.to, seen, nodes, edges);
        seen[step.to] = 0; nodes.pop(); edges.pop();
      });
    }
    map.nodes.filter(function (n) { return n.kind === "entry"; }).forEach(function (n) {
      var s = Object.create(null); s[n.id] = 1; walk(n.id, s, [n.id], []);
    });
    return { list: out, capped: capped };
  }
  function cuts(fix, path, map) {
    return (fix.removes || []).some(function (id) { return path.nodes.indexOf(id) >= 0; }) ||
      (fix.cuts || []).some(function (c) { return path.edges.some(function (i) { return map.edges[i].from === c[0] && map.edges[i].to === c[1]; }); });
  }
  /** Everything that depends, directly or through others, on the nodes that fail. */
  function down(map, failed) {
    var hit = Object.create(null), queue = failed.slice();
    failed.forEach(function (id) { hit[id] = 1; });
    while (queue.length) {
      var id = queue.shift();
      map.edges.forEach(function (e) { if (e.from === id && !hit[e.to]) { hit[e.to] = 1; queue.push(e.to); } });
    }
    return hit;
  }
  function summary(map) {
    if (map.mode === "fail") {
      return { mode: "fail", targets: map.nodes.filter(function (n) { return n.kind === "target"; }).length,
        effects: map.nodes.filter(function (n) { return n.kind === "entry"; }).map(function (n) {
          var hit = down(map, [n.id]);
          return { id: n.id, label: n.label, takes_down: map.nodes.filter(function (t) { return t.kind === "target" && hit[t.id]; }).length };
        }).sort(function (a, b) { return b.takes_down - a.takes_down; }) };
    }
    var p = paths(map);
    return { mode: map.mode || "break", paths: p.list.length, capped: p.capped,
      note: p.capped ? "There are more paths than were counted: say 'at least', and group nodes to make the map smaller." : undefined,
      seen_end_to_end: p.list.filter(function (x) { return x.seen; }).length,
      effects: (map.fixes || []).map(function (f) {
        return { id: f.id, label: f.label, closes: p.list.filter(function (x) { return cuts(f, x, map); }).length };
      }).sort(function (a, b) { return b.closes - a.closes; }) };
  }
  var api = { paths: paths, cuts: cuts, down: down, summary: summary, CAP: CAP };
  if (typeof module === "object" && module.exports) module.exports = api; else root.BSGraph = api;
})(typeof self !== "undefined" ? self : this);
