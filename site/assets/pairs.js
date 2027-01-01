import { METRIC_UNITS, TRACKS, compare, count as counted, display, percent, signed } from './metrics.js';

const BASE = new URL('../', import.meta.url);
const [{ rows }, { metrics }] = await Promise.all(['observations.json', 'metrics.json'].map(async (f) => (await fetch(new URL(`data/${f}`, BASE))).json()));
const names = new Map(metrics.map((m) => [m.id, m.name]));
const host = document.getElementById('pairs');
const make = (tag, text, attributes = {}) => Object.assign(document.createElement(tag), { textContent: text, ...attributes });
const cells = (values, tag = 'td') => values.map((v, i) => make(tag, v, i > 4 && tag === 'td' ? { className: 'num' } : {}));
const difference = (c, unit) => (unit === 'ms' ? `${signed(c.delta / 1000)} s` : signed(c.delta, 0));

const filters = document.createElement('div');
filters.className = 'filters';
const state = { campaign: 'all', track: 'all' };
for (const [key, label] of [['campaign', 'Campaign'], ['track', 'Comparison']]) {
  const input = document.createElement('select');
  for (const value of ['all', ...new Set(rows.map((r) => r[key]))]) input.append(make('option', value === 'all' ? 'All' : value, { value }));
  input.addEventListener('change', () => { state[key] = input.value; draw(); });
  const field = make('label', label);
  field.append(input);
  filters.append(field);
}
const count = make('p', '', { className: 'small' });
count.setAttribute('role', 'status');
const table = make('table', '', { className: 'pairs' });
const wrap = make('div', '', { className: 'table', tabIndex: 0 });
wrap.append(table);
host.replaceChildren(filters, count, wrap);

function toggle(line, row) {
  if (line.nextElementSibling?.classList.contains('detail')) { line.nextElementSibling.remove(); line.classList.remove('open'); return; }
  line.classList.add('open');
  const inner = document.createElement('table');
  const head = document.createElement('tr');
  head.append(...['Metric', 'IAE', row.comparator, 'Difference', 'Difference (%)'].map((v) => make('th', v, { scope: 'col' })));
  inner.append(head);
  for (const [metric, unit] of Object.entries(METRIC_UNITS)) {
    const value = row.metrics[metric];
    const tr = document.createElement('tr');
    if (value.unavailable) tr.append(make('td', names.get(metric)), make('td', `Unavailable: ${value.unavailable.replaceAll('-', ' ')}`, { colSpan: 4 }));
    else { const c = compare(value.iae, value.baseline); tr.append(...[names.get(metric), display(c.iae, unit), display(c.baseline, unit), difference(c, unit), percent(c.deltaPercent)].map((v) => make('td', v))); }
    inner.append(tr);
  }
  const detail = make('tr', '', { className: 'detail' });
  const cell = make('td', '', { colSpan: 9 });
  cell.append(inner, make('p', `Source: ${row.source}.`, { className: 'small' }));
  detail.append(cell);
  line.after(detail);
}

function draw() {
  const shown = rows.filter((r) => Object.entries(state).every(([k, v]) => v === 'all' || r[k] === v));
  count.textContent = `${shown.length} of ${counted(rows.length, 'pair')}. Time is machine feedback for fixed-p1 and the governance decision for governance.`;
  const head = document.createElement('tr');
  head.append(...cells(['Scenario', 'Campaign', 'Pass', 'Comparison', 'History', 'IAE', 'Baseline', 'Difference', 'Difference (%)'], 'th'));
  const body = document.createElement('tbody');
  for (const row of shown) {
    const { iae, baseline } = row.metrics[TRACKS[row.track].primary];
    const c = compare(iae, baseline);
    const line = make('tr', '', { id: row.id });
    line.dataset.id = row.id;
    line.append(...cells(['', row.campaign, row.pass, `${row.track} / ${row.comparator}`, row.history.replace('-history', ''), display(iae, 'ms'), display(baseline, 'ms'), difference(c, 'ms'), percent(c.deltaPercent)]));
    const button = make('button', row.scenario, { type: 'button' });
    button.addEventListener('click', () => toggle(line, row));
    line.firstChild.append(button);
    body.append(line);
  }
  const top = document.createElement('thead');
  top.append(head);
  table.replaceChildren(top, body);
}
function open() {
  const row = rows.find((r) => r.id === decodeURIComponent(location.hash.slice(1)));
  const line = row && document.getElementById(row.id);
  if (!line) return;
  if (!line.classList.contains('open')) toggle(line, row);
  line.scrollIntoView({ block: 'center' });
}
draw();
open();
addEventListener('hashchange', open);
