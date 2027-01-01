import { METRIC_UNITS, TRACKS, compare, count as counted, display, integer, percent, recalculate, seconds, select, signed, sum } from './metrics.js';

const BASE = new URL('../', import.meta.url);
const load = async (file) => {
  const response = await fetch(new URL(`data/${file}`, BASE));
  if (!response.ok) throw new Error(`${file} could not be loaded (${response.status}).`);
  return response.json();
};
const el = (tag, attributes = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), attributes);
  node.append(...children.filter((c) => c !== null && c !== undefined));
  return node;
};
const [{ rows }, { campaigns }, { scenarios }, scaling, allocations, recovery] = await Promise.all(['observations.json', 'campaigns.json', 'scenarios.json', 'history-scaling.json', 'allocations.json', 'recovery.json'].map(load));
const scenarioName = new Map(scenarios.map((s) => [s.id, s.name]));
const campaignName = new Map(campaigns.map((c) => [c.id, c.name]));
const day = (date) => new Date(`${date}T00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const newest = campaigns.at(-1).id;

const CAMPAIGN = { key: 'campaign', label: 'Campaign', options: [['all', 'All four'], ...campaigns.map((c) => [c.id, `${c.name}, ${day(c.date)}`])] };
const PASS = { key: 'pass', label: 'Pass', options: [['all', 'Both'], [1, 'Pass 1'], [2, 'Pass 2']] };
const TRACK = { key: 'track', label: 'Comparison', options: [['fixed-p1', 'Against B0'], ['governance', 'Against B1']] };

/** One line per campaign and pass, from sums of matched pairs. */
const totals = (state, track, metric) => campaigns.filter((c) => state.campaign === 'all' || c.id === state.campaign).flatMap((c) => [1, 2].filter((p) => state.pass === 'all' || p === state.pass).map((pass) => {
  const total = sum(select(rows, { campaign: c.id, pass, track }), metric);
  return { label: `${day(c.date)}, pass ${pass}`, note: c.name, iae: total.iae, baseline: total.baseline, unit: METRIC_UNITS[metric], data: { campaign: c.id, date: c.date, pass, metric, unit: METRIC_UNITS[metric], pairs: total.pairs, missing: total.missing, iae: total.iae, baseline: total.baseline, difference: total.delta, difference_percent: total.deltaPercent } };
}));
const pairCount = (lines) => `${counted(lines.reduce((n, l) => n + l.data.pairs, 0), 'matched pair')} in ${counted(lines.length, 'total')}. ${counted(lines.reduce((n, l) => n + l.data.missing, 0), 'pair')} without this metric.`;
const report = (state) => (state.campaign === 'all' ? '#reports' : `${state.campaign}/`);

/** `source` is the published file that the rows of a chart are calculated from. */
const CHARTS = [
  { id: 'b0', source: 'observations.json', title: 'Time to complete machine reports, against B0', text: 'Total of 15 scenarios with a fixed policy, in seconds. B0 is an optimized task runner with affected selection and persistent caching. Campaigns used different versions and build configurations, so compare the two bars of a row, not rows with each other.', filters: [CAMPAIGN, PASS], start: { campaign: 'all', pass: 'all' }, names: ['IAE', 'B0'], lines: (s) => totals(s, 'fixed-p1', 'machineFeedback'), count: pairCount, report },
  { id: 'b1', source: 'observations.json', title: 'Time to a governance decision, against B1', text: 'Total of 25 scenarios until the final decision or the consumed approval, in seconds. The scripted reviewer delay is left out and waits for a timer are included. B1 is a conventional assurance layer with policies, reviews and vetoes.', filters: [CAMPAIGN, PASS], start: { campaign: 'all', pass: 'all' }, names: ['IAE', 'B1'], lines: (s) => totals(s, 'governance', 'governanceNet'), count: pairCount, report },
  {
    id: 'slower', source: 'observations.json', title: 'Every scenario, faster or slower', text: 'Difference in seconds, IAE minus baseline. Bars to the right of zero mean that IAE was slower.', signed: true,
    filters: [{ ...CAMPAIGN, options: CAMPAIGN.options.slice(1) }, TRACK, PASS, { key: 'show', label: 'Show', options: [['slower', 'Only where IAE was slower'], ['all', 'All scenarios'], ['faster', 'Only where IAE was faster']] }], start: { campaign: newest, track: 'governance', pass: 'all', show: 'slower' },
    lines: (s) => select(rows, { campaign: s.campaign, track: s.track, pass: s.pass }).map((row) => {
      const metric = TRACKS[row.track].primary;
      const value = compare(row.metrics[metric].iae, row.metrics[metric].baseline);
      return { label: scenarioName.get(row.scenario), note: `${row.scenario}, pass ${row.pass}${row.history === 'temporal-history' ? ', events and expiry' : ''}`, ...value, unit: 'ms', href: `data/#${row.id}`, data: { pair_id: row.id, campaign: row.campaign, pass: row.pass, history: row.history, scenario: row.scenario, comparator: row.comparator, metric, unit: 'ms', iae: value.iae, baseline: value.baseline, difference: value.delta, difference_percent: value.deltaPercent } };
    }).filter((l) => s.show === 'all' || (s.show === 'slower' ? l.delta > 0 : l.delta < 0)).toSorted((a, b) => b.delta - a.delta),
    count: (lines, s) => { const all = select(rows, { campaign: s.campaign, track: s.track, pass: s.pass }).length; return `${lines.length} of ${counted(all, 'measured pair')} shown. ${all - lines.length} hidden by the filter.`; }, report,
  },
  { id: 'work', source: 'observations.json', title: 'Validators that ran', text: 'Number of completed builds, tests and checks. Both systems ran the same number in every pass, so the differences in time do not come from running fewer validators.', filters: [TRACK, CAMPAIGN, PASS], start: { track: 'fixed-p1', campaign: 'all', pass: 'all' }, names: ['IAE', 'Baseline'], lines: (s) => totals(s, s.track, 'validatorRuns'), count: pairCount, report },
  { id: 'cpu', source: 'observations.json', title: 'CPU used by the controller', text: 'CPU seconds of the controlling process. This is the price of the engine: it reads and compares more than the baselines do. Workers, the database and validators are not included.', filters: [TRACK, CAMPAIGN, PASS], start: { track: 'fixed-p1', campaign: 'all', pass: 'all' }, names: ['IAE', 'Baseline'], lines: (s) => totals(s, s.track, 'controllerCpu'), count: pairCount, report },
  { id: 'scaling', source: 'history-scaling.json', title: 'Database work as the history grows', text: 'Study O6, separate from the campaigns. Work for one request against prepared histories. Nothing was measured beyond 1,000 changes.', filters: [{ key: 'measure', label: 'Measure', options: [['databaseCommands', 'Database commands'], ['rowsRead', 'Rows read']] }], start: { measure: 'databaseCommands' }, names: ['After the change', 'Before'],
    lines: (s) => scaling.rows.map((r) => ({ label: `${integer(r.completedCandidates)} completed ${r.completedCandidates === 1 ? 'change' : 'changes'}`, iae: r[s.measure].after, baseline: r[s.measure].before, unit: 'count', data: { completed_changes: r.completedCandidates, measure: s.measure, unit: 'count', after: r[s.measure].after, before: r[s.measure].before } })), count: (l) => `${counted(l.length, 'history size')}, one request each.`, report: () => 'history-scaling/' },
  { id: 'storage', source: 'allocations.json', title: 'Memory allocated while handling files', text: 'Study O2, separate from the campaigns. Managed bytes allocated in five repetitions. This is a running total, not peak memory. The control was not optimized.', filters: [{ key: 'size', label: 'File size', options: [[16, '16 MiB'], [1, '1 MiB']] }], start: { size: 16 }, names: ['After the change', 'Before'],
    lines: (s) => allocations.rows.filter((r) => r.payloadMiB === s.size).map((r) => ({ label: r.operation.replaceAll('-', ' '), note: r.control ? 'control, not optimized' : '', iae: r.after, baseline: r.before, unit: 'bytes', data: { operation: r.operation, control: r.control, file_size_mib: r.payloadMiB, repetitions: r.repetitions, unit: 'bytes', after: r.after, before: r.before } })), count: (l) => `${counted(l.length, 'operation')}, 5 repetitions each.`, report: () => 'storage-allocations/' },
];

