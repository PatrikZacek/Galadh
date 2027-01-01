import { detail, page, partner, shot, url } from '../layout.mjs';

const part = (id, question, text, shots) => `<section class="part" id="${id}"><div class="words"><h2>${question}</h2>${text}</div><div class="shots">${shots.map((s) => (s.startsWith('detail:') ? detail(s.slice(7)) : shot(s, { notes: 'why' }))).join('')}</div></section>`;

export const product = () => page({
  path: 'product/', title: 'Product', description: 'The screens an engineer uses to decide whether a change can ship.', wide: true,
  body: `<header class="intro"><h1>From a change to a release you can explain</h1><p class="lead">Galadh finds a new commit, works out what it can affect, runs what is missing and decides against your release requirements. Galadh is a CI/CD platform powered by the Incremental Assurance Engine, IAE. These are its real screens, with data from the recorded demonstration.</p></header>
${part('overview', 'What entered the system?', '<p>Galadh watches the repository and finds new pull requests and pushes. Each one gets its own evaluation, tied to an exact commit.</p>', ['portal-overview', 'detail:overview'])}
${part('impact', 'What can this change affect?', '<p>The engine reads how the components depend on each other. Results stay valid where nothing that matters has changed.</p>', ['pr11-impact'])}
${part('steps', 'What ran?', '<p>A step is either new or reused, and a reused step keeps its original date. While an evaluation runs, the same table shows steps that wait or run. This capture was taken after it finished. Select the image to see all 15 steps.</p>', ['detail:steps'])}
${part('requirements', 'What does the release still need?', '<p>A repository declares what a release requires. Every requirement ends up supported, contradicted or open. An open requirement never counts as a pass. Select the image to see all 17.</p>', ['detail:requirements'])}
${part('release', 'What exactly is running?', '<p>A release names its commit and its evidence. After the deployment, the engine reads back the installed package and calls the service before it records the version as verified. That check is stored in the delivery record and has no screen yet.</p>', ['release-g9'])}
${part('refused', 'What happens to a bad change?', '<p>The decision names the failed test. The previous release keeps running, because no new release is created.</p>', ['detail:refusal', 'detail:failed-test', 'detail:contradicted'])}
<section id="status"><h2>What works today and what is planned</h2><p>The demonstration runs locally on the founder's own .NET project with a simulator. No customer pilot has started. Support for other ecosystems is a product goal and is not available yet.</p><div class="table" tabindex="0"><table><thead><tr><th scope="col">Works today, locally</th><th scope="col">Planned</th></tr></thead><tbody>
<tr><td>Finds pull requests and pushes on GitHub by asking regularly</td><td>Webhooks, so GitHub reports a change immediately</td></tr>
<tr><td>Decides and shows the result in its own portal</td><td>A GitHub status check that can block a merge</td></tr>
<tr><td>Builds and tests .NET components in containers</td><td>Other languages, frameworks and build tools</td></tr>
<tr><td>Releases and deploys to a local container, then verifies it</td><td>Deployment targets used by pilot teams</td></tr>
<tr><td>Runs on one computer</td><td>Hosted operation with separate customers and sign-in</td></tr></tbody></table></div>
<p><a class="button" href="${url('saifa/')}">Walk through both pull requests</a></p></section>
${partner()}`,
});
