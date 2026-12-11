/* Win-probability chart: one line, focus team's chance of winning, from tip-off to the final whistle. */
(function () {
  const HW = window.HW;

  HW.WPChart = function (container, opts = {}) {
    const state = { v: null, reveal: null, cursor: null, annotations: [], hoverIdx: null, domain: null };
    const m = { top: 28, right: 14, bottom: 28, left: 44 };
    let svg, x, y, W, H, g, clipRect, headDot, cursorG, hoverG, annotG;
    const uid = "wp" + Math.random().toString(36).slice(2, 8);

    function points(v) {
      const pts = [{ t: 0, wp: v.focusHome ? v.g.pregame_wp_home : 1 - v.g.pregame_wp_home, idx: -1 }];
      v.g.ev.forEach((e, i) => pts.push({ t: e.t, wp: v.wp(e), idx: i }));
      return pts;
    }

    function render() {
      const v = state.v;
      if (!v) return;
      W = container.clientWidth || 600;
      H = opts.height ? opts.height(W) : Math.round(Math.max(230, Math.min(400, W * 0.45)));
      container.replaceChildren();
      svg = d3.select(container).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("aria-hidden", "true");
      const dom = state.domain || [0, v.g.total];
      x = d3.scaleLinear().domain(dom).range([m.left, W - m.right]);
      y = d3.scaleLinear().domain([0, 1]).range([H - m.bottom, m.top]);
      const defs = svg.append("defs");
      defs.append("clipPath").attr("id", uid + "-plot").append("rect")
        .attr("x", m.left - 6).attr("y", 0).attr("width", W - m.left - m.right + 12).attr("height", H);
      defs.append("clipPath").attr("id", uid + "-above").append("rect")
        .attr("x", m.left).attr("y", m.top).attr("width", W - m.left - m.right).attr("height", y(0.5) - m.top);
      defs.append("clipPath").attr("id", uid + "-below").append("rect")
        .attr("x", m.left).attr("y", y(0.5)).attr("width", W - m.left - m.right).attr("height", H - m.bottom - y(0.5));
      clipRect = defs.append("clipPath").attr("id", uid + "-reveal").append("rect")
        .attr("x", m.left - 6).attr("y", 0).attr("height", H)
        .attr("width", Math.max(0, (state.reveal === null ? W : x(state.reveal) - m.left) + 6));

      // grid + axes
      const grid = svg.append("g");
      [0, 0.25, 0.75, 1].forEach((p) => grid.append("line").attr("class", "gridline")
        .attr("x1", m.left).attr("x2", W - m.right).attr("y1", y(p)).attr("y2", y(p)));
      grid.append("line").attr("class", "midline").attr("x1", m.left).attr("x2", W - m.right).attr("y1", y(0.5)).attr("y2", y(0.5));
      [0, 0.25, 0.5, 0.75, 1].forEach((p) => grid.append("text").attr("class", "tick").attr("x", m.left - 8).attr("y", y(p)).attr("dy", "0.35em")
        .attr("text-anchor", "end").style("fill", "var(--ink-2)").style("font-size", "12px").text(Math.round(p * 100) + "%"));
      const starts = HW.periodStarts(v.g.ot);
      starts.forEach((s, i) => {
        const end = i + 1 < starts.length ? starts[i + 1] : v.g.total;
        const a = Math.max(s, dom[0]), b = Math.min(end, dom[1]);
        if (i > 0 && s > dom[0] && s <= dom[1]) grid.append("line").attr("class", "period-line").attr("x1", x(s)).attr("x2", x(s)).attr("y1", m.top - 6).attr("y2", H - m.bottom);
        if (x(b) - x(a) < 18) return;
        const label = i < 4 ? "Q" + (i + 1) : i === 4 ? "OT" : i - 3 + "OT";
        grid.append("text").attr("class", "period-label").attr("x", (x(a) + x(b)) / 2).attr("y", m.top - 12).text(label);
      });
      const sideLabel = (team, yText) => {
        const url = HW.logoUrl(team, 18, HW.isDark());
        if (url) grid.append("image").attr("href", url).attr("x", m.left + 8).attr("y", yText - 14).attr("width", 18).attr("height", 18).attr("aria-hidden", "true");
        grid.append("text").attr("class", "side-label").attr("x", m.left + (url ? 31 : 8)).attr("y", yText).text(`${team.name} favored`);
      };
      sideLabel(v.F, m.top + 18);
      sideLabel(v.O, H - m.bottom - 8);
      if (state.domain && dom[1] - dom[0] <= 60) {
        [60, 45, 30, 15, 0].forEach((left) => {
          const px = x(v.g.total - left);
          grid.append("text").attr("class", "period-label").attr("x", px).attr("y", H - 8)
            .text(left === 60 ? "1:00" : "0:" + String(left).padStart(2, "0"));
        });
      } else if (state.domain) {
        grid.append("text").attr("class", "side-label").attr("x", W - m.right).attr("y", H - 8).attr("text-anchor", "end")
          .text("Both overtime periods");
      }

      // data layers, clipped to the plot and to what has been revealed so far
      const pts = points(v);
      g = svg.append("g").attr("clip-path", `url(#${uid}-plot)`).append("g").attr("clip-path", `url(#${uid}-reveal)`);
      const area = d3.area().curve(d3.curveStepAfter).x((d) => x(d.t)).y0(y(0.5)).y1((d) => y(d.wp));
      g.append("path").datum(pts).attr("d", area).attr("fill", "var(--wash-a)").attr("clip-path", `url(#${uid}-above)`);
      g.append("path").datum(pts).attr("d", area).attr("fill", "var(--wash-b)").attr("clip-path", `url(#${uid}-below)`);
      const line = d3.line().curve(d3.curveStepAfter).x((d) => x(d.t)).y((d) => y(d.wp));
      g.append("path").datum(pts).attr("class", "wp-line").attr("d", line);

      // turnovers: filled = stolen (live ball), hollow = dead ball; color = team that lost the ball
      const tos = v.g.ev.map((e, i) => ({ e, i })).filter((d) => d.e.kind === "to");
      g.append("g").selectAll("circle").data(tos).join("circle")
        .attr("cx", (d) => x(d.e.t)).attr("cy", (d) => y(v.wp(d.e))).attr("r", 4.5)
        .attr("fill", (d) => (d.e.extra === "stl" ? v.teamColor(d.e.side) : "var(--surface)"))
        .attr("stroke", (d) => (d.e.extra === "stl" ? "var(--surface)" : v.teamColor(d.e.side)))
        .attr("stroke-width", 2);

      annotG = svg.append("g");
      cursorG = svg.append("g").style("display", "none");
      cursorG.append("line").attr("class", "cursor-line").attr("y1", m.top - 4).attr("y2", H - m.bottom);
      cursorG.append("circle").attr("r", 5).attr("fill", "var(--ink)").attr("stroke", "var(--surface)").attr("stroke-width", 2);
      headDot = svg.append("circle").attr("r", 5).attr("fill", "var(--ink)").attr("stroke", "var(--surface)").attr("stroke-width", 2).style("display", "none");
      hoverG = svg.append("g").style("display", "none").attr("pointer-events", "none");
      hoverG.append("line").attr("class", "hover-line").attr("y1", m.top - 4).attr("y2", H - m.bottom);
      hoverG.append("circle").attr("r", 4).attr("fill", "var(--surface)").attr("stroke", "var(--ink)").attr("stroke-width", 2);

      // pointer layer: crosshair snaps to the nearest play; drag to scrub when interactive
      const overlay = svg.append("rect").attr("x", m.left).attr("y", 0).attr("width", W - m.left - m.right).attr("height", H)
        .attr("fill", "transparent").style("cursor", opts.onScrub ? "ew-resize" : "crosshair").style("touch-action", opts.onScrub ? "none" : "auto");
      let dragging = false;
      const tAt = (evt) => {
        const [mx] = d3.pointer(evt, svg.node());
        const [d0, d1] = x.domain();
        let t = Math.max(d0, Math.min(d1, x.invert(mx)));   // d3.pointer already returns viewBox units
        if (state.reveal !== null) t = Math.min(t, state.reveal);
        return t;
      };
      overlay.on("pointermove", (evt) => {
        const t = tAt(evt);
        if (dragging && opts.onScrub) opts.onScrub(t);
        hover(evt, t);
      }).on("pointerleave", () => { hoverG.style("display", "none"); HW.hideTip(); })
        .on("pointerdown", (evt) => {
          if (!opts.onScrub) return;
          dragging = true; overlay.node().setPointerCapture(evt.pointerId); opts.onScrub(tAt(evt));
        })
        .on("pointerup pointercancel", () => { dragging = false; });

      drawAnnotations();
      drawHead();
      drawCursor();
    }

    function hover(evt, t) {
      const v = state.v;
      const i = HW.eventAt(v.g, t);
      const e = i >= 0 ? v.g.ev[i] : null;
      const wp = e ? v.wp(e) : v.focusHome ? v.g.pregame_wp_home : 1 - v.g.pregame_wp_home;
      const tt = e ? e.t : 0;
      hoverG.style("display", null);
      hoverG.select("line").attr("x1", x(tt)).attr("x2", x(tt));
      hoverG.select("circle").attr("cx", x(tt)).attr("cy", y(wp));
      const [fs, os] = e ? v.score(e) : [0, 0];
      HW.showTip(evt, [
        { text: `${HW.pct(wp)} ${v.F.name}`, cls: "tt-value" },
        { text: `${e ? HW.clockText(e) : "Tip-off"} · ${v.F.abbr} ${fs}, ${v.O.abbr} ${os}`, cls: "tt-label" },
        ...(e && e.text ? [{ text: e.text }] : []),
      ]);
    }

    function wpAt(t) {
      const v = state.v;
      const i = HW.eventAt(v.g, t);
      return i >= 0 ? v.wp(v.g.ev[i]) : v.focusHome ? v.g.pregame_wp_home : 1 - v.g.pregame_wp_home;
    }

    function drawHead() {
      if (!headDot) return;
      if (state.reveal === null || state.reveal >= state.v.g.total) { headDot.style("display", "none"); return; }
      headDot.style("display", null).attr("cx", x(state.reveal)).attr("cy", y(wpAt(state.reveal)));
    }

    function drawCursor() {
      if (!cursorG) return;
      if (state.cursor === null) { cursorG.style("display", "none"); return; }
      cursorG.style("display", null);
      cursorG.select("line").attr("x1", x(state.cursor)).attr("x2", x(state.cursor));
      cursorG.select("circle").attr("cx", x(state.cursor)).attr("cy", y(state.cursorWp ?? wpAt(state.cursor)));
    }

    function drawAnnotations() {
      if (!annotG) return;
      annotG.selectAll("*").remove();
      state.annotations.forEach((a) => {
        const px = x(a.t), py = y(a.wp !== undefined ? a.wp : wpAt(a.t));
        const up = a.place ? a.place === "above" : py > (m.top + H - m.bottom) / 2;
        const lines = a.text.split("\n");
        // label position: an explicit height on the probability scale, or an offset from the point
        let ly = a.labelWp !== undefined ? y(a.labelWp)
          : up ? Math.max(m.top + 14 + (lines.length - 1) * 15, py - (a.dy || 40)) : Math.min(H - m.bottom - 24, py + (a.dy || 40));
        const anchor = a.anchor || (px > W * 0.72 ? "end" : px < W * 0.2 ? "start" : "middle");
        const top = up ? ly - (lines.length - 1) * 15 - 12 : ly - 12;
        const bottom = up ? ly + 6 : ly + (lines.length - 1) * 15 + 6;
        annotG.append("line").attr("class", "annot-line").attr("x1", px).attr("x2", px)
          .attr("y1", py + (up ? -7 : 7)).attr("y2", up ? bottom : top);
        if (a.ring) annotG.append("circle").attr("cx", px).attr("cy", py).attr("r", 8).attr("fill", "none").attr("stroke", "var(--ink)").attr("stroke-width", 1.5);
        if (!a.text) return;
        const tx = annotG.append("text").attr("class", "annot-text").attr("x", px).attr("y", ly).attr("text-anchor", anchor);
        lines.forEach((l, k) => tx.append("tspan").attr("x", px).attr("dy", k === 0 ? (up ? -(lines.length - 1) * 15 : 0) : 15).text(l));
      });
    }

    const api = {
      setGame(v) { state.v = v; render(); return api; },
      setReveal(t, animate) {
        const prev = state.reveal;
        state.reveal = t;
        if (!clipRect) return api;
        const w = Math.max(0, (t === null ? W : x(t) - m.left) + 6);
        if (animate && !HW.reducedMotion() && prev !== null && t !== null && t > prev) {
          clipRect.transition().duration(1100).ease(d3.easeCubicInOut).attr("width", w);
          headDot.style("display", null).transition().duration(1100).ease(d3.easeCubicInOut)
            .attrTween("cx", () => (k) => x(prev + (t - prev) * k))
            .attrTween("cy", () => (k) => y(wpAt(prev + (t - prev) * k)))
            .on("end", drawHead);
        } else {
          clipRect.interrupt().attr("width", w);
          headDot.interrupt();
          drawHead();
        }
        return api;
      },
      setCursor(t, wp) { state.cursor = t; state.cursorWp = wp; drawCursor(); return api; },
      // Zoom the time axis to [t0, t1]; null shows the whole game.
      setDomain(d) {
        const same = (d === null && state.domain === null) || (d && state.domain && d[0] === state.domain[0] && d[1] === state.domain[1]);
        if (same) return api;
        state.domain = d; render(); return api;
      },
      setAnnotations(list) { state.annotations = list || []; drawAnnotations(); return api; },
      render,
    };
    HW.onResize(container, render);
    return api;
  };
})();
