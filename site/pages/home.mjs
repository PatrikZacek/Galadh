import { json } from '../../lib/dataset.mjs';
import { percent, seconds, select, sum } from '../../lib/metrics.mjs';
import { SITE } from '../config.mjs';
import { detail, diff, page, partner, url, verdict } from '../layout.mjs';
import { trace } from '../trace.mjs';

export function home() {
  const { rows } = json('results/observations.json');
  const { components, evaluations, deployment } = json('results/saifa.json');
  const [fix, release, regression] = evaluations;
  const tests = (e) => e.steps.filter((s) => s.tests).map((s) => `${s.component}: ${s.tests.failed ? `${s.tests.failed} of ${s.tests.passed + s.tests.failed} failed` : `${s.tests.passed} passed`}`).join(' <br>');
  const result = (track, metric) => [1, 2].map((pass) => sum(select(rows, { campaign: 'governance-step-5', track, pass }), metric));
  const fixed = result('fixed-p1', 'machineFeedback');
  const row = (label, a, b) => `<tr><th scope="row">${label}</th><td>${a}</td><td>${b}</td></tr>`;
  const proof = [
    [`${fix.affectedComponents.length} of ${components.length}`, 'Components affected by PR #11', `${url('saifa/')}#ship-3`],
    [`${release.requirements.reused} of ${release.requirements.total}`, 'Release requirements met by earlier evidence after the merge', `${url('saifa/')}#reuse-1`],
    [`${deployment.secondsFromMergeToVerified} s`, 'From human merge to verified deployment', `${url('saifa/timeline/')}#release-timeline-december-31-2026-utc`],
  ];
  return page({
    path: '', title: 'Galadh · CI/CD for teams building with AI agents', description: 'Galadh identifies what each change affects, runs the builds and tests that need fresh results, and verifies the version it deploys.', wide: true,
    body: `<section class="hero"><div><h1>CI/CD for teams building with AI agents.</h1>
<p class="lead">AI agents can write code faster than teams can review it. Galadh identifies what each change affects, runs the builds and tests that need fresh results, and verifies the version it deploys.</p><p class="lead strong">Every release comes with an explanation.</p>
<p class="actions"><a class="button" href="${url('saifa/')}#ship-1">Follow the two pull requests</a><a class="button quiet" href="${url('experiments/')}">See the measurements</a></p></div>
<aside class="proof" aria-labelledby="proof-title"><h2 id="proof-title">Recorded local SAIFA demo · PR #11 and release 9</h2><ul>${proof.map(([value, label, target]) => `<li><a href="${target}"><b>${value}</b><span>${label}</span></a></li>`).join('')}</ul></aside></section>

<section class="question" id="one-line"><div><h2>An agent changed one line. Should it ship?</h2><p>We introduced this mistake on purpose, in <a href="${SITE.demo}/pull/12">pull request #12</a>. SAIFA sends mobile robots between a stockroom and a production line. The shorter line stops asking whether a robot is online, so a robot that lost its connection counts as available and the next crate waits for it.</p></div>
${diff()}</section>

<section id="trace"><h2>One file, two graphs, one decision</h2><p class="lead">One graph shows what a change can reach. The other shows what a release needs and which evidence supports it. Galadh compares them and runs only what is missing.</p>
${trace(12, 'The edit in <code>SparePolicy.cs</code> reaches <code>fleet</code>, and <code>api</code> uses <code>fleet</code>. Their eight requirements need fresh evidence. Nothing that changed can influence <code>arcl</code>, <code>bridge</code> or <code>modbus</code>, so nine earlier results still apply. One failed test contradicts two requirements of <code>fleet</code>, and Galadh refuses the change.')}
<p><a href="${url('saifa/')}#reject-3">See the failed test</a> · <a href="${url('architecture/')}#two-graphs">How the two graphs work</a> · <a href="${SITE.demo}/pull/11">The pull request that was deployed, #11</a></p></section>

<section class="seen"><div><h2>The engineer sees the reason</h2><p>Galadh refused pull request #12 after ${regression.secondsToDecision} seconds. The previous release kept running.</p><p><a href="${url('product/')}">All product screens</a></p></div>${detail('refusal')}</section>

<section><h2>Same reuse, opposite decisions</h2><p>Both pull requests reused the same amount of evidence. The results of the new checks decided.</p>
<div class="table" tabindex="0"><table class="compare"><thead><tr><td></td><th scope="col">#11, the fix ${verdict(true, 'Accepted')}</th><th scope="col">#12, the regression ${verdict(false, 'Refused')}</th></tr></thead><tbody>
${row('What can be affected', 'api and fleet, 2 of 5 components', 'api and fleet, 2 of 5 components')}
${row('Requirements with new evidence', `${fix.requirements.new} of ${fix.requirements.total}`, `${regression.requirements.new} of ${regression.requirements.total}`)}
${row('Requirements met by earlier results', `${fix.requirements.reused} of ${fix.requirements.total}`, `${regression.requirements.reused} of ${regression.requirements.total}`)}
${row('Tests that ran', tests(fix), tests(regression))}
${row('From opening to decision', `${fix.secondsToDecision} s`, `${regression.secondsToDecision} s`)}
${row('What happened next', `The founder merged it. Galadh deployed release 9, read back the installed package and called the service, ${deployment.secondsFromMergeToVerified} s after the merge.`, 'Closed without a merge. Release 9 kept running.')}
${row('Code', `<a href="${SITE.demo}/pull/11">Pull request #11</a>`, `<a href="${SITE.demo}/pull/12">Pull request #12</a>`)}
</tbody></table></div><p class="small">Recorded on December 31, 2026 in a local demonstration with a simulator. Source: <a href="${url('data/saifa.json')}">saifa.json</a>.</p></section>

<section class="split"><div><h2>Reuse needs a reason</h2><p>Many pipelines run everything again or skip work by rules the team has to maintain. Galadh starts from what a release requires and keeps the reason for every result it uses again.</p><p><a href="${url('saifa/')}#reuse-2">See a reason in the product</a></p></div>
<div><h2>Measured, including the losses</h2><p>In the latest campaign, the total time to complete machine reports was ${seconds(fixed[0].iae, 0)} and ${seconds(fixed[1].iae, 0)} seconds, against ${seconds(fixed[0].baseline, 0)} and ${seconds(fixed[1].baseline, 0)} for an optimized task runner. That is ${percent(fixed[0].deltaPercent, 1)} and ${percent(fixed[1].deltaPercent, 1)}.</p>
<p>Requests with nothing to run were 1.0 to 1.5 seconds slower than the governance baseline, and the engine used more controller CPU.</p><p><a href="${url('experiments/')}#slower">See every slower scenario</a></p></div></section>

<section id="founder" class="founder"><h2>Who builds it</h2><div><p class="who"><strong>Patrik Žáček</strong> <a href="${SITE.linkedin}" aria-label="Patrik Žáček on LinkedIn">LinkedIn</a> <a href="${SITE.profile}" aria-label="Patrik Žáček on GitHub">GitHub</a></p><p>In my first job I built software and a control cabinet for mobile robots that carried parts from a stockroom to a production line. A worker loaded a crate and pressed a button for a destination. Everything else was the job of the software.</p>
<p>Later I worked on enterprise delivery. With AI agents I now write more code than I can comfortably review, and I want the release decision to be as clear as that button. My public research project is <a href="${SITE.anam}">Anam</a>.</p>
</div></section>
${partner()}`,
  });
}
