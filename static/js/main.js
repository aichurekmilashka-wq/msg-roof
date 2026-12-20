(() => {
  const ralColors = [
    { name: 'Графит · RAL 7024', hex: '#45494d', filter: 'grayscale(1) brightness(.65) contrast(1.12)' },
    { name: 'Вишня · RAL 3005', hex: '#681d2d', filter: 'sepia(.9) saturate(3.1) hue-rotate(300deg) brightness(.72) contrast(1.08)' },
    { name: 'Шоколад · RAL 8017', hex: '#44322d', filter: 'sepia(1) saturate(1.7) hue-rotate(340deg) brightness(.58) contrast(1.05)' },
    { name: 'Зелёный · RAL 6005', hex: '#214c3a', filter: 'sepia(1) saturate(2.6) hue-rotate(82deg) brightness(.58) contrast(1.08)' },
    { name: 'Белый · RAL 9003', hex: '#f3f3ef', filter: 'grayscale(1) brightness(1.35) contrast(.82)' }
  ];
  const zincColor = [
    { name: 'Цинк', hex: '#b9bdc1', filter: 'grayscale(1) brightness(1.12) contrast(.92)' }
  ];

  // Default configuration fallback if not passed from server
  const defaultProductConfigs = [
    { slug: 'premium-profnastil', name: 'Профнастил', thicknesses: ['0,50', '0,60', '0,65', '0,70', '0,80'], coatings: ['Бархат', 'Шёлк'], colors: ralColors },
    { slug: 'premium-metal-tile', name: 'Металлочерепица', thicknesses: ['0,45', '0,50', '0,55'], coatings: ['Бархат', 'Шёлк'], colors: ralColors },
    { slug: 'premium-psp', name: 'ПСП', thicknesses: ['0,45', '0,50', '0,55'], coatings: ['Бархат', 'Шёлк'], colors: ralColors },
    { slug: 'premium-drainage', name: 'Водосток НИКА', thicknesses: [], coatings: ['Металл НИКА'], colors: ralColors },
    { slug: 'premium-fencing', name: 'Штакетник и 3D-забор', thicknesses: ['0,45', '0,50'], coatings: ['ПЭ', 'Принт'], colors: ralColors },
    { slug: 'standard-profnastil', name: 'Профнастил', thicknesses: ['0,35', '0,40 МСГ', '0,40', '0,45', '0,50', '0,60', '0,65', '0,70', '0,80'], coatings: ['ПЭ', 'Zn'], colors: ralColors },
    { slug: 'standard-metal-tile', name: 'Металлочерепица', thicknesses: ['0,40', '0,45', '0,50'], coatings: ['ПЭ', 'Супер'], colors: ralColors },
    { slug: 'standard-psp', name: 'ПСП', thicknesses: ['0,45', '0,50', '0,55'], coatings: ['ПЭ'], colors: ralColors },
    { slug: 'standard-accessories', name: 'Водосток и снегозадержатели', thicknesses: [], coatings: ['Металл НИКА'], colors: ralColors },
    { slug: 'standard-fencing', name: 'Штакетник и 3D-забор', thicknesses: ['0,40', '0,45'], coatings: ['ПЭ'], colors: ralColors },
    { slug: 'economy-profnastil-035', name: 'Профнастил', thicknesses: ['0,35'], coatings: ['ПЭ', 'Zn'], colors: ralColors },
    { slug: 'economy-profnastil-040', name: 'Профнастил', thicknesses: ['0,40 МСГ', '0,40'], coatings: ['ПЭ', 'Zn'], colors: ralColors }
  ];

  const makeGroup = (label, items, onSelect, className = 'variant-option') => {
    const group = document.createElement('div');
    const head = document.createElement('div');
    const caption = document.createElement('span');
    const output = document.createElement('output');
    const options = document.createElement('div');

    group.className = 'variant-group';
    head.className = 'variant-label';
    caption.textContent = label;
    head.append(caption, output);
    options.className = 'variant-options';
    group.append(head, options);

    items.forEach((item, itemIndex) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = className + (itemIndex === 0 ? ' active' : '');
      button.setAttribute('aria-pressed', itemIndex === 0 ? 'true' : 'false');

      if (className === 'color-option') {
        button.style.setProperty('--swatch', item.hex);
        button.title = item.name;
        button.setAttribute('aria-label', `${label}: ${item.name}`);
      } else {
        button.textContent = item;
      }

      button.addEventListener('click', () => {
        [...options.children].forEach(el => {
          el.classList.remove('active');
          el.setAttribute('aria-pressed', 'false');
        });
        button.classList.add('active');
        button.setAttribute('aria-pressed', 'true');
        output.value = className === 'color-option' ? item.name : item;
        onSelect(item);
      });
      options.append(button);
    });

    output.value = items.length ? (className === 'color-option' ? items[0].name : items[0]) : '';
    return { group, options, output };
  };

  const initConfigurator = () => {
    const cards = [...document.querySelectorAll('.product')];
    if (!cards.length) return;

    let productConfigs = defaultProductConfigs;
    const serverConfigEl = document.getElementById('products-data');
    if (serverConfigEl) {
      try {
        const parsed = JSON.parse(serverConfigEl.textContent);
        if (Array.isArray(parsed) && parsed.length) {
          productConfigs = parsed.map(p => ({
            ...p,
            colors: p.colors || ralColors
          }));
        }
      } catch (e) {
        console.warn('Could not parse products-data JSON', e);
      }
    }

    cards.forEach((card, i) => {
      if (card.dataset.configured === 'true') return;
      card.dataset.configured = 'true';

      const cfg = productConfigs.find(entry => entry.slug === card.dataset.slug) || productConfigs[i] || defaultProductConfigs[i];
      if (!cfg) return;

      const productUrl = card.dataset.url || `products/${cfg.slug}.html`;
      const visual = card.querySelector('.product-visual');
      const productImage = visual ? visual.querySelector('img') : null;
      const meta = card.querySelector('.product-meta');
      const heading = card.querySelector('h3');
      const specs = card.querySelector('.specs');
      const request = card.querySelector('.request');

      if (!visual || !productImage || !meta || !heading || !specs || !request) return;

      let visualLink = card.querySelector('.product-visual-link');
      if (!visualLink) {
        visualLink = document.createElement('a');
        visualLink.className = 'product-visual-link';
        visualLink.href = productUrl;
        visual.parentNode.insertBefore(visualLink, visual);
        visualLink.appendChild(visual);
      }

      const variantConfig = document.createElement('div');
      const note = document.createElement('p');
      const actions = document.createElement('div');
      const details = document.createElement('a');

      const state = {
        thickness: (cfg.thicknesses && cfg.thicknesses[0]) || '',
        coating: (cfg.coatings && cfg.coatings[0]) || '',
        color: (cfg.colors && cfg.colors[0]) || ralColors[0]
      };

      const paintProduct = (color) => {
        if (!color) return;
        productImage.style.setProperty('--product-filter', color.filter || 'none');
        productImage.dataset.color = color.name;
      };

      const update = () => {
        heading.textContent = `${cfg.name}${state.thickness ? ' ' + state.thickness + ' мм' : ''}`;
        specs.replaceChildren();
        [state.thickness ? `${state.thickness} мм` : '', state.coating, state.color?.name || '']
          .filter(Boolean)
          .forEach(value => {
            const chip = document.createElement('span');
            chip.textContent = value;
            specs.append(chip);
          });
        const subject = `${cfg.name}${state.thickness ? ' ' + state.thickness + ' мм' : ''}${state.coating ? ' · ' + state.coating : ''}${state.color ? ' · ' + state.color.name : ''}`;
        request.dataset.item = subject;
        visualLink.setAttribute('aria-label', `Подробнее: ${subject}`);
      };

      const renderColors = (items) => {
        colorGroup.options.replaceChildren();
        items.forEach((item, itemIndex) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'color-option' + (itemIndex === 0 ? ' active' : '');
          button.style.setProperty('--swatch', item.hex);
          button.title = item.name;
          button.setAttribute('aria-label', `Цвет: ${item.name}`);
          button.setAttribute('aria-pressed', itemIndex === 0 ? 'true' : 'false');
          button.addEventListener('click', () => {
            [...colorGroup.options.children].forEach(el => {
              el.classList.remove('active');
              el.setAttribute('aria-pressed', 'false');
            });
            button.classList.add('active');
            button.setAttribute('aria-pressed', 'true');
            state.color = item;
            colorGroup.output.value = item.name;
            paintProduct(item);
            update();
          });
          colorGroup.options.append(button);
        });
        state.color = items[0];
        colorGroup.output.value = items[0].name;
        paintProduct(items[0]);
        update();
      };

      variantConfig.className = 'variant-config';
      note.className = 'selection-note';
      note.textContent = 'Выберите конкретные свойства позиции';
      meta.insertBefore(note, specs);
      meta.insertBefore(variantConfig, specs);

      if (cfg.thicknesses && cfg.thicknesses.length) {
        const thicknessGroup = makeGroup('Толщина', cfg.thicknesses, value => {
          state.thickness = value;
          update();
        });
        variantConfig.append(thicknessGroup.group);
      }

      const coatingGroup = makeGroup('Покрытие', cfg.coatings || [], value => {
        state.coating = value;
        renderColors(value === 'Zn' ? zincColor : (cfg.colors || ralColors));
      });
      variantConfig.append(coatingGroup.group);

      const colorGroup = makeGroup('Цвет', cfg.colors || ralColors, item => {
        state.color = item;
        paintProduct(item);
        update();
      }, 'color-option');
      variantConfig.append(colorGroup.group);

      if (state.coating === 'Zn') {
        renderColors(zincColor);
      } else {
        paintProduct(state.color);
      }

      let cardQuantity = 0;

      const cartControl = document.createElement('div');
      cartControl.className = 'cart-control';

      const cartBtnMain = document.createElement('button');
      cartBtnMain.type = 'button';
      cartBtnMain.className = 'cart-btn-main';
      cartBtnMain.textContent = 'В корзину';

      const cartStepper = document.createElement('div');
      cartStepper.className = 'cart-stepper';

      const btnMinus = document.createElement('button');
      btnMinus.type = 'button';
      btnMinus.className = 'qty-btn qty-minus';
      btnMinus.setAttribute('aria-label', 'Уменьшить количество');
      btnMinus.textContent = '−';

      const qtyCount = document.createElement('span');
      qtyCount.className = 'qty-count';
      qtyCount.textContent = '1';

      const btnPlus = document.createElement('button');
      btnPlus.type = 'button';
      btnPlus.className = 'qty-btn qty-plus';
      btnPlus.setAttribute('aria-label', 'Увеличить количество');
      btnPlus.textContent = '+';

      cartStepper.append(btnMinus, qtyCount, btnPlus);
      cartControl.append(cartBtnMain, cartStepper);

      const triggerCountPop = () => {
        qtyCount.classList.remove('count-pop');
        void qtyCount.offsetWidth;
        qtyCount.classList.add('count-pop');
      };

      const defaultPricesMap = {
        'premium-profnastil': 820,
        'premium-metal-tile': 950,
        'premium-psp': 2450,
        'premium-drainage': 1890,
        'premium-fencing': 1250,
        'standard-profnastil': 620,
        'standard-metal-tile': 740,
        'standard-psp': 1950,
        'standard-accessories': 1450,
        'standard-fencing': 980,
        'economy-profnastil-035': 430,
        'economy-profnastil-040': 490
      };

      const syncCardToCartStorage = (qty) => {
        try {
          let cart = [];
          const stored = localStorage.getItem('mc37_cart_items');
          if (stored) cart = JSON.parse(stored) || [];
          const itemId = `card-${cfg.slug}`;
          const existingIdx = cart.findIndex(it => it.id === itemId || it.slug === cfg.slug);
          if (qty > 0) {
            const itemData = {
              id: itemId,
              slug: cfg.slug,
              name: `${cfg.name}${state.thickness ? ' ' + state.thickness + ' мм' : ''}`,
              category: `${cfg.name}`,
              specs: [state.thickness ? `${state.thickness} мм` : '', state.coating, state.color?.name || ''].filter(Boolean),
              image: new URL(productImage.src).pathname,
              price: defaultPricesMap[cfg.slug] || 800,
              qty: qty,
              selected: true,
              url: visualLink.pathname
            };
            if (existingIdx >= 0) {
              cart[existingIdx] = itemData;
            } else {
              cart.push(itemData);
            }
          } else if (existingIdx >= 0) {
            cart.splice(existingIdx, 1);
          }
          localStorage.setItem('mc37_cart_items', JSON.stringify(cart));
        } catch (e) {
          console.warn('Could not sync cart storage', e);
        }
      };

      const updateGlobalCartCount = () => {
        let total = 0;
        try {
          const stored = localStorage.getItem('mc37_cart_items');
          if (stored) {
            const cart = JSON.parse(stored) || [];
            total = cart.reduce((sum, it) => sum + (it.qty || 0), 0);
          }
        } catch (e) {}

        document.querySelectorAll('.cart-count').forEach(badge => {
          badge.textContent = String(total);
          badge.classList.remove('badge-pop');
          void badge.offsetWidth;
          badge.classList.add('badge-pop');
        });
      };

      // Match stored options before enabling changes to an existing cart line.
      let restoring = false;
      const restoreQuantity = () => {
        try {
          const cart = JSON.parse(localStorage.getItem('mc37_cart_items') || '[]');
          const found = cart.find(item => item.slug === cfg.slug);
          cardQuantity = Number(found?.qty) || 0;
          if (cardQuantity && Array.isArray(found.specs)) {
            restoring = true;
            for (const group of variantConfig.children) {
              const option = [...group.querySelectorAll('button')].find(btn =>
                found.specs.includes(btn.title || btn.textContent) ||
                found.specs.includes(btn.textContent + ' мм'));
              option?.click();
            }
            restoring = false;
          }
          qtyCount.textContent = String(cardQuantity || 1);
          cartControl.classList.toggle('is-active', cardQuantity > 0);
        } catch (error) {
          console.warn('Could not restore product quantity', error);
        }
      };
      variantConfig.addEventListener('click', event => {
        if (!restoring && cardQuantity && event.target.closest('button')) {
          syncCardToCartStorage(cardQuantity);
        }
      });
      restoreQuantity();
      if (i === 0) updateGlobalCartCount();
      window.addEventListener('pageshow', event => {
        if (event.persisted) {
          restoreQuantity();
          if (i === 0) updateGlobalCartCount();
        }
      });

      cartBtnMain.addEventListener('click', (e) => {
        e.preventDefault();
        cardQuantity = 1;
        qtyCount.textContent = '1';
        cartControl.classList.add('is-active');
        syncCardToCartStorage(cardQuantity);
        updateGlobalCartCount();
        triggerCountPop();
      });

      btnPlus.addEventListener('click', (e) => {
        e.preventDefault();
        cardQuantity += 1;
        qtyCount.textContent = String(cardQuantity);
        syncCardToCartStorage(cardQuantity);
        updateGlobalCartCount();
        triggerCountPop();
      });

      btnMinus.addEventListener('click', (e) => {
        e.preventDefault();
        if (cardQuantity > 0) {
          cardQuantity -= 1;
          if (cardQuantity === 0) {
            cartControl.classList.remove('is-active');
          } else {
            qtyCount.textContent = String(cardQuantity);
            triggerCountPop();
          }
          syncCardToCartStorage(cardQuantity);
          updateGlobalCartCount();
        }
      });

      actions.className = 'card-actions';
      details.className = 'details';
      details.href = productUrl;
      details.textContent = 'Подробнее →';
      meta.insertBefore(actions, request);
      actions.append(details, cartControl);
      request.remove();

      update();
    });
  };

  function initHeroVideo() {
    const video = document.getElementById('hero-story-video');
    if (!video) return;

    video.loop = false;
    video.muted = true;

    const startFromBeginning = () => {
      try {
        video.currentTime = 0;
      } catch (e) {}
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          const resumeOnInteract = () => {
            if (!video.ended && video.paused) {
              video.play().catch(() => {});
            }
          };
          window.addEventListener('pointerdown', resumeOnInteract, { once: true, passive: true });
          window.addEventListener('keydown', resumeOnInteract, { once: true, passive: true });
        });
      }
    };

    video.addEventListener('ended', () => {
      video.pause();
    });

    window.addEventListener('pageshow', (event) => {
      if (event.persisted) {
        startFromBeginning();
      }
    });

    if (video.readyState >= 1) {
      startFromBeginning();
    } else {
      video.addEventListener('loadedmetadata', startFromBeginning, { once: true });
    }
  }

  function syncB2bHeaderPill() {
    try {
      const raw = localStorage.getItem('mc37_business_profile');
      if (!raw) return;
      const profile = JSON.parse(raw);
      if (!profile || typeof profile !== 'object' || !Object.keys(profile).length) return;
      const label = profile.name || profile.inn || 'Как юрлицо';
      const short = label.length > 22 ? label.slice(0, 21) + '…' : label;
      document.querySelectorAll('[data-b2b-pill]').forEach(el => el.classList.add('is-active-b2b'));
      document.querySelectorAll('[data-b2b-pill-label]').forEach(el => { el.textContent = short; });
    } catch {}
  }

  // Initialize interactive components on DOMContentLoaded
  const initApp = () => {
    syncB2bHeaderPill();
    initHeroVideo();
    initConfigurator();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})();
