// Records the size and SHA-256 of every published data file. Run it after a reviewed change of the data.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, dataFiles, json, sha256, text } from '../lib/dataset.mjs';

const files = dataFiles().map((name) => ({
  file: name,
  bytes: Buffer.byteLength(text(`results/${name}`)),
  sha256: sha256(`results/${name}`),
  rows: name.endsWith('.csv') ? text(`results/${name}`).trim().split('\n').length - 1 : countRows(json(`results/${name}`)),
}));

function countRows(data) {
  const list = Object.values(data).find(Array.isArray);
  return list ? list.length : null;
}

writeFileSync(path.join(ROOT, 'results/manifest.json'), `${JSON.stringify({
  schema: 'galadh-manifest/1',
  description: 'Published data files. Text files are hashed with LF line endings.',
  transformation: 'Selected fields were mapped from an archived private summary dated October 1, 2026. Names were made readable and local paths, log references and internal identifiers were left out. Measured values keep their original precision.',
  files,
}, null, 1)}\n`);
console.log(`Manifest written for ${files.length} files.`);
