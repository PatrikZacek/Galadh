// Measures whether the deck fits: the slide that is really on screen on wide windows, the whole column on narrow ones.
// Import this file from a check. It opens no browser of its own.

/** Wider than the fonts of Windows, macOS and Linux desktops, like the DejaVu Sans of a plain Ubuntu. */
export const WIDE_FONT = 'Verdana, "DejaVu Sans", sans-serif';

/**
 * Loose letters in headings. A width in `ch` follows the digit zero, so a font with a narrow zero and wide letters breaks a
 * heading that fits with the usual fonts. This gives the same result on every computer.
 */
export const LOOSE_HEADINGS = '@media (min-width: 960px) { .slide:not(.cover) h2 { letter-spacing: .02em !important; } }';

// Runs in the page. Pictures inside .crop and .crop-view are cut on purpose, so only their frames count.
const MEASURE = `(async (wide) => {
  await document.fonts.ready;
  const scope = wide ? [document.querySelector('.slide.active')] : [...document.querySelectorAll('.slide')];
  await Promise.all(scope.flatMap((s) => [...s.querySelectorAll('img')]).map((i) => { i.loading = 'eager'; return i.decode(); }));
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  const name = (e) => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().replaceAll(' ', '.') : '') + ' "' + e.textContent.trim().slice(0, 40) + '"';
  const problems = [];
  const { clientWidth, scrollWidth } = document.documentElement;
  if (scrollWidth > clientWidth + 1) problems.push('the page is ' + (scrollWidth - clientWidth) + ' px too wide');
  for (const slide of scope) {
    const inner = slide.querySelector('.inner');
    const frame = inner.getBoundingClientRect();
    const over = [inner.scrollWidth - inner.clientWidth, inner.scrollHeight - inner.clientHeight];
    const visible = [...inner.querySelectorAll('*')].filter((e) => !e.parentElement.closest('.crop, .crop-view, svg, .skip') && !e.closest('.skip, pre'));
    const outside = visible.filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > frame.right + 1 || r.left < frame.left - 1 || r.bottom > frame.bottom + 1 || r.top < frame.top - 1); });
    if (over[0] > 1 || over[1] > 1 || outside.length) {
      const last = [...inner.children].filter((e) => !e.matches('.number')).sort((a, b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom)[0];
      problems.push(slide.id + ': ' + over[0] + ' px too wide and ' + over[1] + ' px too high for ' + inner.clientWidth + ' x ' + inner.clientHeight + ', at ' + name(outside.at(-1) ?? last));
    }
    const number = inner.querySelector('.number').getBoundingClientRect();
    const walker = document.createTreeWalker(inner, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = walker.currentNode;
      if (!text.data.trim() || text.parentElement.closest('.number, .skip, .crop, .crop-view')) continue;
      const range = document.createRange(); range.selectNodeContents(text);
      if ([...range.getClientRects()].some((r) => r.right > number.left && r.left < number.right && r.bottom > number.top + 2 && r.top < number.bottom - 2)) problems.push(slide.id + ': text covers the slide number, at ' + name(text.parentElement));
    }
    for (const link of inner.querySelectorAll('a')) {
      if (!link.checkVisibility()) continue;
      if (!wide) link.scrollIntoView({ block: 'center' });
      const r = link.getClientRects()[0];
      const hit = r && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (!hit || !link.contains(hit)) problems.push(slide.id + ': link cannot be reached, at ' + name(link));
    }
  }
  return { slide: wide ? scope[0]?.id : 'all', problems };
})`;

/** Opens each slide by its own address and returns what does not fit. */
export async function measureDeck(browser, url, { width, height, font, css, oversized }) {
  const page = await browser.page({ width, height });
  const wide = width >= 960;
  const label = `${width} x ${height}${font ? ', wide font' : ''}${css ? ', loose headings' : ''}`;
  const found = [];
  for (let n = 1; n <= (wide ? 12 : 1); n++) {
    await page.goto(`${url}pitch/?fit=${n}#slide-${n}`);
    if (font) await page.evaluate(`document.documentElement.style.setProperty('--font', ${JSON.stringify(font)})`);
    if (css) await page.evaluate(`document.head.append(Object.assign(document.createElement('style'), { textContent: ${JSON.stringify(css)} }))`);
    if (oversized === n) await page.evaluate(`document.querySelector('#slide-${n} .inner').insertAdjacentHTML('beforeend', '<div id="oversized" class="oversized" style="flex:none;width:3000px;height:900px"></div>')`);
    const { slide, problems } = await page.evaluate(`${MEASURE}(${wide})`);
    if (wide && slide !== `slide-${n}`) problems.push(`slide-${n}: ${slide} is shown instead`);
    found.push(...problems.map((p) => `deck at ${label}: ${p}`));
  }
  await page.close();
  return found;
}
