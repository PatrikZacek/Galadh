import assert from 'node:assert/strict';
import { test } from 'node:test';
import { json } from '../lib/dataset.mjs';
import { count, compare, percent, problems, recalculate, signed, sum } from '../lib/metrics.mjs';

const load = () => structuredClone(json('results/observations.json').rows);
const reference = json('results/reference.json').totals;

test('a difference is IAE minus baseline', () => {
  assert.deepEqual(compare(75, 100), { iae: 75, baseline: 100, delta: -25, deltaPercent: -25 });
  assert.equal(signed(-1.234), '−1.23');
  assert.equal(signed(1.234), '+1.23');
});

test('a zero baseline has no percentage', () => {
  assert.equal(compare(5, 0).deltaPercent, null);
  assert.equal(percent(null), 'unavailable');
});

test('a cumulative percentage comes from sums, not from averaged percentages', () => {
  const pair = (iae, baseline) => ({ eligible: true, metrics: { machineFeedback: { iae, baseline } } });
  assert.equal(sum([pair(50, 100), pair(900, 900)], 'machineFeedback').deltaPercent, -5);
});

test('missing values are counted and never treated as zero', () => {
  const total = sum([{ eligible: true, metrics: { governanceNet: { unavailable: 'not-applicable-to-track' } } }], 'governanceNet');
  assert.deepEqual([total.iae, total.pairs, total.missing], [null, 0, 1]);
});

test('published rows pass and every reference total is reproduced', () => {
  const rows = load();
  assert.deepEqual(problems(rows), []);
  assert.deepEqual(recalculate(rows, reference).discrepancies, []);
});

const damaged = (name, change, expected) => test(`detects ${name}`, () => {
  const rows = load();
  change(rows);
  assert.match(problems(rows).join('\n'), expected);
});
damaged('a duplicate pair', (rows) => rows.push(rows[0]), /duplicate pair/);
damaged('a wrong comparator', (rows) => { rows[0].comparator = 'B1'; }, /does not belong/);
damaged('a value without a number', (rows) => { rows[0].metrics.controllerCpu.iae = '12'; }, /is not a number/);
damaged('a fractional count, such as a wrong unit', (rows) => { rows[0].metrics.validatorRuns.iae = 7.5; }, /whole number/);
damaged('a silently missing metric', (rows) => { delete rows[0].metrics.payloadBytes; }, /missing without a reason/);
damaged('an inconsistent reviewer delay', (rows) => { rows.find((r) => r.track === 'governance').metrics.syntheticHumanDelay.iae += 50; }, /is not governanceGross minus/);

test('detects a changed measurement in the totals', () => {
  const rows = load();
  rows[0].metrics.machineFeedback.iae += 1;
  assert.ok(recalculate(rows, reference).discrepancies.some((d) => d.metric === 'machineFeedback.iae'));
});

test('detects a removed pair', () => {
  assert.ok(recalculate(load().slice(1), reference).discrepancies.some((d) => d.metric === 'pairs'));
});

test('counts use the singular only for one', () => {
  assert.deepEqual([0, 1, 2].map((n) => count(n, 'row')), ['0 rows', '1 row', '2 rows']);
});
