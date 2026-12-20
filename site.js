(() => {
  const script = document.currentScript;
  const root = script.getAttribute('src').startsWith('../') ? '../' : '';
  const home = document.body.classList.contains('front') ? '' : root + 'index.html';
  const base = document.querySelector('header');
  const icons = {
    search:'M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
    cart:'M2 3h3l3 13h11l3-9H6M10 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0M20 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
    phone:'M5 3l4 1 1 5-2 1.5a15 15 0 0 0 5.5 5.5l1.5-2 5 1 1 4c-3 7-23-8-16-16Z',
    calc:'M5 2h14v20H5z M8 6h8v3H8z M9 13h.2M12 13h.2M15 13h.2M9 17h.2M12 17h.2M15 17h.2',
    menu:'M2 5h20M2 12h20M2 19h20', down:'M6 9l6 6 6-6', close:'M4 4l16 16M20 4L4 20',
    mail:'M2 5h20v14H2z M2 5l10 8L22 5'
  };
  const icon = key => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[key]}"/></svg>`;
  const types = [
    ['metal-tile','Металлочерепица','metal-tile-transparent-v2','крыша черепица кровля'],
    ['profnastil','Профнастил','profile-sheet-hero','профлист фасады лист забор'],
    ['psp','Сэндвич-панели','sandwich-assembled-v1','псп панели сэндвич'],
    ['drainage','Водостоки','drainage-transparent-v2','желоба трубы снегозадержатели ника комплектующие'],
    ['fencing','Ограждения','fence-systems-v1','заборы штакетник 3d']
  ];
  const categories = types.map(([id,name,photo]) => `<a href="${home}#${id}" data-kind="${id}"><img src="${root}assets/${photo}.png" alt=""><span>${name}</span></a>`).join('');
  const nav = `<a href="${home}#ideas">Идеи для дома</a><a href="${home}#story">Устройство кровли</a><a href="${home}#benefits">Производство</a><a href="${home}#contacts">Контакты</a>`;
  const b2b = `<a href="${root}business.html" data-b2b-pill><span data-b2b-pill-label>Для бизнеса</span></a>`;
  const phone = `<a href="tel:+74932930330">${icon('phone')} +7 (4932) 930-330</a>`;
  const top = document.createElement('div');
  top.id = 'top';
  top.className = 'ms-top';
  top.innerHTML = `<div class="ms-wrap"><a href="${home}#top">Частным клиентам</a>${b2b}<div></div><a href="mailto:info@mc37.ru">${icon('mail')}info@mc37.ru</a>${phone}</div>`;
  if(location.pathname.endsWith('business.html')) top.classList.add('company');
  base.before(top);
  base.className = 'ms-head';
  base.innerHTML = `<div class="ms-wrap">
    <a class="ms-logo" href="${home}#top"><img src="${root}static/images/krovlya-color.png" alt="MSG Кровля 2.0"></a>
    <nav><button data-show="offer">Продукция ${icon('down')}</button>${nav}</nav>
    <button data-show="lookup" aria-label="Поиск">${icon('search')}</button>
    <a class="bag" href="${root}cart.html" aria-label="Корзина">${icon('cart')}<span class="cart-count">0</span></a>
    <a class="ms-cta" href="${root}calculator.html">${icon('calc')}Рассчитать кровлю</a>
    <button data-show="mobile" aria-label="Меню">${icon('menu')}</button>
  </div>
  <div id="offer" class="ms-panel" hidden><div class="ms-types">${categories}</div></div>
  <div id="lookup" class="ms-panel" hidden><div class="ms-find"><input type="search" aria-label="Поиск по каталогу" placeholder="Поиск по каталогу"><button aria-label="Закрыть">${icon('close')}</button></div><div class="ms-results"></div></div>
  <div id="mobile" class="ms-panel" hidden><a href="${home}#catalog">Продукция</a>${nav}<a href="${root}calculator.html">Калькулятор</a>${b2b}${phone}</div>`;
  const panels = [...base.querySelectorAll('.ms-panel')];
  const toggles = [...base.querySelectorAll('[data-show]')];
  const input = base.querySelector('input');
  const results = base.querySelector('.ms-results');
  function search(){
    const query = input.value.toLowerCase().trim();
    results.innerHTML = types.filter(([id,name,photo,words]) => (name.toLowerCase()+' '+words).includes(query))
      .map(([id,name]) => `<a href="${home}#${id}">${name}</a>`).join('') || '<p>Ничего не найдено. Попробуйте «профлист» или «водостоки».</p>';
  }
  input.oninput = search;
  input.onkeydown = e => { if (e.key === 'Enter') results.querySelector('a')?.click(); };
  function show(id){
    panels.forEach(panel => panel.hidden = panel.id !== id);
    toggles.forEach(btn => btn.setAttribute('aria-expanded',btn.dataset.show === id));
    if(id === 'lookup'){search();input.focus();}
  }
  toggles.forEach(btn=>{
    btn.setAttribute('aria-controls',btn.dataset.show);
    btn.onclick=()=>show(btn.getAttribute('aria-expanded') === 'true' ? null : btn.dataset.show);
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){base.querySelector('[aria-expanded=true]')?.focus();show();}});
  document.addEventListener('click',e=>{if(!base.contains(e.target) || e.target.closest('a, .ms-find button'))show();});
  show();
  if(document.querySelector('#categories'))document.querySelector('#categories').innerHTML = categories;
})();
