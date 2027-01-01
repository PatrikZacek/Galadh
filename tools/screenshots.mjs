// Updates dimensions and checksums in screenshots/index.json. Run it after replacing an image.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, json, sha256 } from '../lib/dataset.mjs';

/** Width and height from a WebP header (lossy, lossless or extended). */
export function webpSize(buffer) {
  const kind = buffer.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [1 + buffer.readUIntLE(24, 3), 1 + buffer.readUIntLE(27, 3)];
  if (kind === 'VP8 ') return [buffer.readUInt16LE(26) & 0x3fff, buffer.readUInt16LE(28) & 0x3fff];
  const bits = buffer.readUInt32LE(21);
  return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)];
}

if (process.argv[1]?.endsWith('screenshots.mjs')) {
  const index = json('screenshots/index.json');
  const files = new Set(readdirSync(path.join(ROOT, 'screenshots')).filter((name) => name.endsWith('.webp')));
  for (const shot of index.screenshots) {
    if (!files.delete(shot.file)) throw new Error(`Missing image: ${shot.file}`);
    [shot.width, shot.height] = webpSize(readFileSync(path.join(ROOT, 'screenshots', shot.file)));
    shot.sha256 = sha256(`screenshots/${shot.file}`);
  }
  if (files.size) throw new Error(`Images without an entry in the index: ${[...files].join(', ')}`);
  writeFileSync(path.join(ROOT, 'screenshots/index.json'), `${JSON.stringify(index, null, 1)}\n`);
  console.log(`Updated ${index.screenshots.length} screenshots.`);
}
