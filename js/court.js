/* Full-court shot chart and assist webs for the replay. */
(function () {
  const HW = window.HW;

  // ---------------------------------------------------------------- court
  // Shots arrive as (x = feet left/right of the basket, y = feet from the shooting team's baseline).
  // The focus team shoots at the right basket, the opponent at the left one.
  HW.Court = function (container) {
    const state = { v: null, t: Infinity, mode: "dots" };
    let svg, s, pad, shotsG, heatG, W, H, delaunay = null, visible = [];

    function toXY(v, e) {
      if (v.isFocus(e.side)) return [94 - e.y, 25 + e.x];
      return [e.y, 25 - e.x];
    }

    function drawCourt(g) {
      const L = (x1, y1, x2, y2) => g.append("line").attr("x1", s * x1).attr("y1", s * y1).attr("x2", s * x2).attr("y2", s * y2);
      g.attr("fill", "none").attr("stroke", "var(--axis)").attr("stroke-width", 1.2);
      g.append("rect").attr("width", 94 * s).attr("height", 50 * s).attr("rx", 2);
      L(47, 0, 47, 50);
      g.append("circle").attr("cx", 47 * s).attr("cy", 25 * s).attr("r", 6 * s);
      [0, 1].forEach((side) => {
        const X = (d) => (side === 0 ? d : 94 - d);
        g.append("rect").attr("x", s * Math.min(X(0), X(19))).attr("y", s * 19).attr("width", s * 19).attr("height", s * 12);
        g.append("circle").attr("cx", s * X(19)).attr("cy", s * 25).attr("r", s * 6);
        L(X(4), 22, X(4), 28);
        g.append("circle").attr("cx", s * X(5.25)).attr("cy", s * 25).attr("r", s * 0.75);
        // three-point line: 22.15 ft arc, straight in the corners
        const R = 22.15, cy = 21.65, cx = 5.25 + Math.sqrt(R * R - cy * cy);
        L(X(0), 25 - cy, X(cx), 25 - cy);
        L(X(0), 25 + cy, X(cx), 25 + cy);
        const a0 = Math.asin(cy / R);
        const arc = d3.range(-a0, a0 + 1e-6, (2 * a0) / 60).map((a) => [s * X(5.25 + R * Math.cos(a)), s * (25 + R * Math.sin(a))]);
        g.append("path").attr("d", d3.line()(arc));
      });
    }

    function render() {
      const v = state.v;
      if (!v) return;
      W = container.clientWidth || 600;
      pad = 6;
      s = (W - pad * 2) / 94;
      H = 50 * s + pad * 2;
      container.replaceChildren();
      svg = d3.select(container).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("aria-hidden", "true");
      const root = svg.append("g").attr("transform", `translate(${pad},${pad})`);
      // home team's logo at center court, faint, like a real floor (skipped at neutral sites)
      const home = v.g.home, url = !v.g.neutral && HW.logoUrl(home, 64, HW.isDark());
      if (url) root.append("image").attr("href", url).attr("x", s * 47 - s * 5).attr("y", s * 25 - s * 5)
        .attr("width", s * 10).attr("height", s * 10).attr("opacity", 0.22).attr("aria-hidden", "true");
      drawCourt(root.append("g"));
      root.append("text").attr("x", s * 47 + 8).attr("y", s * 50 - 8).attr("fill", "var(--ink-2)").style("font-size", "12px").text(`${v.F.name} shoot →`);
      root.append("text").attr("x", s * 47 - 8).attr("y", s * 50 - 8).attr("text-anchor", "end").attr("fill", "var(--ink-2)").style("font-size", "12px").text(`← ${v.O.name} shoot`);
      heatG = root.append("g");
      shotsG = root.append("g");
      svg.on("pointermove", (evt) => {
        if (!delaunay) return;
        const [mx, my] = d3.pointer(evt, root.node());
        const i = delaunay.find(mx, my);
        const d = visible[i];
        if (!d || Math.hypot(d.px - mx, d.py - my) > 16) { HW.hideTip(); return; }
        const e = d.e, name = v.g.players[e.p1] || "";
        const dist = Math.round(Math.hypot(e.x, e.y - 5.25));
        HW.showTip(evt, [
          { text: `${e.made ? "Made" : "Missed"} ${e.extra === 3 ? "three" : "two"}`, cls: "tt-value" },
          { text: `${name} · ${v.teamName(e.side)}`, cls: "tt-label" },
          { text: `${dist} ft · ${HW.clockText(e)}` },
        ]);
      }).on("pointerleave", HW.hideTip);
      update();
    }

    function update() {
      const v = state.v;
      if (!v || !shotsG) return;
      const shots = v.g.ev.filter((e, i) => e.kind === "fg" && e.x !== null && i <= state.idx);
      const lastT = shots.length ? shots[shots.length - 1].t : -1;
      visible = shots.map((e) => { const [cx, cy] = toXY(v, e); return { e, px: cx * s, py: cy * s }; });
      delaunay = visible.length ? d3.Delaunay.from(visible, (d) => d.px, (d) => d.py) : null;
      const r = Math.max(3, s * 0.62);

      shotsG.selectAll("circle").data(state.mode === "dots" ? visible : [], (d) => d.e.t + "-" + d.e.p1 + "-" + d.px)
        .join("circle")
        .attr("cx", (d) => d.px).attr("cy", (d) => d.py)
        .attr("r", (d) => (d.e.t === lastT && state.t < v.g.total ? r * 1.7 : r))
        .attr("fill", (d) => (d.e.made ? v.teamColor(d.e.side) : "none"))
        .attr("stroke", (d) => (d.e.made ? "var(--surface)" : v.teamColor(d.e.side)))
        .attr("stroke-width", (d) => (d.e.made ? 1.5 : 1.6));

      heatG.selectAll("*").remove();
      if (state.mode === "heat") {
        [v.fSide, 1 - v.fSide].forEach((side) => {
          const pts = visible.filter((d) => d.e.side === side);
          if (pts.length < 3) return;
          const dens = d3.contourDensity().x((d) => d.px).y((d) => d.py).size([94 * s, 50 * s]).bandwidth(Math.max(6, s * 2.2)).thresholds(7)(pts);
          heatG.append("g").selectAll("path").data(dens).join("path")
            .attr("d", d3.geoPath()).attr("fill", v.teamColor(side))
            .attr("fill-opacity", (d, i) => 0.1 + (i / Math.max(1, dens.length - 1)) * 0.55)
            .attr("stroke", "none");
        });
      }
      const fShots = shots.filter((e) => v.isFocus(e.side)), oShots = shots.filter((e) => !v.isFocus(e.side));
      const made = (a) => a.filter((e) => e.made).length;
      container.setAttribute("aria-label", `Shot chart so far. ${v.F.name}: ${made(fShots)} of ${fShots.length} field goals. ${v.O.name}: ${made(oShots)} of ${oShots.length}.`);
    }

    const api = {
      setGame(v) { state.v = v; state.idx = Infinity; render(); return api; },
      setTime(t, idx) { state.t = t; state.idx = idx; update(); return api; },
      setMode(mode) { state.mode = mode; update(); return api; },
    };
    HW.onResize(container, render);
    return api;
  };

  // ---------------------------------------------------------------- assist webs
  HW.AssistWebs = function (container) {
    const state = { v: null, t: Infinity };
    const markerId = "arrow" + Math.random().toString(36).slice(2, 7);

    function teamData(v, side, idx) {
      const pts = new Map(), links = new Map();
      v.g.ev.forEach((e, i) => {
        if (i > idx || e.side !== side) return;
        if ((e.kind === "fg" || e.kind === "ft") && e.made && e.p1) {
          pts.set(e.p1, (pts.get(e.p1) || 0) + (e.kind === "ft" ? 1 : e.extra));
          if (e.kind === "fg" && e.p2) {
            const k = e.p2 + ">" + e.p1;
            links.set(k, (links.get(k) || 0) + 1);
            if (!pts.has(e.p2)) pts.set(e.p2, 0);
          }
        }
      });
      // everyone who has appeared for the team gets a node, so the ring doesn't jump around
      const roster = new Set();
      v.g.ev.forEach((e) => { if (e.side === side && e.p1 && e.kind !== "foul") roster.add(e.p1); if (e.side === side && e.p2 && e.kind === "fg") roster.add(e.p2); });
      const finalPts = new Map();
      v.g.ev.forEach((e) => { if (e.side === side && e.made && e.p1) finalPts.set(e.p1, (finalPts.get(e.p1) || 0) + (e.kind === "ft" ? 1 : e.extra || 0)); });
      const nodes = [...roster].filter((id) => v.g.players[id])
        .sort((a, b) => (finalPts.get(b) || 0) - (finalPts.get(a) || 0)).slice(0, 10)
        .map((id) => ({ id, name: v.g.players[id], pts: pts.get(id) || 0 }));
      const ids = new Set(nodes.map((n) => n.id));
      const L = [...links].map(([k, c]) => { const [a, b] = k.split(">").map(Number); return { a, b, c }; }).filter((l) => ids.has(l.a) && ids.has(l.b));
      return { nodes, links: L };
    }

    function drawWeb(el, v, side) {
      const W = el.clientWidth || 400, H = Math.round(Math.max(200, Math.min(260, W * 0.6)));
      const { nodes, links } = teamData(v, side, state.idx);
      el.querySelector("svg") && el.querySelector("svg").remove();
      const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img");
      const total = links.reduce((a, l) => a + l.c, 0);
      const top = links.slice().sort((p, q) => q.c - p.c)[0];
      svg.attr("aria-label", `${v.teamName(side)}: ${total} assisted baskets so far.` + (top ? ` Most common: ${v.g.players[top.a]} to ${v.g.players[top.b]}, ${top.c} times.` : ""));
      const color = v.teamColor(side);
      // fixed-size arrowheads (not scaled by line width)
      svg.append("defs").append("marker").attr("id", markerId + side).attr("viewBox", "0 0 10 10").attr("refX", 8).attr("refY", 5)
        .attr("markerUnits", "userSpaceOnUse").attr("markerWidth", 9).attr("markerHeight", 9).attr("orient", "auto-start-reverse")
        .append("path").attr("d", "M0,0 L10,5 L0,10 z").attr("fill", color);
      // players on an oval, leaving room at the sides for names
      const cx = W / 2, cy = H / 2, RX = Math.max(60, W / 2 - 90), RY = Math.max(50, H / 2 - 26);
      const rad = d3.scaleSqrt().domain([0, 30]).range([3, 13]).clamp(true);
      nodes.forEach((n, i) => { const a = -Math.PI / 2 + (i / nodes.length) * Math.PI * 2; n.x = cx + RX * Math.cos(a); n.y = cy + RY * Math.sin(a); n.a = a; });
      const byId = new Map(nodes.map((n) => [n.id, n]));
      svg.append("g").selectAll("path").data(links).join("path")
        .attr("d", (l) => {
          const A = byId.get(l.a), B = byId.get(l.b);
          const dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1;
          const rb = rad(B.pts) + 3, ra = rad(A.pts) + 2;
          const x1 = A.x + (dx / len) * ra, y1 = A.y + (dy / len) * ra, x2 = B.x - (dx / len) * rb, y2 = B.y - (dy / len) * rb;
          const mx = (x1 + x2) / 2 + (cy - (y1 + y2) / 2) * 0.18, my = (y1 + y2) / 2 - (cx - (x1 + x2) / 2) * 0.18;
          return `M${x1},${y1} Q${mx},${my} ${x2},${y2}`;
        })
        .attr("fill", "none").attr("stroke", color).attr("stroke-opacity", 0.75)
        .attr("stroke-width", (l) => Math.min(7, 1 + l.c * 1.2)).attr("marker-end", `url(#${markerId + side})`)
        .on("pointermove", (evt, l) => HW.showTip(evt, [{ text: `${l.c} assist${l.c > 1 ? "s" : ""}`, cls: "tt-value" }, { text: `${byId.get(l.a).name} → ${byId.get(l.b).name}`, cls: "tt-label" }]))
        .on("pointerleave", HW.hideTip);
      const ng = svg.append("g").selectAll("g").data(nodes).join("g");
      ng.append("circle").attr("cx", (n) => n.x).attr("cy", (n) => n.y).attr("r", (n) => rad(n.pts))
        .attr("fill", (n) => (n.pts > 0 ? color : "var(--surface)")).attr("stroke", (n) => (n.pts > 0 ? "var(--surface)" : color)).attr("stroke-width", 1.5);
      ng.append("text")
        .attr("x", (n) => n.x + Math.cos(n.a) * (rad(n.pts) + 5)).attr("y", (n) => n.y + Math.sin(n.a) * (rad(n.pts) + 5))
        .attr("text-anchor", (n) => (Math.abs(Math.cos(n.a)) < 0.3 ? "middle" : Math.cos(n.a) > 0 ? "start" : "end"))
        .attr("dy", (n) => (Math.sin(n.a) > 0.5 ? "0.9em" : Math.sin(n.a) < -0.5 ? "-0.2em" : "0.35em"))
        .text((n) => `${HW.lastName(n.name)}${n.pts ? " " + n.pts : ""}`);
    }

    function render() {
      const v = state.v;
      if (!v) return;
      container.replaceChildren();
      [v.fSide, 1 - v.fSide].forEach((side) => {
        const wrap = document.createElement("div");
        wrap.className = "web";
        const title = document.createElement("div");
        title.className = "web-title";
        const k = document.createElement("span"); k.className = "key"; k.style.background = v.teamColor(side);
        title.append(k, HW.logo(side === 0 ? v.g.home : v.g.away, 20, v.teamColor(side)), document.createTextNode(v.teamName(side)));
        wrap.appendChild(title);
        container.appendChild(wrap);
        drawWeb(wrap, v, side);
      });
    }

    const api = {
      setGame(v) { state.v = v; state.idx = Infinity; render(); return api; },
      setTime(t, idx) {
        state.idx = idx;
        if (!state.v) return api;
        const webs = container.querySelectorAll(".web");
        [state.v.fSide, 1 - state.v.fSide].forEach((side, i) => webs[i] && drawWeb(webs[i], state.v, side));
        return api;
      },
    };
    HW.onResize(container, render);
    return api;
  };
})();
