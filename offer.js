// A separate control keeps every category link usable with one tap.
for (const link of document.querySelectorAll('.offer-grid a')) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'offer-swap';
  button.setAttribute('aria-label', 'Пример применения — ' + link.textContent);
  button.setAttribute('aria-pressed', 'false');
  button.innerHTML = '<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h17l-4-4M21 16H4l4 4"/></svg>';
  button.onclick = () => {
    const active = link.classList.toggle('show-example');
    button.setAttribute('aria-pressed', String(active));
  };
  link.after(button);
}
