// Fills the generated tables in the Markdown reports from the published data, so text and data cannot drift apart.
// Usage: node tools/reports.mjs [--check]
import { readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, json, text } from '../lib/dataset.mjs';
import { TRACKS, integer, percent, seconds, select, signed, slowerScenarios, sum } from '../lib/metrics.mjs';

const { rows } = json('results/observations.json');
const { campaigns } = json('results/campaigns.json');
const names = new Map(json('results/scenarios.json').scenarios.map((s) => [s.id, s.name]));
const table = (head, body) => [`| ${head.join(' | ')} |`, `|${head.map((h, i) => (i ? '---:' : '---')).join('|')}|`, ...body.map((r) => `| ${r.join(' | ')} |`)].join('\n');

const blocks = {
  totals({ campaign }) {
    const body = [];
    for (const track of Object.keys(TRACKS)) for (const pass of [1, 2]) {
      const total = sum(select(rows, { campaign, track, pass }), TRACKS[track].primary);
      body.push([`${TRACKS[track].name} against ${TRACKS[track].comparator}, pass ${pass}`, total.pairs, seconds(total.iae), seconds(total.baseline), signed(total.delta / 1000), percent(total.deltaPercent)]);
    }
    return table(['Comparison', 'Pairs', 'IAE (s)', 'Baseline (s)', 'Difference (s)', 'Difference'], body);
  },
  cost({ campaign }) {
    const body = [];
    for (const track of Object.keys(TRACKS)) for (const pass of [1, 2]) {
      const matched = select(rows, { campaign, track, pass });
      const runs = sum(matched, 'validatorRuns');
      const cpu = sum(matched, 'controllerCpu');
      body.push([`${TRACKS[track].name} against ${TRACKS[track].comparator}, pass ${pass}`, `${runs.iae} / ${runs.baseline}`, seconds(cpu.iae), seconds(cpu.baseline)]);
    }
    return table(['Comparison', 'Validators run, IAE / baseline', 'Controller CPU, IAE (s)', 'Controller CPU, baseline (s)'], body);
  },
  slower({ campaign }) {
    const lines = [];
    for (const [track, history, label] of [['fixed-p1', 'source-history', 'Fixed-P1 against B0'], ['governance', 'source-history', 'Governance against B1, source history'], ['governance', 'temporal-history', 'Governance against B1, events and expiry']]) {
      const { always, mixed } = slowerScenarios(rows, { campaign, track, history });
      const list = (ids) => (ids.length ? ids.map((id) => `\`${id}\` (${names.get(id).toLowerCase()})`).join(', ') : 'none');
      lines.push(`- **${label}.** Slower in both passes: ${list(always)}. Slower in one pass: ${list(mixed)}.`);
    }
    return lines.join('\n');
  },
  tests({ campaign }) {
    const [pass] = campaigns.find((c) => c.id === campaign).passes;
    return `Each pass ran ${integer(pass.productTests)} product tests and ${pass.b1Tests} B1 tests, all passed. The second pass repeated the same tests.`;
  },
  scaling: () => table(['Completed changes in the history', 'Commands before', 'Commands after', 'Rows before', 'Rows after'], json('results/history-scaling.json').rows.map((r) => [integer(r.completedCandidates), integer(r.databaseCommands.before), r.databaseCommands.after, integer(r.rowsRead.before), r.rowsRead.after])),
  allocations: () => table(['Operation', 'File size', 'Before (bytes)', 'After (bytes)'], json('results/allocations.json').rows.map((r) => [`${r.operation}${r.control ? ' (control)' : ''}`, `${r.payloadMiB} MiB`, integer(r.before), integer(r.after)])),
  studies: () => table(['Study and measure', 'Unit', 'Before', 'After'], json('results/optimization-studies.json').rows.map((r) => [`${r.study}: ${r.measure}`, r.unit, integer(r.before), integer(r.after)])),
  excluded: () => table(['Date', 'Kind', 'Status', 'Reason'], json('results/excluded-runs.json').runs.map((r) => [r.date, r.kind, r.status, r.reason])).replace(/---:/g, '---'),
  recovery: () => table(['Scenario', 'Expected behavior', 'Observed'], json('results/recovery.json').scenarios.map((s) => {
    const runs = campaigns.flatMap((c) => c.passes.flatMap((p) => p.recovery.filter((r) => r.scenario === s.id)));
    return [s.name, s.expected, `as expected in ${runs.filter((r) => r.passed).length} of ${runs.length} runs`];
  })).replace(/---:/g, '---'),
};

const check = process.argv.includes('--check');
let stale = 0;
for (const folder of ['.', 'experiments', 'benchmarks']) {
  for (const name of readdirSync(path.join(ROOT, folder)).filter((n) => n.endsWith('.md'))) {
    const file = path.join(folder, name);
    const before = text(file);
    const after = before.replace(/<!-- data:(\w+)((?: \w+=[\w-]+)*) -->\n[\s\S]*?<!-- \/data -->/g, (_, block, options) => {
      const values = Object.fromEntries(options.trim().split(' ').filter(Boolean).map((option) => option.split('=')));
      return `<!-- data:${block}${options} -->\n${blocks[block](values)}\n<!-- /data -->`;
    });
    if (after === before) continue;
    stale++;
    if (check) console.error(`Out of date: ${file}. Run npm run reports.`);
    else { writeFileSync(path.join(ROOT, file), after); console.log(`Updated ${file}`); }
  }
}
if (check && stale) process.exitCode = 1;
