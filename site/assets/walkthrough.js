// Shows one step at a time. Each step has its own address, so Back, reload and shared links work.
const walk = document.querySelector('.walk');
const ids = walk.dataset.steps.split(' ');
const controls = walk.querySelector('.walk-controls');
const [back, position, next] = controls.children;
walk.classList.add('on');
controls.hidden = false;

const current = () => Math.max(0, ids.indexOf(location.hash.slice(1)));
function render(moved) {
  const id = ids[current()];
  const step = document.getElementById(id);
  const story = step.closest('.story');
  for (const element of walk.querySelectorAll('.step, .story')) element.classList.toggle('active', element === step || element === story);
  for (const link of walk.querySelectorAll('.progress a')) link.hash === `#${id}` ? link.setAttribute('aria-current', 'step') : link.removeAttribute('aria-current');
  for (const link of walk.querySelectorAll('.stories a')) link.dataset.story === story.dataset.story ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current');
  const steps = [...story.querySelectorAll('.step')];
  const at = steps.indexOf(step);
  position.textContent = `${at + 1} of ${steps.length}`;
  back.disabled = current() === 0;
  next.disabled = current() === ids.length - 1;
  next.textContent = at === steps.length - 1 && !next.disabled ? 'Next story' : 'Next';
  if (moved) { step.querySelector('h3').focus({ preventScroll: true }); story.querySelector('.progress').scrollIntoView({ block: 'start' }); }
}
const go = (change) => { const target = ids[current() + change]; if (target) location.hash = target; };
controls.addEventListener('click', (event) => { if (event.target.dataset.go) go(Number(event.target.dataset.go)); });
// The address without a step is the introduction with the first step. Back can return to it, and the browser restores the position.
addEventListener('hashchange', () => { const id = location.hash.slice(1); if (!id || ids.includes(id)) render(Boolean(id)); });
addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]') || event.target.closest('pre, .table, input, select')) return;
  if (event.key === 'ArrowRight') go(1);
  if (event.key === 'ArrowLeft') go(-1);
});
render(ids.includes(location.hash.slice(1)));
