(() => {
  const block = document.getElementById('workshop');
  if (!block || !window.HTMLDialogElement) return;
  const photos = [...block.querySelectorAll('.workshop-grid a')];
  block.insertAdjacentHTML('beforeend', `
    <dialog aria-label="Фотографии производства">
      <button type="button" class="workshop-close" aria-label="Закрыть" autofocus>×</button>
      <img alt="">
      <div class="workshop-bar">
        <span aria-live="polite"></span>
        <button type="button" data-step="-1" aria-label="Предыдущий кадр">←</button>
        <button type="button" data-step="1" aria-label="Следующий кадр">→</button>
      </div>
    </dialog>`);
  const dialog = block.querySelector('dialog');
  const image = dialog.querySelector('img');
  const caption = dialog.querySelector('span');
  let current = 0;
  function show(index) {
    current = (index + photos.length) % photos.length;
    const photo = photos[current];
    image.src = photo.href;
    image.alt = photo.textContent;
    caption.textContent = `${current + 1} / ${photos.length}　${photo.textContent}`;
  }
  const links = [...photos, ...document.querySelectorAll('a.workshop-photo')];
  links.forEach(photo => {
    const index = photos.findIndex(item => item.href === photo.href);
    if (index < 0) return;
    photo.setAttribute('aria-haspopup', 'dialog');
    photo.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      show(index);
      dialog.showModal();
    });
  });
  dialog.querySelector('.workshop-close').onclick = () => dialog.close();
  dialog.querySelectorAll('[data-step]').forEach(button => {
    button.onclick = () => show(current + Number(button.dataset.step));
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      event.stopPropagation();
      show(current + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  let touch;
  image.addEventListener('touchstart', event => {
    touch = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive:true});
  image.addEventListener('touchend', event => {
    if (!touch || event.touches.length) return;
    const dx = event.changedTouches[0].clientX - touch.clientX;
    const dy = event.changedTouches[0].clientY - touch.clientY;
    if (Math.abs(dx) > Math.max(48, Math.abs(dy) * 1.6)) show(current + (dx < 0 ? 1 : -1));
    touch = null;
  }, {passive:true});
})();
