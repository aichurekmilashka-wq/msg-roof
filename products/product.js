(() => {
  const CART_STORAGE_KEY = 'mc37_cart_items';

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

  const getCart = () => {
    try {
      const stored = localStorage.getItem(CART_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.warn('Could not read cart', e);
    }
    return [];
  };

  const saveCart = (items) => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
      console.warn('Could not save cart', e);
    }
  };

  const updateGlobalCartCount = () => {
    const cart = getCart();
    const total = cart.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
    document.querySelectorAll('.cart-count').forEach(badge => {
      badge.textContent = String(total);
      badge.classList.remove('badge-pop');
      void badge.offsetWidth;
      badge.classList.add('badge-pop');
    });
  };

  const initProductCart = () => {
    const cartControl = document.querySelector('.cart-control');
    if (!cartControl) return;

    const slug = cartControl.dataset.slug;
    const name = cartControl.dataset.name || document.querySelector('.copy h1')?.textContent || 'Товар';
    const image = cartControl.dataset.image || document.querySelector('.visual img')?.getAttribute('src') || '';
    const price = Number(cartControl.dataset.price) || defaultPricesMap[slug] || 800;
    const category = document.querySelector('.eyebrow')?.textContent || '';
    const specs = [...document.querySelectorAll('.chips span')].map(s => s.textContent.trim());

    const btnMain = cartControl.querySelector('.cart-btn-main');
    const btnMinus = cartControl.querySelector('.qty-minus');
    const btnPlus = cartControl.querySelector('.qty-plus');
    const qtyCount = cartControl.querySelector('.qty-count');

    let currentQty = 0;

    // Check if item is already in cart
    const cart = getCart();
    const existing = cart.find(it => it.slug === slug);
    if (existing && existing.qty > 0) {
      currentQty = existing.qty;
      qtyCount.textContent = String(currentQty);
      cartControl.classList.add('is-active');
    }

    const syncToStorage = (qty) => {
      let currentCart = getCart();
      const idx = currentCart.findIndex(it => it.slug === slug);
      if (qty > 0) {
        const itemObj = {
          id: existing?.id || `prod-${slug}`,
          slug: slug,
          name: name,
          category: category,
          specs: specs,
          image: new URL(image, document.baseURI).pathname,
          price: price,
          qty: qty,
          selected: true,
          url: window.location.pathname
        };
        if (idx >= 0) {
          currentCart[idx] = { ...currentCart[idx], ...itemObj, qty: qty };
        } else {
          currentCart.push(itemObj);
        }
      } else if (idx >= 0) {
        currentCart.splice(idx, 1);
      }
      saveCart(currentCart);
      updateGlobalCartCount();
    };

    const triggerPop = () => {
      qtyCount.classList.remove('count-pop');
      void qtyCount.offsetWidth;
      qtyCount.classList.add('count-pop');
    };

    btnMain?.addEventListener('click', (e) => {
      e.preventDefault();
      currentQty = 1;
      qtyCount.textContent = '1';
      cartControl.classList.add('is-active');
      triggerPop();
      syncToStorage(currentQty);
    });

    btnPlus?.addEventListener('click', (e) => {
      e.preventDefault();
      currentQty++;
      qtyCount.textContent = String(currentQty);
      triggerPop();
      syncToStorage(currentQty);
    });

    btnMinus?.addEventListener('click', (e) => {
      e.preventDefault();
      currentQty--;
      if (currentQty <= 0) {
        currentQty = 0;
        cartControl.classList.remove('is-active');
      } else {
        qtyCount.textContent = String(currentQty);
        triggerPop();
      }
      syncToStorage(currentQty);
    });
  };

  document.addEventListener('DOMContentLoaded', () => {
    updateGlobalCartCount();
    initProductCart();
  });
})();
