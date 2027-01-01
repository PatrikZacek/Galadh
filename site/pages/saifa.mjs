import { json } from '../../lib/dataset.mjs';
import { esc } from '../../lib/html.mjs';
import { beforeAfter, captures, detail, diff, page, shot, url } from '../layout.mjs';

function reuseTable() {
  const [pull, release] = json('results/saifa.json').evaluations;
  const key = (r) => `${r.requirement}/${r.component}`;
  const after = new Map(release.requirements.items.map((r) => [key(r), r]));
  const cell = (r) => `<td><span class="tag ${r.evidence}">${r.evidence === 'new' ? 'New evidence' : 'Reused'}</span></td>`;
  return `<div class="counts"><div><h4>Pull request #11</h4><p><b>${pull.requirements.new}</b> new <b>${pull.requirements.reused}</b> reused</p></div><div><h4>Release 9</h4><p><b>${release.requirements.new}</b> new <b>${release.requirements.reused}</b> reused</p></div></div>
<div class="table" tabindex="0"><table><caption>Requirements of both stages, from <a href="${url('data/saifa.json')}">saifa.json</a></caption><thead><tr><th scope="col">Requirement</th><th scope="col">Component</th><th scope="col">Pull request #11</th><th scope="col">Release 9</th></tr></thead><tbody>
${pull.requirements.items.toSorted((a, b) => a.component.localeCompare(b.component)).map((r) => `<tr><td>${esc(r.requirement)}</td><td>${r.component}</td>${cell(r)}${cell(after.get(key(r)))}</tr>`).join('\n')}</tbody></table></div>`;
}

export function saifa() {
  const { label, stories } = json('case-studies/saifa/stories.json');
  const all = stories.flatMap((s) => s.steps);
  const step = (s, story, index) => `<section class="step${s.compare ? ' full' : ''}" id="${s.id}" aria-labelledby="${s.id}-title"><div class="words"><p class="position">${story.title} · step ${index + 1} of ${story.steps.length}</p><h3 id="${s.id}-title" tabindex="-1">${esc(s.title)}</h3>
${s.text.map((t) => `<p>${esc(t)}</p>`).join('')}${(s.links ?? []).map(([text, target]) => `<p><a href="${target}">${esc(text)}</a></p>`).join('')}${s.note ? `<p class="small">${esc(s.note)}</p>` : ''}</div>
<div class="shots">${s.diff ? diff() : ''}${s.excerpt ? `<figure class="code"><figcaption><span>Test output</span></figcaption><pre tabindex="0"><code>${esc(s.excerpt)}</code></pre><p class="small">${esc(s.excerptNote)}</p></figure>` : ''}${s.reuse ? reuseTable() : ''}${s.compare ? beforeAfter() : ''}${(s.details ?? []).map((id) => detail(id)).join('')}${s.shots ? `<div class="${s.compare ? 'pair-view' : ''}">${s.shots.map((id) => shot(id, { notes: 'notice' })).join('')}</div>` : ''}</div></section>`;
  return page({
    path: 'saifa/', title: 'SAIFA demo', description: 'Follow one accepted and one refused pull request, step by step.', wide: true, scripts: ['walkthrough.js'],
    body: `<header class="intro"><h1>One fix, one mistake</h1><p class="lead">SAIFA sends mobile robots between a stockroom and a production line. When one leaves with a crate, another has to take its place. Two pull requests changed the rule that picks it.</p><p class="notice">${esc(label)}</p></header>
<div class="walk" data-steps="${all.map((s) => s.id).join(' ')}"><nav class="stories" aria-label="Stories">${stories.map((s) => `<a href="#${s.steps[0].id}" data-story="${s.id}"><strong>${esc(s.title)}</strong><span>${esc(s.summary)}</span></a>`).join('')}</nav>
${stories.map((story) => `<div class="story" data-story="${story.id}"><h2 class="story-title">${esc(story.title)}</h2><ol class="progress">${story.steps.map((s) => `<li><a href="#${s.id}">${esc(s.title)}</a></li>`).join('')}</ol>${story.steps.map((s, i) => step(s, story, i)).join('\n')}</div>`).join('\n')}
<div class="walk-controls" hidden><button type="button" data-go="-1">Back</button><span aria-live="polite"></span><button type="button" data-go="1">Next</button></div></div>
<section><h2>Background</h2><p>The founder built the first SAIFA in his first job, for a real factory. This demonstration uses a new version of the service and a simulator. It is not running at a customer.</p>
<p>Code: <a href="https://github.com/PatrikZacek/saifa-demo">saifa-demo</a>. Data: <a href="${url('data/saifa.json')}">saifa.json</a>. <a href="${url('saifa/timeline/')}">Timeline and notes on the data</a>. <a href="${url('saifa/captures/')}">All images and where they come from</a>.</p></section>`,
  });
}

export const capturePage = () => page({
  path: 'saifa/captures/', title: 'Images and their sources', description: 'Every published image, what it shows and where it comes from.',
  body: `<h1>Images and their sources</h1><p class="lead">All images are unedited crops of the real interface. Notes are always outside the image.</p><p>${esc(json('screenshots/index.json').note)}</p>
${captures().map((s) => `<article class="capture" id="${s.id}"><h2>${esc(s.caption)}</h2>${shot(s.id).replace(/ <a href="[^"]*captures[^"]*">About this image<\/a>/, '')}<p class="small">${esc(s.origin)}</p><p class="small">SHA-256 <code>${s.sha256}</code></p></article>`).join('\n')}`,
});
