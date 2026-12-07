// Venture fund simulator: deal outcomes from a write-off probability plus a
// Pareto tail, repeated over many funds (Monte Carlo). Pure functions, no DOM.
// The model is deliberately simple; see docs/fund-model.md for its assumptions.

import { mulberry32 } from './rng.js';

/** Inverse CDF of the Pareto distribution: P(X > x) = (xMin / x)^alpha. u in (0, 1]. */
export function paretoInverse(u, alpha, xMin) {
  if (!(u > 0 && u <= 1)) throw new RangeError(`u must be in (0, 1], got ${u}`);
  return xMin * Math.pow(u, -1 / alpha);
}

/** Quantile with linear interpolation (R type 7). `sorted` must be ascending. */
export function quantile(sorted, q) {
  if (sorted.length === 0) return NaN;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export const DEFAULTS = Object.freeze({
  fundSize: 100,     // committed capital, in millions
  deals: 25,         // equal-sized initial checks, no follow-ons
  lossRate: 0.5,     // share of deals written off to zero
  alpha: 1.2,        // Pareto tail index for the surviving deals
  xMin: 1,           // smallest multiple of a surviving deal
  feeRate: 0.02,     // yearly management fee on committed capital
  years: 10,         // fund life; fees are paid every year
  carry: 0.2,        // carried interest on the whole-fund profit, no hurdle
  funds: 10000,      // Monte Carlo runs
  seed: 42,
});

function validate(p) {
  const rules = {
    fundSize: [1e-9, Infinity], deals: [1, 10000], lossRate: [0, 1], alpha: [0.1, 1e12],
    xMin: [0, Infinity], feeRate: [0, 1], years: [0, 100], carry: [0, 1], funds: [1, 1e6],
  };
  for (const [k, [min, max]] of Object.entries(rules)) {
    const v = p[k];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) {
      throw new RangeError(`${k} must be between ${min} and ${max}, got ${v}`);
    }
  }
  if (p.feeRate * p.years >= 1) throw new RangeError('fees would use the whole fund');
}

/** One fund. `rand` returns numbers in [0, 1). */
export function simulateFund(params, rand) {
  const p = { ...DEFAULTS, ...params };
  const fees = p.feeRate * p.years * p.fundSize;
  const investable = p.fundSize - fees;
  const check = investable / p.deals;

  let proceeds = 0;
  let best = 0;
  for (let i = 0; i < p.deals; i++) {
    const multiple = rand() < p.lossRate ? 0 : paretoInverse(1 - rand(), p.alpha, p.xMin);
    const value = check * multiple;
    proceeds += value;
    if (value > best) best = value;
  }

  const profit = proceeds - p.fundSize;
  const carry = p.carry * Math.max(profit, 0);
  const netToLPs = proceeds - carry;

  return {
    grossMultiple: investable > 0 ? proceeds / investable : 0, // on invested capital
    netTVPI: netToLPs / p.fundSize, // at end of life everything is distributed, so DPI = TVPI
    bestDealShare: proceeds > 0 ? best / proceeds : 0,
  };
}

/** Many funds with a fixed seed. Returns summary statistics of net TVPI. */
export function simulate(params = {}) {
  const p = { ...DEFAULTS, ...params };
  validate(p);
  const rand = mulberry32(p.seed);

  const tvpi = new Float64Array(p.funds);
  let sumTVPI = 0;
  let sumGross = 0;
  let sumBest = 0;
  let belowOne = 0;
  let aboveThree = 0;

  for (let f = 0; f < p.funds; f++) {
    const r = simulateFund(p, rand);
    tvpi[f] = r.netTVPI;
    sumTVPI += r.netTVPI;
    sumGross += r.grossMultiple;
    sumBest += r.bestDealShare;
    if (r.netTVPI < 1) belowOne++;
    if (r.netTVPI >= 3) aboveThree++;
  }

  const sorted = Array.from(tvpi).sort((a, b) => a - b);
  return {
    params: p,
    tvpi: sorted,
    meanTVPI: sumTVPI / p.funds,
    medianTVPI: quantile(sorted, 0.5),
    p10TVPI: quantile(sorted, 0.1),
    p90TVPI: quantile(sorted, 0.9),
    meanGrossMultiple: sumGross / p.funds,
    meanBestDealShare: sumBest / p.funds,
    shareBelowOne: belowOne / p.funds,
    shareAboveThree: aboveThree / p.funds,
  };
}
