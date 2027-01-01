// Builds the whole site into dist/. Everything comes from versioned files in this repository.
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, dataFiles, text } from '../lib/dataset.mjs';
import { markdown } from '../lib/html.mjs';
import { SITE } from '../site/config.mjs';
import { page, url } from '../site/layout.mjs';
import { architecture } from '../site/pages/architecture.mjs';
import { REPORTS, dataPage, experiments, report } from '../site/pages/experiments.mjs';
import { home } from '../site/pages/home.mjs';
import { pitch } from '../site/pages/pitch.mjs';
import { product } from '../site/pages/product.mjs';
import { capturePage, saifa } from '../site/pages/saifa.mjs';

const DIST = path.join(ROOT, 'dist');
/** Turns a link between files of the repository into a link between pages of the site. */
const linkFrom = (folder) => (target) => {
  if (/^(https?:|#)/.test(target)) return target.startsWith(SITE.url) ? url(target.slice(SITE.url.length)) : target;
  const file = path.posix.normalize(path.posix.join(folder, target));
  const known = REPORTS.find(([, source]) => source === file);
  if (known) return url(`experiments/${known[0]}/`);
  if (file.startsWith('results/')) return url(`data/${file.slice(8)}`);
  if (!existsSync(path.join(ROOT, file))) throw new Error(`Broken link in ${folder}: ${target}`);
  return file === 'screenshots/index.json' ? url(file) : `${SITE.repository}/blob/main/${file}`;
};
const write = (target, content) => {
  const file = path.join(DIST, target);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
};

rmSync(DIST, { recursive: true, force: true });
const pages = {
  '': home(), 'product/': product(), 'saifa/': saifa(), 'saifa/captures/': capturePage(), 'experiments/': experiments(), 'experiments/data/': dataPage(),
  'saifa/timeline/': page({ path: 'saifa/timeline/', title: 'SAIFA timeline', description: 'What happened on December 31, 2026 and where each time comes from.', body: markdown(text('case-studies/saifa/README.md'), linkFrom('case-studies/saifa')) }),
  'architecture/': architecture(linkFrom('architecture')), 'pitch/': pitch(),
  ...Object.fromEntries(REPORTS.map((entry) => [`experiments/${entry[0]}/`, report(entry, linkFrom(path.posix.dirname(entry[1])))])),
};
for (const [target, html] of Object.entries(pages)) write(`${target}index.html`, html);
write('404.html', page({ path: '404', title: 'Page not found', description: 'This page does not exist.', body: `<h1>Page not found</h1><p class="lead">This address does not exist. <a href="${url()}">Go to the home page</a>.</p>` }));
write('sitemap.txt', `${Object.keys(pages).map((p) => SITE.url + p).join('\n')}\n`);

cpSync(path.join(ROOT, 'site/assets'), path.join(DIST, 'assets'), { recursive: true });
copyFileSync(path.join(ROOT, 'lib/metrics.mjs'), path.join(DIST, 'assets/metrics.js'));
mkdirSync(path.join(DIST, 'data'), { recursive: true });
for (const name of [...dataFiles(), 'manifest.json']) write(`data/${name}`, text(`results/${name}`));
mkdirSync(path.join(DIST, 'screenshots'), { recursive: true });
for (const name of readdirSync(path.join(ROOT, 'screenshots')).filter((n) => /\.(webp|json)$/.test(n))) copyFileSync(path.join(ROOT, 'screenshots', name), path.join(DIST, 'screenshots', name));
const pdf = path.join(ROOT, 'pitch/Galadh-Pitch-Deck.pdf');
if (existsSync(pdf)) copyFileSync(pdf, path.join(DIST, 'pitch/Galadh-Pitch-Deck.pdf'));
console.log(`Built ${Object.keys(pages).length} pages into dist/.`);
