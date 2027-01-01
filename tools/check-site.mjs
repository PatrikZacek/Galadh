// Opens the built site in a real browser and tests it like a visitor would. Exit status 1 means a failure.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { ROOT, json, parseCsv } from '../lib/dataset.mjs';
import { LOOSE_HEADINGS, measureDeck, WIDE_FONT } from './deck-fit.mjs';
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
    // The main action on Home opens the introduction. Links to a step keep going to the step.
    ...[[1440, 900], [390, 844]].map(([width, height]) => async () => {
      const page = await browser.page({ width, height });
      const where = `demo entry at ${width} px`;
      const view = () => page.evaluate("(() => { const walk = document.querySelector('.walk'); const box = (s) => document.querySelector(s).getBoundingClientRect(); return { path: location.pathname + location.hash, scroll: scrollY, step: document.querySelector('.step.active')?.id, title: box('h1').top >= 0 && box('h1').bottom <= innerHeight, order: !!walk && box('h1').bottom <= box('.notice').top && box('.notice').bottom <= box('.stories').top && box('.stories').bottom <= box('.step.active').top, stories: [...document.querySelectorAll('.stories a')].filter((a) => a.checkVisibility()).length }; })()");
      const go = async (script) => { await page.evaluate(script); await wait(500); };
      const intro = async (what) => { const v = await view(); check(v.path === '/Galadh/saifa/' && v.scroll === 0 && v.step === 'ship-1' && v.title && v.order && v.stories === 3, `${where}, ${what}: ${JSON.stringify(v)}`); };
      const step = async (id, what) => { const v = await view(); check(v.path === `/Galadh/saifa/#${id}` && v.step === id && v.scroll > 0, `${where}, ${what}: ${JSON.stringify(v)}`); };
      await page.goto(server.url);
      await go("[...document.querySelectorAll('.hero a')].find((a) => a.textContent === 'Follow the two pull requests').click()");
      await intro('from Home');
      check(await page.evaluate("document.querySelector('.notice').textContent.includes('simulator')"), `${where}: the simulator is disclosed`);
      await go('location.reload()');
      await intro('after a reload');
      await go("document.querySelector('[data-go=\"1\"]').click()");
      await step('ship-2', 'Next');
      await go('history.back()');
      check((await view()).step === 'ship-1', `${where}: Back to the first step`);
      await go('history.forward()');
      await step('ship-2', 'Forward');
      await go('history.go(-2)');
      check(await page.evaluate('location.pathname') === '/Galadh/', `${where}: Back to Home`);
      for (const id of ['ship-1', 'ship-3', 'ship-8', 'reject-3', 'reuse-1', 'reuse-2']) {
        await page.goto(`${server.url}saifa/?entry=${id}#${id}`);
        for (const what of ['direct link', 'reload']) {
          const v = await page.evaluate("[document.querySelector('.step.active').id, location.hash, scrollY > 0]");
          check(v[0] === id && v[1] === `#${id}` && v[2], `${where}: ${what} to ${id}, ${v}`);
          if (what === 'direct link') await go('location.reload()');
        }
      }
      await page.goto(`${server.url}saifa/?entry=end#ship-8`);
      await page.press('ArrowRight');
      await wait(200);
      check(await page.evaluate("document.querySelector('.step.active').id") === 'reject-1', `${where}: the last step of the fix leads to the regression`);
      await page.press('ArrowLeft');
      await wait(200);
      check(await page.evaluate("document.querySelector('.step.active').id") === 'ship-8', `${where}: the left arrow key returns to the fix`);
      clean(page, where);
      await page.close();
    }),
    // Every JSON export names the published file its rows come from, and the rows can be calculated again from that file.
    async () => {
      const page = await browser.page();
      await page.goto(`${server.url}experiments/?v=source`);
      await wait(400);
      await page.evaluate("(() => { const create = URL.createObjectURL; URL.createObjectURL = (blob) => { window.saved = blob.text(); return create(blob); }; HTMLAnchorElement.prototype.click = () => {}; })()");
      const choose = (id, values) => page.evaluate(`(() => { const inputs = [...document.querySelectorAll('#${id} select')]; ${JSON.stringify(values)}.forEach((v, i) => { inputs[i].value = v; inputs[i].dispatchEvent(new Event('change')); }); return inputs.map((i) => i.value).join(); })()`);
      const download = (id, type) => page.evaluate(`(() => { [...document.querySelectorAll('#${id} button')].find((b) => b.textContent === 'Download ${type}').click(); return window.saved; })()`);
      // Returns the payload, or the reason why this is not the expected data file.
      const read = async (address, file) => {
        const [status, type, body] = await page.evaluate(`fetch(${JSON.stringify(address)}).then(async (r) => [r.status, r.headers.get('content-type'), await r.text()])`);
        if (status !== 200 || !type.includes('json') || body.trimStart().startsWith('<')) return { problem: `${address} answers ${status} ${type}` };
        const data = JSON.parse(body);
        return JSON.stringify(data) === JSON.stringify(json(`results/${file}`)) ? { data } : { problem: `${address} differs from results/${file}` };
      };
      const close = (a, b) => a === b || Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
      const pairs = (rows, metric) => { const known = rows.filter((r) => typeof r.metrics[metric].iae === 'number'); return { pairs: known.length, missing: rows.length - known.length, iae: known.reduce((n, r) => n + r.metrics[metric].iae, 0), baseline: known.reduce((n, r) => n + r.metrics[metric].baseline, 0) }; };
      const again = {
        'observations.json': (row, { rows }, id, filters) => {
          if (id === 'slower') return rows.find((r) => r.id === row.pair_id)?.metrics[row.metric];
          const track = { b0: 'fixed-p1', b1: 'governance' }[id] ?? filters.track;
          return pairs(rows.filter((r) => r.campaign === row.campaign && r.pass === row.pass && r.track === track), row.metric);
        },
        'history-scaling.json': (row, { rows }) => rows.find((r) => r.completedCandidates === row.completed_changes)?.[row.measure],
        'allocations.json': (row, { rows }) => { const r = rows.find((e) => e.operation === row.operation && e.payloadMiB === row.file_size_mib); return r && { after: r.after, before: r.before }; },
      };
      const cases = [
        ['b0', 'observations.json', ['governance-step-5', '2'], 1], ['b0', 'observations.json', ['all', 'all'], 8], ['b1', 'observations.json', ['all', '1'], 4],
        ['slower', 'observations.json', ['governance-step-5', 'governance', '2', 'all'], 25], ['slower', 'observations.json', ['r6', 'fixed-p1', '1', 'slower']],
        ['work', 'observations.json', ['governance', 'step-5', 'all'], 2], ['cpu', 'observations.json', ['fixed-p1', 'all', '2'], 4],
        ['scaling', 'history-scaling.json', ['databaseCommands']], ['scaling', 'history-scaling.json', ['rowsRead']],
        ['storage', 'allocations.json', ['16']], ['storage', 'allocations.json', ['1']],
      ];
      for (const [id, file, filters, count] of cases) {
        const where = `export of ${id} (${filters})`;
        check(await choose(id, filters) === filters.join(), `${where}: the filters are set`);
        const saved = JSON.parse(await download(id, 'JSON'));
        const csv = parseCsv(await download(id, 'CSV'));
        check(Object.keys(saved).join() === 'chart,filters,source,rows', `${where}: keys ${Object.keys(saved)}`);
        check(Object.values(saved.filters).map(String).toSorted().join() === filters.toSorted().join(), `${where}: filters ${JSON.stringify(saved.filters)}`);
        check(saved.rows.length > 0 && (!count || saved.rows.length === count), `${where}: ${saved.rows.length} rows`);
        check(saved.source === `${server.url}data/${file}`, `${where}: source ${saved.source} is not data/${file}`);
        const { data, problem } = await read(saved.source, file);
        check(!problem, `${where}: source ${problem}`);
        for (const row of data ? saved.rows : []) {
          const expected = again[file](row, data, id, saved.filters);
          check(expected && Object.entries(expected).every(([key, value]) => close(row[key], value)), `${where}: ${JSON.stringify(row)} does not follow from ${file}`);
        }
        check(csv.length === saved.rows.length && saved.rows.every((row, i) => Object.entries(row).every(([key, value]) => (typeof value === 'number' ? Number(csv[i][key]) === value : csv[i][key] === String(value ?? '')))), `${where}: CSV and JSON differ`);
        if (id === 'b0' && count === 1) {
          const [row] = saved.rows;
          check(row.pairs === 15 && row.missing === 0 && row.unit === 'ms' && (row.iae / 1000).toFixed(2) === '236.24' && (row.baseline / 1000).toFixed(2) === '335.11' && row.difference_percent.toFixed(2) === '-29.50', `${where}: ${JSON.stringify(row)}`);
        }
      }
      // The folder that older exports named, and a page that answers with HTML, must not pass as a source.
      for (const address of ['data/', 'experiments/']) {
        const { problem } = await read(server.url + address, 'observations.json');
        check(problem?.includes(' answers '), `export source: ${address} was accepted`);
      }
      // The page asks for that folder on purpose, so its 404 is expected here.
      page.errors.splice(0, page.errors.length, ...page.errors.filter((e) => e !== `404 ${server.url}data/`));
      clean(page, 'export source');
      console.log(`Checked the source of ${cases.length} JSON exports.`);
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
    ...[[1440, 900], [1366, 768], [1363, 936], [960, 768], [959, 768], [768, 1024], [390, 844]].flatMap(([width, height]) => [undefined, WIDE_FONT].map((font) => async () => {
      for (const problem of await measureDeck(browser, server.url, { width, height, font })) check(false, problem);
    })),
    async () => { for (const problem of await measureDeck(browser, server.url, { width: 1363, height: 936, font: WIDE_FONT, css: LOOSE_HEADINGS })) check(false, problem); },
    // The measurement has to notice a slide that is too large, otherwise a pass means nothing.
    async () => {
      for (const [width, height] of [[1440, 900], [390, 844]]) {
        const found = await measureDeck(browser, server.url, { width, height, oversized: 1 });
        check(found.some((f) => f.includes('slide-1:') && f.includes('oversized')) && found.every((f) => f.includes('slide-1:') || f.includes('the page is')), `deck at ${width} px: an oversized element was not reported: ${found.join('; ')}`);
      }
    },
  ].map((run) => run()));
  console.log('Checked every slide at 1440, 1366, 1363, 960, 959, 768 and 390 px, with the local font and a wide one, and at 1363 px with loose headings.');
  console.log('Checked the demo entry, walkthrough, zoom, charts, filters, downloads, recalculation and deck.');
} finally {
  await browser.close();
  server.close();
}
console.log(failures.length ? `\n${failures.length} ${failures.length === 1 ? 'problem' : 'problems'} found.` : '\nThe site passed all checks.');
process.exit(failures.length ? 1 : 0);
