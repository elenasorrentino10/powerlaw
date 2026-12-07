import { test } from 'node:test';
import assert from 'node:assert/strict';
import { waterfall, conversionPoint } from '../js/core/waterfall.js';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

// README example, checked by hand: €10M invested for 40%, exit at €20M.
test('README example: 1x non-participating', () => {
  const r = waterfall({ exitValue: 20, invested: 10, ownership: 0.4, multiple: 1, participating: false });
  near(r.investor, 10); // preference 10 beats converting (0.4 * 20 = 8)
  near(r.common, 10);
  assert.equal(r.converted, false);
});

test('README example: 1x participating', () => {
  const r = waterfall({ exitValue: 20, invested: 10, ownership: 0.4, multiple: 1, participating: true });
  near(r.investor, 14); // 10 + 0.4 * (20 - 10)
  near(r.common, 6);
});

test('README example: 2x participating', () => {
  const r = waterfall({ exitValue: 20, invested: 10, ownership: 0.4, multiple: 2, participating: true });
  near(r.investor, 20); // the 2x preference takes the whole exit
  near(r.common, 0);
});

test('large exit: non-participating investor converts', () => {
  const r = waterfall({ exitValue: 50, invested: 10, ownership: 0.4 });
  assert.equal(r.converted, true);
  near(r.investor, 20);
  near(r.common, 30);
});

test('exit below the preference: investor takes everything', () => {
  for (const participating of [true, false]) {
    const r = waterfall({ exitValue: 5, invested: 10, ownership: 0.4, participating });
    near(r.investor, 5);
    near(r.common, 0);
  }
});

test('zero exit pays nobody', () => {
  const r = waterfall({ exitValue: 0, invested: 10, ownership: 0.4, participating: true });
  near(r.investor, 0);
  near(r.common, 0);
});

test('at the conversion point the investor is indifferent', () => {
  const point = conversionPoint({ invested: 10, ownership: 0.4, multiple: 1 });
  near(point, 25);
  const r = waterfall({ exitValue: point, invested: 10, ownership: 0.4 });
  near(r.investor, 10);
});

test('invariants over a grid of terms', () => {
  for (const exitValue of [0, 1, 7.5, 10, 19, 20, 33, 100, 1000]) {
    for (const ownership of [0, 0.1, 0.4, 0.75, 1]) {
      for (const multiple of [0, 1, 1.5, 2, 3]) {
        const base = { exitValue, invested: 10, ownership, multiple };
        const np = waterfall({ ...base, participating: false });
        const pa = waterfall({ ...base, participating: true });
        for (const r of [np, pa]) {
          near(r.investor + r.common, exitValue); // money is conserved
          assert.ok(r.common >= -1e-9 && r.investor >= -1e-9);
        }
        assert.ok(pa.investor >= np.investor - 1e-9, 'participation never pays the investor less');
      }
    }
  }
});

test('rejects invalid inputs', () => {
  assert.throws(() => waterfall({ exitValue: -1, invested: 10, ownership: 0.4 }), RangeError);
  assert.throws(() => waterfall({ exitValue: 10, invested: 10, ownership: 1.2 }), RangeError);
  assert.throws(() => waterfall({ exitValue: NaN, invested: 10, ownership: 0.4 }), RangeError);
});
