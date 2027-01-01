import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { ROOT } from '../lib/dataset.mjs';

const copies = [];
after(() => copies.forEach((folder) => rmSync(folder, { recursive: true, force: true })));

function verify(change) {
  const folder = mkdtempSync(path.join(tmpdir(), 'galadh-verify-'));
  copies.push(folder);
  cpSync(path.join(ROOT, 'results'), path.join(folder, 'results'), { recursive: true });
  change?.((file, edit) => writeFileSync(path.join(folder, 'results', file), edit(readFileSync(path.join(folder, 'results', file), 'utf8'))));
  return spawnSync(process.execPath, [path.join(ROOT, 'tools/verify.mjs'), folder], { encoding: 'utf8' });
}

test('the command succeeds on the published data', () => {
  const run = verify();
  assert.equal(run.status, 0, run.stdout + run.stderr);
});

test('the command fails when one published measurement is changed', () => {
  const run = verify((edit) => edit('observations.json', (content) => {
    const data = JSON.parse(content);
    data.rows[0].metrics.machineFeedback.iae -= 5000;
    return JSON.stringify(data);
  }));
  assert.equal(run.status, 1);
  for (const message of ['different SHA-256', 'CSV and JSON differ', 'machineFeedback.iae: expected']) assert.ok(run.stdout.includes(message), message);
});

test('the command fails when only the CSV is changed', () => {
  const run = verify((edit) => edit('observations.csv', (content) => content.replace('42651.8237', '40000')));
  assert.equal(run.status, 1);
  assert.match(run.stdout, /CSV and JSON differ/);
});
