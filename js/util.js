/* Shared helpers. Everything is attached to window.HW. */
(function () {
  const HW = (window.HW = window.HW || {});

  HW.css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  HW.reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Chances below 1% or above 99% are not shown more precisely: one season can't verify them.
  HW.pct = (p) => (p < 0.01 ? "<1%" : p > 0.99 ? ">99%" : Math.round(p * 100) + "%");
  HW.pctWords = (p) => (p < 0.01 ? "under 1%" : p > 0.99 ? "over 99%" : Math.round(p * 100) + "%");
  HW.num = (v, d = 0) => v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

  HW.periodName = (p) => (p <= 4 ? "Q" + p : p === 5 ? "OT" : p - 4 + "OT");
  HW.clockText = (e) => (e ? `${HW.periodName(e.period)} ${e.clock}` : "");
  HW.periodStarts = (ot) => {
    const s = [0, 600, 1200, 1800];
    for (let i = 0; i < ot; i++) s.push(2400 + i * 300);
    return s;
  };

  HW.lastName = (full) => {
    if (!full) return "";
    const parts = full.split(" ");
    return parts.length > 1 ? parts.slice(1).join(" ") : full;
  };

  // ---------- tooltip (values lead, labels follow; text only via textContent)
  const tip = () => document.getElementById("tooltip");
  HW.showTip = (evt, rows) => {
    const el = tip();
    el.replaceChildren();
    rows.forEach((r) => {
      const d = document.createElement("div");
      d.className = r.cls || "";
      d.textContent = r.text;
      el.appendChild(d);
    });
    el.hidden = false;
    HW.moveTip(evt);
  };
  HW.moveTip = (evt) => {
    const el = tip();
    let x, y;
    if (evt && evt.clientX !== undefined) { x = evt.clientX; y = evt.clientY; }
    else if (evt && evt.target && evt.target.getBoundingClientRect) {
      const b = evt.target.getBoundingClientRect(); x = b.left + b.width / 2; y = b.top;
    } else return;
    const w = el.offsetWidth, h = el.offsetHeight;
    let left = x + 14, top = y - h - 12;
    if (left + w > window.innerWidth - 8) left = x - w - 14;
    if (top < 8) top = y + 16;
    el.style.left = Math.max(8, left) + "px";
    el.style.top = top + "px";
  };
  HW.hideTip = () => { tip().hidden = true; };

  // ---------- plain table builder
  HW.table = (container, columns, rows, opts = {}) => {
    const t = document.createElement("table");
    t.className = "data";
    if (opts.caption) { const c = t.createCaption(); c.textContent = opts.caption; c.className = "visually-hidden"; }
    const thead = t.createTHead().insertRow();
    columns.forEach((c) => { const th = document.createElement("th"); th.scope = "col"; th.textContent = c.label; thead.appendChild(th); });
    const tb = t.createTBody();
    rows.forEach((r) => {
      const tr = tb.insertRow();
      columns.forEach((c) => { const td = tr.insertCell(); td.textContent = c.fmt ? c.fmt(r) : r[c.key]; });
    });
    container.replaceChildren(t);
    return t;
  };

  // ---------- data loading
  const cache = new Map();
  HW.loadGame = async (id) => {
    if (cache.has(id)) return cache.get(id);
    const res = await fetch(`data/games/${id}.json`);
    if (!res.ok) throw new Error("Game data unavailable");
    const g = await res.json();
    const F = g.fields;
    g.ev = g.events.map((a) => Object.fromEntries(F.map((f, i) => [f, a[i]])));
    g.total = 2400 + g.ot * 300;
    cache.set(id, g);
    return g;
  };

  // A view of a game from one team's side: focus team is always color A.
  HW.view = (g, focusId) => {
    const focusHome = focusId === undefined ? true : g.home.id === focusId;
    const F = focusHome ? g.home : g.away, O = focusHome ? g.away : g.home;
    const fSide = focusHome ? 0 : 1;
    return {
      g, focusHome, F, O, fSide,
      wp: (e) => (focusHome ? e.wp : 1 - e.wp),
      score: (e) => (focusHome ? [e.hs, e.as] : [e.as, e.hs]),
      isFocus: (side) => side === fSide,
      teamColor: (side) => (side === fSide ? "var(--team-a)" : side === 1 - fSide ? "var(--team-b)" : "var(--ink-3)"),
      teamName: (side) => (side === 0 ? g.home.name : side === 1 ? g.away.name : ""),
    };
  };

  // index of the last event at or before time t
  HW.eventAt = (g, t) => {
    let lo = 0, hi = g.ev.length - 1, ans = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (g.ev[mid].t <= t) { ans = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return ans;
  };

  // ---------- team logos (ESPN's resizing image server; light and dark versions)
  HW.isDark = () => window.matchMedia("(prefers-color-scheme: dark)").matches;
  HW.logoUrl = (team, px, dark) => {
    if (HW.localTeamIds?.has(team.id)) return `assets/teams/${team.id}.webp`;
    const src = dark && team.logo_dark ? team.logo_dark : team.logo;
    if (!src) return null;
    const m = src.match(/^https:\/\/a\.espncdn\.com(\/i\/teamlogos\/.+\.png)$/);
    return m ? `https://a.espncdn.com/combiner/i?img=${m[1]}&h=${px * 2}&w=${px * 2}` : src;
  };
  // Team names are supplied by the surrounding label.
  HW.logo = (team, px) => {
    const wrap = document.createElement("span");
    wrap.className = "logo";
    wrap.setAttribute("aria-hidden", "true");
    wrap.style.width = wrap.style.height = px + "px";
    const dot = () => { const k = document.createElement("span"); k.className = "logo-fallback"; k.textContent = team.abbr; wrap.replaceChildren(k); };
    if (!team.logo) { dot(); return wrap; }
    const pic = document.createElement("picture");
    const dark = document.createElement("source");
    dark.media = "(prefers-color-scheme: dark)"; dark.srcset = HW.logoUrl(team, px, true);
    const img = document.createElement("img");
    img.src = HW.logoUrl(team, px, false); img.alt = ""; img.width = px; img.height = px;
    img.loading = "lazy"; img.decoding = "async"; img.referrerPolicy = "no-referrer";
    img.addEventListener("error", dot, { once: true });
    pic.append(dark, img); wrap.appendChild(pic);
    return wrap;
  };

  // ---------- scoreboard: built once per game, then only the text changes
  HW.scoreboard = (el, v, idx, opts = {}) => {
    const e = idx >= 0 ? v.g.ev[idx] : null;
    const [fs, os] = e ? v.score(e) : [0, 0];
    const wp = e ? v.wp(e) : (v.focusHome ? v.g.pregame_wp_home : 1 - v.g.pregame_wp_home);
    const final = idx === v.g.ev.length - 1;
    const clock = !e ? "Tip-off" : final ? "Final" + (v.g.ot ? (v.g.ot === 1 ? " (OT)" : ` (${v.g.ot}OT)`) : "") : HW.clockText(e);
    if (el._view !== v) {
      el._view = v;
      el.replaceChildren();
      const team = (t, color) => {
        const d = document.createElement("div"); d.className = "sb-team";
        const k = document.createElement("span"); k.className = "key"; k.style.background = color;
        const n = document.createElement("span"); n.className = "name"; n.textContent = t.name;
        const sc = document.createElement("span"); sc.className = "score";
        d.append(k, HW.logo(t, 30, color), n, sc); return { d, sc };
      };
      const A = team(v.F, "var(--team-a)"), B = team(v.O, "var(--team-b)");
      const ck = document.createElement("div"); ck.className = "sb-clock";
      const w = document.createElement("div"); w.className = "sb-wp";
      const strong = document.createElement("strong"), cap = document.createElement("span");
      w.append(strong, cap);
      el.append(A.d, B.d, ck, w);
      el._refs = { fs: A.sc, os: B.sc, ck, strong, cap };
    }
    const r = el._refs;
    r.fs.textContent = fs; r.os.textContent = os; r.ck.textContent = clock;
    if (final) { r.strong.textContent = "Winner"; r.cap.textContent = fs > os ? v.F.name : v.O.name; }
    else { r.strong.textContent = HW.pct(wp); r.cap.textContent = `${v.F.name} win chance`; }
    if (opts.label) el.setAttribute("aria-label", `${v.F.name} ${fs}, ${v.O.name} ${os}, ${clock}.` + (final ? "" : ` ${v.F.name} win chance ${HW.pctWords(wp)}.`));
  };

  HW.fill = (key, value) => document.querySelectorAll(`[data-fill="${key}"]`).forEach((n) => (n.textContent = value));

  // Re-render on width change only.
  HW.onResize = (el, fn) => {
    let w = el.clientWidth;
    new ResizeObserver(() => { if (Math.abs(el.clientWidth - w) > 2) { w = el.clientWidth; fn(); } }).observe(el);
  };
})();
