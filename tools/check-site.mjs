// Opens the built site in a real browser and tests it like a visitor would. Exit status 1 means a failure.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { ROOT, json, parseCsv } from '../lib/dataset.mjs';
import { measureDeck, WIDE_FONT } from './deck-fit.mjs';
import { SITE } from '../site/config.mjs';
import { launch, wait } from './browser.mjs';
import { serve } from './serve.mjs';

const DIST = path.join(ROOT, 'dist');
const failures = [];
const check = (condition, message) => { if (!condition) { failures.push(message); console.log(`FAIL ${message}`); } };
const pages = readdirSync(DIST, { recursive: true }).map(String).filter((f) => f.endsWith('index.html')).map((f) => f.replaceAll('\\', '/').replace('index.html', '')).toSorted();
const html = new Map(pages.map((p) => [p, readFileSync(path.join(DIST, p, 'index.html'), 'utf8')]));

// Links between pages, files and anchors. Anchors that scripts create later are tested in the browser below.
const dynamic = /^(experiments\/#(b0|b1|slower|work|cpu|scaling|storage|recovery)$|experiments\/data\/#)/;
for (const [from, content] of html) {
  const ids = [...content.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  check(new Set(ids).size === ids.length, `/${from}: duplicate id`);
  check((content.match(/<h1[ >]/g) ?? []).length === 1, `/${from}: needs exactly one h1`);
  for (const [, target] of content.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const resolved = new URL(target.replaceAll('&amp;', '&'), SITE.url + from);
    if (!resolved.href.startsWith(SITE.url)) { check(resolved.protocol === 'https:' || target === SITE.partner.href, `/${from}: ${target} is not https`); continue; }
    const file = resolved.pathname.slice(SITE.base.length);
    const found = html.has(file) || (file && !file.endsWith('/') && existsSync(path.join(DIST, file)));
    check(found, `/${from}: broken link ${target}`);
    if (found && resolved.hash && html.has(file) && !dynamic.test(file + resolved.hash)) check(html.get(file).includes(` id="${resolved.hash.slice(1)}"`), `/${from}: missing anchor ${target}`);
  }
}
console.log(`Checked links on ${pages.length} pages.`);

const server = await serve();
const browser = await launch();
const clean = (page, where) => {
  for (const error of page.errors) check(false, `${where}: console error ${error}`);
  for (const request of page.requests) check(request.startsWith(server.url) || /^(data|blob|about):/.test(request), `${where}: request to ${request}`);
};
try {
  await Promise.all([[390, 844], [768, 1024], [1366, 768], [1440, 900]].map(async ([width, height]) => {
    const page = await browser.page({ width, height });
    for (const target of pages) {
      await page.goto(server.url + target);
      await wait(target.startsWith('experiments/') ? 250 : 50);
      const report = await page.evaluate(`(() => {
        const small = [...document.querySelectorAll('p, li, td, th, a, span, label, button, code')].filter((e) => e.offsetParent && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 12).map((e) => e.tagName + ' ' + e.textContent.trim().slice(0, 30));
        const broken = [...document.images].filter((i) => i.complete && i.src && !i.naturalWidth && i.offsetParent).length;
        return { wide: document.documentElement.scrollWidth - innerWidth, small, broken, unnamed: [...document.querySelectorAll('a, button')].filter((e) => !(e.textContent.trim() || e.getAttribute('aria-label'))).length, alt: [...document.images].filter((i) => !i.hasAttribute('alt')).length };
      })()`);
      const where = `/${target} at ${width} px`;
      check(report.wide <= 0, `${where}: content is ${report.wide} px too wide`);
      check(!report.small.length, `${where}: text under 12 px in ${report.small.join(' | ')}`);
      check(!report.broken, `${where}: broken images`);
      check(!report.unnamed && !report.alt, `${where}: link, button or image without a name`);
    }
    await page.goto(server.url);
    const hero = await page.evaluate("(() => { const b = document.querySelector('.hero .button').getBoundingClientRect(); return [b.bottom, innerHeight]; })()");
    check(hero[0] <= hero[1], `home at ${width} px: the primary action ends at ${Math.round(hero[0])} of ${hero[1]} px`);
    // The end of every step has to be reachable above the sticky controls.
    for (const id of json('case-studies/saifa/stories.json').stories.flatMap((s) => s.steps.map((step) => step.id))) {
      await page.goto(`${server.url}saifa/?v=${id}-${width}#${id}`);
      const end = await page.evaluate("(async () => { const step = document.querySelector('.step.active'); for (const i of step.querySelectorAll('img')) { i.loading = 'eager'; await i.decode(); } const last = [...step.querySelectorAll('p, li, td, .source')].filter((e) => e.offsetParent).sort((a, b) => a.getBoundingClientRect().bottom - b.getBoundingClientRect().bottom).at(-1); document.querySelector('.walk').scrollIntoView({ block: 'end' }); return [step.id, last.getBoundingClientRect().bottom, document.querySelector('.walk-controls').getBoundingClientRect().top]; })()");
      check(end[0] === id && end[1] <= end[2] + 1, `${id} at ${width} px: the end is covered by the controls (${end})`);
    }
    const pair = await page.evaluate("(async () => { location.hash = '#ship-8'; await new Promise((r) => setTimeout(r, 150)); return [...document.querySelectorAll('.step.active .crop-view')].map((v) => { const i = v.querySelector('img').getBoundingClientRect(); const b = v.getBoundingClientRect(); return [b.width, b.height, i.width, b.left - i.left, b.top - i.top].map(Math.round).join(); }); })()");
    check(pair.length === 2 && pair[0] === pair[1], `before and after at ${width} px: different crop or scale ${pair.join(' / ')}`);
    clean(page, `${width} px`);
    await page.close();
  }));
  console.log('Checked every page and every step at 390, 768, 1366 and 1440 px.');

  await Promise.all([
    async () => {
      const page = await browser.page();
      const at = () => page.evaluate("document.querySelector('.step.active').id");
      await page.goto(`${server.url}saifa/`);
      check(await at() === 'ship-1', 'walkthrough: starts with the first step');
      await page.evaluate("document.querySelector('[data-go=\"1\"]').click()");
      await wait(100);
      check(await at() === 'ship-2', 'walkthrough: Next');
      await page.press('ArrowRight');
      await wait(100);
      check(await at() === 'ship-3', 'walkthrough: right arrow key');
      await page.evaluate('history.back()');
      await wait(200);
      check(await at() === 'ship-2', 'walkthrough: browser Back');
      for (const id of ['reject-3', 'reuse-1']) {
        await page.goto(`${server.url}saifa/?v=${id}#${id}`);
        check(await at() === id, `walkthrough: direct link to ${id}`);
      }
      await page.goto(`${server.url}saifa/?v=zoom#reject-3`);
      await page.evaluate("document.querySelector('.step.active [data-zoom]').focus()");
      await page.press('Enter');
      await wait(200);
      check(await page.evaluate("document.querySelector('dialog').open"), 'zoom: opens with Enter');
      const first = await page.evaluate("document.querySelector('dialog img').src");
      await page.evaluate("document.querySelector('[data-move=\"1\"]').click()");
      check(await page.evaluate("document.querySelector('dialog img').src") !== first, 'zoom: next image');
      await page.press('Escape');
      await wait(100);
      check(await page.evaluate("!document.querySelector('dialog').open && document.activeElement.matches('[data-zoom]')"), 'zoom: Escape closes it and returns the focus');
      clean(page, 'walkthrough');
    },
    async () => {
      const page = await browser.page();
      await page.goto(`${server.url}experiments/`);
      await wait(400);
      const expected = json('results/observations.json').rows.filter((r) => r.campaign === 'governance-step-5' && r.track === 'governance' && r.metrics.governanceNet.iae > r.metrics.governanceNet.baseline);
      const state = () => page.evaluate(`(() => { const s = document.getElementById('slower'); return { rows: s.querySelectorAll('.plot .row').length, table: s.querySelectorAll('tbody tr').length, count: s.querySelector('.count').textContent }; })()`);
      const slower = await state();
      check(slower.rows === expected.length && slower.table === expected.length && slower.count.startsWith(`${expected.length} of 50`), `slower filter: ${JSON.stringify(slower)}, expected ${expected.length}`);
      const scenarios = new Set(expected.map((r) => r.scenario));
      for (const name of ['warm', 'discovery-warm', 'p2-positive', 'p2-adverse', 'image', 'veto', 'withdraw', 'timer']) check(scenarios.has(name), `slower filter: ${name} is missing`);
      await page.evaluate(`(() => { const s = document.querySelectorAll('#slower select'); s[3].value = 'all'; s[3].dispatchEvent(new Event('change')); s[2].value = '1'; s[2].dispatchEvent(new Event('change')); })()`);
      const all = await state();
      check(all.rows === 25 && all.table === 25, `filters: plot and table show 25 rows, found ${all.rows} and ${all.table}`);
      const csv = await page.evaluate(`new Promise((resolve) => { const create = URL.createObjectURL; URL.createObjectURL = (blob) => { blob.text().then(resolve); return create(blob); }; HTMLAnchorElement.prototype.click = () => {}; [...document.querySelectorAll('#slower button')].find((b) => b.textContent === 'Download CSV').click(); })`);
      check(parseCsv(csv).length === 25 && parseCsv(csv).every((r) => r.pass === '1'), 'download: CSV has the filtered rows');
      const saved = await page.evaluate(`new Promise((resolve) => { const create = URL.createObjectURL; URL.createObjectURL = (blob) => { blob.text().then(resolve); return create(blob); }; [...document.querySelectorAll('#slower button')].find((b) => b.textContent === 'Download JSON').click(); })`);
      const shown = await page.evaluate("[...document.querySelectorAll('#slower tbody tr')].map((r) => r.firstChild.textContent)");
      check(JSON.stringify(JSON.parse(saved).rows.map((r) => r.pair_id)) === JSON.stringify(shown) && JSON.stringify(parseCsv(csv).map((r) => r.pair_id)) === JSON.stringify(shown), 'download: CSV and JSON have the same rows as the table');
      // Every combination of filters, with the right singular and plural.
      const words = await page.evaluate(`(() => { const bad = []; let seen = 0; const sizes = new Set(); for (const section of document.querySelectorAll('.chart')) { const inputs = [...section.querySelectorAll('select')]; const walk = (i) => { if (i < inputs.length) { for (const o of inputs[i].options) { inputs[i].value = o.value; inputs[i].dispatchEvent(new Event('change')); walk(i + 1); } return; } if (!section.querySelector('.count')) return; seen++; const rows = section.querySelectorAll('tbody tr').length; sizes.add(Math.min(rows, 2)); const text = [section.querySelector('.count').textContent, section.querySelector('summary').textContent, section.querySelector('.plot').getAttribute('aria-label')].join(' '); if (/\\b1 (totals|rows|pairs|matched pairs|differences|operations|history sizes)\\b/.test(text) || /\\b(0|[2-9]|\\d\\d+) (total|row|pair|matched pair|measured pair)\\b/.test(text) || !section.querySelector('summary').textContent.includes(' ' + rows + ' ')) bad.push(section.id + ': ' + text); }; walk(0); } return { bad, seen, sizes: [...sizes].sort() }; })()`);
      check(!words.bad.length && words.seen > 50 && words.sizes.includes(1) && words.sizes.includes(2), `filters: wrong count or plural ${JSON.stringify(words).slice(0, 400)}`);
      console.log(`Checked ${words.seen} filter combinations.`);
      await page.goto(`${server.url}experiments/?v=again`);
      await wait(400);
      await page.evaluate("document.querySelector('#b0 .plot').focus()");
      await page.press('ArrowDown');
      check(await page.evaluate("!document.querySelector('.tip').hidden && document.querySelector('.tip').textContent.includes('392.29')"), 'chart: arrow keys read a row');
      await page.evaluate("document.getElementById('recalculate-button').click()");
      for (let i = 0; i < 40 && !(await page.evaluate("document.getElementById('recalculate-result').dataset.state")); i++) await wait(50);
      check(await page.evaluate("document.getElementById('recalculate-result').dataset.state") === 'match', 'recalculate: published data match');
      await page.evaluate(`(() => { const real = fetch; delete document.getElementById('recalculate-result').dataset.state; window.fetch = async (input, options) => { const response = await real(input, options); if (!String(input).endsWith('observations.json')) return response; const data = await response.json(); data.rows[3].metrics.machineFeedback.iae += 1000; return new Response(JSON.stringify(data)); }; document.getElementById('recalculate-button').click(); })()`);
      for (let i = 0; i < 40 && !(await page.evaluate("document.getElementById('recalculate-result').dataset.state")); i++) await wait(50);
      check(await page.evaluate("document.getElementById('recalculate-result').dataset.state") === 'mismatch', 'recalculate: changed data are reported');
      await page.goto(`${server.url}experiments/data/#${expected[0].id}`);
      await wait(300);
      check(await page.evaluate("document.querySelectorAll('.pairs tr[data-id]').length === 320 && document.querySelectorAll('.pairs .detail').length === 1"), 'pairs: direct link opens one of 320 pairs');
      clean(page, 'experiments');
    },
    async () => {
      const page = await browser.page();
      await page.goto(`${server.url}pitch/`);
      const at = () => page.evaluate("document.querySelector('.slide.active').id");
      await page.press('ArrowRight');
      await wait(100);
      check(await at() === 'slide-2', 'deck: right arrow key');
      await page.press('End');
      await wait(100);
      check(await at() === 'slide-12', 'deck: End');
      await page.evaluate('history.back()');
      await wait(200);
      check(await at() === 'slide-2', 'deck: browser Back');
      const outside = await page.evaluate(`[...document.querySelectorAll('.deck a')].filter((a) => a.href.startsWith('${SITE.url}')).map((a) => a.href)`);
      check(!outside.length, `deck: links leave the preview for the public site: ${outside.join(', ')}`);
      for (let n = 1; n <= 12; n++) { await page.goto(`${server.url}pitch/?v=${n}#slide-${n}`); check(await at() === `slide-${n}`, `deck: direct link to slide ${n}`); }
      const pdf = await page.evaluate(`fetch('${server.url}pitch/Galadh-Pitch-Deck.pdf').then(async (r) => [r.status, (await r.arrayBuffer()).byteLength])`);
      check(pdf[0] === 200 && pdf[1] > 50000, 'deck: PDF download');
      clean(page, 'deck');
    },
    // One slide at a time from 960 px, one long column below. The wide font shows on every computer what a visitor without the usual fonts sees.
    ...[[1440, 900], [1366, 768], [960, 768], [959, 768], [768, 1024], [390, 844]].flatMap(([width, height]) => [undefined, WIDE_FONT].map((font) => async () => {
      for (const problem of await measureDeck(browser, server.url, { width, height, font })) check(false, problem);
    })),
    // The measurement has to notice a slide that is too large, otherwise a pass means nothing.
    async () => {
      for (const [width, height] of [[1440, 900], [390, 844]]) {
        const found = await measureDeck(browser, server.url, { width, height, oversized: 1 });
        check(found.some((f) => f.includes('slide-1:') && f.includes('oversized')) && found.every((f) => f.includes('slide-1:') || f.includes('the page is')), `deck at ${width} px: an oversized element was not reported: ${found.join('; ')}`);
      }
    },
  ].map((run) => run()));
  console.log('Checked every slide at 1440, 1366, 960, 959, 768 and 390 px, with the local font and a wide one.');
  console.log('Checked the walkthrough, zoom, charts, filters, downloads, recalculation and deck.');
} finally {
  await browser.close();
  server.close();
}
console.log(failures.length ? `\n${failures.length} ${failures.length === 1 ? 'problem' : 'problems'} found.` : '\nThe site passed all checks.');
process.exit(failures.length ? 1 : 0);
