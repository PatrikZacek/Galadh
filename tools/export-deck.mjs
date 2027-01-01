// Exports the deck to PDF from the same page as the web version, and records which sources it was made from.
// Usage: npm run deck            (--check only reports whether the PDF is up to date)
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, sha256, text } from '../lib/dataset.mjs';
import { slides } from '../pitch/slides.mjs';
import { SITE } from '../site/config.mjs';

const PDF = path.join(ROOT, 'pitch/Galadh-Pitch-Deck.pdf');
const RECORD = path.join(ROOT, 'pitch/pdf-source.json');
const images = [...JSON.stringify(slides()).matchAll(/screenshots\/([\w-]+\.webp)/g)].map((m) => m[1]);
const source = createHash('sha256').update(JSON.stringify(slides())).update(text('site/assets/deck.css')).update(text('site/assets/site.css')).update([...new Set(images)].map((n) => sha256(`screenshots/${n}`)).join()).digest('hex');

if (process.argv.includes('--check')) {
  const current = existsSync(PDF) && existsSync(RECORD) && JSON.parse(readFileSync(RECORD, 'utf8')).source === source;
  console.log(current ? 'The PDF matches its source.' : 'The PDF is older than its source. Run npm run deck.');
  process.exit(current ? 0 : 1);
}
const { launch } = await import('./browser.mjs');
const { serve } = await import('./serve.mjs');
const server = await serve();
const browser = await launch();
try {
  const page = await browser.page({ width: 1280, height: 842 });
  await page.goto(`${server.url}pitch/`);
  await page.evaluate("Promise.all([...document.querySelectorAll('.slide img')].map((i) => { i.loading = 'eager'; return i.decode(); })).then(() => 1)");
  // A PDF travels without the site, so links to this site get their public address.
  const local = await page.evaluate(`[...document.querySelectorAll('.slide a[href]')].map((a) => { if (a.href.startsWith('${server.url}')) a.href = a.href.replace('${server.url}', '${SITE.url}'); return a.href; }).filter((h) => !h.startsWith('https://') && !h.startsWith('mailto:'))`);
  if (local.length) throw new Error(`The PDF would contain local links: ${local.join(', ')}`);
  writeFileSync(PDF, await page.pdf({ generateTaggedPDF: true, generateDocumentOutline: true }));
  writeFileSync(RECORD, `${JSON.stringify({ source, slides: slides().length }, null, 1)}\n`);
  console.log(`Wrote ${path.relative(ROOT, PDF)}`);
} finally {
  await browser.close();
  server.close();
}
