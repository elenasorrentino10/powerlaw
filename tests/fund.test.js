import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paretoInverse, quantile, simulateFund, simulate } from '../js/core/fund.js';
import { mulberry32 } from '../js/core/rng.js';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('rng is repeatable and stays in [0, 1)', () => {
  const a = mulberry32(7);
  const b = mulberry32(7);
  for (let i = 0; i < 1000; i++) {
    const x = a();
    assert.equal(x, b());
    assert.ok(x >= 0 && x < 1);
  }
});

test('pareto inverse CDF, checked by hand', () => {
  near(paretoInverse(1, 2, 3), 3);       // u = 1 gives the minimum
  near(paretoInverse(0.25, 2, 1), 2);    // 0.25^(-1/2) = 2
  near(paretoInverse(0.5, 1, 1), 2);     // 0.5^(-1) = 2
  assert.throws(() => paretoInverse(0, 2, 1), RangeError);
});

test('quantile with linear interpolation', () => {
  const xs = [1, 2, 3, 4, 5];
  near(quantile(xs, 0), 1);
  near(quantile(xs, 0.5), 3);
  near(quantile(xs, 1), 5);
  near(quantile([0, 10], 0.25), 2.5);
});

test('no randomness: every deal returns exactly xMin', () => {
  // Fund 100, fees 2% x 10 years = 20, so 80 invested. 80 x 2 = 160 back.
  // Profit 60, carry 20% = 12, LPs get 148, net TVPI 1.48.
  const r = simulateFund(
    { fundSize: 100, deals: 10, lossRate: 0, alpha: 1e12, xMin: 2, feeRate: 0.02, years: 10, carry: 0.2 },
    mulberry32(1),
  );
  near(r.grossMultiple, 2, 1e-6);
  near(r.netTVPI, 1.48, 1e-6);
  near(r.bestDealShare, 0.1, 1e-6);
});

test('a loss-making fund pays no carry', () => {
  // 80 invested at 1x returns 80; LPs get 80 of 100: net TVPI 0.8.
  const r = simulateFund(
    { fundSize: 100, deals: 4, lossRate: 0, alpha: 1e12, xMin: 1, feeRate: 0.02, years: 10, carry: 0.2 },
    mulberry32(1),
  );
  near(r.netTVPI, 0.8, 1e-6);
});

test('every deal written off: nothing comes back', () => {
  const s = simulate({ lossRate: 1, funds: 50 });
  near(s.meanTVPI, 0);
  near(s.meanBestDealShare, 0);
  near(s.shareBelowOne, 1);
});

test('same seed, same results; different seed, different results', () => {
  const a = simulate({ funds: 500, seed: 3 });
  const b = simulate({ funds: 500, seed: 3 });
  const c = simulate({ funds: 500, seed: 4 });
  assert.equal(a.meanTVPI, b.meanTVPI);
  assert.notEqual(a.meanTVPI, c.meanTVPI);
});

test('sample median of Pareto draws matches the theory', () => {
  // Median of Pareto(alpha, xMin) is xMin * 2^(1/alpha).
  const rand = mulberry32(11);
  const xs = Array.from({ length: 20000 }, () => paretoInverse(1 - rand(), 1.5, 1)).sort((a, b) => a - b);
  near(quantile(xs, 0.5), Math.pow(2, 1 / 1.5), 0.03);
});

test('heavy tail: the mean fund beats the median fund', () => {
  const s = simulate({ funds: 4000 });
  assert.ok(s.meanTVPI > s.medianTVPI);
  assert.ok(s.p10TVPI <= s.medianTVPI && s.medianTVPI <= s.p90TVPI);
});

test('rejects impossible parameters', () => {
  assert.throws(() => simulate({ lossRate: 1.5 }), RangeError);
  assert.throws(() => simulate({ feeRate: 0.1, years: 10 }), RangeError);
});
