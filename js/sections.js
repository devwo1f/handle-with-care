/* Story sections: scroll story, quiz, lead-safety map, turnover price, team table, calibration. */
(function () {
  const HW = window.HW;

  // The score, narrative and chart all follow the same selected game moment.
  HW.initStory = function (g, focusId) {
    const v = HW.view(g, focusId);
    const chartEl = document.getElementById("hero-chart");
    const chart = HW.WPChart(chartEl, {
      height: (width) => Math.max(220, Math.min(330, Math.round(width * 0.46))),
    }).setGame(v);
    const score = document.getElementById("hero-score");
    const stops = document.getElementById("story-stops");
    const next = document.getElementById("story-next");
    const firstHalfLow = g.ev.find((e) => e.hs - e.as === 15).t;
    const overtime = [2400, g.total];
    const lastMinute = [g.total - 60, g.total];
    const moments = [
      { label: "Overview", phase: "Game overview", title: "A one-point escape", t: g.total,
        text: "Minnesota averaged the fewest turnovers per game in the Big Ten. In the second overtime, Maryland turned three giveaways into eight points and won 100–99.",
        notes: [{ t: g.total, text: "Maryland wins", anchor: "end", labelWp: 0.83 }] },
      { label: "First half", phase: "Second quarter · 1:11", title: "A 15-point hole", t: firstHalfLow,
        text: "Maryland opened as a 65% favorite. When Brylee Glenn’s layup put Minnesota up 37–22 late in the half, the Terps’ estimated win chance fell to 10%.",
        notes: [{ t: firstHalfLow, text: "Down 15", labelWp: 0.4 }] },
      { label: "Regulation", phase: "End of regulation", title: "Back to even", t: 2400,
        text: "Maryland erased the deficit, then gave the ball away with 17 seconds left. Minnesota missed its last shot of the quarter. At 70–70, the teams needed overtime.",
        notes: [{ t: 2400, text: "Tied at 70", labelWp: 0.74, anchor: "end" }] },
      { label: "First OT", phase: "End of first overtime", title: "Garzon buys five minutes", t: 2700, zoom: overtime,
        text: "Down 84–79 with 19 seconds left, Maryland had less than a 1% chance. Yarden Garzon hit a three. After a Minnesota turnover, her layup tied it at 84.",
        notes: [{ t: 2691, text: "Minnesota turnover", labelWp: 0.42 }] },
      { label: "0:54 left", phase: "Second overtime · 0:54", title: "Nine down. Again below 1%.", t: 2946, zoom: lastMinute,
        text: "Mara Braun made both free throws. Minnesota led 99–90. With 54 seconds left, the model put Maryland’s chance below 1% for the second overtime in a row.",
        notes: [{ t: 2946, text: "99–90 Minnesota", labelWp: 0.35, anchor: "start" }] },
      { label: "0:12 left", phase: "Second overtime · 0:12", title: "Three turnovers in 27 seconds", t: 2988, zoom: lastMinute,
        text: "Two Maryland free throws cut the lead to seven. Kyndal Walker and Oluchi Okananwa each stole the ball and completed a three-point play. Up one, Minnesota gave it away again.",
        notes: [{ t: 2988, text: "Third turnover", labelWp: 0.66, anchor: "end", ring: true }] },
      { label: "The finish", phase: "Final · Double overtime", title: "One layup wins it", t: g.total, zoom: lastMinute,
        text: "Garzon found Saylor Poffenbarger for the go-ahead layup with 10 seconds left. Braun missed the final three. Maryland had scored the last 10 points of the game.",
        notes: [{ t: 2990, text: "Poffenbarger scores", labelWp: 0.85, anchor: "end" }] },
    ];
    let current = -1, settle = null;
    moments.forEach((moment, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = moment.label;
      button.addEventListener("click", () => activate(i));
      // left/right arrows move between moments
      button.addEventListener("keydown", (e) => {
        const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        const j = Math.max(0, Math.min(moments.length - 1, current + step));
        activate(j);
        stops.children[j].focus();
      });
      stops.appendChild(button);
    });
    function activate(i, animate = true) {
      const moment = moments[i];
      if (!moment) return;
      // Moving forward within the same zoom level draws the line on to the new moment.
      const before = moments[current];
      const sameZoom = before && (before.zoom || null) === (moment.zoom || null);
      const forward = animate && sameZoom && i > current && !HW.reducedMotion();
      current = i;
      clearTimeout(settle);
      const land = () => {
        chart.setAnnotations(moment.notes);
        HW.scoreboard(score, v, HW.eventAt(g, moment.t), { label: true });
      };
      chart.setDomain(moment.zoom || null).setAnnotations([]).setReveal(moment.t, forward);
      if (forward) settle = setTimeout(land, 1100); else land();
      chartEl.setAttribute("aria-label", moment.title + ". " + moment.text);
      document.getElementById("story-phase").textContent = moment.phase;
      document.getElementById("moment-title").textContent = moment.title;
      document.getElementById("moment-text").textContent = moment.text;
      Array.from(stops.children).forEach((button, index) => button.setAttribute("aria-pressed", String(index === i)));
      const last = i === moments.length - 1;
      next.replaceChildren(document.createTextNode(last ? "Start over " : "Next moment "));
      const arrow = document.createElement("span"); arrow.setAttribute("aria-hidden", "true"); arrow.textContent = last ? "↺" : "→";
      next.appendChild(arrow);
    }
    next.addEventListener("click", () => activate(current === moments.length - 1 ? 0 : current + 1));
    HW.storyGoto = activate;
    legend(document.getElementById("hero-legend"), v);
    activate(0, false);
  };

  function legend(el, v) {
    el.replaceChildren();
    const item = (svgMarkup, text) => {
      const s = document.createElement("span"); s.className = "item";
      const ns = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(ns, "svg"); svg.setAttribute("width", 16); svg.setAttribute("height", 16); svg.setAttribute("aria-hidden", "true");
      svgMarkup(svg, ns);
      s.append(svg, document.createTextNode(text)); el.appendChild(s);
    };
    const circle = (fill, stroke) => (svg, ns) => { const c = document.createElementNS(ns, "circle"); c.setAttribute("cx", 8); c.setAttribute("cy", 8); c.setAttribute("r", 5); c.setAttribute("fill", fill); c.setAttribute("stroke", stroke); c.setAttribute("stroke-width", 2); svg.appendChild(c); };
    item(circle("var(--team-a)", "var(--surface)"), v.F.name);
    item(circle("var(--team-b)", "var(--surface)"), v.O.name);
    item(circle("var(--ink-2)", "var(--surface)"), "Turnover, stolen");
    item(circle("var(--surface)", "var(--ink-2)"), "Turnover, dead ball");
  }
  HW.legend = legend;

  // ================================================================ 2. quiz
  HW.initQuiz = function (summary) {
    const grid = summary.lead_grid.rows.map((r) => ({ min: r[0], lead: r[1], n: r[2], won: r[3] }));
    const cell = (min, lead) => grid.find((c) => c.min === min && c.lead === lead);
    const scenarios = [
      { title: "Up 10 at halftime", text: "Your team leads by 10 points with 20 minutes to play.", min: 20, lead: 10 },
      { title: "Up 3 with 5 minutes left", text: "A one-possession game heading into the final five minutes.", min: 5, lead: 3 },
      { title: "Up 5 with 1 minute left", text: "Two possessions ahead, 60 seconds on the clock.", min: 1, lead: 5 },
    ];
    const root = document.getElementById("quiz");
    const totalEl = document.getElementById("quiz-total");
    const misses = [];
    const cards = [];

    function updateTotal() {
      totalEl.replaceChildren();
      const done = misses.filter((m) => m !== undefined);
      if (done.length < scenarios.length) return;
      const avg = d3.mean(done, Math.abs) * 100;
      const under = done.filter((m) => m < 0).length;
      const verdict = avg < 6 ? "You read leads about as well as the record does."
        : under === done.length ? "Every one of those leads held more often than you guessed."
        : under === 0 ? "Every one of those leads held less often than you guessed."
        : "You were too nervous about some leads and too confident about others.";
      const msg = document.createElement("span");
      msg.textContent = `You missed by ${Math.round(avg)} percentage points on average. ${verdict} The map below has every lead and every minute.`;
      const again = document.createElement("button"); again.type = "button"; again.className = "btn"; again.textContent = "Play again";
      again.addEventListener("click", () => { cards.forEach((c) => c.reset(true)); cards[0].focus(); });
      totalEl.append(msg, again);
    }

    scenarios.forEach((sc, i) => {
      const c = cell(sc.min, sc.lead);
      const actual = c.won / c.n;
      const card = document.createElement("div"); card.className = "q-card";
      const h = document.createElement("h3"); h.textContent = sc.title;
      const p = document.createElement("p"); p.className = "q-situation"; p.textContent = sc.text;
      const id = "q" + i;
      const lab = document.createElement("label"); lab.className = "q-guess"; lab.htmlFor = id;
      const out = document.createElement("output"); out.textContent = "50%";
      lab.append(document.createTextNode("Their chance of winning:"), out);
      const input = document.createElement("input"); input.type = "range"; input.min = 0; input.max = 100; input.value = 50; input.id = id;
      const sync = () => { out.textContent = input.value + "%"; input.setAttribute("aria-valuetext", input.value + "%"); };
      sync();
      input.addEventListener("input", sync);
      const btn = document.createElement("button"); btn.type = "button";
      const reveal = document.createElement("div"); reveal.className = "q-reveal"; reveal.setAttribute("aria-live", "polite");
      let locked = false;

      function lock() {
        const guess = +input.value / 100;
        locked = true;
        input.disabled = true;
        btn.className = "btn"; btn.textContent = "Try again";
        misses[i] = guess - actual;   // signed: negative = you trusted the lead less than the record does
        reveal.replaceChildren();
        const ans = document.createElement("div"); ans.className = "q-answer"; ans.textContent = Math.round(actual * 100) + "%";
        const ex = document.createElement("p");
        ex.textContent = `Teams in this spot won ${Math.round(actual * 100)}% of the time (${HW.num(c.won)} of ${HW.num(c.n)} games). You guessed ${Math.round(guess * 100)}%.`;
        reveal.append(ans, scale(guess, actual), ex);
        updateTotal();
      }
      function reset(toMiddle) {
        locked = false;
        input.disabled = false;
        if (toMiddle) input.value = 50;
        sync();
        btn.className = "btn primary"; btn.textContent = "Lock it in";
        misses[i] = undefined;
        reveal.replaceChildren();
        updateTotal();
      }
      btn.addEventListener("click", () => { if (locked) { reset(false); input.focus(); } else lock(); });
      reset(true);
      cards.push({ reset, focus: () => input.focus() });
      card.append(h, p, lab, input, btn, reveal);
      root.appendChild(card);
    });

    function scale(guess, actual) {
      const W = 260, H = 46, x = d3.scaleLinear().domain([0, 1]).range([18, W - 22]);
      const svg = d3.create("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("width", "100%").attr("aria-hidden", "true");
      svg.append("line").attr("x1", x(0)).attr("x2", x(1)).attr("y1", 20).attr("y2", 20).attr("stroke", "var(--axis)");
      [0, 0.5, 1].forEach((p) => svg.append("text").attr("x", x(p)).attr("y", 42).attr("text-anchor", "middle").attr("fill", "var(--ink-2)").style("font-size", "11px").text(p * 100 + "%"));
      svg.append("circle").attr("cx", x(guess)).attr("cy", 20).attr("r", 6).attr("fill", "var(--surface)").attr("stroke", "var(--ink)").attr("stroke-width", 2);
      svg.append("circle").attr("cx", x(actual)).attr("cy", 20).attr("r", 6).attr("fill", "var(--team-a)").attr("stroke", "var(--surface)").attr("stroke-width", 2);
      // Labels above the dots. When the dots are close, the labels sit side by side, pushed apart;
      // the pair is then shifted as a block so neither label runs off either end.
      const labels = [
        { x: x(guess), text: "You", w: 22, fill: "var(--ink-2)", weight: 400 },
        { x: x(actual), text: "Actual", w: 38, fill: "var(--ink)", weight: 700 },
      ].sort((a, b) => a.x - b.x || (a.text === "You" ? -1 : 1));
      const [L, R] = labels;
      if (R.x - L.x < (L.w + R.w) / 2 + 6) {
        const mid = (L.x + R.x) / 2;
        L.left = mid - 3 - L.w; R.left = mid + 3;
      } else { L.left = L.x - L.w / 2; R.left = R.x - R.w / 2; }
      const lo = Math.min(L.left, R.left), hi = Math.max(L.left + L.w, R.left + R.w);
      const shift = lo < 2 ? 2 - lo : hi > W - 2 ? W - 2 - hi : 0;
      labels.forEach((l) => svg.append("text").attr("x", l.left + shift).attr("y", 8).attr("text-anchor", "start")
        .attr("fill", l.fill).style("font-size", "11px").style("font-weight", l.weight).text(l.text));
      return svg.node();
    }
  };

  // ================================================================ 3. lead-safety map
  HW.initLeadMap = function (summary) {
    const el = document.getElementById("lead-map");
    const rows = summary.lead_grid.rows.map((r) => ({ min: r[0], lead: r[1], n: r[2], won: r[3], p: r[3] / r[2] }));
    const MIN_N = 25;
    const mins = [...new Set(rows.map((r) => r.min))].sort((a, b) => b - a);   // 39 ... 1, 0.5 (time flows left to right)
    const leads = d3.range(1, 21);
    const breaks = [0.6, 0.7, 0.8, 0.9, 0.95, 0.99];
    const labels = ["Under 60%", "60–70%", "70–80%", "80–90%", "90–95%", "95–99%", "99% or more"];
    const colors = d3.range(1, 8).map((k) => `var(--seq-${k})`);
    const color = (p) => colors[d3.bisectRight(breaks, p)];
    const byKey = new Map(rows.map((r) => [r.min + "|" + r.lead, r]));
    const leadSelect = document.getElementById("map-lead");
    const timeSelect = document.getElementById("map-time");
    const result = document.getElementById("map-result");
    const duration = (min) => min === 0.5 ? "30 sec" : min + " min";
    leads.forEach((lead) => leadSelect.add(new Option((lead === 20 ? "20+" : lead) + (lead === 1 ? " point" : " points"), lead)));
    mins.forEach((min) => timeSelect.add(new Option(duration(min), min)));
    leadSelect.value = "5";
    timeSelect.value = "1";
    function selectCell() {
      const cell = byKey.get(timeSelect.value + "|" + leadSelect.value);
      result.textContent = cell && cell.n >= MIN_N
        ? `${(100 * cell.p).toFixed(1)}% won · ${HW.num(cell.won)} wins in ${HW.num(cell.n)} games`
        : `${cell?.n || 0} games in this situation. At least ${MIN_N} are needed to show a rate.`;
      el.querySelectorAll(".selected-cell").forEach((node) => node.remove());
      const chosen = el.querySelector('[data-cell="' + timeSelect.value + '-' + leadSelect.value + '"]');
      if (chosen) {
        const ring = chosen.cloneNode(false);
        ring.removeAttribute("data-cell");
        ring.setAttribute("class", "selected-cell");
        ring.setAttribute("fill", "none");
        ring.setAttribute("stroke", "var(--ink)");
        ring.setAttribute("stroke-width", 2);
        ring.setAttribute("pointer-events", "none");
        chosen.ownerSVGElement.appendChild(ring);
      }
    }
    leadSelect.addEventListener("change", selectCell);
    timeSelect.addEventListener("change", selectCell);

    function render() {
      const W = el.clientWidth || 900;
      const m = { top: 26, right: 12, bottom: 44, left: 52 };
      const cw = (W - m.left - m.right) / mins.length;
      const ch = Math.max(12, Math.min(22, cw * 0.95));
      const H = m.top + m.bottom + ch * leads.length;
      const gap = cw > 12 ? 2 : 1;
      el.replaceChildren();
      const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("aria-hidden", "true");
      const x = (min) => m.left + mins.indexOf(min) * cw;
      const y = (lead) => m.top + (20 - lead) * ch;
      const cells = rows.filter((r) => r.lead <= 20);
      svg.append("g").selectAll("rect").data(cells).join("rect")
        .attr("x", (d) => x(d.min) + gap / 2).attr("y", (d) => y(d.lead) + gap / 2)
        .attr("width", cw - gap).attr("height", ch - gap).attr("rx", 2)
        .attr("data-cell", (d) => d.min + "-" + d.lead)
        .on("click", (_, d) => {
          leadSelect.value = d.lead;
          timeSelect.value = d.min;
          selectCell();
          HW.hideTip();
        })
        .attr("fill", (d) => (d.n < MIN_N ? "var(--no-data)" : color(d.p)))
        .on("pointermove", function (evt, d) {
          d3.select(this).attr("stroke", "var(--ink)").attr("stroke-width", 1.5);
          const when = d.min === 0.5 ? "30 seconds" : d.min === 1 ? "1 minute" : d.min + " minutes";
          HW.showTip(evt, d.n < MIN_N
            ? [{ text: "Too few games to say", cls: "tt-value" }, { text: `Leading by ${d.lead === 20 ? "20+" : d.lead} with ${when} left: ${d.n} games`, cls: "tt-label" }]
            : [{ text: `${(d.p * 100).toFixed(1)}% won`, cls: "tt-value" }, { text: `Leading by ${d.lead === 20 ? "20 or more" : d.lead} with ${when} left`, cls: "tt-label" }, { text: `${HW.num(d.won)} of ${HW.num(d.n)} games` }]);
        })
        .on("pointerleave", function () { d3.select(this).attr("stroke", null); HW.hideTip(); });

      // the 95% line: above it, leaders held on at least 19 times in 20
      const path = [];
      mins.forEach((min) => {
        let L = null;
        for (let lead = 20; lead >= 1; lead--) {
          const c = byKey.get(min + "|" + lead);
          if (!c || c.n < MIN_N) continue;
          if (c.p >= 0.95) L = lead; else break;
        }
        if (L !== null) { const yy = y(L) + ch; path.push([x(min), yy], [x(min) + cw, yy]); }
      });
      // a light halo under the line keeps it visible where it crosses the darkest cells
      svg.append("path").attr("d", d3.line()(path)).attr("fill", "none").attr("stroke", "var(--surface)").attr("stroke-width", 6).attr("stroke-linejoin", "round");
      svg.append("path").attr("d", d3.line()(path)).attr("fill", "none").attr("stroke", "var(--ink)").attr("stroke-width", 2.5).attr("stroke-linejoin", "round");

      // axes
      const ax = svg.append("g").attr("class", "axis");
      [1, 5, 10, 15, 20].forEach((l) => ax.append("text").attr("x", m.left - 8).attr("y", y(l) + ch / 2).attr("dy", "0.35em").attr("text-anchor", "end").text(l === 20 ? "20+" : l));
      ax.append("text").attr("transform", `translate(14,${m.top + (ch * 20) / 2}) rotate(-90)`).attr("text-anchor", "middle").text("Lead (points)");
      [35, 30, 25, 20, 15, 10, 5, 1].forEach((mm) => ax.append("text").attr("x", x(mm) + cw / 2).attr("y", H - m.bottom + 18).attr("text-anchor", "middle").text(mm));
      ax.append("text").attr("x", m.left + (W - m.left - m.right) / 2).attr("y", H - 6).attr("text-anchor", "middle").text("Minutes left in regulation →");
      svg.append("line").attr("x1", x(20)).attr("x2", x(20)).attr("y1", m.top - 4).attr("y2", H - m.bottom + 4).attr("stroke", "var(--ink-2)").attr("stroke-width", 1);
      svg.append("text").attr("x", x(20)).attr("y", m.top - 10).attr("text-anchor", "middle").attr("fill", "var(--ink-2)").style("font-size", "12px").text("Halftime");
      selectCell();
    }
    render();
    HW.onResize(el, render);

    // legend
    const lg = document.getElementById("lead-legend");
    lg.replaceChildren();
    const add = (bg, text) => { const s = document.createElement("span"); s.className = "item"; const sw = document.createElement("span"); sw.className = "swatch"; sw.style.background = bg; s.append(sw, document.createTextNode(text)); lg.appendChild(s); };
    labels.forEach((l, i) => add(colors[i], l));
    add("var(--no-data)", "Too few games");
    const line = document.createElement("span"); line.className = "item";
    const ln = document.createElement("span"); ln.style.cssText = "width:18px;height:0;border-top:2.5px solid var(--ink);display:inline-block";
    line.append(ln, document.createTextNode("Held 95%+ above this line")); lg.appendChild(line);

    const h10 = byKey.get("20|10"), l5 = byKey.get("1|5");
    document.getElementById("lead-note").textContent =
      `A 10-point lead at halftime held ${Math.round((h10.p) * 100)}% of the time, so about 1 team in ${Math.round(1 / (1 - h10.p))} lost one. ` +
      `With a minute left, a 5-point lead held ${Math.round(l5.p * 100)}% of the time. Based on ${HW.num(summary.findings.games)} games in the season sample.`;

    const pickMins = [30, 20, 10, 5, 2, 1], pickLeads = [3, 5, 8, 10, 12, 15, 20];
    HW.table(document.getElementById("lead-table"),
      [{ label: "Lead", fmt: (r) => (r.lead === 20 ? "20+" : r.lead) }, ...pickMins.map((mm) => ({ label: `${mm} min left`, fmt: (r) => { const c = byKey.get(mm + "|" + r.lead); return c && c.n >= MIN_N ? `${(c.p * 100).toFixed(1)}% (${c.n})` : "–"; } }))],
      pickLeads.map((lead) => ({ lead })));
  };

  // ================================================================ 4. price of a turnover
  HW.initPrice = function (summary) {
    const f = summary.findings, ppp = f.ppp;
    HW.fill("steal-value", ppp.steal.pts.toFixed(2));
    HW.fill("dead-value", ppp.dead_ball_turnover.pts.toFixed(2));
    // (a) possession value by how it began
    const bars = [
      { label: "After a steal", v: ppp.steal.pts, n: ppp.steal.n, hi: true },
      { label: "After a defensive rebound", v: ppp.defensive_rebound.pts, n: ppp.defensive_rebound.n },
      { label: "After a dead-ball turnover", v: ppp.dead_ball_turnover.pts, n: ppp.dead_ball_turnover.n },
      { label: "After the other team scores", v: ppp.opponent_score.pts, n: ppp.opponent_score.n },
    ];
    const el = document.getElementById("ppp-chart");
    function renderBars() {
      const W = el.clientWidth || 480, rowH = 52, m = { top: 4, right: 52, bottom: 30, left: 4 };
      const H = m.top + m.bottom + rowH * bars.length;
      el.replaceChildren();
      const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("aria-hidden", "true");
      const x = d3.scaleLinear().domain([0, 1.2]).range([m.left, W - m.right]);
      [0, 0.2, 0.4, 0.6, 0.8, 1.0, 1.2].forEach((t) => {
        svg.append("line").attr("class", "gridline").attr("x1", x(t)).attr("x2", x(t)).attr("y1", m.top).attr("y2", H - m.bottom);
        svg.append("text").attr("class", "tick").attr("x", x(t)).attr("y", H - m.bottom + 18).attr("text-anchor", "middle").style("fill", "var(--ink-2)").style("font-size", "12px").text(t.toFixed(1));
      });
      bars.forEach((b, i) => {
        const y0 = m.top + i * rowH;
        svg.append("text").attr("x", m.left).attr("y", y0 + 16).style("fill", "var(--ink)").style("font-size", "14px").style("font-weight", b.hi ? 700 : 400).text(b.label);
        const w = x(b.v) - x(0), h = 20, yb = y0 + 24;
        // square at the baseline, 4px rounded at the data end
        svg.append("path").attr("d", `M${x(0)},${yb} h${w - 4} a4,4 0 0 1 4,4 v${h - 8} a4,4 0 0 1 -4,4 h${-(w - 4)} z`)
          .attr("fill", b.hi ? "var(--team-a)" : "var(--muted-fill)")
          .on("pointermove", (evt) => HW.showTip(evt, [{ text: `${b.v.toFixed(2)} points`, cls: "tt-value" }, { text: b.label, cls: "tt-label" }, { text: `${HW.num(b.n)} possessions` }]))
          .on("pointerleave", HW.hideTip);
        svg.append("text").attr("x", x(b.v) + 6).attr("y", yb + h / 2).attr("dy", "0.35em").style("fill", "var(--ink)").style("font-size", "14px").style("font-weight", 700).text(b.v.toFixed(2));
      });
      svg.append("line").attr("x1", x(0)).attr("x2", x(0)).attr("y1", m.top).attr("y2", H - m.bottom).attr("stroke", "var(--axis)");
    }
    renderBars();
    HW.onResize(el, renderBars);
    HW.table(document.getElementById("ppp-table"),
      [{ label: "Possession began", key: "label" }, { label: "Points per possession", fmt: (r) => r.v.toFixed(3) }, { label: "Possessions", fmt: (r) => HW.num(r.n) }], bars);

    // (b) hero number + cost curve
    const fig = document.getElementById("final2-figure");
    fig.replaceChildren(document.createTextNode("−" + (f.wp_cost_final2.mean * 100).toFixed(1)));
    const unit = document.createElement("span"); unit.textContent = " percentage points";
    fig.appendChild(unit);
    document.getElementById("final2-caption").textContent =
      `Average drop in estimated win chance across giveaways in the last two minutes of regulation with the score within three points (${HW.num(f.wp_cost_final2.n)} turnovers). Across all first-quarter turnovers, the drop averaged ${Math.round(f.wp_cost_first_quarter.mean * 1000) / 10} percentage points.`;

    const raw = summary.to_curve.rows.map((r) => ({ min: r[0], close: r[1], n: r[2], cost: r[3] }));
    const series = [
      { key: "close", name: "One-possession games (within 3 points)", color: "var(--team-a)", pts: raw.filter((r) => r.close).map((r) => ({ min: r.min, cost: r.cost, n: r.n })) },
      { key: "all", name: "All games", color: "var(--ink-3)", pts: d3.range(1, 41).map((mm) => { const rs = raw.filter((r) => r.min === mm); const n = d3.sum(rs, (r) => r.n); return { min: mm, n, cost: d3.sum(rs, (r) => r.n * r.cost) / n }; }) },
    ];
    series.forEach((s) => s.pts.sort((a, b) => b.min - a.min));
    const el2 = document.getElementById("cost-chart");
    function renderCurve() {
      const W = el2.clientWidth || 480, H = Math.round(Math.max(240, Math.min(320, W * 0.6)));
      const m = { top: 30, right: 16, bottom: 40, left: 44 };
      el2.replaceChildren();
      const svg = d3.select(el2).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("aria-hidden", "true");
      const x = d3.scaleLinear().domain([40, 1]).range([m.left, W - m.right]);
      const ymax = Math.ceil((d3.max(series, (s) => d3.max(s.pts, (p) => p.cost)) * 100) / 2) * 2 / 100;
      const y = d3.scaleLinear().domain([0, ymax]).range([H - m.bottom, m.top]);
      y.ticks(5).forEach((t) => {
        svg.append("line").attr("class", "gridline").attr("x1", m.left).attr("x2", W - m.right).attr("y1", y(t)).attr("y2", y(t));
        svg.append("text").attr("x", m.left - 8).attr("y", y(t)).attr("dy", "0.35em").attr("text-anchor", "end").style("fill", "var(--ink-2)").style("font-size", "12px").text(Math.round(t * 100));
      });
      svg.append("text").attr("x", m.left - 8).attr("y", m.top - 7).attr("text-anchor", "start").style("fill", "var(--ink-2)").style("font-size", "12px").text("Win chance lost (percentage points)");
      [40, 30, 20, 10, 1].forEach((t) => svg.append("text").attr("x", x(t)).attr("y", H - m.bottom + 18).attr("text-anchor", "middle").style("fill", "var(--ink-2)").style("font-size", "12px").text(t));
      svg.append("text").attr("x", (m.left + W - m.right) / 2).attr("y", H - 6).attr("text-anchor", "middle").style("fill", "var(--ink-2)").style("font-size", "12px").text("Minutes left in regulation");
      svg.append("line").attr("x1", x(20)).attr("x2", x(20)).attr("y1", m.top).attr("y2", H - m.bottom).attr("stroke", "var(--grid)");
      const line = d3.line().x((p) => x(p.min)).y((p) => y(p.cost)).curve(d3.curveMonotoneX);
      series.forEach((s) => {
        svg.append("path").attr("d", line(s.pts)).attr("fill", "none").attr("stroke", s.color).attr("stroke-width", 2).attr("stroke-linecap", "round");
        const last = s.pts[s.pts.length - 1];
        svg.append("circle").attr("cx", x(last.min)).attr("cy", y(last.cost)).attr("r", 4).attr("fill", s.color).attr("stroke", "var(--surface)").attr("stroke-width", 2);
      });
      const lastClose = series[0].pts[series[0].pts.length - 1];
      svg.append("text").attr("x", x(lastClose.min) - 8).attr("y", y(lastClose.cost)).attr("dy", "0.35em").attr("text-anchor", "end").style("fill", "var(--ink)").style("font-size", "13px").style("font-weight", 700).text(`${(lastClose.cost * 100).toFixed(1)} in the last minute`);
      // crosshair
      const hl = svg.append("line").attr("class", "hover-line").attr("y1", m.top).attr("y2", H - m.bottom).style("display", "none");
      svg.append("rect").attr("x", m.left).attr("y", m.top).attr("width", W - m.left - m.right).attr("height", H - m.top - m.bottom).attr("fill", "transparent")
        .on("pointermove", (evt) => {
          const [mx] = d3.pointer(evt);
          const mm = Math.max(1, Math.min(40, Math.round(x.invert(mx))));
          hl.style("display", null).attr("x1", x(mm)).attr("x2", x(mm));
          const c = series[0].pts.find((p) => p.min === mm), a = series[1].pts.find((p) => p.min === mm);
          HW.showTip(evt, [
            { text: `${mm === 1 ? "Final minute" : mm + " minutes left"}`, cls: "tt-label" },
            { text: `One-possession games: −${(c.cost * 100).toFixed(1)} (${HW.num(c.n)} turnovers)`, cls: "tt-value" },
            { text: `All games: −${(a.cost * 100).toFixed(1)} (${HW.num(a.n)})` },
          ]);
        })
        .on("pointerleave", () => { hl.style("display", "none"); HW.hideTip(); });
    }
    renderCurve();
    HW.onResize(el2, renderCurve);
    const lg = document.getElementById("cost-legend"); lg.replaceChildren();
    series.forEach((s) => { const it = document.createElement("span"); it.className = "item"; const k = document.createElement("span"); k.style.cssText = `width:18px;height:0;border-top:2px solid ${s.color};display:inline-block`; it.append(k, document.createTextNode(s.name)); lg.appendChild(it); });
    HW.table(document.getElementById("cost-table"),
      [{ label: "Minutes left", key: "min" }, { label: "One-possession games: points lost", fmt: (r) => (r.c.cost * 100).toFixed(1) }, { label: "Turnovers", fmt: (r) => HW.num(r.c.n) }, { label: "All games: points lost", fmt: (r) => (r.a.cost * 100).toFixed(1) }],
      d3.range(40, 0, -1).map((mm) => ({ min: mm, c: series[0].pts.find((p) => p.min === mm), a: series[1].pts.find((p) => p.min === mm) })));
  };

  // ================================================================ 6. team table
  HW.initTeamTable = function (summary, onPick) {
    const t = document.getElementById("team-table");
    const rows = summary.teams.map((r) => ({ ...r, wpct: r.w / r.g, closePct: r.close_w / Math.max(1, r.close_w + r.close_l) }));
    const ranked = d3.sort(rows, (r) => r.to_pg);
    const maryland = rows.find((r) => r.id === 120);
    document.getElementById("team-comparison").textContent =
      `${ranked[0].name} averaged the fewest giveaways, ${ranked[0].to_pg.toFixed(1)} per game. Maryland averaged ${maryland.to_pg.toFixed(1)}, ranking ${ranked.indexOf(maryland) + 1} of ${ranked.length} for fewest turnovers.`;
    const maxTo = d3.max(rows, (r) => r.to_pg);
    const cols = [
      { key: "name", label: "Team", sort: (r) => r.name, text: (r) => r.name },
      { key: "wpct", label: "Record", sort: (r) => r.wpct, text: (r) => `${r.w}–${r.l}` },
      { key: "to_pg", label: "Turnovers per game", sort: (r) => r.to_pg, bar: true, text: (r) => r.to_pg.toFixed(1) },
      { key: "stolen_pct", label: "Share stolen", sort: (r) => r.stolen_pct, text: (r) => Math.round(r.stolen_pct * 100) + "%" },
      { key: "pts_off_pg", label: "Opponent points off them, per game", sort: (r) => r.pts_off_pg, text: (r) => r.pts_off_pg.toFixed(1) },
      { key: "forced_pg", label: "Turnovers forced per game", sort: (r) => r.forced_pg, text: (r) => r.forced_pg.toFixed(1) },
      { key: "clutch_to", label: "Late turnovers, close games", sort: (r) => r.clutch_to, text: (r) => r.clutch_to },
      { key: "closePct", label: "Close-game record", sort: (r) => r.closePct, text: (r) => `${r.close_w}–${r.close_l}` },
    ];
    let sortKey = "to_pg", asc = true;
    function draw() {
      t.replaceChildren();
      const cap = t.createCaption(); cap.textContent = "Big Ten ball security, 2025–26. Late turnovers: final 5 minutes or overtime, within 5 points. Close games: decided by 5 or fewer, or in overtime.";
      cap.style.cssText = "caption-side:bottom;text-align:left;font-size:13px;color:var(--ink-2);padding-top:8px";
      const hr = t.createTHead().insertRow();
      cols.forEach((c) => {
        const th = document.createElement("th"); th.scope = "col";
        if (c.key === sortKey) th.setAttribute("aria-sort", asc ? "ascending" : "descending");
        const b = document.createElement("button"); b.type = "button"; b.textContent = c.label;
        b.addEventListener("click", () => { if (sortKey === c.key) asc = !asc; else { sortKey = c.key; asc = c.key === "name" || c.key === "to_pg" || c.key === "pts_off_pg" || c.key === "clutch_to"; } draw(); });
        th.appendChild(b); hr.appendChild(th);
      });
      const col = cols.find((c) => c.key === sortKey);
      const sorted = rows.slice().sort((a, b) => { const A = col.sort(a), B = col.sort(b); return (A < B ? -1 : A > B ? 1 : 0) * (asc ? 1 : -1); });
      const tb = t.createTBody();
      sorted.forEach((r) => {
        const tr = tb.insertRow();
        if (r.id === 120) tr.className = "highlight";
        tr.tabIndex = 0;
        const pick = r.comeback[0] || r.collapse[0];
        tr.setAttribute("aria-label", `${r.name}: replay ${pick ? "the game against " + pick.opp : "a game"}`);
        cols.forEach((c) => {
          const td = tr.insertCell();
          if (c.bar) {
            const wrap = document.createElement("span"); wrap.className = "minibar";
            const val = document.createElement("span"); val.textContent = c.text(r);
            const bar = document.createElement("span"); bar.className = "bar"; bar.style.width = Math.round((r.to_pg / maxTo) * 90) + "px";
            wrap.append(val, bar); td.appendChild(wrap);
          } else if (c.key === "name") {
            // keep the cell a real table cell; the flex layout lives on an inner wrapper
            const inner = document.createElement("span"); inner.className = "team-cell";
            inner.append(HW.logo(r, 22), document.createTextNode(c.text(r)));
            td.appendChild(inner);
          } else td.textContent = c.text(r);
        });
        const go = () => pick && onPick(r.id, pick.id);
        tr.addEventListener("click", go);
        tr.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
      });
    }
    draw();
  };

  // ================================================================ 7. calibration
  HW.initCalibration = function (summary) {
    const c = summary.calibration;
    const el = document.getElementById("calib-chart");
    const bins = c.bins;
    document.getElementById("calib-text").textContent =
      `When the model said a team had about a 70% chance, did teams like that win about 70% of the time? Each dot groups home-team estimates of similar size across ${HW.num(c.test_games)} test games. On the diagonal, the observed win rate matches the prediction. The play-level Brier score is ${c.brier} (0 is perfect and a constant 50% forecast scores 0.25).`;
    function render() {
      const W = Math.min(el.clientWidth || 360, 380), H = W;
      const m = { top: 10, right: 10, bottom: 40, left: 44 };
      el.replaceChildren();
      const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`).style("max-width", W + "px").attr("aria-hidden", "true");
      const x = d3.scaleLinear().domain([0, 1]).range([m.left, W - m.right]);
      const y = d3.scaleLinear().domain([0, 1]).range([H - m.bottom, m.top]);
      [0, 0.25, 0.5, 0.75, 1].forEach((t) => {
        svg.append("line").attr("class", "gridline").attr("x1", x(t)).attr("x2", x(t)).attr("y1", m.top).attr("y2", H - m.bottom);
        svg.append("line").attr("class", "gridline").attr("x1", m.left).attr("x2", W - m.right).attr("y1", y(t)).attr("y2", y(t));
        svg.append("text").attr("x", x(t)).attr("y", H - m.bottom + 16).attr("text-anchor", "middle").style("fill", "var(--ink-2)").style("font-size", "12px").text(t * 100 + "%");
        svg.append("text").attr("x", m.left - 6).attr("y", y(t)).attr("dy", "0.35em").attr("text-anchor", "end").style("fill", "var(--ink-2)").style("font-size", "12px").text(t * 100 + "%");
      });
      svg.append("text").attr("x", (m.left + W - m.right) / 2).attr("y", H - 4).attr("text-anchor", "middle").style("fill", "var(--ink-2)").style("font-size", "12px").text("Model's estimate");
      svg.append("text").attr("transform", `translate(12,${(m.top + H - m.bottom) / 2}) rotate(-90)`).attr("text-anchor", "middle").style("fill", "var(--ink-2)").style("font-size", "12px").text("Share that actually won");
      svg.append("line").attr("x1", x(0)).attr("y1", y(0)).attr("x2", x(1)).attr("y2", y(1)).attr("stroke", "var(--ink-3)").attr("stroke-dasharray", "4 4");
      const lx = x(0.6), ly = y(0.6);
      svg.append("text").attr("transform", `translate(${lx},${ly}) rotate(${(Math.atan2(y(1) - y(0), x(1) - x(0)) * 180) / Math.PI}) translate(0,-7)`)
        .attr("text-anchor", "middle").style("fill", "var(--ink-2)").style("font-size", "11px").text("Perfect calibration");
      svg.append("path").attr("d", d3.line().x((d) => x(d.predicted)).y((d) => y(d.actual))(bins)).attr("fill", "none").attr("stroke", "var(--team-a)").attr("stroke-width", 2);
      svg.append("g").selectAll("circle").data(bins).join("circle").attr("cx", (d) => x(d.predicted)).attr("cy", (d) => y(d.actual)).attr("r", 4)
        .attr("fill", "var(--team-a)").attr("stroke", "var(--surface)").attr("stroke-width", 2)
        .on("pointermove", (evt, d) => HW.showTip(evt, [{ text: `${Math.round(d.actual * 100)}% won`, cls: "tt-value" }, { text: `Model said ${Math.round(d.predicted * 100)}%`, cls: "tt-label" }, { text: `${HW.num(d.n)} game moments` }]))
        .on("pointerleave", HW.hideTip);
    }
    render();
    HW.onResize(el, render);
    HW.table(document.getElementById("calib-table"),
      [{ label: "Model's estimate", fmt: (r) => (r.predicted * 100).toFixed(1) + "%" }, { label: "Actually won", fmt: (r) => (r.actual * 100).toFixed(1) + "%" }, { label: "Game moments", fmt: (r) => HW.num(r.n) }], bins);
  };
})();
