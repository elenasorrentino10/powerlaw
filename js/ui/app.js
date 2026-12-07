// Interface only: reads the controls, calls the pure functions in js/core, renders.
import { waterfall, conversionPoint } from '../core/waterfall.js';
import { simulate, quantile } from '../core/fund.js';

const $ = (id) => document.getElementById(id);
const eur = (m) => `€${m.toLocaleString('en-GB', { maximumFractionDigits: 2 })}M`;
const pct = (x) => `${(x * 100).toLocaleString('en-GB', { maximumFractionDigits: 1 })}%`;
const x2 = (x) => `${x.toFixed(2)}x`;

// ---------- Tabs (keyboard: left/right arrows) ----------
const tabs = [...document.querySelectorAll('[role="tab"]')];
function selectTab(tab) {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    $(t.getAttribute('aria-controls')).hidden = !on;
  }
  tab.focus();
  if (tab.id === 'tab-fund' && !fundRan) runFund();
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => selectTab(t));
  t.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') selectTab(tabs[(i + 1) % tabs.length]);
    if (e.key === 'ArrowLeft') selectTab(tabs[(i - 1 + tabs.length) % tabs.length]);
  });
});

// ---------- Waterfall ----------
function readWaterfall() {
  return {
    exitValue: Number($('wf-exit').value),
    invested: Math.max(0, Number($('wf-invested').value) || 0),
    ownership: Math.min(100, Math.max(0, Number($('wf-own').value) || 0)) / 100,
    multiple: Number($('wf-mult').value),
    participating: $('wf-part').checked,
  };
}

function renderWaterfall() {
  const p = readWaterfall();
  $('wf-exit-out').value = p.exitValue;
  const r = waterfall(p);
  const total = p.exitValue || 1;
  $('wf-bar').querySelector('.inv').style.width = `${(r.investor / total) * 100}%`;
  $('wf-bar').querySelector('.com').style.width = `${(r.common / total) * 100}%`;
  $('wf-inv').textContent = `${eur(r.investor)} (${pct(r.investor / total)})`;
  $('wf-com').textContent = `${eur(r.common)} (${pct(r.common / total)})`;

  let note;
  if (p.participating) {
    note = `The investor takes ${eur(Math.min(r.preference, p.exitValue))} of preference first, then ${pct(p.ownership)} of what is left.`;
  } else {
    const cp = conversionPoint(p);
    note = r.converted
      ? `The investor converts to common: ${pct(p.ownership)} of the exit is worth more than the ${eur(r.preference)} preference.`
      : `The investor takes the ${eur(r.preference)} preference. Converting would pay more only above an exit of ${Number.isFinite(cp) ? eur(cp) : 'any value'}.`;
  }
  $('wf-note').textContent = note;

  const rows = [
    ['1x non-participating', 1, false],
    ['1x participating', 1, true],
    ['2x participating', 2, true],
  ];
  $('wf-compare').innerHTML = '';
  for (const [label, multiple, participating] of rows) {
    const c = waterfall({ ...p, multiple, participating });
    const tr = document.createElement('tr');
    for (const text of [label, eur(c.investor), eur(c.common)]) {
      const td = document.createElement('td');
      td.textContent = text;
      tr.append(td);
    }
    $('wf-compare').append(tr);
  }
}
for (const id of ['wf-exit', 'wf-invested', 'wf-own', 'wf-mult', 'wf-part']) {
  $(id).addEventListener('input', renderWaterfall);
}
renderWaterfall();

// ---------- Fund simulator ----------
let fundRan = false;

function readFund() {
  return {
    deals: Math.round(Number($('fd-deals').value)),
    lossRate: Number($('fd-loss').value) / 100,
    alpha: Number($('fd-alpha').value),
    xMin: Number($('fd-xmin').value),
    feeRate: Number($('fd-fee').value) / 100,
    carry: Number($('fd-carry').value) / 100,
    funds: Math.round(Number($('fd-funds').value)),
    seed: Math.round(Number($('fd-seed').value)),
  };
}

function stat(label, value) {
  const div = document.createElement('div');
  const dt = document.createElement('dt');
  const dd = document.createElement('dd');
  dt.textContent = label;
  dd.textContent = value;
  div.append(dt, dd);
  return div;
}

function renderHistogram(sorted, mean, median) {
  const el = $('fd-hist');
  el.innerHTML = '';
  const max = Math.max(quantile(sorted, 0.98), 1e-9); // clip the far tail so the body is visible
  const bins = 40;
  const counts = new Array(bins).fill(0);
  for (const v of sorted) counts[Math.min(bins - 1, Math.floor((v / max) * bins))]++;
  const top = Math.max(...counts);
  for (const c of counts) {
    const b = document.createElement('span');
    b.className = 'b';
    b.style.height = `${(c / top) * 100}%`;
    el.append(b);
  }
  for (const [cls, v] of [['median', median], ['mean', mean]]) {
    // A heavy tail can push the mean past the clipped axis: pin the line to the
    // right edge and say so, instead of hiding it.
    const line = document.createElement('span');
    line.className = `line ${cls}`;
    line.style.left = `${Math.min(v / max, 1) * 100}%`;
    if (v > max) {
      line.classList.add('off');
      const tag = document.createElement('span');
      tag.className = 'tag';
      tag.textContent = `${cls} ${x2(v)}, off the chart →`;
      line.append(tag);
    }
    el.append(line);
  }
  const axis = document.createElement('div');
  axis.className = 'hist-axis';
  axis.innerHTML = `<span>0x</span><span>${x2(max / 2)}</span><span>${x2(max)}+ (last bar includes the top 2%)</span>`;
  el.after(axis);
  document.querySelectorAll('.hist-axis').forEach((a, i, all) => { if (i < all.length - 1) a.remove(); });
}

function runFund() {
  $('fd-error').textContent = '';
  let s;
  try {
    s = simulate(readFund());
  } catch (err) {
    $('fd-error').textContent = `Check the inputs: ${err.message}`;
    return;
  }
  fundRan = true;
  const stats = $('fd-stats');
  stats.innerHTML = '';
  stats.append(
    stat('Mean net TVPI', x2(s.meanTVPI)),
    stat('Median net TVPI', x2(s.medianTVPI)),
    stat('10th–90th percentile', `${x2(s.p10TVPI)} – ${x2(s.p90TVPI)}`),
    stat('Funds that lose money', pct(s.shareBelowOne)),
    stat('Funds at 3x or more', pct(s.shareAboveThree)),
    stat('Return from the best deal', pct(s.meanBestDealShare)),
  );
  renderHistogram(s.tvpi, s.meanTVPI, s.medianTVPI);
  const p = s.params;
  $('fd-assume').textContent =
    `Assumptions: €${p.fundSize}M fund, ${p.years}-year life, fees ${pct(p.feeRate)} a year on committed capital, ` +
    `${p.deals} equal checks, no follow-ons, ${pct(p.carry)} carry on whole-fund profit with no hurdle, ` +
    `${p.funds.toLocaleString('en-GB')} funds, seed ${p.seed}. At the end of the fund's life everything is distributed, so TVPI equals DPI.`;
}
$('fd-form').addEventListener('submit', (e) => { e.preventDefault(); runFund(); });

// Deep link: index.html#fund opens the simulator.
if (location.hash === '#fund') selectTab($('tab-fund'));
