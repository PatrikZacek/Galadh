// Zoom view for captures. Without JavaScript the links open the image directly.
const links = [...document.querySelectorAll('[data-zoom]')];
if (links.length) {
  const dialog = document.createElement('dialog');
  dialog.className = 'viewer';
  dialog.setAttribute('aria-label', 'Image viewer');
  dialog.innerHTML = '<div class="bar"><p aria-live="polite"></p><button type="button" class="quiet" data-move="-1">Previous</button><button type="button" class="quiet" data-move="1">Next</button><button type="button" class="quiet" data-size>Actual size</button><button type="button" data-close>Close</button></div><div class="stage" tabindex="0"><img alt=""></div>';
  document.body.append(dialog);
  const [title, stage, image, size] = ['p', '.stage', 'img', '[data-size]'].map((s) => dialog.querySelector(s));
  let list = links;
  let index = 0;
  const fit = (on) => { stage.classList.toggle('fit', on); size.textContent = on ? 'Actual size' : 'Fit to screen'; };
  const show = (next) => {
    index = (next + list.length) % list.length;
    const link = list[index];
    const source = link.querySelector('img');
    image.src = link.href;
    image.alt = source.alt;
    image.style.width = `${source.getAttribute('width') / 2}px`;
    title.textContent = link.dataset.caption;
    stage.scrollTo(0, 0);
    const tall = source.getAttribute('height') > source.getAttribute('width') * 1.3;
    fit(!tall && innerWidth > 760);
  };
  for (const link of links) {
    link.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey) return;
      event.preventDefault();
      list = links.filter((other) => other.offsetParent);
      for (const button of dialog.querySelectorAll('[data-move]')) button.disabled = list.length < 2;
      show(list.indexOf(link));
      dialog.showModal();
      stage.focus();
      dialog.addEventListener('close', () => link.focus(), { once: true });
    });
  }
  dialog.addEventListener('click', (event) => {
    const { move, size: toggle, close } = event.target.dataset;
    if (move) show(index + Number(move));
    if (toggle !== undefined) fit(!stage.classList.contains('fit'));
    if (close !== undefined) dialog.close();
  });
  dialog.addEventListener('keydown', (event) => {
    if (!stage.classList.contains('fit') || list.length < 2) return;
    if (event.key === 'ArrowRight') show(index + 1);
    if (event.key === 'ArrowLeft') show(index - 1);
  });
}
