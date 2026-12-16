// Turn screen — the main play surface. Top: phase + intensity warning.
// Middle: benefit-package chooser. Bottom: 3 cohort dashboards.
// "End Turn" resolves and routes to recruit.

(function (PP) {
  const {
    ANNUAL_BUDGET, COHORT_KEYS, cohortHeadcount, totalHeadcount,
    resolveTurn,
    COHORT_LABELS, LEVER_LABELS, TREASURY_LABEL, PHASE_LABELS, INTENSITY_LABELS,
    BENEFIT_PACKAGES, benefitTier, activeBenefitPackage, recordPackageChoice,
  } = PP;

  function renderTurn(root, ctx) {
    const s = ctx.state;
    const labels = COHORT_LABELS[s.mode];
    const levers = LEVER_LABELS[s.mode];
    const intensity = s.intensityHistory[s.turn - 1];
    const rates = PP.workforceRates(s);

    const wrap = el("div");

    const head = el("div", { class: "panel" });
    const seer = s.mode === "odysseus" ? "Calchas" : "Cassandra";
    head.innerHTML = `
      <h2>${PHASE_LABELS[s.turn - 1]} — Year ${s.turn}</h2>
      <p class="lede" style="font-size:14px;margin-bottom:6px;">
        ${seer} foresees this year's campaign will be
        <span class="intensity ${intensity}">${INTENSITY_LABELS[intensity]}</span>.
        Allocate ${ANNUAL_BUDGET} Talents from ${TREASURY_LABEL[s.mode]}.
      </p>
      <p class="event-line">${intensityFlavor(intensity, s.mode)}</p>
      <div class="grid-2" style="margin-top:10px;">
        <div class="metric"><div class="v">${Math.round(s.loot)}</div><div class="l">Loot · target ${s.goals.loot}</div></div>
        <div class="metric"><div class="v">${totalHeadcount(s)}</div><div class="l">Force · minimum ${PP.MIN_FORCE}</div></div>
      </div>
      <p><strong>HR goals for the full campaign</strong> · Desertions at or below
        ${s.goals.quits.toFixed(2)}% · Casualties at or below ${s.goals.losses.toFixed(2)}% per year.</p>
      ${s.turn > 1 ? `<p class="event-line">So far · Desertions ${rates.quits.toFixed(2)}%
        · Casualties ${rates.losses.toFixed(2)}%. Rates may rise as fighting intensifies.</p>` : ""}
    `;
    wrap.appendChild(head);

    const leversPanel = el("div", { class: "panel" });
    leversPanel.innerHTML = `
      <h2>Benefit Menu — Year ${s.turn}</h2>
      <p class="event-line">Choose one complete 1,000-Talent benefit package. You can change plans as the campaign changes.</p>
    `;
    const choices = el("fieldset", { class: "package-choices" });
    choices.innerHTML = `<legend>Choose this year's benefit package</legend>`;
    let selectedPackage = activeBenefitPackage(s);
    for (const pkg of BENEFIT_PACKAGES) {
      const choice = el("label", { class: "package-choice" });
      const rows = ["spot", "health", "survivor", "pension"].map(key => {
        const amount = pkg.spend[key];
        return `<span><strong>${shortLeverName(key, s.mode)}</strong><em class="tier tier-${benefitTier(amount).toLowerCase()}">${benefitTier(amount)}</em> ${amount} Talents</span>`;
      }).join("");
      choice.innerHTML = `
        <input type="radio" name="benefit-package" value="${pkg.id}"
               ${pkg.id === selectedPackage.id ? "checked" : ""} />
        <span class="package-choice__body">
          <span class="package-choice__name">${pkg.name}</span>
          <span class="package-choice__description">${pkg.description}</span>
          <span class="package-choice__allocations">${rows}</span>
        </span>
      `;
      const input = choice.querySelector("input");
      input.addEventListener("change", () => {
        selectedPackage = pkg;
        selectionStatus.textContent = `${pkg.name} selected: all ${ANNUAL_BUDGET} Talents are committed.`;
        endBtn.disabled = false;
      });
      choices.appendChild(choice);
    }
    leversPanel.appendChild(choices);
    const selectionStatus = el("p", { class: "package-selection", "aria-live": "polite" },
      `${selectedPackage.name} selected: all ${ANNUAL_BUDGET} Talents are committed.`);
    leversPanel.appendChild(selectionStatus);
    wrap.appendChild(leversPanel);

    const cohortPanel = el("div", { class: "panel" });
    cohortPanel.innerHTML = `<h2>Your Force</h2>`;
    const cgrid = el("div", { class: "grid-3" });
    for (const key of COHORT_KEYS) {
      const cohort = s.cohorts.find(c => c.key === key);
      const head = cohortHeadcount(cohort);
      const avgAccrued = head > 0
        ? cohort.buckets.reduce((a, b) => a + b.count * b.accrued, 0) / head
        : 0;
      const tenureMix = bucketSummary(cohort);
      const card = el("div", { class: "cohort" });
      card.innerHTML = `
        <div class="cohort-name">${labels[key].name}</div>
        <div class="cohort-blurb">${labels[key].blurb}</div>
        <div class="cohort-stat"><span>Headcount</span><strong>${head}</strong></div>
        <div class="cohort-bar"><span style="width:${pct(head, 400)}%"></span></div>
        <div class="cohort-stat"><span>Avg accrued pension</span><strong>${avgAccrued.toFixed(1)} T</strong></div>
        <div class="cohort-bar pension"><span style="width:${pct(avgAccrued, 30)}%"></span></div>
        <div class="cohort-stat" style="font-size:11px;color:var(--muted);"><span>Tenure mix</span><span>${tenureMix}</span></div>
      `;
      cgrid.appendChild(card);
    }
    cohortPanel.appendChild(cgrid);
    wrap.appendChild(cohortPanel);

    const actions = el("div", { class: "row-actions" });
    // Budget over/under is a status message — announce changes politely (WCAG 4.1.3).
    const endBtn = el("button");
    endBtn.textContent = "End Turn ▶";
    endBtn.disabled = !selectedPackage;
    actions.appendChild(endBtn);
    wrap.appendChild(actions);

    root.appendChild(wrap);

    endBtn.addEventListener("click", () => {
      recordPackageChoice(s, selectedPackage.id);
      const summary = resolveTurn(s, selectedPackage.spend);
      ctx.lastTurnSummary = { ...summary, year: s.turn - 1 };
      if (s.finished) {
        ctx.goto("debrief");
      } else {
        ctx.goto("recruit");
      }
    });

  }

  function intensityFlavor(intensity, mode) {
    const ody = {
      low:   "A quiet year of patrols and chariot drill. The Trojans stay behind their walls.",
      med:   "Skirmishing along the river. Patroclus is restless.",
      high:  "Open battle on the plain. Achilles has stopped sulking, mostly.",
      siege: "An assault on the walls. The gods themselves are taking sides.",
    };
    const hec = {
      low:   "The Achaeans skulk by their ships. Trade caravans still reach the gates.",
      med:   "Achaean raiding parties strike the outlying farms. Sorties are called.",
      high:  "Pitched battle in front of the Scaean Gate. Hector leads from the front.",
      siege: "The Achaeans have brought engines. Every priest in Ilium is busy.",
    };
    return (mode === "odysseus" ? ody : hec)[intensity];
  }

  function shortLeverName(key, mode) {
    const labels = LEVER_LABELS[mode][key];
    return labels.split(" (")[0];
  }

  function bucketSummary(cohort) {
    const parts = [];
    let plus = 0;
    for (const b of cohort.buckets) {
      if (b.count <= 0) continue;
      if (b.tenure < 5) parts.push(`T${b.tenure}:${b.count}`);
      else plus += b.count;
    }
    if (plus > 0) parts.push(`T5+:${plus}`);
    return parts.join("  ") || "—";
  }

  function pct(v, max) {
    return Math.max(0, Math.min(100, (v / max) * 100)).toFixed(0);
  }

  function el(tag, attrs = {}) {
    const e = document.createElement(tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  Object.assign(PP, { renderTurn });
})(window.PP = window.PP || {});
