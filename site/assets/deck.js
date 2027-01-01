// One slide at a time on larger screens. Small screens show all slides below each other.
const deck = document.querySelector('.deck');
const slides = [...deck.children];
const [back, position, next] = document.querySelector('.deck-controls').children;
const wide = matchMedia('(min-width: 960px)');
deck.classList.add('on');
const index = () => Math.max(0, slides.findIndex((s) => `#${s.id}` === location.hash));
function render() {
  const at = index();
  slides.forEach((s, i) => s.classList.toggle('active', i === at));
  position.textContent = wide.matches ? `${at + 1} of ${slides.length}` : `${slides.length} slides`;
  back.disabled = at === 0;
  next.disabled = at === slides.length - 1;
  if (wide.matches) scrollTo(0, 0);
}
const go = (to) => { if (slides[to] && to !== index()) location.hash = slides[to].id; };
back.addEventListener('click', () => go(index() - 1));
next.addEventListener('click', () => go(index() + 1));
addEventListener('hashchange', render);
wide.addEventListener('change', render);
addEventListener('keydown', (event) => {
  if (!wide.matches || event.altKey || event.ctrlKey || event.metaKey || event.target.closest('pre')) return;
  const target = { ArrowRight: index() + 1, PageDown: index() + 1, ArrowLeft: index() - 1, PageUp: index() - 1, Home: 0, End: slides.length - 1 }[event.key];
  if (target === undefined) return;
  event.preventDefault();
  go(target);
});
render();
