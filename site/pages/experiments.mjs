import { json, text } from '../../lib/dataset.mjs';
import { markdown } from '../../lib/html.mjs';
import { SITE } from '../config.mjs';
import { page, url } from '../layout.mjs';

export const REPORTS = [
  ['r6', 'experiments/r6.md', 'R6, September 20', 'The first full campaign. Slower than both baselines.'],
  ['telemetry-fix', 'experiments/telemetry-fix.md', 'Telemetry fix, September 27', 'Close to the baselines, with one mixed result.'],
  ['step-5', 'experiments/step-5.md', 'Step 5, September 28', 'Lower totals than both baselines. Short requests stay slower.'],
  ['governance-step-5', 'experiments/governance-step-5.md', 'Governance step 5, September 29', 'The latest campaign. The result repeats, and so do the slower cases.'],
  ['recovery', 'experiments/recovery.md', 'Recovery', 'Six situations in which something stops in the middle.'],
  ['history-scaling', 'experiments/history-scaling.md', 'O6: history', 'Database work for histories of 10 to 1,000 changes.'],
  ['storage-allocations', 'experiments/storage-allocations.md', 'O2: memory', 'Memory allocated while handling files.'],
  ['optimization-studies', 'experiments/optimization-studies.md', 'Other studies', 'Short before-and-after counts.'],
  ['protocol', 'benchmarks/protocol.md', 'Measurement protocol', 'Baselines, calculation and what the data cannot show.'],
  ['excluded-runs', 'benchmarks/excluded-runs.md', 'Excluded runs', '21 attempts that are in no total, with reasons.'],
];

export function experiments() {
  const files = json('results/manifest.json').files;
  const kb = (bytes) => (bytes < 1024 ? `${bytes} B` : `${Math.round(bytes / 1024)} KB`);
  return page({
    path: 'experiments/', title: 'Experiments', description: 'Four campaigns, 320 matched comparisons, the slower cases included. Filter the charts and recalculate the totals.', wide: true, scripts: ['explorer.js'], styles: ['explorer.css'],
    body: `<header class="intro"><h1>Check the numbers yourself</h1><p class="lead">Four campaigns compared the engine with two baselines on small test repositories. All of them are here, including the first one, which the engine lost.</p>
<p>IAE is the engine inside Galadh. B0 is an optimized task runner and B1 adds conventional governance. We wrote both for this comparison, and neither is a commercial product. These are historical, descriptive measurements from one computer. <a href="${url('experiments/protocol/')}">Read the protocol</a>.</p></header>
<section id="recalculate" class="recalculate"><div><h2>Recalculate the results</h2><p>Your browser loads the published measurements, rebuilds every total and compares it with the archived value. This checks the arithmetic. Running the engine again needs access to private code.</p></div><div><button type="button" id="recalculate-button">Recalculate results</button><div id="recalculate-result" role="status"></div></div></section>
<div id="charts"><noscript><p class="notice">The charts need JavaScript. The reports below contain the same totals as tables.</p></noscript></div>
<section id="reuse"><h2>Reuse in the SAIFA demonstration</h2><p>These counts come from the product demonstration. They are not part of the campaigns above, and they count requirements, not tests.</p>
<div class="table" tabindex="0"><table><thead><tr><th scope="col">Stage</th><th scope="col" class="num">Requirements</th><th scope="col" class="num">New evidence</th><th scope="col" class="num">Reused evidence</th></tr></thead><tbody>${json('results/saifa.json').evaluations.map((e) => `<tr><td>${e.label}</td><td class="num">${e.requirements.total}</td><td class="num">${e.requirements.new}</td><td class="num">${e.requirements.reused}</td></tr>`).join('')}</tbody></table></div>
<p><a href="${url('saifa/')}#reuse-1">Inspect each requirement</a></p></section>
<section id="reports"><h2>Reports</h2><ul class="reports">${REPORTS.map(([id, , title, what]) => `<li><a href="${url(`experiments/${id}/`)}">${title}</a><span>${what}</span></li>`).join('')}</ul></section>
<section id="downloads"><h2>Data files</h2><p>The transformation from the private archive is described in the <a href="${url('data/manifest.json')}">manifest</a>, together with checksums. You can also <a href="${url('experiments/data/')}">browse every measured pair</a>.</p><p>The experimental datasets below are licensed under CC BY 4.0. <code>saifa.json</code>, the recorded SAIFA demonstration, and the manifest are not. <a href="${SITE.license}">Read the license and the list of covered files</a>.</p><div class="table" tabindex="0"><table><thead><tr><th scope="col">File</th><th scope="col" class="num">Rows</th><th scope="col" class="num">Size</th><th scope="col">SHA-256</th></tr></thead><tbody>${files.map((f) => `<tr><td><a href="${url(`data/${f.file}`)}" download>${f.file}</a></td><td class="num">${f.rows}</td><td class="num">${kb(f.bytes)}</td><td><code>${f.sha256.slice(0, 16)}…</code></td></tr>`).join('')}</tbody></table></div></section>`,
  });
}

export const report = ([id, file, title, description], link) => page({
  path: `experiments/${id}/`, title, description,
  body: `<p class="small"><a href="${url('experiments/')}">All experiments</a></p>${markdown(text(file), link)}`,
});

export const dataPage = () => page({
  path: 'experiments/data/', title: 'Measured pairs', description: 'Every matched measurement behind the charts.', wide: true, scripts: ['pairs.js'], styles: ['explorer.css'],
  body: `<p class="small"><a href="${url('experiments/')}">All experiments</a></p><h1>Measured pairs</h1><p class="lead">Each row is one scenario measured with both systems. Select a pair to see all its metrics.</p>
<p>Full precision: <a href="${url('data/observations.csv')}" download>observations.csv</a>, <a href="${url('data/observations.json')}" download>observations.json</a>. Definitions: <a href="${url('data/metrics.json')}">metrics.json</a>.</p>
<div id="pairs"><noscript><p class="notice">This table needs JavaScript. The files above contain the same data.</p></noscript></div>`,
});
