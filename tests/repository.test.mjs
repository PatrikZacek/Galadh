import assert from 'node:assert/strict';
import { SITE } from '../site/config.mjs';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ROOT, json, sha256 } from '../lib/dataset.mjs';
import { markdown } from '../lib/html.mjs';
import { webpSize } from '../tools/screenshots.mjs';

const files = (folder = '') => readdirSync(path.join(ROOT, folder), { withFileTypes: true }).flatMap((entry) => {
  const name = path.posix.join(folder, entry.name);
  return ['.git', 'node_modules', 'dist'].includes(entry.name) ? [] : entry.isDirectory() ? files(name) : [name];
});

test('no file contains a local path, a secret or an email address other than the public contact', () => {
  const rules = {
    'local path': /\b[A-Za-z]:\\{1,2}(?!n)\w|\/(?:home|Users)\/\w|AppData/,
    'GitHub token': /\bgh[pousr]_\w{20,}|github_pat_/,
    'private key': /-----BEGIN [A-Z ]*PRIVATE KEY/,
    'email address': /\b[\w.+-]+@[\w-]+\.(?:com|net|org|cz|io)\b/,
  };
  // The browser helper lists the standard install folders of Chrome and Edge. This file contains the rules.
  const exempt = new Set(['tests/repository.test.mjs']);
  for (const file of files().filter((f) => !exempt.has(f))) {
    const content = readFileSync(path.join(ROOT, file)).toString('latin1').replaceAll(SITE.partner.text, '');
    // Compressed bytes can look like a drive letter by chance, so binary files need a longer match.
    const binary = /\.(webp|png|pdf)$/.test(file);
    for (const [name, rule] of Object.entries(binary ? { ...rules, 'local path': /\b[A-Za-z]:\\{1,2}\w{4,}|\/(?:home|Users)\/\w{3,}|AppData/ } : rules)) {
      assert.ok(!rule.test(content), `${file} contains a ${name}: ${content.match(rule)?.[0]}`);
    }
  }
});

test('the license covers every data file except the recorded demonstration', () => {
  const license = readFileSync(path.join(ROOT, 'License.md'), 'utf8');
  const table = license.slice(license.indexOf('| Dataset | Files |'), license.indexOf('The same license covers'));
  const covered = [...table.matchAll(/`([\w-]+\.\w+)`/g)].map((m) => m[1]);
  assert.equal(covered.length, 11);
  assert.deepEqual([...covered, 'saifa.json'].toSorted(), json('results/manifest.json').files.map((f) => f.file).toSorted());
  assert.equal(SITE.license, `${SITE.repository}/blob/main/License.md`);
  assert.ok(readdirSync(ROOT).includes('License.md'), 'the link needs the same capital letters');
  for (const [file, link] of [['README.md', '](License.md)'], ['results/README.md', '](../License.md)']]) assert.ok(readFileSync(path.join(ROOT, file), 'utf8').includes(link), file);
});

test('each screenshot matches its entry in the index', () => {
  const { screenshots } = json('screenshots/index.json');
  assert.deepEqual(screenshots.map((s) => s.file).toSorted(), files('screenshots').filter((f) => f.endsWith('.webp')).map((f) => path.basename(f)).toSorted());
  for (const shot of screenshots) {
    assert.equal(sha256(`screenshots/${shot.file}`), shot.sha256, shot.file);
    assert.deepEqual(webpSize(readFileSync(path.join(ROOT, 'screenshots', shot.file))), [shot.width, shot.height]);
    for (const field of ['alt', 'caption', 'notice', 'why', 'source', 'kind']) assert.ok(shot[field], `${shot.id}.${field}`);
  }
});

test('enlarged details stay inside their capture and keep the same scale before and after the fix', () => {
  const shots = new Map(json('screenshots/index.json').screenshots.map((s) => [s.id, s]));
  const { details } = json('screenshots/details.json');
  for (const { id, shot, crop, narrow, marks } of details) {
    const { width, height } = shots.get(shot);
    for (const [x, y, w, h] of [crop, narrow]) assert.ok(x >= 0 && y >= 0 && x + w <= width && y + h <= height, id);
    for (const { box: [x, y, w, h], text } of marks) assert.ok(text && x >= crop[0] && y >= crop[1] && x + w <= crop[0] + crop[2] && y + h <= crop[1] + crop[3], `${id}: ${text}`);
  }
  const [before, after] = ['floor-before', 'floor-after'].map((id) => details.find((d) => d.id === id));
  assert.deepEqual([before.crop, before.narrow], [after.crop, after.narrow]);
});

test('numbers written into the walkthrough and architecture texts match the recorded data', () => {
  const { evaluations: [fix, release, regression], deployment } = json('results/saifa.json');
  const split = (e) => [e.requirements.total, e.requirements.new, e.requirements.reused, e.secondsToDecision, e.steps.length, e.steps.filter((s) => s.state === 'reused').length];
  assert.deepEqual(split(fix), [17, 8, 9, 90, 15, 6]);
  assert.deepEqual(split(regression), [17, 8, 9, 104, 15, 6]);
  assert.deepEqual(split(release).slice(0, 3), [17, 1, 16]);
  assert.equal(deployment.secondsFromMergeToVerified, 75);
  assert.equal((Date.parse(deployment.verifiedAt) - Date.parse(deployment.mergedAt ?? json('results/saifa.json').pullRequests[0].mergedAt)) / 1000, 75);
  assert.deepEqual(regression.requirements.items.filter((r) => r.state === 'contradicted').map((r) => r.component), ['fleet', 'fleet']);
});

test('the links in the PDF are public addresses', () => {
  const pdf = readFileSync(path.join(ROOT, 'pitch/Galadh-Pitch-Deck.pdf')).toString('latin1');
  const links = [...pdf.matchAll(/\/URI \(([^)]+)\)/g)].map((m) => m[1]);
  assert.ok(links.length >= 15, `only ${links.length} links`);
  for (const link of links) assert.match(link, /^(https:\/\/(?!localhost|127\.)|mailto:)/);
});

const upToDate = (name, script) => test(name, () => {
  const run = spawnSync(process.execPath, [path.join(ROOT, script), '--check'], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stdout + run.stderr);
});
upToDate('tables in the reports match the data', 'tools/reports.mjs');
upToDate('the PDF was made from the current deck', 'tools/export-deck.mjs');

test('the PDF has one page for each of the 12 slides', () => {
  const pdf = readFileSync(path.join(ROOT, 'pitch/Galadh-Pitch-Deck.pdf')).toString('latin1');
  assert.equal(pdf.match(/\/Type\s*\/Page\b/g).length, 12);
});

test('Markdown is escaped', () => {
  assert.equal(markdown('a <b> [x](y) `<i>`'), '<p>a &lt;b&gt; <a href="y">x</a> <code>&lt;i&gt;</code></p>');
});
