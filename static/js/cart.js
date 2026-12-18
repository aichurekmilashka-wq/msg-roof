(() => {
  const CART_STORAGE_KEY = 'mc37_cart_items';

  const defaultPrices = {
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

  const defaultDemoCart = [
    {
      id: 'demo-1',
      slug: 'premium-profnastil',
      name: 'Профнастил 0,50 мм',
      category: 'Премиум · Профнастил',
      specs: ['0,50 мм', 'Бархат', 'Графит RAL 7024'],
      image: 'assets/profile-sheet-hero.png',
      price: 820,
      qty: 1,
      selected: true,
      url: 'products/premium-profnastil.html'
    },
    {
      id: 'demo-2',
      slug: 'premium-metal-tile',
      name: 'Металлочерепица 0,50 мм',
      category: 'Премиум · Металлочерепица',
      specs: ['0,50 мм', 'Шёлк', 'Вишня RAL 3005'],
      image: 'assets/metal-tile-transparent-v2.png',
      price: 950,
      qty: 2,
      selected: true,
      url: 'products/premium-metal-tile.html'
    }
  ];

  const getCart = () => {
    try {
      const stored = localStorage.getItem(CART_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.warn('Could not read cart from localStorage', e);
    }
    // Initialize with demo cart on first visit
    saveCart(defaultDemoCart);
    return defaultDemoCart;
  };

  const saveCart = (items) => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
      console.warn('Could not save cart to localStorage', e);
    }
    updateHeaderCartCount(items);
  };

  const formatPrice = (num) => {
    return new Intl.NumberFormat('ru-RU').format(num) + ' ₽';
  };

  const isPriceOnRequest = (item) => Boolean(item && (item.priceOnRequest || !Number(item.price)));

  const formatSummaryPrice = (items) => {
    const pricedTotal = items.reduce((sum, item) => {
      if (isPriceOnRequest(item)) return sum;
      return sum + ((Number(item.price) || 0) * (Number(item.qty) || 0));
    }, 0);
    const hasRequestItems = items.some(isPriceOnRequest);
    if (hasRequestItems && pricedTotal === 0) {
      return 'По запросу';
    }
    if (hasRequestItems && pricedTotal > 0) {
      return `${formatPrice(pricedTotal)} + по запросу`;
    }
    return formatPrice(pricedTotal);
  };

  const updateHeaderCartCount = (items) => {
    const totalQty = items.reduce((sum, item) => sum + (item.qty || 0), 0);
    document.querySelectorAll('.cart-count').forEach(badge => {
      badge.textContent = String(totalQty);
      badge.classList.remove('badge-pop');
      void badge.offsetWidth;
      badge.classList.add('badge-pop');
    });
  };

  // DOM Elements
  const cartListEl = document.getElementById('cart-items-list');
  const cartEmptyCard = document.getElementById('cart-empty-card');
  const cartContentLayout = document.getElementById('cart-content-layout');
  const selectAllCheckbox = document.getElementById('select-all-checkbox');
  const cartTitleCount = document.getElementById('cart-title-count');
  const groupCount = document.getElementById('group-count');
  const summaryCount = document.getElementById('summary-count');
  const summaryItemsPrice = document.getElementById('summary-items-price');
  const summaryTotalPrice = document.getElementById('summary-total-price');
  const deleteSelectedBtn = document.getElementById('delete-selected-btn');
  const checkoutBtn = document.getElementById('checkout-btn');
  const shareCartBtn = document.getElementById('share-cart-btn');
  const businessOrderBtn = document.getElementById('business-order-btn');

  // Checkout Market Modal Elements
  const modalOverlay = document.getElementById('checkout-modal');
  const modalCloseBtn = document.getElementById('modal-close-btn');
  const btnCancelModal = document.getElementById('btn-cancel-modal');
  const btnToMarket = document.getElementById('btn-to-market');
  const modalCartSummary = document.getElementById('modal-cart-summary');

  // Business order button: open B2B profile if no company saved yet, otherwise proceed to checkout modal
  const hydrateBusinessProfile = () => {
    try {
      const raw = localStorage.getItem('mc37_business_profile');
      if (!raw) return;
      const profile = JSON.parse(raw);
      if (!profile || typeof profile !== 'object' || !Object.keys(profile).length) return;
      const label = profile.name || profile.inn || 'Профиль юрлица';
      if (businessOrderBtn) {
        businessOrderBtn.dataset.hasCompany = '1';
        const labelEl = document.getElementById('business-order-label');
        if (labelEl) {
          labelEl.textContent = label.length > 24 ? label.slice(0, 23) + '…' : label;
        }
      }
      const statusRow = document.getElementById('cart-business-status');
      const statusName = document.getElementById('cart-business-name');
      if (statusRow && statusName) {
        statusName.textContent = `Юрлицо: ${label}`;
        statusRow.style.display = 'flex';
      }
      const pillShort = label.length > 22 ? label.slice(0, 21) + '…' : label;
      document.querySelectorAll('[data-b2b-pill]').forEach(el => el.classList.add('is-active-b2b'));
      document.querySelectorAll('[data-b2b-pill-label]').forEach(el => { el.textContent = pillShort; });
    } catch {}
  };
  hydrateBusinessProfile();

  if (businessOrderBtn) {
    businessOrderBtn.addEventListener('click', () => {
      const hasCompany = businessOrderBtn.dataset.hasCompany === '1';
      const businessUrl = businessOrderBtn.dataset.businessUrl;
      if (!hasCompany && businessUrl) {
        window.location.href = businessUrl;
        return;
      }
      const cart = getCart();
      if (!cart.length) {
        if (businessUrl) window.location.href = businessUrl;
        return;
      }
      const totalCount = cart.reduce((sum, item) => sum + (item.qty || 0), 0);
      if (modalCartSummary) {
        const word = totalCount === 1 ? 'товар' : (totalCount >= 2 && totalCount <= 4 ? 'товара' : 'товаров');
        modalCartSummary.textContent = `${totalCount} ${word} · ${formatSummaryPrice(cart)}`;
      }
      if (modalOverlay) modalOverlay.classList.add('active');
    });
  }

  // Checkout button handler -> opens Market redirect modal
  if (checkoutBtn && modalOverlay) {
    checkoutBtn.addEventListener('click', () => {
      const cart = getCart();
      if (!cart.length) {
        return;
      }
      let selected = cart.filter(i => i.selected);
      if (!selected.length) {
        cart.forEach(i => { i.selected = true; });
        saveCart(cart);
        renderCart();
        selected = cart;
      }
      const totalCount = selected.reduce((sum, item) => sum + (item.qty || 0), 0);

      if (modalCartSummary) {
        const word = totalCount === 1 ? 'товар' : (totalCount >= 2 && totalCount <= 4 ? 'товара' : 'товаров');
        modalCartSummary.textContent = `${totalCount} ${word} · ${formatSummaryPrice(selected)}`;
      }
      modalOverlay.classList.add('active');
    });
  }

  if (modalCloseBtn && modalOverlay) {
    modalCloseBtn.addEventListener('click', () => {
      modalOverlay.classList.remove('active');
    });
  }

  if (btnCancelModal && modalOverlay) {
    btnCancelModal.addEventListener('click', () => {
      modalOverlay.classList.remove('active');
    });
  }

  if (modalOverlay) {
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) {
        modalOverlay.classList.remove('active');
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalOverlay && modalOverlay.classList.contains('active')) {
      modalOverlay.classList.remove('active');
    }
  });

  const renderCart = () => {
    const cart = getCart();

    if (!cart.length) {
      if (cartContentLayout) cartContentLayout.style.display = 'none';
      if (cartEmptyCard) cartEmptyCard.style.display = 'flex';
      if (cartTitleCount) cartTitleCount.textContent = '0';
      updateHeaderCartCount([]);
      return;
    }

    if (cartContentLayout) cartContentLayout.style.display = 'grid';
    if (cartEmptyCard) cartEmptyCard.style.display = 'none';

    const totalQty = cart.reduce((sum, item) => sum + (item.qty || 0), 0);
    const selectedItems = cart.filter(item => item.selected);
    const selectedQty = selectedItems.reduce((sum, item) => sum + (item.qty || 0), 0);
    const selectedPriceLabel = formatSummaryPrice(selectedItems);

    if (cartTitleCount) cartTitleCount.textContent = String(totalQty);
    if (groupCount) groupCount.textContent = `· ${cart.length}`;
    if (summaryCount) summaryCount.textContent = `Товары (${selectedQty})`;
    if (summaryItemsPrice) summaryItemsPrice.textContent = selectedPriceLabel;
    if (summaryTotalPrice) summaryTotalPrice.textContent = selectedPriceLabel;

    if (selectAllCheckbox) {
      selectAllCheckbox.checked = cart.length > 0 && cart.every(item => item.selected);
    }

    if (cartListEl) {
      cartListEl.innerHTML = '';
      cart.forEach((item, index) => {
        const row = document.createElement('div');
        row.className = 'cart-item-row';
        row.dataset.id = item.id || String(index);

        const imgPath = (item.image || 'assets/profile-sheet-hero.png')
          .replace(/^(\.\.\/|\/static\/)assets\//, 'assets/');
        const onRequest = isPriceOnRequest(item);
        const unitLabel = item.unit || 'шт';
        const priceMainHtml = onRequest ? 'По запросу' : formatPrice(item.price * item.qty);
        const priceUnitHtml = onRequest ? `${item.qty} ${unitLabel}` : `${formatPrice(item.price)} / ${unitLabel}`;

        row.innerHTML = `
          <div class="item-checkbox">
            <label class="custom-checkbox">
              <input type="checkbox" class="item-check-input" ${item.selected ? 'checked' : ''}>
              <span class="checkmark">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
              </span>
            </label>
          </div>

          <a class="item-thumb-link" href="${item.url || '#'}" aria-label="${item.name}">
            <img src="${imgPath}" alt="${item.name}" onerror="this.onerror=null;this.src='assets/profile-sheet-hero.png'">
          </a>

          <div class="item-info">
            <a class="item-title" href="${item.url || '#'}">${item.name}</a>
            <div class="item-tags">
              ${(item.specs || []).map(s => `<span class="item-tag">${s}</span>`).join('')}
            </div>
            <span class="item-availability">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="6"/></svg>
              ${onRequest ? 'По расчёту калькулятора' : 'В наличии на складе'}
            </span>
            <div class="item-row-actions">
              <button type="button" class="item-action-link btn-del-item" aria-label="Удалить товар">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                </svg>
                Удалить
              </button>
            </div>
          </div>

          <div class="item-price-col">
            <div class="item-price-main">${priceMainHtml}</div>
            <div class="item-price-unit">${priceUnitHtml}</div>
          </div>

          <div class="item-stepper-wrap">
            <div class="cart-qty-stepper">
              <button type="button" class="qty-btn btn-minus" aria-label="Уменьшить">−</button>
              <span class="qty-count">${item.qty}</span>
              <button type="button" class="qty-btn btn-plus" aria-label="Увеличить">+</button>
            </div>
          </div>
        `;

        // Checkbox toggle
        const checkInput = row.querySelector('.item-check-input');
        checkInput.addEventListener('change', () => {
          item.selected = checkInput.checked;
          saveCart(cart);
          renderCart();
        });

        // Stepper Plus
        const plusBtn = row.querySelector('.btn-plus');
        plusBtn.addEventListener('click', () => {
          item.qty += 1;
          saveCart(cart);
          renderCart();
        });

        // Stepper Minus
        const minusBtn = row.querySelector('.btn-minus');
        minusBtn.addEventListener('click', () => {
          if (item.qty > 1) {
            item.qty -= 1;
          } else {
            cart.splice(index, 1);
          }
          saveCart(cart);
          renderCart();
        });

        // Delete button
        const delBtn = row.querySelector('.btn-del-item');
        delBtn.addEventListener('click', () => {
          row.style.opacity = '0';
          row.style.transform = 'translateX(20px)';
          setTimeout(() => {
            cart.splice(index, 1);
            saveCart(cart);
            renderCart();
          }, 200);
        });

        cartListEl.appendChild(row);
      });
    }

    updateHeaderCartCount(cart);
  };

  // Select All toggle
  if (selectAllCheckbox) {
    selectAllCheckbox.addEventListener('change', () => {
      const cart = getCart();
      const isChecked = selectAllCheckbox.checked;
      cart.forEach(item => { item.selected = isChecked; });
      saveCart(cart);
      renderCart();
    });
  }

  // Delete Selected items
  if (deleteSelectedBtn) {
    deleteSelectedBtn.addEventListener('click', () => {
      let cart = getCart();
      cart = cart.filter(item => !item.selected);
      saveCart(cart);
      renderCart();
    });
  }

  // Share Cart action
  if (shareCartBtn) {
    let resetTimer = null;

    shareCartBtn.addEventListener('click', () => {
      const url = window.location.href;
      if (navigator.clipboard) {
        navigator.clipboard.writeText(url).catch(() => {});
      }

      if (resetTimer) clearTimeout(resetTimer);

      shareCartBtn.classList.add('is-copied');

      resetTimer = setTimeout(() => {
        shareCartBtn.classList.remove('is-copied');
        resetTimer = null;
      }, 1000);
    });
  }


  // Initial render
  document.addEventListener('DOMContentLoaded', renderCart);
  if (document.readyState !== 'loading') {
    renderCart();
  }
})();
