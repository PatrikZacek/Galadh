import { existsSync } from 'node:fs';
import path from 'node:path';
import { slides } from '../../pitch/slides.mjs';
import { ROOT } from '../../lib/dataset.mjs';
import { page, url } from '../layout.mjs';

export function pitch() {
  const all = slides();
  const pdf = existsSync(path.join(ROOT, 'pitch/Galadh-Pitch-Deck.pdf'));
  return page({
    path: 'pitch/', title: 'Pitch deck', description: 'Galadh in 12 slides.', styles: ['deck.css'], scripts: ['deck.js'], bare: true, wide: true,
    body: `<h1 class="skip">Galadh pitch deck</h1><div class="deck">${all.map((s) => `<section class="slide ${s.kind ?? ''}" id="slide-${s.number}" aria-label="Slide ${s.number} of ${all.length}"><div class="inner">${s.kind === 'cover' ? '' : `<h2>${s.title}</h2>`}${s.body}<span class="number">${s.number}</span></div></section>`).join('\n')}</div>
<div class="deck-controls"><button type="button" class="quiet" data-go="-1">Previous</button><span aria-live="polite">${all.length} slides</span><button type="button" data-go="1">Next</button>${pdf ? `<a href="${url('pitch/Galadh-Pitch-Deck.pdf')}" download>Download PDF</a>` : ''}</div>`,
  });
}
