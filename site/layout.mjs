import { json } from '../lib/dataset.mjs';
import { esc } from '../lib/html.mjs';
import { NAVIGATION, SITE } from './config.mjs';

export const url = (path = '') => `${SITE.base}${path}`;
const shots = new Map(json('screenshots/index.json').screenshots.map((s) => [s.id, s]));
const details = new Map(json('screenshots/details.json').details.map((d) => [d.id, d]));
const provenance = json('screenshots/index.json').provenance;

const sourceLine = (s) => `<span class="source">${s.kind === 'recorded' ? 'Recorded December 31, 2026' : 'Local reproduction, January 1, 2027'} · ${esc(s.source)}. <a href="${url('saifa/captures/')}#${s.id}">About this image</a></span>`;

/** An enlarged part of a capture with numbered outlines. The explanations stay outside the image, and the link opens the whole capture. */
export function detail(id, { title, source = true } = {}) {
  const d = details.get(id);
  const s = shots.get(d.shot);
  const [x, y, w, h] = d.crop;
  const [nx, ny, nw, nh] = d.narrow;
  const percent = (value, whole) => `${((100 * value) / whole).toFixed(3)}%`;
  const marks = d.marks.map(({ box: [left, top, width, height] }, i) => `<i class="mark" style="left:${percent(left, s.width)};top:${percent(top, s.height)};width:${percent(width, s.width)};height:${percent(height, s.height)}">${d.badge ? `<b>${i + 1}</b>` : ''}</i>`).join('');
  const gutter = d.badge ? '' : d.marks.map(({ box }, i) => `<b class="number-mark" aria-hidden="true" style="--by:${box[1]}">${i + 1}</b>`).join('');
  return `<figure class="detail${d.badge ? ` ${d.badge}` : ''}"><a class="zoom" href="${url(`screenshots/${s.file}`)}" data-zoom data-caption="${esc(s.caption)}" aria-label="Open the full image: ${esc(s.caption)}">
<span class="crop-frame" style="--x:${x};--y:${y};--w:${w};--h:${h};--nx:${nx};--ny:${ny};--nw:${nw};--nh:${nh};--iw:${s.width}">${gutter}<span class="crop-view"><span class="layer"><img src="${url(`screenshots/${s.file}`)}" width="${s.width}" height="${s.height}" alt="${esc(s.alt)}" decoding="async"><span aria-hidden="true">${marks}</span></span></span></span></a>
<figcaption>${title ? `<strong>${esc(title)}</strong>` : ''}<ol class="callouts">${d.marks.map((m) => `<li>${esc(m.text)}</li>`).join('')}</ol>${source ? sourceLine(s) : ''}</figcaption></figure>`;
}

/** The floor before and after the fix, with the same crop, scale and labels. */
export const beforeAfter = () => `<div class="pair-view">${detail('floor-before', { title: 'Before the fix' })}${detail('floor-after', { title: 'After the fix' })}</div>`;

export const partner = () => `<section class="partner" id="design-partner"><div><p class="stage">Working prototype. Seeking first design partners.</p><h2>Become a design partner</h2></div><div><p class="lead">We’re starting with .NET for our first pilots. Our goal is to help teams verify releases across the languages, frameworks, and build tools they use.</p><p>Start with one repository. Run Galadh alongside your current pipeline, compare decisions on the same commits, and choose one release to verify together.</p><p><a class="button" href="${SITE.partner.href}">${SITE.partner.label}</a> <span class="nowrap">${SITE.partner.text}</span></p></div></section>`;

/** A capture with its notes outside the image. Selecting it opens the zoom view. Notes: both, notice, why or none. */
export function shot(id, { eager = false, notes = 'both' } = {}) {
  const s = shots.get(id);
  if (!s) throw new Error(`Unknown screenshot: ${id}`);
  return `<figure class="shot">
<a class="zoom${s.height > 3000 ? ' tall' : ''}" href="${url(`screenshots/${s.file}`)}" data-zoom data-caption="${esc(s.caption)}" aria-label="Enlarge: ${esc(s.caption)}">
<img src="${url(`screenshots/${s.file}`)}" width="${s.width}" height="${s.height}" style="max-width:min(100%,${Math.round(s.width * 0.6)}px)" alt="${esc(s.alt)}" ${eager ? '' : 'loading="lazy" '}decoding="async"></a>
<figcaption><strong>${esc(s.caption)}</strong>${notes === 'both' ? `<dl><dt>Notice</dt><dd>${esc(s.notice)}</dd><dt>Why it matters</dt><dd>${esc(s.why)}</dd></dl>` : notes === 'none' ? '' : `<p>${esc(s[notes])}</p>`}
${sourceLine(s)}</figcaption></figure>`;
}
export const captures = () => [...shots.values()].map((s) => ({ ...s, origin: provenance[s.kind] }));

export const verdict = (accepted, label) => `<span class="verdict ${accepted ? 'yes' : 'no'}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${accepted ? 'M3 8.5l3.2 3L13 4.5' : 'M4 4l8 8M12 4l-8 8'}"/></svg>${esc(label)}</span>`;

export const diff = () => `<figure class="code"><figcaption><span>src/Saifa.Fleet/SparePolicy.cs</span><a href="${SITE.demo}/pull/12/files">Pull request #12</a></figcaption>
<pre tabindex="0"><code><span class="del"><b>−</b> public static bool StillAvailable(FleetRobot? spare) =&gt; spare is { Online: true } &amp;&amp; spare.Status.IsDocked;</span><span class="add"><b>+</b> public static bool StillAvailable(FleetRobot? spare) =&gt; spare is { Status.IsDocked: true };</span></code></pre></figure>`;

export function page({ path, title, description, body, scripts = [], styles = [], wide = false, bare = false }) {
  const section = NAVIGATION.findLast(([target]) => (target ? path.startsWith(target) : path === ''));
  const full = path ? `${title} · Galadh` : title;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(full)}</title>
<meta name="description" content="${esc(description)}">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#101214">
<link rel="canonical" href="${SITE.url}${path}">
<meta property="og:title" content="${esc(full)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE.url}${path}">
<meta property="og:image" content="${SITE.url}assets/preview.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${url('assets/favicon.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="${url('assets/ikona-180.png')}">
<link rel="stylesheet" href="${url('assets/site.css')}">
${styles.map((s) => `<link rel="stylesheet" href="${url(`assets/${s}`)}">`).join('\n')}
<script type="module" src="${url('assets/site.js')}"></script>
${scripts.map((s) => `<script type="module" src="${url(`assets/${s}`)}"></script>`).join('\n')}
</head>
<body${bare ? ' class="bare"' : ''}>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><a class="brand" href="${url()}" aria-label="Galadh home"><img src="${url('assets/logo.svg')}" alt="" width="1195" height="319"></a>
<nav aria-label="Main">${NAVIGATION.map(([target, label]) => `<a href="${url(target)}"${section?.[0] === target ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav></header>
<main id="main"${wide ? ' class="wide"' : ''}>
${body}
</main>
<footer class="bottom"><p><a href="${SITE.repository}">Repository</a> <a href="${url('experiments/protocol/')}">Measurement protocol</a> <a href="${url('#founder')}">Founder</a> <a href="${url('#design-partner')}">Become a design partner</a> <a href="${SITE.feedback}">Project feedback (public GitHub issue)</a></p></footer>
</body>
</html>
`;
}
