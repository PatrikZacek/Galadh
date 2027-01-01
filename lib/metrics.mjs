// Shared by the command-line verifier, the site generator and the browser. No imports, so it runs in all three.

export const METRIC_UNITS = {
  machineFeedback: 'ms', governanceNet: 'ms', governanceGross: 'ms', syntheticHumanDelay: 'ms', validatorRuns: 'count', validatorTime: 'ms',
  controllerCpu: 'ms', nonValidatorTime: 'ms', payloadBytes: 'bytes', cacheLookups: 'count', dispatches: 'count',
};
export const TRACKS = {
  'fixed-p1': { comparator: 'B0', primary: 'machineFeedback', name: 'Fixed-P1' },
  governance: { comparator: 'B1', primary: 'governanceNet', name: 'Governance' },
};

/** Signed difference IAE − baseline. The percentage is null when the baseline is zero. */
export function compare(iae, baseline) {
  const delta = iae - baseline;
  return { iae, baseline, delta, deltaPercent: baseline === 0 ? null : (100 * delta) / baseline };
}

/** Sums matched measurements at full precision. Rows without the metric are counted, never treated as zero. */
export function sum(rows, metric) {
  let iae = 0;
  let baseline = 0;
  let pairs = 0;
  let missing = 0;
  for (const row of rows) {
    const value = row.metrics[metric];
    if (!row.eligible || typeof value?.iae !== 'number' || typeof value?.baseline !== 'number') { missing++; continue; }
    iae += value.iae;
    baseline += value.baseline;
    pairs++;
  }
  return pairs ? { ...compare(iae, baseline), pairs, missing } : { iae: null, baseline: null, delta: null, deltaPercent: null, pairs, missing };
}

/** A count with its noun: 0 rows, 1 row, 2 rows. */
export const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const select = (rows, filter) => rows.filter((row) => Object.entries(filter).every(([key, value]) => value === undefined || value === 'all' || row[key] === value));

/** Scenarios of a campaign and track in which IAE took longer in every pass, or only in some passes. */
export function slowerScenarios(rows, { campaign, track, history }) {
  const primary = TRACKS[track].primary;
  const passes = new Map();
  for (const row of select(rows, { campaign, track, history })) {
    const value = row.metrics[primary];
    const key = `${row.history}/${row.scenario}`;
    passes.set(key, [...(passes.get(key) ?? []), value.iae > value.baseline]);
  }
  const names = (test) => [...passes].filter(([, slower]) => test(slower)).map(([key]) => key.split('/')[1]);
  return { always: names((s) => s.every(Boolean)), mixed: names((s) => s.some(Boolean) && !s.every(Boolean)) };
}

const close = (a, b) => a === b || (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)));

/** Structural problems of the published observations. An empty list means the rows are usable. */
export function problems(rows) {
  const found = [];
  const ids = new Set();
  for (const row of rows) {
    if (ids.has(row.id)) found.push(`${row.id}: duplicate pair`);
    ids.add(row.id);
    const track = TRACKS[row.track];
    if (!track) { found.push(`${row.id}: unknown track ${row.track}`); continue; }
    if (row.comparator !== track.comparator) found.push(`${row.id}: comparator ${row.comparator} does not belong to ${row.track}`);
    if (!/^2026-\d\d-\d\d$/.test(row.date)) found.push(`${row.id}: invalid date`);
    if (row.pass !== 1 && row.pass !== 2) found.push(`${row.id}: invalid pass`);
    for (const metric of Object.keys(METRIC_UNITS)) {
      const value = row.metrics[metric];
      if (!value) { found.push(`${row.id}: ${metric} is missing without a reason`); continue; }
      if (value.unavailable) {
        if ('iae' in value || 'baseline' in value) found.push(`${row.id}: ${metric} has both a value and a missing-data reason`);
        if (metric === track.primary) found.push(`${row.id}: primary metric ${metric} is unavailable`);
        continue;
      }
      for (const side of ['iae', 'baseline']) {
        if (typeof value[side] !== 'number' || !Number.isFinite(value[side])) found.push(`${row.id}: ${metric}.${side} is not a number`);
        else if (value[side] < 0) found.push(`${row.id}: ${metric}.${side} is negative`);
        else if (METRIC_UNITS[metric] !== 'ms' && !Number.isInteger(value[side])) found.push(`${row.id}: ${metric}.${side} must be a whole number of ${METRIC_UNITS[metric]}`);
      }
    }
    const { governanceNet: net, governanceGross: gross, syntheticHumanDelay: human } = row.metrics;
    if (typeof net?.iae === 'number') {
      for (const side of ['iae', 'baseline']) if (!close(net[side], gross[side] - human[side])) found.push(`${row.id}: governanceNet.${side} is not governanceGross minus syntheticHumanDelay`);
    }
  }
  return found;
}

/** Rebuilds every reference total from the observations and lists the differences. */
export function recalculate(rows, reference) {
  const discrepancies = [];
  let compared = 0;
  for (const total of reference) {
    const where = `${total.campaign} pass ${total.pass} ${total.track} ${total.scope}`;
    const matched = select(rows, { campaign: total.campaign, pass: total.pass, track: total.track, history: total.scope });
    if (matched.length !== total.pairs) discrepancies.push({ where, metric: 'pairs', expected: total.pairs, actual: matched.length });
    const primary = total.primaryMetric;
    const faster = matched.filter((row) => row.metrics[primary]?.iae < row.metrics[primary]?.baseline).length;
    if (faster !== total.iaeFasterPairs) discrepancies.push({ where, metric: 'pairs where IAE was faster', expected: total.iaeFasterPairs, actual: faster });
    for (const [metric, expected] of Object.entries(total.totals)) {
      const actual = sum(matched, metric);
      for (const field of ['iae', 'baseline', 'delta', 'deltaPercent']) {
        compared++;
        if (!close(actual[field], expected[field])) discrepancies.push({ where, metric: `${metric}.${field}`, expected: expected[field], actual: actual[field] });
      }
    }
  }
  return { rows: rows.length, totals: reference.length, compared, discrepancies, missing: rows.reduce((n, row) => n + Object.values(row.metrics).filter((v) => v.unavailable).length, 0) };
}

const NUMBER = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export const integer = (value) => NUMBER.format(value);
export const seconds = (ms, digits = 2) => (ms / 1000).toFixed(digits);
/** A signed number with a real minus sign, so negative and positive values cannot be confused. */
export const signed = (value, digits = 2) => `${value < 0 ? '−' : value > 0 ? '+' : ''}${Math.abs(value).toFixed(digits)}`;
export const percent = (value, digits = 2) => (value === null ? 'unavailable' : `${signed(value, digits)}%`);
export function display(value, unit) {
  if (value === null || value === undefined) return 'unavailable';
  return unit === 'ms' ? `${seconds(value)} s` : unit === 'bytes' ? `${integer(value)} B` : integer(value);
}
