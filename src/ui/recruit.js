// Recruit screen — shown between turns. Reports last year's resolution
// (intensity, casualties, desertions, loot) and visualizes the labor-pool
// shift driven by the player's benefit menu (self-selection).

(function (PP) {
  const {
    COHORT_KEYS,
    prerollIntensity,
    COHORT_LABELS, INTENSITY_LABELS,
  } = PP;

  function renderRecruit(root, ctx) {
    const s = ctx.state;
    const summary = ctx.lastTurnSummary;
    const labels = COHORT_LABELS[s.mode];

    const wrap = el("div");

    const header = el("div", { class: "panel" });
    const recruitCount = sum(summary.recruits);
    header.innerHTML = `
      <h2>End of Year ${summary.year} — The Reckoning</h2>
      <p class="lede" style="font-size:14px;">
        A <span class="intensity ${summary.intensity}">${INTENSITY_LABELS[summary.intensity]}</span>
        year. <strong>${sum(summary.casualties)}</strong> fell in battle.
        <strong>${sum(summary.desertions)}</strong> walked away from the camp.
        <strong>${recruitCount}</strong> new recruits answered the call.
        The treasury counted <strong>${Math.round(summary.lootGained)}</strong> Talents in plunder
        (running total: <strong>${Math.round(s.loot)} of ${s.goals.loot}</strong>).
      </p>
      <p class="event-line">Risk raised quit pressure by ${Math.round(100 * summary.quitPressure)} percentage points.
        Bonuses, family stipends and unvested pensions offset it differently for each group.
        Medical care reduced the risk of casualties.</p>
    `;
    wrap.appendChild(header);

    const breakdown = el("div", { class: "panel" });
    breakdown.innerHTML = `<h2>What happened to your people</h2>`;
    const cgrid = el("div", { class: "grid-3" });
    for (const key of COHORT_KEYS) {
      const card = el("div", { class: "cohort" });
      card.innerHTML = `
        <div class="cohort-name">${labels[key].name}</div>
        <div class="cohort-stat"><span>Casualties</span><strong style="color:var(--bad);">${summary.casualties[key]}</strong></div>
        <div class="cohort-stat"><span>Desertions</span><strong style="color:var(--accent);">${summary.desertions[key]}</strong></div>
        <div class="cohort-stat"><span>New recruits</span><strong style="color:var(--good);">+${summary.recruits[key]}</strong></div>
      `;
      cgrid.appendChild(card);
    }
    breakdown.appendChild(cgrid);
    wrap.appendChild(breakdown);

    const pool = el("div", { class: "panel" });
    pool.innerHTML = `
      <h2>Who's lining up to enlist</h2>
      <p class="lede" style="font-size:13px;">
        Word of your benefit menu has spread. The composition of next year's
        recruit pool depends on what the menu offered <em>this</em> year.
      </p>
    `;
    const bars = el("div", { class: "pool-bars" });
    for (const key of COHORT_KEYS) {
      const share = summary.poolShares[key];
      const bar = el("div", { class: `pool-bar ${key}` });
      bar.style.flex = String(Math.max(0.05, share));
      bar.textContent = `${labels[key].name}: ${(share * 100).toFixed(0)}%`;
      bars.appendChild(bar);
    }
    pool.appendChild(bars);
    pool.appendChild(historyBars(s, labels));
    wrap.appendChild(pool);

    const actions = el("div", { class: "row-actions" });
    const next = el("button");
    next.textContent = `Begin Year ${s.turn} ▶`;
    actions.appendChild(el("span"));
    actions.appendChild(next);
    wrap.appendChild(actions);

    root.appendChild(wrap);

    next.addEventListener("click", () => {
      if (!s.finished) {
        prerollIntensity(s);
      }
      ctx.goto(s.finished ? "debrief" : "turn");
    });
  }

  function historyBars(s, labels) {
    const wrap = el("div", { style: "margin-top:12px;" });
    wrap.innerHTML = `<h3 style="margin-top:8px;">Pool composition over time</h3>`;
    for (let i = 0; i < s.poolHistory.length; i++) {
      const row = el("div", { class: "pool-bars", style: "margin:4px 0;" });
      const tag = el("div", { style: "width:60px;font-size:11px;color:var(--muted);" });
      tag.textContent = `Year ${i + 1}`;
      row.appendChild(tag);
      for (const key of COHORT_KEYS) {
        const share = s.poolHistory[i][key];
        const bar = el("div", { class: `pool-bar ${key}` });
        bar.style.flex = String(Math.max(0.05, share));
        bar.style.height = "16px";
        bar.style.fontSize = "10px";
        bar.textContent = `${(share * 100).toFixed(0)}%`;
        row.appendChild(bar);
      }
      wrap.appendChild(row);
    }
    return wrap;
  }

  function sum(o) { return Object.values(o).reduce((a, b) => a + b, 0); }

  function el(tag, attrs = {}) {
    const e = document.createElement(tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  Object.assign(PP, { renderRecruit });
})(window.PP = window.PP || {});
