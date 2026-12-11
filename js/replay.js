/* Replay any Big Ten game: one clock drives the chart, court, assist webs, scoreboard and feed. */
(function () {
  const HW = window.HW;

  HW.initReplay = function (summary) {
    const $ = (id) => document.getElementById(id);
    const teamSel = $("team-select"), gameSel = $("game-select"), quick = $("quick-picks");
    const slider = $("time-slider"), playBtn = $("play-btn"), timeLabel = $("time-label"), speedSel = $("speed-select");
    const courtPlay = $("court-play"), courtClock = $("court-clock");   // a second play control beside the court
    const scoreEl = $("replay-score"), noteEl = $("replay-note"), feedEl = $("feed"), momentsEl = $("moments");
    const teams = summary.teams.slice().sort((a, b) => a.name.localeCompare(b.name));
    const gamesBy = d3.group(summary.games, (g) => g.team);
    const state = { team: null, game: null, v: null, t: 0, playing: false, raf: null, last: null, announceTimer: null };

    let requestId = 0, renderedIndex = null, loading = true;
    const chart = HW.WPChart($("replay-chart"), {
      height: (W) => Math.round(W < 600 ? W * 0.6 : Math.min(320, W * 0.32)),
      onScrub: (t) => { pause(); setTime(t); },
    });
    const court = HW.Court($("court"));
    const webs = HW.AssistWebs($("webs"));

    // the logo strip is the team picker; an optional <select id="team-select"> is kept in sync if present
    if (teamSel) teams.forEach((t) => { const o = document.createElement("option"); o.value = t.id; o.textContent = t.name; teamSel.appendChild(o); });

    // a row of all 18 Big Ten logos: one tap picks a team
    const strip = $("team-strip");
    teams.forEach((t) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "logo-btn"; b.dataset.team = t.id;
      b.setAttribute("aria-label", t.name); b.title = t.name; b.setAttribute("aria-pressed", "false");
      b.appendChild(HW.logo(t, 34));
      b.addEventListener("click", () => pickTeam(t.id));
      strip.appendChild(b);
    });
    function pickTeam(id) {
      const list = gamesBy.get(+id) || [];
      const best = d3.greatest(list, (r) => r.drama);
      load(+id, best ? best.id : list[0].id);
    }

    const fmtDate = (d) => new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const gameLabel = (r) => `${fmtDate(r.date)} · ${r.where === "A" ? "at" : "vs."} ${r.opp}${r.where === "N" ? " (neutral)" : ""} · ${r.won ? "W" : "L"} ${r.pf}–${r.pa}${r.ot ? (r.ot === 1 ? " (OT)" : ` (${r.ot}OT)`) : ""}`;

    function fillGames(teamId) {
      gameSel.replaceChildren();
      (gamesBy.get(teamId) || []).forEach((r) => { const o = document.createElement("option"); o.value = r.id; o.textContent = gameLabel(r); gameSel.appendChild(o); });
      // quick picks
      quick.replaceChildren();
      const list = gamesBy.get(teamId) || [];
      const wins = list.filter((r) => r.won), losses = list.filter((r) => !r.won);
      const picks = [];
      if (wins.length) { const r = d3.least(wins, (r) => r.low); picks.push({ r, label: `Most unlikely win: ${r.where === "A" ? "at" : "vs."} ${r.opp} (was ${HW.pct(r.low)})` }); }
      if (losses.length) { const r = d3.greatest(losses, (r) => r.high); picks.push({ r, label: `Toughest loss: ${r.where === "A" ? "at" : "vs."} ${r.opp} (was ${HW.pct(r.high)})` }); }
      if (list.length) { const r = d3.greatest(list, (r) => r.drama); if (!picks.some((p) => p.r.id === r.id)) picks.push({ r, label: `Wildest swings: ${r.where === "A" ? "at" : "vs."} ${r.opp}` }); }
      picks.forEach((p) => {
        const b = document.createElement("button"); b.type = "button"; b.className = "btn"; b.textContent = p.label;
        b.addEventListener("click", () => load(teamId, p.r.id, { scroll: false }));
        quick.appendChild(b);
      });
    }

    async function load(teamId, gameId, opts = {}) {
      pause();
      clearTimeout(state.announceTimer);
      const request = ++requestId;
      const status = $("replay-status"), content = $("replay-content");
      loading = true;
      content.inert = true;
      content.setAttribute("aria-busy", "true");
      status.hidden = false;
      status.textContent = "Loading game…";
      teamId = +teamId; gameId = +gameId;
      if (state.team !== teamId) {
        state.team = teamId; if (teamSel) teamSel.value = teamId; fillGames(teamId);
        strip.querySelectorAll(".logo-btn").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.team === teamId)));
      }
      gameSel.value = gameId;
      let g;
      try {
        g = await HW.loadGame(gameId);
      } catch (error) {
        if (request !== requestId) return;
        content.hidden = true;
        content.setAttribute("aria-busy", "false");
        status.textContent = "This game could not load. ";
        const retry = document.createElement("button");
        retry.className = "btn"; retry.type = "button"; retry.textContent = "Try again";
        retry.addEventListener("click", () => load(teamId, gameId, opts));
        status.appendChild(retry);
        return;
      }
      if (request !== requestId) return;
      content.hidden = false;
      content.inert = false;
      content.setAttribute("aria-busy", "false");
      status.hidden = true;
      loading = false;
      renderedIndex = null;
      state.game = g;
      state.v = HW.view(g, teamId);
      slider.max = g.total;
      chart.setGame(state.v);
      court.setGame(state.v);
      webs.setGame(state.v);
      $("replay-chart-title").textContent = state.v.F.name + " win probability";
      HW.legend($("replay-legend"), state.v);
      courtLegend(document.querySelector("#replay .seg button[aria-checked=true]").dataset.view);
      noteEl.textContent = [fmtDate(g.date) + ", " + g.date.slice(0, 4), g.venue, g.note].filter(Boolean).join(" · ");
      moments();
      setTime(g.total);
      if (!opts.initial) history.replaceState(null, "", `#replay/${teamId}/${gameId}`);
      if (opts.scroll) document.getElementById("replay").scrollIntoView({ behavior: HW.reducedMotion() ? "auto" : "smooth" });
    }

    function moments() {
      const g = state.game, v = state.v;
      momentsEl.replaceChildren();
      if (!g.swings.length) return;
      const lab = document.createElement("span"); lab.className = "note"; lab.textContent = "Biggest swings:"; lab.style.alignSelf = "center";
      momentsEl.appendChild(lab);
      g.swings.forEach((j) => {
        const e = g.ev[j], prev = g.ev[j - 1];
        const b = document.createElement("button"); b.type = "button"; b.className = "moment";
        const tm = document.createElement("div"); tm.className = "m-time"; tm.textContent = HW.clockText(e);
        const sw = document.createElement("div"); sw.className = "m-swing"; sw.textContent = `${v.F.abbr} ${HW.pct(v.wp(prev))} → ${HW.pct(v.wp(e))}`;
        const tx = document.createElement("div"); tx.textContent = (e.kind === "to" && e.extra === "stl" && g.players[e.p2] ? `${g.players[e.p2]} steal` : e.text);
        if (tx.textContent.length > 64) tx.textContent = tx.textContent.slice(0, 64).replace(/\s+\S*$/, "") + "…";
        b.append(tm, sw, tx);
        b.addEventListener("click", () => { pause(); setTime(e.t, j); });
        momentsEl.appendChild(b);
      });
    }

    function setTime(t, playIndex) {
      if (loading || !state.game) return;
      const g = state.game, v = state.v;
      state.t = Math.max(0, Math.min(g.total, t));
      const idx = playIndex ?? HW.eventAt(g, state.t);
      const e = idx >= 0 ? g.ev[idx] : null;
      chart.setCursor(state.t, e ? v.wp(e) : undefined);
      if (idx !== renderedIndex) {
        court.setTime(state.t, idx);
        webs.setTime(state.t, idx);
        HW.scoreboard(scoreEl, v, idx);
        feed(idx);
        renderedIndex = idx;
      }
      slider.value = state.t;
      const final = state.t >= g.total && idx === g.ev.length - 1;
      const period = state.t < 2400 ? Math.floor(state.t / 600) + 1 : 5 + Math.floor((state.t - 2400) / 300);
      const boundary = period <= 4 ? period * 600 : 2400 + (period - 4) * 300;
      const seconds = Math.ceil(boundary - state.t);
      const clock = e && e.t === state.t ? HW.clockText(e) : `${HW.periodName(period)} ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
      timeLabel.textContent = final ? "Final" : state.t === 0 ? "Tip-off" : clock;
      if (courtClock) { const sc = e ? v.score(e) : [0, 0]; courtClock.textContent = `${timeLabel.textContent} · ${v.F.abbr} ${sc[0]}–${sc[1]} ${v.O.abbr}`; }
      if (!final) scoreEl.querySelector(".sb-clock").textContent = timeLabel.textContent;
      const wp = e ? v.wp(e) : (v.focusHome ? g.pregame_wp_home : 1 - g.pregame_wp_home);
      slider.setAttribute("aria-valuetext", `${timeLabel.textContent}. ${v.F.name} ${e ? v.score(e)[0] : 0}, ${v.O.name} ${e ? v.score(e)[1] : 0}. ${v.F.name} win chance ${HW.pctWords(wp)}.`);
      // announce the state for screen readers when the clock stops moving
      clearTimeout(state.announceTimer);
      if (!state.playing) state.announceTimer = setTimeout(() => scoreEl.setAttribute("aria-label", slider.getAttribute("aria-valuetext")), 400);
    }

    function feed(idx) {
      const g = state.game, v = state.v;
      feedEl.replaceChildren();
      for (let i = idx, n = 0; i >= 0 && n < 10; i--) {
        const e = g.ev[i];
        if (e.kind === "end" && i !== g.ev.length - 1) continue;
        const li = document.createElement("li");
        if (e.kind === "to") li.className = "to";
        const tm = document.createElement("span"); tm.className = "f-time"; tm.textContent = HW.clockText(e);
        const k = document.createElement("span"); k.className = "key"; k.style.background = e.side >= 0 ? v.teamColor(e.side) : "transparent";
        const tx = document.createElement("span");
        if (e.kind === "to") { const tag = document.createElement("span"); tag.className = "tag"; tag.textContent = e.extra === "stl" ? "STOLEN" : "TURNOVER"; tx.appendChild(tag); }
        let text = e.text;
        if (e.kind === "to" && e.extra === "stl" && g.players[e.p2]) text += ` Stolen by ${g.players[e.p2]}.`;
        tx.appendChild(document.createTextNode(`${text} (${v.F.abbr} ${v.score(e)[0]}–${v.score(e)[1]})`));
        li.append(tm, k, tx);
        feedEl.appendChild(li);
        n++;
      }
    }

    // ---- playback
    function tick(now) {
      if (!state.playing) return;
      const dt = state.last ? (now - state.last) / 1000 : 0;
      state.last = now;
      const next = state.t + dt * +speedSel.value;
      setTime(next);
      if (next >= state.game.total) { pause(); return; }
      state.raf = requestAnimationFrame(tick);
    }
    function play() {
      if (loading || !state.game) return;
      if (state.t >= state.game.total) setTime(0);
      state.playing = true; state.last = null;
      playLabels(true);
      state.raf = requestAnimationFrame(tick);
    }
    function pause() {
      state.playing = false;
      cancelAnimationFrame(state.raf);
      playLabels(false);
    }
    function playLabels(playing) {
      [playBtn, courtPlay].forEach((b) => {
        if (!b) return;
        b.textContent = playing ? "❚❚ Pause" : "▶ Play";
        b.setAttribute("aria-label", playing ? "Pause the game" : "Play the game");
      });
    }
    [playBtn, courtPlay].forEach((b) => b && b.addEventListener("click", () => (state.playing ? pause() : play())));
    slider.addEventListener("input", () => { pause(); setTime(+slider.value); });
    if (teamSel) teamSel.addEventListener("change", () => pickTeam(+teamSel.value));
    gameSel.addEventListener("change", () => load(state.team, +gameSel.value));
    document.querySelectorAll("#replay .seg button").forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll("#replay .seg button").forEach((o) => o.setAttribute("aria-checked", String(o === b)));
      court.setMode(b.dataset.view);
      courtLegend(b.dataset.view);
    }));

    function courtLegend(mode) {
      const lg = $("court-legend"); lg.replaceChildren();
      const v = state.v;
      const add = (draw, text) => { const s = document.createElement("span"); s.className = "item"; const ns = "http://www.w3.org/2000/svg"; const svg = document.createElementNS(ns, "svg"); svg.setAttribute("width", 16); svg.setAttribute("height", 16); svg.setAttribute("aria-hidden", "true"); draw(svg, ns); s.append(svg, document.createTextNode(text)); lg.appendChild(s); };
      const dot = (fill, stroke) => (svg, ns) => { const c = document.createElementNS(ns, "circle"); c.setAttribute("cx", 8); c.setAttribute("cy", 8); c.setAttribute("r", 5); c.setAttribute("fill", fill); c.setAttribute("stroke", stroke); c.setAttribute("stroke-width", 1.6); svg.appendChild(c); };
      add(dot("var(--team-a)", "var(--surface)"), v ? v.F.name : "Team");
      add(dot("var(--team-b)", "var(--surface)"), v ? v.O.name : "Opponent");
      if (mode === "heat") { const s = document.createElement("span"); s.className = "item"; s.textContent = "Darker = more shots from there"; lg.appendChild(s); }
      else { add(dot("var(--ink-2)", "var(--surface)"), "Made"); add(dot("none", "var(--ink-2)"), "Missed"); }
    }

    // keyboard: space toggles play when the slider has focus
    slider.addEventListener("keydown", (e) => { if (e.key === " ") { e.preventDefault(); state.playing ? pause() : play(); } });

    return { load };
  };
})();
