// Checks the published data: integrity, structure, CSV/JSON agreement and every reference total.
// Exit status 1 means at least one inconsistency. Usage: node tools/verify.mjs [root]
import { existsSync } from 'node:fs';
import path from 'node:path';
import { ROOT, dataFiles, json, parseCsv, sha256, text } from '../lib/dataset.mjs';
import { count, METRIC_UNITS, percent, problems, recalculate, seconds, select, slowerScenarios, sum } from '../lib/metrics.mjs';

const root = process.argv[2] ? path.resolve(process.argv[2]) : ROOT;
const failures = [];
const check = (name, found) => {
  console.log(`${found.length ? 'FAIL' : 'ok  '} ${name}`);
  for (const item of found.slice(0, 10)) console.log(`       ${item}`);
  if (found.length > 10) console.log(`       and ${found.length - 10} more`);
  failures.push(...found);
};
const expectEqual = (name, actual, expected) => (JSON.stringify(actual) === JSON.stringify(expected) ? [] : [`${name}: expected ${JSON.stringify(expected)}, found ${JSON.stringify(actual)}`]);

const { rows } = json('results/observations.json', root);
const { campaigns } = json('results/campaigns.json', root);
const reference = json('results/reference.json', root).totals;

const manifest = json('results/manifest.json', root).files;
check('data files match the manifest', [
  ...expectEqual('file list', manifest.map((f) => f.file), dataFiles(root)),
  ...manifest.filter((f) => existsSync(path.join(root, 'results', f.file)) && sha256(`results/${f.file}`, root) !== f.sha256).map((f) => `${f.file}: different SHA-256`),
]);

check('observations are well formed', problems(rows));

const csv = parseCsv(text('results/observations.csv', root));
const csvProblems = expectEqual('CSV rows', csv.length, rows.length * Object.keys(METRIC_UNITS).length);
const byId = new Map(rows.map((row) => [row.id, row]));
for (const line of csv) {
  const row = byId.get(line.pair_id);
  const value = row?.metrics[line.metric];
  if (!value) { csvProblems.push(`${line.pair_id} ${line.metric}: not in the JSON file`); continue; }
  const same = line.unit === METRIC_UNITS[line.metric] && line.missing_reason === (value.unavailable ?? '') && line.iae === String(value.iae ?? '') && line.baseline === String(value.baseline ?? '')
    && line.campaign === row.campaign && line.date === row.date && line.pass === String(row.pass) && line.track === row.track && line.history === row.history && line.scenario === row.scenario && line.comparator === row.comparator;
  if (!same) csvProblems.push(`${line.pair_id} ${line.metric}: CSV and JSON differ`);
}
check('CSV and JSON contain the same measurements', csvProblems);

const totals = recalculate(rows, reference);
check(`${totals.compared} reference values recalculated from ${totals.rows} pairs`, totals.discrepancies.map((d) => `${d.where} ${d.metric}: expected ${d.expected}, calculated ${d.actual}`));

const passes = campaigns.flatMap((c) => c.passes.map((p) => ({ ...p, campaign: c.id })));
const counts = [
  ...expectEqual('campaigns', campaigns.length, 4), ...expectEqual('passes', passes.length, 8), ...expectEqual('matched pairs', rows.length, 320),
  ...expectEqual('product test executions', passes.reduce((n, p) => n + p.productTests, 0), 2476), ...expectEqual('B1 test executions', passes.reduce((n, p) => n + p.b1Tests, 0), 96),
  ...expectEqual('recovery executions', passes.flatMap((p) => p.recovery).length, 48), ...expectEqual('failed recovery executions', passes.flatMap((p) => p.recovery).filter((r) => r.passed !== true).length, 0),
];
for (const pass of passes) {
  for (const [track, expected] of [['fixed-p1', 57], ['governance', 61]]) {
    const runs = sum(select(rows, { campaign: pass.campaign, pass: pass.pass, track }), 'validatorRuns');
    counts.push(...expectEqual(`${pass.campaign} pass ${pass.pass} ${track} validators`, [runs.iae, runs.baseline], [expected, expected]));
  }
}
check('counts: 4 campaigns, 8 passes, 320 pairs, 57 and 61 validators per system', counts);

const latest = 'governance-step-5';
const historical = [];
for (const [pass, track, expected] of [[1, 'fixed-p1', ['243.12', '327.87', '−25.85%']], [2, 'fixed-p1', ['236.24', '335.11', '−29.50%']], [1, 'governance', ['323.39', '474.13', '−31.79%']], [2, 'governance', ['335.74', '457.28', '−26.58%']]]) {
  const total = sum(select(rows, { campaign: latest, pass, track }), track === 'fixed-p1' ? 'machineFeedback' : 'governanceNet');
  historical.push(...expectEqual(`${latest} pass ${pass} ${track}`, [seconds(total.iae), seconds(total.baseline), percent(total.deltaPercent)], expected));
}
const slower = (track, history) => slowerScenarios(rows, { campaign: latest, track, history });
historical.push(...expectEqual('governance scenarios slower in both passes', slower('governance', 'source-history').always.toSorted(), ['discovery-warm', 'image', 'p2-adverse', 'p2-positive', 'veto', 'warm', 'withdraw']));
historical.push(...expectEqual('governance timer slower in both passes', slower('governance', 'temporal-history').always, ['timer']));
historical.push(...expectEqual('fixed-P1 scenarios slower in both passes', slower('fixed-p1').always, ['image']));
historical.push(...expectEqual('fixed-P1 scenarios slower in one pass', slower('fixed-p1').mixed, ['cold']));
for (const pass of [1, 2]) for (const track of ['fixed-p1', 'governance']) {
  const cpu = sum(select(rows, { campaign: latest, pass, track }), 'controllerCpu');
  if (!(cpu.iae > cpu.baseline)) historical.push(`controller CPU pass ${pass} ${track}: IAE is expected to be higher`);
}
const scaling = json('results/history-scaling.json', root).rows.find((r) => r.completedCandidates === 1000);
historical.push(...expectEqual('O6 at 1,000 changes', [scaling.databaseCommands.before, scaling.databaseCommands.after, scaling.rowsRead.before, scaling.rowsRead.after], [2012, 9, 7010, 9]));
check('published September 29 results, slower scenarios and history scaling', historical);

const saifa = [];
for (const evaluation of json('results/saifa.json', root).evaluations) {
  const { total, new: fresh, reused, items } = evaluation.requirements;
  if (total !== fresh + reused || items.length !== total || items.filter((i) => i.evidence === 'new').length !== fresh) saifa.push(`${evaluation.id}: requirement counts do not add up`);
  if ((evaluation.decision === 'accepted') !== items.every((i) => i.state === 'supported')) saifa.push(`${evaluation.id}: decision does not match its requirements`);
}
check('SAIFA case study counts are consistent', saifa);

console.log(failures.length ? `\n${count(failures.length, 'inconsistency', 'inconsistencies')} found.` : `\nAll checks passed. ${totals.missing} values are unavailable by design and are marked in the data.`);
console.log('This confirms the arithmetic over published measurements. It does not rerun the engine.');
process.exitCode = failures.length ? 1 : 0;
