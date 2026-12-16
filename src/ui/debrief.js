// Year-10 recap and Concept Report Card. The pedagogical payoff lives here.
// Four charts map the player's choices to the three target concepts, backed by a
// year-by-year data table. A plain-text results summary is ready to copy into the Canvas discussion board.

(function (PP) {
  const {
    MIN_FORCE, totalHeadcount, COHORT_KEYS,
    VESTING_TENURE, TURNS,
    YEAR_10, COHORT_LABELS, benefitPackageById,
  } = PP;

  function renderDebrief(root, ctx) {
    const s = ctx.state;
    const recap = YEAR_10[s.mode];
    const final = totalHeadcount(s);

    const wrap = el("div");

    const recapPanel = el("div", { class: "panel" });
    recapPanel.innerHTML = `
      <h2>${s.victory ? recap.victoryTitle : recap.lossTitle}</h2>
      <p class="lede">${s.victory ? recap.victoryBody : recap.lossBody}</p>
      <div class="grid-2">
        <div>
          <h3>Military mission</h3>
          <div class="verdict ${s.victory ? "win" : "loss"}">${s.victory ? "Victory" : "Defeat"}</div>
          <p>${Math.round(s.loot)} Talents earned against a target of ${s.goals.loot}.
            ${final} soldiers remain, with ${MIN_FORCE} required.</p>
        </div>
        <div>
          <h3>HR performance</h3>
          <div class="verdict">${s.hr.rating}</div>
          <p>${hrLines(s).join("<br>")}</p>
        </div>
      </div>
      <p class="event-line">HR compares your annual rates with Balanced Compact under the same conditions.
        Each soldier counts once per year served. Desertions use the starting force each year,
        and casualties use those who stayed for battle. Improve one rate without raising the other
        for Strong. Tie both for At benchmark. Miss one goal for Mixed or both for Needs improvement.</p>
    `;
    wrap.appendChild(recapPanel);

    const scorePanel = el("div", { class: "panel" });
    scorePanel.innerHTML = `<h2>Campaign totals</h2>`;
    const grid = el("div", { class: "metric-grid" });
    grid.appendChild(metric(Math.round(s.loot), `Loot (target: ${s.goals.loot})`));
    grid.appendChild(metric(final, "Force Surviving"));
    grid.appendChild(metric(s.totalCasualties, "Total Casualties"));
    grid.appendChild(metric(s.totalDesertions, "Total Desertions"));
    scorePanel.appendChild(grid);
    const packageHistory = el("div");
    packageHistory.innerHTML = `
      <h3>Your benefit strategy</h3>
      <p>You committed the full 1,000-Talent budget each year. This is the sequence of packages you chose:</p>
    `;
    const historyList = el("ol", { class: "package-history" });
    for (const [index, id] of s.packageHistory.entries()) {
      const pkg = benefitPackageById(id);
      historyList.appendChild(el("li", {}, `Year ${index + 1}: ${pkg ? pkg.name : "Unknown package"}`));
    }
    packageHistory.appendChild(historyList);
    scorePanel.appendChild(packageHistory);
    wrap.appendChild(scorePanel);

    const cliffPanel = el("div", { class: "panel" });
    cliffPanel.innerHTML = `
      <h2>Concept I — The Vesting Cliff</h2>
      <p>Your pension promise locked soldiers in only until their own fifth year of service. Notice the split between soldiers who still have something to forfeit and soldiers whose land grant has already vested:</p>
      <canvas id="cliffChart" height="120" role="img" aria-label="Line chart by campaign year comparing desertions among soldiers who have not yet reached their five-year vesting point against desertions among soldiers whose pension has already vested, alongside pension spending. The trend is described in the text above and below this chart. Exact values are in the year-by-year table below."></canvas>
      <p class="event-line">Pre-cliff desertion is suppressed by forfeiture risk — the lock-in is strongest for veterans and conscripts, who value the land grant most. Once a soldier's own benefits vest, that lock-in disappears for them specifically, regardless of what year of the war it is.</p>
    `;
    wrap.appendChild(cliffPanel);

    const sortingPanel = el("div", { class: "panel" });
    sortingPanel.innerHTML = `
      <h2>Concept II — Self-Selection</h2>
      <p>Your benefit menu changed who showed up to enlist each year. The pool below moves with your choices:</p>
      <canvas id="poolChart" height="160" role="img" aria-label="Stacked chart of the recruit-pool composition (youth, veterans, conscripts) over the ten years, shifting with your benefit choices. The relationship is described in the surrounding text. Exact values are in the year-by-year table below."></canvas>
      <p class="event-line">If you spent heavily on survivor benefits, you drew conscripts. Heavy on health and pension, you drew veterans. Heavy on spot bonuses, you drew youth — who are cheaper to attract but more fragile in battle.</p>
    `;
    wrap.appendChild(sortingPanel);

    const compensatingPanel = el("div", { class: "panel" });
    compensatingPanel.innerHTML = `
      <h2>Concept III — Compensating Differentials</h2>
      <p>Danger raises the compensation workers require to stay on the job.
        Spot bonuses offset quit pressure; health spending protects workers from
        the separate physical hazard.</p>
      <canvas id="quitChart" height="140" role="img" aria-label="Chart comparing campaign intensity, spot-bonus spending, and desertions by year. It shows the compensation and quitting channels separately from casualties. Exact values are in the year-by-year table below."></canvas>
      <p class="event-line">When intensity rises, compare spot compensation with desertions:
        immediate pay prices the risk, while pensions can still lock in workers before vesting.</p>
      <canvas id="casualtyChart" height="140" role="img" aria-label="Chart comparing campaign intensity, health spending, and casualties by year. It shows health spending reducing the physical hazard without representing quit compensation. Exact values are in the year-by-year table below."></canvas>
      <p class="event-line">Health spending changes casualty exposure, not the compensation required to accept dangerous work.</p>
    `;
    wrap.appendChild(compensatingPanel);

    wrap.appendChild(dataTablePanel(s));

    const takeawaysPanel = el("div", { class: "panel" });
    takeawaysPanel.innerHTML = `
      <h2>The Economist's Debrief — Your Takeaways</h2>
      <p class="lede">Generated from the choices you actually made this run.</p>
      <div id="takeaways"></div>
    `;
    wrap.appendChild(takeawaysPanel);

    const sharePanel = el("div", { class: "panel" });
    sharePanel.innerHTML = `
      <h2>Share your results</h2>
      <p id="summary-help">Copy this summary and paste it into the Canvas discussion board.</p>
      <textarea id="results-summary" class="summary-box" readonly rows="16"
        aria-label="Results summary" aria-describedby="summary-help"></textarea>
      <div class="row-actions">
        <button id="copy-summary-btn">Copy to clipboard</button>
        <span id="copy-status" aria-live="polite"></span>
        <button class="ghost" id="play-again-btn">Play again ↻</button>
      </div>
    `;
    wrap.appendChild(sharePanel);

    root.appendChild(wrap);

    renderTakeaways(s, takeawaysPanel.querySelector("#takeaways"));

    const summaryBox = sharePanel.querySelector("#results-summary");
    summaryBox.value = buildResultsSummary(s);
    const copyStatus = sharePanel.querySelector("#copy-status");
    sharePanel.querySelector("#copy-summary-btn").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(summaryBox.value);
        copyStatus.textContent = "Copied. Paste it into the discussion board.";
      } catch (e) {
        summaryBox.focus();
        summaryBox.select();
        copyStatus.textContent = "Text selected. Press Ctrl+C (or Cmd+C) to copy.";
      }
    });

    const playAgain = sharePanel.querySelector("#play-again-btn");
    if (playAgain) {
      playAgain.addEventListener("click", () => {
        if (PP.trackEvent) PP.trackEvent("play-again", "Restarted the game");
        ctx.replaySeed = s.seed;
        ctx.state = null;
        ctx.lastTurnSummary = null;
        ctx.goto("intro");
      });
    }

    // Charts: Chart.js is loaded globally via UMD <script> in index.html.
    // Degrade gracefully if it isn't available.
    if (typeof window.Chart === "function") {
      drawCliffChart(window.Chart, s);
      drawPoolChart(window.Chart, s);
      drawQuitChart(window.Chart, s);
      drawCasualtyChart(window.Chart, s);
    } else {
      console.warn("Chart.js not loaded; rendering text fallbacks.");
      for (const id of ["cliffChart", "poolChart", "quitChart", "casualtyChart"]) {
        const canvas = document.getElementById(id);
        if (canvas) canvas.replaceWith(textFallback(s, id));
      }
    }
  }

  // Build the personalized takeaways from the finished run. Returns an ordered
  // array of { title, body } — one per target concept — plus a trailing capstone
  // { title, body, coda }. Reads only the histories already recorded by the model;
  // never recomputes the simulation. Every figure is pulled live from the run.
  function buildTakeaways(s) {
    const n0 = (v) => Math.round(v).toLocaleString();
    const cl = COHORT_LABELS[s.mode];
    const cashWord = s.mode === "hector" ? "silver" : "gold";

    const casByYear = s.casualtyHistory.map(c => c.youth + c.veterans + c.conscripts);
    const desByYear = s.desertionHistory.map(d => d.youth + d.veterans + d.conscripts);
    const intensityNum = s.intensityHistory.map(i => ({ low: 1, med: 2, high: 3, siege: 4 }[i]));

    const lever = { spot: 0, health: 0, survivor: 0, pension: 0 };
    for (const x of s.spendHistory) {
      lever.spot += x.spot; lever.health += x.health;
      lever.survivor += x.survivor; lever.pension += x.pension;
    }

    const items = [];

    // --- Takeaway 1: the vesting cliff (forfeiture lock-in expiring at each
    // soldier's own Year 5, not a fixed calendar year) ---
    const preCliffTotal = s.vestingHistory.reduce((a, v) => a + v.preCliff, 0);
    const vestedTotal = s.vestingHistory.reduce((a, v) => a + v.vested, 0);
    const vestedPossibleYears = Math.max(1, TURNS - VESTING_TENURE + 1);
    const preAvg = preCliffTotal / TURNS;
    const postAvg = vestedTotal / vestedPossibleYears;
    const jump = postAvg > preAvg * 1.2 + 1;
    if (lever.pension < 720) {
      items.push({
        title: "You never built a vesting cliff",
        body: `Across nine years you committed only ${n0(lever.pension)} Talents to land grants — the one ` +
          `benefit that vests on a ${VESTING_TENURE}-year service requirement. With almost no deferred, forfeitable ` +
          `compensation on the table, nothing locked your soldiers in: retention rode on same-year ` +
          `${cashWord} and the campaign's ordinary quit pressure. That can work, but you left the single most powerful long-term ` +
          `retention lever an employer has — the golden handcuff of an unvested promise — sitting unused.`,
      });
    } else if (jump) {
      items.push({
        title: "You bought lock-in, then watched it vest away",
        body: `You put ${n0(lever.pension)} Talents into land grants, and the forfeiture risk did its job: ` +
          `soldiers still short of their own ${VESTING_TENURE}-year mark deserted at about ${n0(preAvg)} a year. ` +
          `Once individual soldiers crossed that mark, the handcuffs came off for them specifically — desertions ` +
          `among your vested soldiers ran to roughly ${n0(postAvg)} a year. That is the vesting cliff: deferred ` +
          `compensation suppresses quits only while it is still at risk, and it hits veterans and conscripts hardest ` +
          `— they value the land grant most. Real plans smooth this with graded vesting, so retention doesn't fall ` +
          `off a ledge the moment a worker crosses the line.`,
      });
    } else {
      items.push({
        title: "Your vesting cliff held — for now",
        body: `You funded land grants with ${n0(lever.pension)} Talents. Desertions among vested soldiers ` +
          `(about ${n0(postAvg)} a year) stayed close to desertions among soldiers still short of their own ` +
          `${VESTING_TENURE}-year mark (about ${n0(preAvg)} a year). Either strong spot compensation masked the ` +
          `cliff, or the war ended before much of your force fully vested. Try changing the package in Year 5 ` +
          `on a replay and compare departures.`,
      });
    }

    // --- Takeaway 2: self-selection (the menu screens who enlists) ---
    const poolAvg = { youth: 0, veterans: 0, conscripts: 0 };
    for (const p of s.poolHistory) {
      poolAvg.youth += p.youth; poolAvg.veterans += p.veterans; poolAvg.conscripts += p.conscripts;
    }
    const nPool = Math.max(1, s.poolHistory.length);
    for (const k of COHORT_KEYS) poolAvg[k] /= nPool;
    const dom = COHORT_KEYS.reduce((a, b) => (poolAvg[b] > poolAvg[a] ? b : a));
    const domPct = Math.round(poolAvg[dom] * 100);
    const domName = cl[dom].name;
    const T2 = {
      youth: {
        title: `Your menu recruited ${domName} — fast and cheap, but brittle`,
        body: `${domName} made up about ${domPct}% of your recruit pool, the largest share. They are drawn by ` +
          `immediate ${cashWord} — spot bonuses, which took ${n0(lever.spot)} of your Talents — and they come ` +
          `cheap. But that is self-selection at work: the benefit menu doesn't just change incentives, it selects ` +
          `who walks through the door. A spot-heavy menu buys you the youngest, most fragile cohort, who take ` +
          `casualties hardest once the fighting turns serious.`,
      },
      veterans: {
        title: `Your menu recruited ${domName} — durable, but you paid for them`,
        body: `${domName} were your largest cohort at about ${domPct}% of the pool. They sort toward healers and ` +
          `pensions — you spent ${n0(lever.health)} on field hospitals and ${n0(lever.pension)} on land grants — ` +
          `and they repay it with lower frailty and the strongest arms on the field. This is self-selection ` +
          `running in your favor: a health-and-pension menu screens for exactly the experienced workers who value ` +
          `those benefits most, and they are worth the premium.`,
      },
      conscripts: {
        title: `Your menu recruited ${domName} — family-motivated levies`,
        body: `${domName} dominated your pool at about ${domPct}%. They are drawn by survivor stipends — you ` +
          `committed ${n0(lever.survivor)} Talents to widows and families back home — because what they value ` +
          `is security for the people they left behind. The lesson of self-selection is that the benefit you ` +
          `emphasize chooses your workforce for you: lead with family protection and you field citizen-levies, ` +
          `not glory-hunting youth or seasoned veterans.`,
      },
    };
    items.push(T2[dom]);

    // --- Takeaway 3: compensating differentials (danger pulls required pay up) ---
    let peakIdx = 0;
    for (let i = 1; i < intensityNum.length; i++) {
      if (intensityNum[i] > intensityNum[peakIdx]) peakIdx = i;
    }
    const peakLevel = intensityNum[peakIdx] || 1;
    const peakYear = peakIdx + 1;
    const peakSpend = s.spendHistory[peakIdx] || {};
    const peakSpot = peakSpend.spot || 0;
    const peakHealth = peakSpend.health || 0;
    const peakCas = casByYear[peakIdx] || 0;
    const peakDes = desByYear[peakIdx] || 0;
    const intensityName = { 1: "skirmishing", 2: "a pitched battle", 3: "a major engagement", 4: "a full siege assault" }[peakLevel];
    if (peakLevel >= 3) {
      if (peakSpot < 200) {
        items.push({
          title: `Year ${peakYear} — Low bonuses during peak danger`,
          body: `Fighting first reached its peak in Year ${peakYear} (${intensityName}). You spent ` +
            `${n0(peakSpot)} Talents on spot compensation. Quit pressure showed up as ${n0(peakDes)} ` +
            `desertions. Labor economics calls the extra pay a dangerous job commands a compensating ` +
            `differential: underpaying the risk moves the cost into turnover. Health spending is a separate ` +
            `decision; casualties that year ran to ${n0(peakCas)}.`,
        });
      } else {
        items.push({
          title: `Year ${peakYear} — Spot pay helped offset the risk of quitting`,
          body: `Fighting first reached its peak in Year ${peakYear} (${intensityName}), and you met it with ` +
            `${n0(peakSpot)} Talents of spot compensation; desertions that year were ${n0(peakDes)}. ` +
            `That is a compensating differential paid in the right currency: dangerous work demands more ` +
            `immediate pay. You separately spent ${n0(peakHealth)} Talents on health, holding casualties to ` +
            `${n0(peakCas)}.`,
        });
      }
    } else {
      items.push({
        title: "A quieter campaign still carries risk",
        body: `Fighting first reached its peak in Year ${peakYear} (${intensityName}). ` +
          `You saw ${n0(peakDes)} desertions and ${n0(peakCas)} casualties. If danger rose, ` +
          `how would you divide your budget between extra pay to retain workers and medical care to protect them?`,
      });
    }

    // --- Capstone: the economist's bottom line ---
    const military = s.victory ? "You won the campaign."
      : totalHeadcount(s) < MIN_FORCE ? "Your force fell below the required minimum."
      : `You earned ${n0(s.loot)} of the ${n0(s.goals.loot)} Talents required for military victory.`;
    const review = s.hr.rating === "Strong" ? "You met both workforce goals. Which decision would you defend?"
      : s.hr.rating === "At benchmark" ? "Both rates matched the benchmark. Which package would you change to improve one?"
      : s.hr.rating === "Needs improvement" ? "You missed both workforce goals. Which would you address first?"
      : `You met the ${s.hr.quits <= s.goals.quits ? "desertion" : "casualty"} goal alone. How would you improve the other rate?`;
    const coda = `${military} ${review}`;
    const capstone = {
      title: "The economist's bottom line",
      body: `Your package shaped who applied and who stayed. Unvested benefits gave workers a reason to stay, ` +
        `while extra pay compensated them for accepting danger. Medical care reduced the harm they faced. ` +
        `Which tradeoff would matter most to an employer outside the gates of Troy?`,
      coda,
    };

    return { items, capstone };
  }

  function hrLines(s) {
    const line = (label, rate, goal) =>
      `${label} ${rate.toFixed(2)}% (benchmark ${goal.toFixed(2)}%, ${rate <= goal ? "met" : "missed"})`;
    return [line("Desertions", s.hr.quits, s.goals.quits), line("Casualties", s.hr.losses, s.goals.losses)];
  }

  // Plain-text version of the debrief for pasting into a Canvas discussion post:
  // outcome, headline numbers, the package sequence, and the takeaway headlines.
  function buildResultsSummary(s) {
    const n0 = (v) => Math.round(v).toLocaleString();
    const { items, capstone } = buildTakeaways(s);
    const side = s.mode === "hector" ? "Hector (Trojans)" : "Odysseus (Achaeans)";
    const lines = [
      `Plunder & Pensions — my results`,
      `Playing as: ${side}`,
      `Campaign seed: ${s.seed}`,
      `Military mission: ${s.victory ? "Victory" : "Defeat"}`,
      `HR performance: ${s.hr.rating}`,
      ...hrLines(s),
      `Loot: ${n0(s.loot)} (target ${n0(s.goals.loot)})`,
      `Force surviving: ${n0(totalHeadcount(s))}`,
      `Total casualties: ${n0(s.totalCasualties)}`,
      `Total desertions: ${n0(s.totalDesertions)}`,
      ``,
      `Benefit packages by year:`,
      ...s.packageHistory.map((id, i) => {
        const pkg = benefitPackageById(id);
        return `  Year ${i + 1}: ${pkg ? pkg.name : "Unknown package"}`;
      }),
      ``,
      `Takeaways:`,
      ...items.map(t => `  - ${t.title}`),
      ``,
      capstone.coda,
    ];
    return lines.join("\n");
  }

  function renderTakeaways(s, mount) {
    if (!mount) return;
    const { items, capstone } = buildTakeaways(s);
    const cards = items.map(t => `
      <div class="takeaway">
        <div class="takeaway-title">${t.title}</div>
        <div class="takeaway-body">${t.body}</div>
      </div>`).join("");
    const capstoneCard = `
      <div class="takeaway takeaway--capstone">
        <div class="takeaway-title">${capstone.title}</div>
        <div class="takeaway-body">${capstone.body}</div>
        <div class="takeaway-coda">${capstone.coda}</div>
      </div>`;
    mount.innerHTML = cards + capstoneCard;
  }

  function drawCliffChart(Chart, s) {
    const labels = s.desertionHistory.map((_, i) => `Y${i + 1}`);
    const preCliffDesertions = s.vestingHistory.map(v => v.preCliff);
    const vestedDesertions = s.vestingHistory.map(v => v.vested);
    const pensionSpend = s.spendHistory.map(x => x.pension);
    new Chart(document.getElementById("cliffChart"), {
      data: {
        labels,
        datasets: [
          { type: "line", label: "Pre-cliff desertions (not yet vested)", data: preCliffDesertions,
            borderColor: "#c98b3b", backgroundColor: "#c98b3b",
            yAxisID: "y", tension: 0.2 },
          { type: "line", label: "Vested desertions", data: vestedDesertions,
            borderColor: "#a8351a", backgroundColor: "#a8351a",
            yAxisID: "y", tension: 0.2 },
          { type: "bar",  label: "Pension spend (Talents)", data: pensionSpend,
            backgroundColor: "rgba(106, 76, 147, 0.6)",
            yAxisID: "y1" },
        ],
      },
      options: {
        responsive: true,
        scales: {
          y:  { position: "left",  title: { display: true, text: "Desertions" } },
          y1: { position: "right", title: { display: true, text: "Pension spend" }, grid: { display: false } },
        },
      },
    });
  }

  function drawPoolChart(Chart, s) {
    const labels = s.poolHistory.map((_, i) => `Y${i + 1}`);
    new Chart(document.getElementById("poolChart"), {
      type: "bar",
      data: {
        labels,
        datasets: COHORT_KEYS.map(key => ({
          label: COHORT_LABELS[s.mode][key].name,
          data: s.poolHistory.map(p => +(p[key] * 100).toFixed(1)),
          backgroundColor: poolColor(key),
          stack: "pool",
        })),
      },
      options: {
        responsive: true,
        scales: {
          x: { stacked: true },
          y: { stacked: true, max: 100, title: { display: true, text: "% of recruit pool" } },
        },
      },
    });
  }

  function drawQuitChart(Chart, s) {
    const labels = s.intensityHistory.map((_, i) => `Y${i + 1}`);
    const intensityNum = s.intensityHistory.map(i => ({ low: 1, med: 2, high: 3, siege: 4 }[i]));
    const spotSpend = s.spendHistory.map(x => x.spot);
    const desertions = s.desertionHistory.map(c => c.youth + c.veterans + c.conscripts);
    new Chart(document.getElementById("quitChart"), {
      data: {
        labels,
        datasets: [
          { type: "line", label: "Intensity (1-4)", data: intensityNum,
            borderColor: "#8a3a1f", backgroundColor: "#8a3a1f",
            yAxisID: "y", tension: 0, stepped: true },
          { type: "bar", label: "Spot compensation", data: spotSpend,
            backgroundColor: "rgba(201,139,59,0.6)", yAxisID: "y1" },
          { type: "line", label: "Desertions", data: desertions,
            borderColor: "#a8351a", backgroundColor: "#a8351a", yAxisID: "y2", tension: 0.2 },
        ],
      },
      options: {
        responsive: true,
        scales: {
          y:  { position: "left",  min: 0, max: 4, title: { display: true, text: "Intensity" } },
          y1: { position: "right", title: { display: true, text: "Spot Talents" }, grid: { display: false } },
          y2: { position: "left", title: { display: true, text: "Desertions" }, grid: { display: false } },
        },
      },
    });
  }

  function drawCasualtyChart(Chart, s) {
    const labels = s.intensityHistory.map((_, i) => `Y${i + 1}`);
    const intensityNum = s.intensityHistory.map(i => ({ low: 1, med: 2, high: 3, siege: 4 }[i]));
    const healthSpend = s.spendHistory.map(x => x.health);
    const casualties = s.casualtyHistory.map(c => c.youth + c.veterans + c.conscripts);
    new Chart(document.getElementById("casualtyChart"), {
      data: {
        labels,
        datasets: [
          { type: "line", label: "Intensity (1-4)", data: intensityNum,
            borderColor: "#8a3a1f", backgroundColor: "#8a3a1f",
            yAxisID: "y", tension: 0, stepped: true },
          { type: "bar", label: "Health spend", data: healthSpend,
            backgroundColor: "rgba(44,110,58,0.6)", yAxisID: "y1" },
          { type: "bar", label: "Casualties", data: casualties,
            backgroundColor: "rgba(168,53,26,0.6)", yAxisID: "y1" },
        ],
      },
      options: {
        responsive: true,
        scales: {
          y:  { position: "left", min: 0, max: 4, title: { display: true, text: "Intensity" } },
          y1: { position: "right", title: { display: true, text: "Talents / Casualties" }, grid: { display: false } },
        },
      },
    });
  }

  function poolColor(key) {
    return { youth: "#c98b3b", veterans: "#8a3a1f", conscripts: "#5e7a3a" }[key];
  }

  function metric(v, l) {
    const m = el("div", { class: "metric" });
    m.innerHTML = `<div class="v">${v}</div><div class="l">${l}</div>`;
    return m;
  }

  function textFallback() {
    const p = el("p", { class: "event-line" },
      "This chart could not load. The same numbers appear in the year-by-year table below.");
    return p;
  }

  // Every value the four charts plot, as a real table. It serves screen-reader
  // users, anyone whose network blocks the chart library, and students taking
  // notes for the discussion post.
  function dataTablePanel(s) {
    const cl = COHORT_LABELS[s.mode];
    const n0 = (v) => Math.round(v).toLocaleString();
    const pct = (v) => `${Math.round(v * 100)}%`;
    const sum = (o) => o.youth + o.veterans + o.conscripts;
    const panel = el("div", { class: "panel" });
    panel.innerHTML = `
      <h2>Year-by-year data</h2>
      <details>
        <summary>Show the numbers behind the charts</summary>
        <p>Spending is in Talents. Recruit pool shows each group's share of next year's applicants. On a narrow screen, scroll the table sideways.</p>
        <div class="table-scroll" role="region" tabindex="0" aria-labelledby="year-data-caption">
          <table class="year-data">
            <caption id="year-data-caption">Your campaign by year</caption>
            <thead>
              <tr>
                <th scope="col">Year</th>
                <th scope="col">Campaign</th>
                <th scope="col">Package</th>
                <th scope="col">Spot bonus</th>
                <th scope="col">Healers</th>
                <th scope="col">Survivor stipends</th>
                <th scope="col">Land grants</th>
                <th scope="col">Recruit pool: ${cl.youth.name} / ${cl.veterans.name} / ${cl.conscripts.name}</th>
                <th scope="col">Desertions before vesting</th>
                <th scope="col">Desertions after vesting</th>
                <th scope="col">Casualties</th>
                <th scope="col">Force at year end</th>
              </tr>
            </thead>
            <tbody></tbody>
          </table>
        </div>
      </details>
    `;
    const body = panel.querySelector("tbody");
    for (let i = 0; i < s.spendHistory.length; i += 1) {
      const sp = s.spendHistory[i];
      const pool = s.poolHistory[i];
      const vest = s.vestingHistory[i];
      const pkg = benefitPackageById(s.packageHistory[i]);
      const row = el("tr");
      row.appendChild(el("th", { scope: "row" }, String(i + 1)));
      for (const text of [
        PP.INTENSITY_LABELS[s.intensityHistory[i]],
        pkg ? pkg.name : "Unknown package",
        n0(sp.spot), n0(sp.health), n0(sp.survivor), n0(sp.pension),
        `${pct(pool.youth)} / ${pct(pool.veterans)} / ${pct(pool.conscripts)}`,
        n0(vest.preCliff), n0(vest.vested),
        n0(sum(s.casualtyHistory[i])),
        n0(sum(s.headcountHistory[i])),
      ]) {
        row.appendChild(el("td", {}, text));
      }
      body.appendChild(row);
    }
    return panel;
  }

  function el(tag, attrs = {}, text) {
    const e = document.createElement(tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text) e.textContent = text;
    return e;
  }

  Object.assign(PP, { renderDebrief });
})(window.PP = window.PP || {});