const tip = el('div', { className: 'tip', hidden: true });
document.body.append(tip);
const describe = (line, names) => `${line.label}${line.note ? ` (${line.note})` : ''}\n${names[0]}: ${display(line.iae, line.unit)}\n${names[1]}: ${display(line.baseline, line.unit)}\nDifference: ${line.unit === 'ms' ? `${signed((line.iae - line.baseline) / 1000)} s` : signed(line.iae - line.baseline, 0)}, ${percent(compare(line.iae, line.baseline).deltaPercent)}`;
const short = (value, unit) => (unit === 'bytes' ? (value >= 1e6 ? `${(value / 1e6).toFixed(1)} MB` : `${(value / 1e3).toFixed(0)} kB`) : display(value, unit));

function save(name, type, content) {
  const link = el('a', { href: URL.createObjectURL(new Blob([content], { type })), download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function chart(definition) {
  const state = { ...definition.start };
  const section = el('section', { className: 'chart', id: definition.id });
  const filters = el('div', { className: 'filters' });
  const body = el('div');
  for (const filter of definition.filters) {
    const input = el('select', {}, ...filter.options.map(([value, label]) => el('option', { value: String(value), textContent: label, selected: value === state[filter.key] })));
    input.addEventListener('change', () => { state[filter.key] = filter.options.find(([value]) => String(value) === input.value)[0]; draw(); });
    filters.append(el('label', {}, filter.label, input));
  }
  section.append(el('h2', { textContent: definition.title }), el('p', { textContent: definition.text }), filters, body);

  function draw() {
    const open = body.querySelector('details')?.open ?? false;
    const lines = definition.lines(state);
    const names = definition.names ?? ['IAE', TRACKS[state.track].comparator];
    const count = definition.count(lines, state);
    const plot = el('div', { className: 'plot', tabIndex: 0 });
    plot.setAttribute('role', 'group');
    plot.setAttribute('aria-label', `${definition.title}. ${count} Use the up and down arrow keys to read the rows.`);
    const low = Math.min(0, ...lines.map((l) => l.delta ?? 0));
    const high = Math.max(0, ...lines.map((l) => l.delta ?? 0));
    const span = high - low || 1;
    const top = Math.max(1, ...lines.flatMap((l) => [l.iae, l.baseline]));
    const elements = lines.map((line) => {
      const label = el('div', { className: 'label' }, line.href ? el('a', { href: line.href, textContent: line.label }) : line.label, line.note ? el('small', { textContent: line.note }) : null);
      let marks;
      if (definition.signed) {
        const bar = el('i', { className: line.delta > 0 ? 'baseline' : 'iae' });
        bar.style.left = `${(100 * (Math.min(line.delta, 0) - low)) / span}%`;
        bar.style.width = `${(100 * Math.abs(line.delta)) / span}%`;
        const axis = el('div', { className: 'axis' }, bar);
        axis.style.setProperty('--zero', `${(-100 * low) / span}%`);
        marks = el('div', { className: 'signed' }, axis, el('b', { textContent: `${signed(line.delta / 1000)} s (${percent(line.deltaPercent, 0)})` }));
      } else {
        marks = el('div', { className: 'pair' }, ...[['iae', line.iae], ['baseline', line.baseline]].map(([kind, value]) => {
          const bar = el('i', { className: kind });
          bar.style.width = `${(100 * value) / top}%`;
          return el('div', { className: 'bar' }, el('span', { className: 'track' }, bar), el('b', { textContent: short(value, line.unit) }));
        }));
      }
      const row = el('div', { className: 'row' }, label, marks);
      const place = (x, y) => { tip.textContent = describe(line, names); tip.hidden = false; tip.style.left = `${Math.max(8, Math.min(x + 14, innerWidth - tip.offsetWidth - 8))}px`; tip.style.top = `${y + 18 + tip.offsetHeight > innerHeight ? y - tip.offsetHeight - 10 : y + 18}px`; };
      row.addEventListener('pointermove', (event) => place(event.clientX, event.clientY));
      row.addEventListener('pointerdown', (event) => place(event.clientX, event.clientY));
      row.addEventListener('pointerleave', () => { tip.hidden = true; });
      return { row, place };
    });
    let active = -1;
    plot.addEventListener('keydown', (event) => {
      const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      if (!step || !elements.length) return;
      event.preventDefault();
      elements[active]?.row.classList.remove('active');
      active = Math.max(0, Math.min(elements.length - 1, active + step));
      const { row, place } = elements[active];
      row.classList.add('active');
      row.scrollIntoView({ block: 'nearest' });
      const box = row.getBoundingClientRect();
      place(box.left + 40, box.bottom - 16);
      spoken.textContent = tip.textContent;
    });
    plot.addEventListener('blur', () => { tip.hidden = true; elements[active]?.row.classList.remove('active'); active = -1; });
    plot.append(...(elements.length ? elements.map((e) => e.row) : [el('p', { textContent: 'No scenario matches this filter.' })]));
    if (definition.signed && elements.length) plot.append(el('p', { className: 'ends' }, el('span', { textContent: '← IAE faster' }), el('span', { textContent: 'IAE slower →' })));
    const spoken = el('p', { className: 'skip' });
    spoken.setAttribute('aria-live', 'polite');

    const legend = el('ul', { className: 'legend' }, ...(definition.signed ? [['iae', 'IAE was faster'], ['baseline', `IAE was slower than ${names[1]}`]] : [['iae', names[0]], ['baseline', names[1]]]).map(([kind, name]) => el('li', {}, el('i', { className: kind }), name)));
    const columns = lines.length ? Object.keys(lines[0].data) : [];
    const shown = (key, value) => (value === null ? 'unavailable' : typeof value === 'number' && !Number.isInteger(value) ? value.toFixed(key === 'difference_percent' ? 2 : 1) : String(value));
    const table = el('div', { className: 'table', tabIndex: 0 }, el('table', {}, el('thead', {}, el('tr', {}, ...columns.map((c) => el('th', { scope: 'col', textContent: c.replaceAll('_', ' ') })))), el('tbody', {}, ...lines.map((l) => el('tr', {}, ...columns.map((c) => el('td', { textContent: shown(c, l.data[c]) })))))));
    const button = (label, action) => { const b = el('button', { type: 'button', className: 'quiet', textContent: label, disabled: !lines.length }); b.addEventListener('click', action); return b; };
    const file = `galadh-${definition.id}-${Object.values(state).join('-')}`;
    const cite = () => ({ chart: definition.title, filters: state, source: new URL(`data/${definition.source}`, BASE).href, rows: lines.map((l) => l.data) });
    body.replaceChildren(legend, plot, spoken, el('p', { className: 'count', textContent: count }), el('details', { open }, el('summary', { textContent: `Table with ${counted(lines.length, 'row')}` }), table), el('p', { className: 'tools' },
      button('Download CSV', () => save(`${file}.csv`, 'text/csv', `${[columns.join(','), ...lines.map((l) => columns.map((c) => l.data[c] ?? '').join(','))].join('\n')}\n`)),
      button('Download JSON', () => save(`${file}.json`, 'application/json', JSON.stringify(cite(), null, 1))),
      el('a', { href: definition.report(state), textContent: definition.report(state).startsWith('#') ? 'Campaign reports' : 'Read the report' }), ['scaling', 'storage'].includes(definition.id) ? null : el('a', { href: 'data/', textContent: 'Source table' })));
    section.dataset.lines = lines.length;
  }
  draw();
  return section;
}

function recoveryMatrix() {
  const head = ['Scenario', 'Expected behavior', ...campaigns.map((c) => day(c.date))];
  return el('section', { className: 'chart', id: 'recovery' }, el('h2', { textContent: 'What happens when something stops' }), el('p', { textContent: 'Six scenarios ran once in each pass. That makes 48 executions of the same six scenarios. In one of them the correct behavior is a refusal.' }),
    el('div', { className: 'table', tabIndex: 0 }, el('table', {}, el('thead', {}, el('tr', {}, ...head.map((h) => el('th', { scope: 'col', textContent: h })))), el('tbody', {}, ...recovery.scenarios.map((s) => el('tr', {}, el('th', { scope: 'row', textContent: s.name }), el('td', { textContent: s.expected }), ...campaigns.map((c) => { const runs = c.passes.flatMap((p) => p.recovery.filter((r) => r.scenario === s.id)); return el('td', { textContent: `${runs.filter((r) => r.passed).length} of ${runs.length} as expected` }); })))))),
    el('p', { className: 'tools' }, el('a', { href: new URL('data/recovery.json', BASE).href, download: '', textContent: 'Download JSON' }), el('a', { href: 'recovery/', textContent: 'Read the report' })));
}

const host = document.getElementById('charts');
host.replaceChildren(...CHARTS.slice(0, 5).map(chart), ...CHARTS.slice(5).map(chart), recoveryMatrix());
if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();

const result = document.getElementById('recalculate-result');
const button = document.getElementById('recalculate-button');
button.addEventListener('click', async () => {
  button.disabled = true;
  result.replaceChildren(el('p', { textContent: 'Loading the published files…' }));
  try {
    const names = ['observations.json', 'reference.json'];
    const [manifest, ...texts] = await Promise.all([load('manifest.json'), ...names.map(async (n) => (await fetch(new URL(`data/${n}`, BASE), { cache: 'no-store' })).text())]);
    const changed = [];
    for (const [i, name] of names.entries()) {
      const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texts[i])))].map((b) => b.toString(16).padStart(2, '0')).join('');
      if (hash !== manifest.files.find((f) => f.file === name).sha256) changed.push(name);
    }
    const [data, reference] = texts.map((t) => JSON.parse(t));
    const outcome = recalculate(data.rows, reference.totals);
    const good = !outcome.discrepancies.length && !changed.length;
    const latest = [['fixed-p1', 'machineFeedback', 'B0'], ['governance', 'governanceNet', 'B1']].flatMap(([track, metric, name]) => [1, 2].map((pass) => { const t = sum(select(data.rows, { campaign: newest, track, pass }), metric); return el('li', { textContent: `${campaignName.get(newest)}, pass ${pass}: ${seconds(t.iae)} s against ${seconds(t.baseline)} s for ${name}, ${percent(t.deltaPercent)}` }); }));
    result.replaceChildren(el('p', {}, el('strong', { textContent: good ? 'Everything matches.' : 'Something does not match.' })),
      el('p', { textContent: `${outcome.rows} pairs, ${outcome.totals} groups of totals, ${integer(outcome.compared)} values compared, ${counted(outcome.discrepancies.length, 'difference')}. ${counted(outcome.missing, 'value')} not available and marked in the data.` }),
      el('p', { textContent: changed.length ? `Checksum differs: ${changed.join(', ')}` : 'The checksums of both files match the manifest.' }), el('ul', {}, ...latest), ...outcome.discrepancies.slice(0, 10).map((d) => el('p', { textContent: `${d.where}, ${d.metric}: archived ${d.expected}, calculated ${d.actual}` })));
    result.dataset.state = good ? 'match' : 'mismatch';
  } catch (error) {
    result.replaceChildren(el('p', { textContent: `The check could not finish. ${error.message}` }));
    result.dataset.state = 'error';
  }
  button.disabled = false;
});
