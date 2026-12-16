// Campaign-intensity rolls. Intensity rises through the war's three phases.
// Public so the player sees the roll BEFORE allocating, modeling
// compensating-differentials decisions under known risk.

(function (PP) {
  const INTENSITY_BY_PHASE = [
    // Phase I (turns 1-3): mostly low/med
    { low: 0.45, med: 0.40, high: 0.15, siege: 0.00 },
    // Phase II (turns 4-6): mostly med/high
    { low: 0.15, med: 0.45, high: 0.30, siege: 0.10 },
    // Phase III (turns 7-9): mostly high/siege
    { low: 0.05, med: 0.25, high: 0.40, siege: 0.30 },
  ];

  const INTENSITY_FACTOR = {
    low:   0.04,
    med:   0.09,
    high:  0.16,
    siege: 0.26,
  };

  function rollIntensity(turn, rand) {
    const phase = Math.min(2, Math.floor((turn - 1) / 3));
    const w = INTENSITY_BY_PHASE[phase];
    const r = rand();
    let acc = 0;
    for (const k of ["low", "med", "high", "siege"]) {
      acc += w[k];
      if (r < acc) return k;
    }
    return "siege";
  }

  Object.assign(PP, { INTENSITY_FACTOR, rollIntensity });
})(window.PP = window.PP || {});
