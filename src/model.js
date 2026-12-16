// Economic model. Each function is pure given (state, inputs).
// resolveTurn() is the one entry point the UI calls.

(function (PP) {
  const {
    COHORT_PARAMS, VESTING_TENURE, TURNS,
    RECRUITS_PER_YEAR, MIN_FORCE, initialState, benefitPackageById,
    cohortHeadcount, totalHeadcount,
    rollIntensity, INTENSITY_FACTOR,
  } = PP;

  // Tuned balance coefficients. Keep risk compensation distinct from health.
  const RISK_QUIT_COEF = 1.0;
  const SPOT_COMP_COEF  = 1.0;
  const BETA_PENSION   = 0.025;
  const FAMILY_RETENTION = 0.45;
  const GAMMA_PRECLIFF = 8.0;
  // Mean of COHORT_PARAMS[*].w.pension (0.1 youth, 0.8 veterans, 0.6 conscripts).
  // Dividing by it keeps the cliff's overall size close to the pre-differentiation
  // tuning while still making veterans/conscripts feel the lock-in far more than youth.
  const PENSION_WEIGHT_MEAN = 0.5;
  const BASE_DESERTION = 0.10;
  const HEALTH_SAT     = 2.5;
  const POOL_TEMP      = 1.5;
  const LOOT_COEF      = 1.10;

  // Sample plausible responses to each forecast. Use a separate deterministic
  // stream so neither the player's RNG nor the goals depend on player choices.
  const optionsByRisk = {
    low: ["balanced-compact", "families-first", "long-service", "veteran-compact"],
    med: ["balanced-compact", "ready-force", "veteran-compact"],
    high: ["ready-force", "hazard-pay"],
    siege: ["ready-force", "hazard-pay"],
  };

  function campaignGoals(seed) {
    function simulate(choose) {
      const run = initialState({ seed });
      while (!run.finished) {
        const risk = prerollIntensity(run);
        resolveTurn(run, benefitPackageById(choose(risk)).spend);
      }
      return run;
    }
    const draw = PP.mulberry32(42);
    const attainable = [];
    for (let i = 0; i < 51; i++) {
      const run = simulate(risk => {
        const choices = optionsByRisk[risk];
        return choices[Math.floor(draw() * choices.length)];
      });
      if (totalHeadcount(run) >= MIN_FORCE) attainable.push(Math.round(run.loot));
    }
    if (!attainable.length) throw new Error("No viable campaign benchmark");
    attainable.sort((a, b) => a - b);
    return { loot: attainable[Math.floor(attainable.length / 2)], ...rates(simulate(() => "balanced-compact")) };
  }

  function freshState(options) {
    const state = initialState(options);
    state.goals = campaignGoals(state.seed);
    return state;
  }

  // Count one exposure per soldier per year. Departures precede battle.
  // Compare exactly the percentages shown to students, including ties.
  function rates(state) {
    const percent = (n, d) => Number((100 * n / Math.max(1, d)).toFixed(2));
    return {
      quits: percent(state.totalDesertions, state.exposure),
      losses: percent(state.totalCasualties, state.exposure - state.totalDesertions),
    };
  }

  function evaluateHR(state) {
    const actual = rates(state);
    if (actual.quits === state.goals.quits && actual.losses === state.goals.losses) {
      return { ...actual, rating: "At benchmark" };
    }
    const met = Number(actual.quits <= state.goals.quits) + Number(actual.losses <= state.goals.losses);
    return { ...actual, rating: ["Needs improvement", "Mixed", "Strong"][met] };
  }

  function resolveTurn(state, spend) {
    const intensity = state.intensityHistory[state.turn - 1];
    const intensityF = INTENSITY_FACTOR[intensity];
    const N = totalHeadcount(state);
    state.exposure += N;

    const quitPressure = RISK_QUIT_COEF * intensityF;
    const spotCompensation = SPOT_COMP_COEF * (spend.spot / Math.max(1, N));
    const familySecurity = FAMILY_RETENTION * spend.survivor / Math.max(1, N);
    const { desertions, vestingSplit } = applyDesertions(state, quitPressure, spotCompensation, familySecurity);
    const casualties = applyCasualties(state, spend, intensityF);
    const lootGained = computeLoot(state, intensityF);
    const poolShares = computePoolShares(state, spend);
    const recruits = applyRecruits(state, poolShares);

    const N_after = totalHeadcount(state);
    if (N_after > 0 && spend.pension > 0) {
      const perSoldier = spend.pension / N_after;
      for (const c of state.cohorts) {
        for (const b of c.buckets) {
          if (b.count > 0) b.accrued += perSoldier;
        }
      }
    }

    ageTenure(state);

    state.loot += lootGained;
    state.totalDesertions += sumObj(desertions);
    state.totalCasualties += sumObj(casualties);
    state.spendHistory.push({ ...spend });
    state.desertionHistory.push(desertions);
    state.casualtyHistory.push(casualties);
    state.poolHistory.push(poolShares);
    state.headcountHistory.push(headcountByCohort(state));
    state.vestingHistory.push(vestingSplit);
    state.turn += 1;
    if (state.turn > TURNS) {
      state.finished = true;
      if (state.goals) {
        state.victory = Math.round(state.loot) >= state.goals.loot && totalHeadcount(state) >= MIN_FORCE;
        state.hr = evaluateHR(state);
      }
    }

    return {
      intensity, lootGained, desertions, casualties, recruits, poolShares,
      quitPressure, spotCompensation, vestingSplit, totalForce: totalHeadcount(state),
    };
  }

  function prerollIntensity(state) {
    const intensity = rollIntensity(state.turn, state.rand);
    state.intensityHistory.push(intensity);
    return intensity;
  }

  // Pension vesting contract: every soldier accrues the same per-Talent land
  // grant, but the accrued balance only pulls against desertion before the
  // 5-year (VESTING_TENURE) cliff, weighted by how much that soldier's cohort
  // values the promise (COHORT_PARAMS[*].w.pension) — the same weight that
  // drives their recruiting preference, so youth barely notice an unvested
  // land grant while veterans and conscripts feel it strongly. At and after
  // the cliff the grant has already vested (nothing is forfeited by quitting),
  // so it stops suppressing desertion; the balance keeps accruing for display
  // but no longer changes behavior.
  function applyDesertions(state, quitPressure, spotCompensation, familySecurity) {
    const result = { youth: 0, veterans: 0, conscripts: 0 };
    const vestingSplit = { preCliff: 0, vested: 0 };
    for (const c of state.cohorts) {
      for (const b of c.buckets) {
        if (b.count <= 0) continue;
        const preCliff = b.tenure < VESTING_TENURE;
        const lockIn = preCliff
          ? BETA_PENSION * GAMMA_PRECLIFF * (COHORT_PARAMS[c.key].w.pension / PENSION_WEIGHT_MEAN) * b.accrued
          : 0;
        const weights = COHORT_PARAMS[c.key].w;
        const compensationTerm = weights.spot * spotCompensation + weights.survivor * familySecurity;
        const rate = clamp(
          BASE_DESERTION + quitPressure - compensationTerm - lockIn,
          0.005, 0.85,
        );
        const leavers = Math.round(b.count * rate);
        b.count -= leavers;
        result[c.key] += leavers;
        vestingSplit[preCliff ? "preCliff" : "vested"] += leavers;
      }
    }
    return { desertions: result, vestingSplit };
  }

  function applyCasualties(state, spend, intensityF) {
    const N = totalHeadcount(state);
    const healthPerSoldier = N > 0 ? spend.health / N : 0;
    const healthFactor = Math.min(0.7, healthPerSoldier / HEALTH_SAT);
    const result = { youth: 0, veterans: 0, conscripts: 0 };
    for (const c of state.cohorts) {
      const frailty = COHORT_PARAMS[c.key].frailty;
      const rate = intensityF * (1 - healthFactor) * frailty;
      for (const b of c.buckets) {
        if (b.count <= 0) continue;
        const fallen = Math.round(b.count * rate);
        b.count -= fallen;
        result[c.key] += fallen;
      }
    }
    return result;
  }

  function computeLoot(state, intensityF) {
    let strength = 0;
    for (const c of state.cohorts) {
      const combat = COHORT_PARAMS[c.key].combat;
      for (const b of c.buckets) strength += b.count * combat;
    }
    return strength * intensityF * LOOT_COEF;
  }

  function computePoolShares(state, spend) {
    const N = Math.max(1, totalHeadcount(state));
    const ev = {};
    for (const c of state.cohorts) {
      const w = COHORT_PARAMS[c.key].w;
      ev[c.key] =
        w.spot     * (spend.spot     / N) +
        w.health   * (spend.health   / N) +
        w.survivor * (spend.survivor / N) +
        w.pension  * (spend.pension  / N);
    }
    return softmax(ev, POOL_TEMP);
  }

  function applyRecruits(state, poolShares) {
    const result = {};
    for (const c of state.cohorts) {
      const n = Math.round(RECRUITS_PER_YEAR * poolShares[c.key]);
      const tenure1 = c.buckets[0];
      tenure1.count += n;
      result[c.key] = n;
    }
    return result;
  }

  function ageTenure(state) {
    for (const c of state.cohorts) {
      for (let t = c.buckets.length - 1; t >= 1; t--) {
        const src = c.buckets[t - 1];
        c.buckets[t] = { tenure: t + 1, count: src.count, accrued: src.accrued };
      }
      c.buckets[0] = { tenure: 1, count: 0, accrued: 0 };
    }
  }

  function softmax(obj, temp) {
    const keys = Object.keys(obj);
    const xs = keys.map(k => obj[k] * temp);
    const max = Math.max(...xs);
    const exps = xs.map(x => Math.exp(x - max));
    const sum = exps.reduce((a, b) => a + b, 0);
    const out = {};
    keys.forEach((k, i) => { out[k] = exps[i] / sum; });
    return out;
  }

  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }
  function sumObj(o) { return Object.values(o).reduce((a, b) => a + b, 0); }

  function headcountByCohort(state) {
    const out = {};
    for (const c of state.cohorts) out[c.key] = cohortHeadcount(c);
    return out;
  }

  Object.assign(PP, { freshState, resolveTurn, prerollIntensity, workforceRates: rates });
})(window.PP = window.PP || {});
