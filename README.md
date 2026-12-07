# powerlaw

**Who gets paid when a startup exits? Why does the average venture fund look nothing like the typical one? Change the terms and watch the money move. It runs in your browser, with no framework, no server and no runtime dependencies.**

[![CI](https://github.com/elenasorrentino10/powerlaw/actions/workflows/ci.yml/badge.svg)](https://github.com/elenasorrentino10/powerlaw/actions/workflows/ci.yml)
![Version](https://img.shields.io/badge/version-v0.1-blue)
![Runtime dependencies](https://img.shields.io/badge/runtime%20dependencies-0-blue)
![License](https://img.shields.io/badge/license-MIT-green)

**[Open the tools](https://elenasorrentino10.github.io/powerlaw/)**

> **For education only.** This is not financial, legal or tax advice. All companies and numbers are invented.

> **Status: v0.1.** Complete and tested for this version: two tools, the waterfall and the fund simulator. The rest of the roadmap is listed under [Next](#next) and is not built yet.

Free tools for founders first; later, a base for workshops with incubators and universities.

## The tools in v0.1

| Tool | Question it answers | Concepts |
|---|---|---|
| **Waterfall** | Who gets what at exit? | Liquidation preference (1x to 3x), participating or not, conversion to common |
| **Fund simulator** | Why does one deal make the fund? | Pareto returns, Monte Carlo with a fixed seed, median vs mean, net TVPI, fees and carry |

### Waterfall

![Waterfall tool: €20M exit, €10M invested for 40%, 1x non-participating](docs/img/waterfall.png)

The example from the screenshot, with €10M invested for 40% and an exit at €20M. These numbers are computed by the tool and checked by hand in [`tests/waterfall.test.js`](tests/waterfall.test.js):

| Terms | Investor | Founders and team |
|---|---:|---:|
| 1x non-participating | €10M | €10M |
| 1x participating | €14M | €6M |
| 2x participating | €20M | €0M |

The same exit can look like a success to one side of the table and a loss to the other. That is the point of the tool.

### Fund simulator

![Fund simulator: histogram of net TVPI over 10,000 simulated funds](docs/img/fund-simulator.png)

Each deal is written off with some probability; otherwise its multiple is drawn from a Pareto distribution with tail index `α`:

```text
P(X > x) = (x_min / x)^α
```

With the default assumptions (25 deals, half written off, `α = 1.2`, 2% fees, 20% carry, seed 42), the mean fund returns 2.43x net while the median fund returns 1.20x, and about a third of all returns come from the single best deal. These are outputs of an invented model, not market data. For `α ≤ 1` the theoretical mean is infinite, which is why the tool shows the median and percentiles next to the mean. Assumptions are in [`docs/fund-model.md`](docs/fund-model.md).

## Limits of v0.1

- **Waterfall:** one class of preferred shares and one class of common. No multiple rounds with seniority, no cap on participation, no option pool, no convertibles.
- **Fund simulator:** a deal is either written off or returns at least `x_min` (1x by default): there are no partial losses such as 0.3x, which makes the bottom of the distribution look better than reality. No timing of cash flows (so no IRR), no follow-ons or reserves, no hurdle or GP catch-up, deals are independent. TVPI is measured at the end of the fund's life, when everything is distributed, so DPI equals TVPI.
- Fees are 2% a year for the whole 10-year life, with no step-down after the investment period: a heavy case.
- Parameters are teaching assumptions, not estimates from data. The legal side (how these terms are written in Italy) is not covered yet.

## Why you can trust the numbers

- All financial logic lives in pure functions in [`js/core/`](js/core/), with no DOM.
- Hand-computed cases: the README example, an exit below the preference, the exact conversion point, a fund where every deal returns 2x (net TVPI 1.48).
- Invariants checked over a grid of terms: payouts always sum to the exit value, and participation never pays the investor less.
- The Pareto sampler matches the theoretical median, and the same seed always gives the same results.
- CI runs the tests on every push, and the Pages deploy runs them again before publishing.

## Quickstart

```bash
git clone https://github.com/elenasorrentino10/powerlaw && cd powerlaw
python -m http.server 8000      # open http://localhost:8000
node --test "tests/*.test.js"   # Node 22 or later, no install step
```

```text
index.html     two tools, one page
css/           design tokens, light and dark
js/core/       waterfall.js, fund.js, rng.js: pure functions, fully tested
js/ui/         reads controls, renders results
tests/         node:test, hand-checked cases and invariants
docs/          model assumptions and screenshots
```

Plain HTML, CSS and ES modules: the page works from any static host, and the tests run on Node's built-in test runner.

Accessibility, checked by hand for v0.1: every control has a label; the tabs work with the keyboard (Tab to reach them, left and right arrows to switch); text colours were measured against WCAG AA (at least 4.5:1, most above 7:1) in light and dark mode, and input outlines and chart colours reach at least 3:1. There has been no full audit and no test with a screen reader yet.

## Next

- **Cap table:** rounds, pre and post-money, dilution, option pool, convertibles
- **Waterfall:** several rounds with seniority, participation caps
- **Fund simulator:** Web Worker for 100,000+ runs, cash-flow timing and IRR, follow-ons
- **LBO:** debt, IRR, MOIC, value creation bridge
- **Negotiation lab:** Shapley value for founder splits, Nash bargaining for term sheets
- **Business model lab:** unit economics, LTV, CAC, payback, runway
- **Legal notes for Italy:** S.r.l. and S.p.A., special rights on quotas (art. 2468 of the Civil Code), innovative startups (Decree-Law 179/2012), a term sheet read clause by clause. To be reviewed by a qualified person before publishing.

## License

[MIT](LICENSE).
