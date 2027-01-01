import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const text = (file, root = ROOT) => readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
export const json = (file, root = ROOT) => JSON.parse(text(file, root));
/** Hashes use LF line endings, so a Windows checkout gives the same value. */
export const sha256 = (file, root = ROOT) => createHash('sha256').update(/\.(json|csv)$/.test(file) ? text(file, root) : readFileSync(path.join(root, file))).digest('hex');
export const dataFiles = (root = ROOT) => readdirSync(path.join(root, 'results')).filter((name) => /\.(json|csv)$/.test(name) && name !== 'manifest.json').sort();

export function parseCsv(content) {
  const [header, ...lines] = content.trim().split('\n').map((line) => line.split(','));
  return lines.map((cells) => Object.fromEntries(header.map((name, index) => [name, cells[index]])));
}
