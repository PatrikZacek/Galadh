// The two graphs, drawn from the recorded evaluation in results/saifa.json. Home, Architecture and the deck share it.
import { json } from '../lib/dataset.mjs';
import { verdict } from './layout.mjs';

const COMPONENTS = ['fleet', 'api', 'arcl', 'bridge', 'modbus'];
const evaluation = (number) => json('results/saifa.json').evaluations.find((e) => e.id === `pr-${number}-check`);
const mark = { new: '✓', contradicted: '✕', reused: '↺' };
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Which components the change can reach. Unaffected parts are dashed, so the difference does not depend on color. */
export function influence(number) {
  const hit = new Set(evaluation(number).affectedComponents);
  const direct = number === 11 ? ['fleet', 'api'] : ['fleet'];
  const places = { arcl: [0, 96], modbus: [0, 172], fleet: [108, 78], bridge: [108, 150], api: [216, 112] };
  const box = (name, [x, y]) => `<g class="${hit.has(name) ? 'hit' : 'calm'}"><rect x="${x + 1}" y="${y}" width="82" height="34" rx="5"/><text x="${x + 42}" y="${y + 22}">${name}</text></g>`;
  const line = (d, on) => `<path class="${on ? 'hit' : 'calm'}" d="${d}" marker-end="url(#${on ? 'tip-hit' : 'tip'}-${number})"/>`;
  const marker = (id) => `<marker id="${id}-${number}" class="${id}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z"/></marker>`;
  return `<svg class="graph" viewBox="0 0 300 208" role="img" aria-label="The change is in ${direct.join(' and ')}. The api component uses fleet and bridge. Affected: ${[...hit].join(' and ')}. Not affected: ${COMPONENTS.filter((c) => !hit.has(c)).join(', ')}."><defs>${marker('tip')}${marker('tip-hit')}</defs>
${line('M150 36V76', true)}${number === 11 ? line('M212 20C250 20 258 60 258 110', true) : ''}${line('M192 94C206 94 202 122 215 125', true)}${line('M84 110C98 110 94 98 107 96', false)}${line('M84 116C98 118 94 160 107 162', false)}${line('M84 189C98 189 94 176 107 172', false)}${line('M192 167C206 167 202 138 215 134', false)}
<g class="hit file"><rect x="88" y="2" width="124" height="34" rx="17"/><text x="150" y="24">${number === 11 ? 'the fix' : 'SparePolicy.cs'}</text></g>${Object.entries(places).map(([name, at]) => box(name, at)).join('')}</svg>`;
}

function plan(e) {
  const ran = e.steps.filter((s) => s.state === 'finished');
  const rows = e.affectedComponents.toSorted((a) => (a === 'fleet' ? -1 : 1)).map((component) => {
    const steps = ran.filter((s) => s.component === component);
    const { tests } = steps.find((s) => s.tests);
    return `<li><b>${component}</b> ${plural(steps.length, 'step')}<span class="${tests.failed ? 'bad' : ''}">${tests.failed ? `${tests.failed} of ${tests.failed + tests.passed} tests failed` : `${tests.passed} tests passed`}</span></li>`;
  });
  return `<ul class="plan">${rows.join('')}<li><b>source</b> 1 step<span>read the change</span></li></ul><p>${ran.length} of ${e.steps.length} steps ran. ${e.steps.length - ran.length} were reused.</p>`;
}

function assurance(e) {
  const rows = COMPONENTS.map((component) => {
    const items = e.requirements.items.filter((r) => r.component === component).map((r) => (r.state === 'contradicted' ? 'contradicted' : r.evidence)).toSorted((a) => (a === 'contradicted' ? 1 : -1));
    const no = items.filter((i) => i === 'contradicted').length;
    return `<li><b>${component}</b><span class="marks" aria-hidden="true">${items.map((i) => `<i class="${i}">${mark[i]}</i>`).join('')}</span><span class="skip">${items.length} requirements, ${items[0] === 'reused' ? 'earlier evidence still valid' : 'new evidence'}${no ? `, ${no} contradicted` : ''}</span></li>`;
  });
  const has = e.requirements.items.some((r) => r.state === 'contradicted');
  return `<ul class="needs">${rows.join('')}</ul><ul class="key" aria-hidden="true"><li><i class="new">✓</i>new evidence</li>${has ? '<li><i class="contradicted">✕</i>contradicted</li>' : ''}<li><i class="reused">↺</i>earlier evidence, still valid</li></ul>`;
}

/** Influence graph, execution plan, assurance graph and decision, from left to right. */
export function trace(number, caption, next) {
  const e = evaluation(number);
  const no = e.requirements.items.filter((r) => r.state === 'contradicted').length;
  const stage = (question, name, content) => `<li><p class="ask">${question}</p><p class="term">${name}</p>${content}</li>`;
  return `<figure class="trace"><ol>${stage('What can it reach?', 'Influence graph', `${influence(number)}<p>${e.affectedComponents.length} of ${COMPONENTS.length} components. Arrows point to the component that uses the other one.</p>`)}
${stage('What has to run?', 'Execution plan', plan(e))}
${stage(`Is every requirement met?`, 'Assurance graph', assurance(e))}
${stage('Can it ship?', 'Release decision', `<p class="answer">${verdict(!no, no ? 'Refused' : 'Accepted')}</p><p>${no ? `${no} of ${e.requirements.total} requirements are contradicted. One would be enough.` : `All ${e.requirements.total} requirements are supported.`}</p><p>${e.secondsToDecision} s after the pull request was opened.</p>${next ? `<p>${next}</p>` : ''}`)}</ol>${caption ? `<figcaption>${caption}</figcaption>` : ''}</figure>`;
}

/** All requirements of an evaluation with the origin of their evidence. */
export function requirementTable(number) {
  const e = evaluation(number);
  const day = e.steps.find((s) => s.state === 'reused').startedAt.slice(0, 10);
  const same = e.steps.filter((s) => s.state === 'reused').every((s) => s.startedAt.startsWith(day));
  if (!same) throw new Error('Reused steps have different dates');
  const origin = (r) => (r.evidence === 'new' ? 'New, for this commit' : `Earlier result from ${new Date(day).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' })}. Nothing that changed can influence it`);
  return `<div class="table" tabindex="0"><table><thead><tr><th scope="col">Component</th><th scope="col">Requirement</th><th scope="col">State</th><th scope="col">Evidence</th></tr></thead><tbody>${COMPONENTS.flatMap((c) => e.requirements.items.filter((r) => r.component === c)).map((r) => `<tr><td>${r.component}</td><td>${r.requirement}</td><td>${r.state === 'contradicted' ? '<strong class="nowrap">✕ Contradicted</strong>' : '<span class="nowrap">✓ Supported</span>'}</td><td>${origin(r)}</td></tr>`).join('')}</tbody></table></div>`;
}
