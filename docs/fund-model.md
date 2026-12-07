# Fund simulator: model and assumptions

The simulator is a teaching model. It shows why venture returns are dominated by a few outcomes. It is not a forecast for any real fund.

## Deal outcomes

Each deal is written off (multiple 0) with probability `lossRate`. Otherwise its multiple is drawn from a Pareto distribution:

```text
P(X > x) = (x_min / x)^α,   x ≥ x_min
```

Sampling uses the inverse CDF: `x = x_min · u^(-1/α)` with `u` uniform on (0, 1].

For `α ≤ 1` the theoretical mean is infinite, so sample averages never settle. That is why the tool reports the median, the 10th and 90th percentiles and the share of return from the best deal, not just the mean.

## Fund mechanics

- Committed capital: €100M. Fund life: 10 years.
- Management fee: `feeRate` per year on committed capital, paid every year. Fees reduce the capital that can be invested.
- Investable capital is split into `deals` equal checks. There are no follow-on investments and no recycling.
- Carry: `carry` × (proceeds − committed capital), only if positive. Whole-fund (European) waterfall, no hurdle, no catch-up.
- Net TVPI = (proceeds − carry) / committed capital. The model looks at the end of the fund's life, when everything has been distributed, so DPI equals TVPI. There is no timing, so no IRR.
- Gross multiple = proceeds / invested capital.

## Random numbers

A seeded generator (mulberry32) makes every run repeatable: the same inputs and seed give the same numbers. It is fine for teaching and not for cryptography.

## What the model leaves out

Partial losses (a surviving deal never returns less than `x_min`), fee step-downs after the investment period, timing of cash flows and IRR, follow-ons and reserves, recycling, hurdles and GP catch-up, fund expenses, correlation between deals (all deals are independent), and selection skill. Default parameters are illustrative assumptions, not estimates from data.

## Tests

`tests/fund.test.js` checks hand-computed cases (for example a fund where every deal returns exactly 2x: net TVPI 1.48), the inverse CDF, quantiles, repeatability with a fixed seed and the theoretical Pareto median.
