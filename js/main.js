/* Load the data and start every section. */
(async function () {
  const HW = window.HW;
  const response = await fetch("data/summary.json");
  if (!response.ok) throw new Error("Season data unavailable");
  const summary = await response.json();
  const MARYLAND = 120;

  HW.fill("games", HW.num(summary.findings.games));
  HW.fill("turnovers", HW.num(summary.findings.turnovers));
  HW.fill("replays", HW.num(new Set(summary.games.map((game) => game.id)).size));
  HW.localTeamIds = new Set(summary.teams.map((team) => team.id));

  const featured = await HW.loadGame(summary.featured);
  HW.initStory(featured, MARYLAND);
  HW.initQuiz(summary);
  HW.initLeadMap(summary);
  HW.initPrice(summary);
  HW.initCalibration(summary);

  const replay = HW.initReplay(summary);
  HW.initTeamTable(summary, (teamId, gameId) => replay.load(teamId, gameId, { scroll: true }));

  // deep link: #replay/<teamId>/<gameId>
  const m = location.hash.match(/^#replay\/(\d+)\/(\d+)$/);
  if (m && summary.games.some((game) => game.team === +m[1] && game.id === +m[2])) await replay.load(+m[1], +m[2], { scroll: true });
  else await replay.load(MARYLAND, summary.featured, { initial: true });

  // Screenshot helper for checking layout: ?shot=<section id> shows only that section;
  // ?shot=step<N> shows the story at step N.
  const shot = new URLSearchParams(location.search).get("shot");
  if (shot) {
    const hide = (el) => (el.style.display = "none");
    if (shot.startsWith("step")) {
      const n = +shot.slice(4);
      document.querySelectorAll("body > header, main > section:not(#story), body > footer").forEach(hide);
      HW.storyGoto(n, false);
    } else {
      document.querySelectorAll("body > header, main > section, body > footer").forEach((el) => el.id !== shot && hide(el));
      // ?shot=top fills the window with the cover (used for the link-preview image)
      if (shot === "top") Object.assign(document.querySelector(".masthead").style, { minHeight: "100vh", display: "flex", alignItems: "center" });
    }
    // &quiz=70,60,90 fills in and locks the quiz guesses (for checking the revealed state)
    const guesses = new URLSearchParams(location.search).get("quiz");
    if (guesses) guesses.split(",").forEach((g, i) => {
      const card = document.querySelectorAll("#quiz .q-card")[i];
      if (!card) return;
      const inp = card.querySelector("input"); inp.value = +g; inp.dispatchEvent(new Event("input"));
      card.querySelector("button").click();
    });
  }
})().catch((error) => {
  console.error(error);
  const status = document.getElementById("load-status");
  status.hidden = false;
  status.textContent = location.protocol === "file:"
    ? "Open this feature through a local web server to load the interactive game data."
    : "The interactive data could not load. Refresh the page to try again.";
});

// Light/dark switch. The <head> script already applied the saved choice or the device setting.
(function () {
  const root = document.documentElement, btn = document.getElementById("theme-toggle");
  const label = () => {
    const dark = root.getAttribute("data-theme") === "dark";
    btn.querySelector(".tt-text").textContent = dark ? "Light mode" : "Dark mode";
    btn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  };
  btn.addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("hwc-theme", next); } catch (e) { /* private mode: the choice lasts this visit */ }
    label();
  });
  // follow the device setting until the reader picks one
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (e) => {
    let saved = null; try { saved = localStorage.getItem("hwc-theme"); } catch (err) { /* ignore */ }
    if (!saved) { root.setAttribute("data-theme", e.matches ? "dark" : "light"); label(); }
  });
  label();
})();
