(function () {
  const state = {
    site: null,
    draftSite: null,
    authenticated: false,
    cart: JSON.parse(localStorage.getItem('shd_cart') || '[]'),
    currencyMode: localStorage.getItem('shd_currency') || 'IN',
    selectedCategory: 'All',
    sortBy: 'featured'
  };

  window.SHD_STATE = state;

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatPrice(inrAmount) {
    const val = Number(inrAmount || 0);
    const site = getActiveSite();
    if (state.currencyMode === 'INTL') {
      const rate = Number(site?.brand?.inrPerUsd || 84);
      const usd = Math.max(1, Math.round(val / rate));
      return `$${usd.toLocaleString('en-US')}`;
    }
    return `₹${Math.round(val).toLocaleString('en-IN')}`;
  }

  function getActiveSite() {
    return state.draftSite || state.site;
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.add('hidden'), 3000);
  }
  window.showToast = showToast;

  function applyTheme(theme) {
    if (!theme) return;
    const root = document.documentElement.style;
    root.setProperty('--accent', theme.accentColor || '#C89B3C');
    root.setProperty('--accent-2', theme.accentSecondary || '#B8292F');
    root.setProperty('--bg', theme.bgColor || '#FAF6EF');
    root.setProperty('--surface', theme.surfaceColor || '#FFFFFF');
    root.setProperty('--surface-alt', theme.surfaceAltColor || '#F2ECE1');
    root.setProperty('--text', theme.textColor || '#1A1715');
    root.setProperty('--muted', theme.mutedTextColor || '#665E57');
    root.setProperty('--dark-bg', theme.darkSectionBg || '#12100E');
    root.setProperty('--radius', `${Number(theme.borderRadius ?? 14)}px`);

    const btnRadiusMap = {
      pill: '999px',
      rounded: '10px',
      square: '2px'
    };
    root.setProperty('--btn-radius', btnRadiusMap[theme.buttonStyle] || '999px');

    const fontMap = {
      editorial: {
        display: "'Cormorant Garamond', Georgia, serif",
        body: "'Plus Jakarta Sans', system-ui, sans-serif"
      },
      modern: {
        display: "'Plus Jakarta Sans', system-ui, sans-serif",
        body: "'Plus Jakarta Sans', system-ui, sans-serif"
      },
      classic: {
        display: "Georgia, 'Times New Roman', serif",
        body: "Georgia, 'Times New Roman', serif"
      }
    };
    const f = fontMap[theme.fontPairing] || fontMap.editorial;
    root.setProperty('--font-display', f.display);
    root.setProperty('--font-body', f.body);
  }
  window.applySiteTheme = applyTheme;

  function renderHeaderAndFooter(site) {
    document.title = site.brand.seoTitle || `${site.brand.name} — ${site.brand.domain}`;
    const bar = document.getElementById('announcement-bar');
    if (site.announcement?.enabled) {
      bar.classList.remove('hidden');
      document.getElementById('announcement-text').textContent = site.announcement.text || '';
      const cta = document.getElementById('announcement-cta');
      cta.textContent = site.announcement.ctaLabel || '';
      cta.setAttribute('href', site.announcement.ctaHref || '#collection');
    } else {
      bar.classList.add('hidden');
    }

    document.getElementById('brand-logo-text').textContent = site.brand.logoText || 'SUN RISE';
    document.getElementById('brand-logo-sub').textContent = site.brand.logoSubtext || 'HOME DECOR CO.';
    const logoImg = document.getElementById('brand-logo-img');
    const footerLogoImg = document.getElementById('footer-logo-img');
    if (site.brand.logoImage && site.brand.showLogoImage !== false) {
      logoImg.src = site.brand.logoImage;
      logoImg.classList.remove('hidden');
      footerLogoImg.src = site.brand.logoImage;
      footerLogoImg.classList.remove('hidden');
    } else {
      logoImg.classList.add('hidden');
      footerLogoImg.classList.add('hidden');
    }

    const currencyBtn = document.getElementById('btn-currency-toggle');
    currencyBtn.textContent = state.currencyMode === 'INTL' ? '🌍 $ USD' : '🇮🇳 ₹ INR';

    const navHtml = (site.navigation || [])
      .map((item) => `<a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a>`)
      .join('');
    document.getElementById('main-nav').innerHTML = navHtml;
    document.getElementById('mobile-nav-drawer').innerHTML = navHtml;

    document.getElementById('footer-logo-text').textContent = site.brand.logoText || 'SUN RISE';
    document.getElementById('footer-domain').textContent = site.brand.domain || 'sunrisehomedecor.co';
    document.getElementById('footer-about').textContent = site.footer?.about || '';
    document.getElementById('footer-email').textContent = site.brand.email || '';
    document.getElementById('footer-phone').textContent = site.brand.phone || '';
    document.getElementById('footer-copyright').textContent = site.footer?.copyright || '';
    document.getElementById('footer-address').textContent = site.brand.address || '';
    document.getElementById('footer-ig').href = site.footer?.instagram || '#';
    document.getElementById('footer-pin').href = site.footer?.pinterest || '#';
    document.getElementById('footer-nav-links').innerHTML = (site.navigation || [])
      .map((item) => `<li><a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a></li>`)
      .join('');
  }

  function getFilteredProducts(site) {
    let list = [...(site.products || [])];
    if (state.selectedCategory !== 'All') {
      list = list.filter((p) => p.category === state.selectedCategory);
    }
    if (state.sortBy === 'price-asc') list.sort((a, b) => a.price - b.price);
    else if (state.sortBy === 'price-desc') list.sort((a, b) => b.price - a.price);
    else list.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
    return list;
  }

  function renderSectionHero(site) {
    const h = site.hero || {};
    return `
      <section id="hero" class="hero-section">
        <div class="container hero-grid">
          <div>
            <span class="eyebrow" data-edit-path="hero.eyebrow" data-edit-label="Hero Eyebrow">${escapeHtml(h.eyebrow)}</span>
            <h1 class="hero-headline" data-edit-path="hero.headline" data-edit-label="Hero Headline">${escapeHtml(h.headline)}</h1>
            <p class="hero-sub" data-edit-path="hero.subheadline" data-edit-label="Hero Subheadline">${escapeHtml(h.subheadline)}</p>
            <div class="hero-ctas">
              <a class="btn-primary" href="${escapeHtml(h.primaryCtaHref || '#collection')}" data-edit-path="hero.primaryCtaLabel" data-edit-label="Primary CTA Label">${escapeHtml(h.primaryCtaLabel || 'Shop Now')}</a>
              <a class="btn-secondary" href="${escapeHtml(h.secondaryCtaHref || '#contact')}" data-edit-path="hero.secondaryCtaLabel" data-edit-label="Secondary CTA Label">${escapeHtml(h.secondaryCtaLabel || 'Custom Quote')}</a>
            </div>
          </div>
          <div class="hero-media">
            <div class="hero-img-frame" data-edit-path="hero.image" data-edit-type="image" data-edit-label="Hero Image">
              <img src="${escapeHtml(h.image)}" alt="${escapeHtml(site.brand.name)}" />
            </div>
            <div class="hero-floating-card">
              <strong data-edit-path="hero.highlightTitle" data-edit-label="Hero Badge Title">${escapeHtml(h.highlightTitle)}</strong>
              <span data-edit-path="hero.highlightSubtitle" data-edit-label="Hero Badge Subtitle">${escapeHtml(h.highlightSubtitle)}</span>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  function renderSectionCategories(site) {
    const cats = site.categories || [];
    return `
      <section id="categories" class="section-block section-alt">
        <div class="container">
          <div class="section-head">
            <div>
              <span class="eyebrow">Craft Capabilities</span>
              <h2 class="section-title">What We Create</h2>
            </div>
            <a href="#contact" class="btn-secondary">Request Custom Size / CAD</a>
          </div>
          <div class="categories-grid">
            ${cats
              .map(
                (c) => `
              <button class="cat-card" type="button" data-filter-cat="${escapeHtml(c.name)}">
                <div class="cat-img">
                  <img src="${escapeHtml(c.image)}" alt="${escapeHtml(c.name)}" />
                </div>
                <div class="cat-body">
                  <h3>${escapeHtml(c.name)}</h3>
                  <p>${escapeHtml(c.description)}</p>
                </div>
              </button>`
              )
              .join('')}
          </div>
        </div>
      </section>
    `;
  }

  function renderSectionCollection(site) {
    const catNames = ['All', ...(site.categories || []).map((c) => c.name)];
    const products = getFilteredProducts(site);
    return `
      <section id="collection" class="section-block">
        <div class="container">
          <div class="section-head">
            <div>
              <span class="eyebrow">Ready &amp; Made-to-Order</span>
              <h2 class="section-title">CNC Artifacts &amp; Architectural Collection</h2>
            </div>
          </div>
          <div class="filter-bar">
            <div class="filter-pills">
              ${catNames
                .map(
                  (name) =>
                    `<button type="button" class="pill-btn ${state.selectedCategory === name ? 'active' : ''}" data-cat-pill="${escapeHtml(name)}">${escapeHtml(name)}</button>`
                )
                .join('')}
            </div>
            <select id="collection-sort" class="sort-select" aria-label="Sort products">
              <option value="featured" ${state.sortBy === 'featured' ? 'selected' : ''}>Sort: Featured</option>
              <option value="price-asc" ${state.sortBy === 'price-asc' ? 'selected' : ''}>Price: Low to High</option>
              <option value="price-desc" ${state.sortBy === 'price-desc' ? 'selected' : ''}>Price: High to Low</option>
            </select>
          </div>
          <div class="products-grid">
            ${
              products.length
                ? products
                    .map(
                      (p) => `
              <article class="product-card">
                <div class="product-thumb" data-qv="${escapeHtml(p.id)}">
                  <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" />
                  ${p.badge ? `<span class="product-badge">${escapeHtml(p.badge)}</span>` : ''}
                </div>
                <div class="product-info">
                  <span class="product-cat">${escapeHtml(p.category)}</span>
                  <h3 class="product-title" data-qv="${escapeHtml(p.id)}">${escapeHtml(p.name)}</h3>
                  <div class="product-price-row">
                    <span class="price-now">${formatPrice(p.price)}</span>
                    ${p.compareAtPrice ? `<span class="price-old">${formatPrice(p.compareAtPrice)}</span>` : ''}
                  </div>
                  <div class="product-actions">
                    <button class="add-cart-btn" type="button" data-add-cart="${escapeHtml(p.id)}" ${p.stock <= 0 ? 'disabled' : ''}>
                      ${p.stock > 0 ? 'Add to Bag' : 'Made on Order'}
                    </button>
                    <button class="quick-view-btn" type="button" data-qv="${escapeHtml(p.id)}">Details</button>
                  </div>
                </div>
              </article>`
                    )
                    .join('')
                : `<p>No products in this category yet. Add or edit items in the <a href="/admin" style="text-decoration:underline">Admin Panel</a>.</p>`
            }
          </div>
        </div>
      </section>
    `;
  }

  function renderSectionStory(site) {
    const s = site.story || {};
    return `
      <section id="story" class="section-block section-alt">
        <div class="container story-grid">
          <div class="story-img" data-edit-path="story.image" data-edit-type="image" data-edit-label="Story Image">
            <img src="${escapeHtml(s.image)}" alt="CNC Studio Craftsmanship" />
          </div>
          <div>
            <span class="eyebrow" data-edit-path="story.eyebrow" data-edit-label="Story Eyebrow">${escapeHtml(s.eyebrow)}</span>
            <h2 class="section-title" data-edit-path="story.headline" data-edit-label="Story Headline">${escapeHtml(s.headline)}</h2>
            <p class="story-body" data-edit-path="story.body" data-edit-label="Story Paragraph">${escapeHtml(s.body)}</p>
            <div class="stats-row">
              ${(s.stats || [])
                .map(
                  (st, i) => `
                <div>
                  <div class="stat-val" data-edit-path="story.stats.${i}.value" data-edit-label="Stat Value ${i + 1}">${escapeHtml(st.value)}</div>
                  <div class="stat-lbl" data-edit-path="story.stats.${i}.label" data-edit-label="Stat Label ${i + 1}">${escapeHtml(st.label)}</div>
                </div>`
                )
                .join('')}
            </div>
          </div>
        </div>
      </section>
    `;
  }

  function renderSectionLookbook(site) {
    const lb = site.lookbook || {};
    return `
      <section id="lookbook" class="section-block">
        <div class="container">
          <div class="section-head">
            <div>
              <span class="eyebrow" data-edit-path="lookbook.eyebrow" data-edit-label="Lookbook Eyebrow">${escapeHtml(lb.eyebrow)}</span>
              <h2 class="section-title" data-edit-path="lookbook.headline" data-edit-label="Lookbook Headline">${escapeHtml(lb.headline)}</h2>
            </div>
          </div>
          <div class="lookbook-grid">
            ${(lb.cards || [])
              .map(
                (card, idx) => `
              <article class="look-card">
                <img src="${escapeHtml(card.image)}" alt="${escapeHtml(card.title)}" data-edit-path="lookbook.cards.${idx}.image" data-edit-type="image" data-edit-label="Showcase Card ${idx + 1} Image" />
                <div class="look-overlay">
                  <span class="look-tag" data-edit-path="lookbook.cards.${idx}.tag" data-edit-label="Showcase Tag ${idx + 1}">${escapeHtml(card.tag)}</span>
                  <h3 data-edit-path="lookbook.cards.${idx}.title" data-edit-label="Showcase Title ${idx + 1}">${escapeHtml(card.title)}</h3>
                  <p data-edit-path="lookbook.cards.${idx}.caption" data-edit-label="Showcase Caption ${idx + 1}">${escapeHtml(card.caption)}</p>
                </div>
              </article>`
              )
              .join('')}
          </div>
        </div>
      </section>
    `;
  }

  function renderSectionCustom(site) {
    const list = (site.customSections || []).filter((c) => c.enabled !== false);
    if (!list.length) return '';
    return list
      .map((sec, idx) => {
        const realIdx = (site.customSections || []).findIndex((x) => x.id === sec.id);
        return `
        <section class="section-block" style="padding-top: 24px; padding-bottom: 24px;">
          <div class="container">
            <div class="custom-banner-card ${sec.style === 'light' ? 'light' : 'dark'}">
              <div>
                <span class="eyebrow" data-edit-path="customSections.${realIdx}.eyebrow" data-edit-label="Custom Section Eyebrow">${escapeHtml(sec.eyebrow)}</span>
                <h2 class="section-title" style="font-size: clamp(1.7rem, 3vw, 2.4rem);" data-edit-path="customSections.${realIdx}.title" data-edit-label="Custom Section Title">${escapeHtml(sec.title)}</h2>
                <p data-edit-path="customSections.${realIdx}.body" data-edit-label="Custom Section Description">${escapeHtml(sec.body)}</p>
              </div>
              ${
                sec.ctaLabel
                  ? `<a class="btn-primary" href="${escapeHtml(sec.ctaHref || '#contact')}" data-edit-path="customSections.${realIdx}.ctaLabel" data-edit-label="Custom Section Button">${escapeHtml(sec.ctaLabel)}</a>`
                  : ''
              }
            </div>
          </div>
        </section>`;
      })
      .join('');
  }

  function renderSectionTestimonials(site) {
    const t = site.testimonials || {};
    return `
      <section id="testimonials" class="section-block section-alt">
        <div class="container">
          <div class="section-head">
            <div>
              <span class="eyebrow" data-edit-path="testimonials.eyebrow" data-edit-label="Testimonials Eyebrow">${escapeHtml(t.eyebrow)}</span>
              <h2 class="section-title" data-edit-path="testimonials.headline" data-edit-label="Testimonials Headline">${escapeHtml(t.headline)}</h2>
            </div>
          </div>
          <div class="testimonials-grid">
            ${(t.items || [])
              .map(
                (rev, idx) => `
              <article class="review-card">
                <div class="review-stars">${'★'.repeat(Number(rev.rating || 5))}</div>
                <p class="review-quote" data-edit-path="testimonials.items.${idx}.quote" data-edit-label="Review ${idx + 1} Quote">“${escapeHtml(rev.quote)}”</p>
                <div class="review-author" data-edit-path="testimonials.items.${idx}.author" data-edit-label="Review ${idx + 1} Author">${escapeHtml(rev.author)}</div>
                <div class="review-loc" data-edit-path="testimonials.items.${idx}.location" data-edit-label="Review ${idx + 1} Location">${escapeHtml(rev.location)}</div>
              </article>`
              )
              .join('')}
          </div>
        </div>
      </section>
    `;
  }

  function renderSectionContact(site) {
    const c = site.contact || {};
    return `
      <section id="contact" class="section-block">
        <div class="container">
          <div class="contact-box">
            <div>
              <span class="eyebrow" data-edit-path="contact.eyebrow" data-edit-label="Contact Eyebrow">${escapeHtml(c.eyebrow)}</span>
              <h2 class="section-title" data-edit-path="contact.headline" data-edit-label="Contact Headline">${escapeHtml(c.headline)}</h2>
              <p class="story-body" data-edit-path="contact.subheadline" data-edit-label="Contact Subheadline">${escapeHtml(c.subheadline)}</p>
              <p><strong>Studio Hours:</strong> <span data-edit-path="contact.hours" data-edit-label="Studio Hours">${escapeHtml(c.hours)}</span></p>
              <p><strong>Direct Email:</strong> ${escapeHtml(site.brand.email)}</p>
              <p><strong>Phone / WhatsApp:</strong> ${escapeHtml(site.brand.phone)}</p>
            </div>
            <form id="inquiry-form" class="stacked-form">
              <div class="form-row-2">
                <label>
                  <span>Your Name</span>
                  <input name="name" type="text" placeholder="Full Name" required />
                </label>
                <label>
                  <span>Email Address</span>
                  <input name="email" type="email" placeholder="you@example.com" required />
                </label>
              </div>
              <label>
                <span>Work Type &amp; Destination</span>
                <select name="roomType">
                  <option value="CNC Murti Making (India)">CNC Murti Making (India)</option>
                  <option value="Jali Work & Partitions">Jali Work &amp; Partitions</option>
                  <option value="Gate & Main Door Carving">Gate &amp; Main Door Carving</option>
                  <option value="Designer Flooring & Inlay">Designer Flooring &amp; Inlay</option>
                  <option value="Custom House Name Plate">Custom House Name Plate</option>
                  <option value="International Export Order">International Export Order (Outside India)</option>
                </select>
              </label>
              <label>
                <span>Dimensions, Material &amp; Notes</span>
                <textarea name="message" rows="4" placeholder="Tell us your required dimensions (in inches/feet), preferred material (Teak, WPC, Marble, Brass), and city/country..." required></textarea>
              </label>
              <button class="btn-primary" type="submit">Request Custom CNC Quote</button>
            </form>
          </div>
        </div>
      </section>
    `;
  }

  function renderAllSections() {
    const site = getActiveSite();
    if (!site) return;
    applyTheme(site.theme);
    renderHeaderAndFooter(site);

    const renderers = {
      hero: renderSectionHero,
      categories: renderSectionCategories,
      collection: renderSectionCollection,
      story: renderSectionStory,
      lookbook: renderSectionLookbook,
      customSections: renderSectionCustom,
      testimonials: renderSectionTestimonials,
      contact: renderSectionContact
    };

    const order = site.sectionOrder || Object.keys(renderers);
    const vis = site.sectionVisibility || {};
    const html = order
      .filter((key) => vis[key] !== false && renderers[key])
      .map((key) => renderers[key](site))
      .join('');

    document.getElementById('sections-root').innerHTML = html;
    bindSectionEvents();
    updateCartBadge();
    if (window.SHD_ON_RENDER) window.SHD_ON_RENDER();
  }
  window.renderStorefront = renderAllSections;

  function bindSectionEvents() {
    document.querySelectorAll('[data-cat-pill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedCategory = btn.getAttribute('data-cat-pill');
        renderAllSections();
      });
    });

    document.querySelectorAll('[data-filter-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedCategory = btn.getAttribute('data-filter-cat');
        renderAllSections();
        document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' });
      });
    });

    const sortSel = document.getElementById('collection-sort');
    if (sortSel) {
      sortSel.addEventListener('change', () => {
        state.sortBy = sortSel.value;
        renderAllSections();
      });
    }

    document.querySelectorAll('[data-add-cart]').forEach((btn) => {
      btn.addEventListener('click', () => addToCart(btn.getAttribute('data-add-cart')));
    });

    document.querySelectorAll('[data-qv]').forEach((el) => {
      el.addEventListener('click', () => openQuickView(el.getAttribute('data-qv')));
    });

    const inqForm = document.getElementById('inquiry-form');
    if (inqForm) {
      inqForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(inqForm);
        const res = await fetch('/api/inquiries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.fromEntries(fd.entries()))
        });
        const data = await res.json();
        if (!res.ok) return showToast(data.error || 'Could not submit inquiry');
        inqForm.reset();
        showToast('Quote request received! Saved in Admin Panel.');
      });
    }
  }

  function saveCart() {
    localStorage.setItem('shd_cart', JSON.stringify(state.cart));
    updateCartBadge();
  }

  function updateCartBadge() {
    const totalQty = state.cart.reduce((s, item) => s + item.qty, 0);
    document.getElementById('cart-count').textContent = totalQty;
  }

  function addToCart(productId) {
    const site = getActiveSite();
    const prod = site.products.find((p) => p.id === productId);
    if (!prod) return;
    const existing = state.cart.find((i) => i.productId === productId);
    if (existing) existing.qty += 1;
    else state.cart.push({ productId, qty: 1 });
    saveCart();
    renderCartDrawer();
    openCartDrawer();
    showToast(`Added "${prod.name}" to your bag`);
  }

  function openQuickView(productId) {
    const site = getActiveSite();
    const p = site.products.find((x) => x.id === productId);
    if (!p) return;
    document.getElementById('product-modal-content').innerHTML = `
      <div class="product-qv-grid">
        <div class="product-qv-img">
          <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" />
        </div>
        <div>
          <span class="eyebrow">${escapeHtml(p.category)} · SKU: ${escapeHtml(p.sku || '')}</span>
          <h2 style="font-family:var(--font-display);font-size:2rem;margin:0 0 10px;">${escapeHtml(p.name)}</h2>
          <div class="product-price-row">
            <span class="price-now" style="font-size:1.3rem;">${formatPrice(p.price)}</span>
            ${p.compareAtPrice ? `<span class="price-old">${formatPrice(p.compareAtPrice)}</span>` : ''}
          </div>
          <p style="color:var(--muted);">${escapeHtml(p.description)}</p>
          ${p.materials ? `<p><strong>Materials:</strong> ${escapeHtml(p.materials)}</p>` : ''}
          ${p.dimensions ? `<p><strong>Dimensions:</strong> ${escapeHtml(p.dimensions)}</p>` : ''}
          <p><strong>Availability:</strong> ${p.stock > 0 ? `${p.stock} ready / Custom sizes available` : 'Made to order'}</p>
          <div style="display:flex;gap:10px;margin-top:20px;">
            <button id="qv-add-btn" class="btn-primary" type="button">Add to Bag</button>
            <a href="#contact" id="qv-custom-btn" class="btn-secondary">Custom Size Inquiry</a>
          </div>
        </div>
      </div>
    `;
    document.getElementById('product-modal').classList.remove('hidden');
    document.getElementById('qv-add-btn').onclick = () => {
      addToCart(p.id);
      document.getElementById('product-modal').classList.add('hidden');
    };
    document.getElementById('qv-custom-btn').onclick = () => {
      document.getElementById('product-modal').classList.add('hidden');
    };
  }

  function renderCartDrawer() {
    const site = getActiveSite();
    const resolved = state.cart
      .map((item) => {
        const prod = site.products.find((p) => p.id === item.productId);
        return prod ? { ...item, prod } : null;
      })
      .filter(Boolean);

    const subtotal = resolved.reduce((s, r) => s + r.prod.price * r.qty, 0);
    const threshold = Number(site.brand.freeShippingThreshold ?? 12000);
    const isIntl = state.currencyMode === 'INTL';
    const shipping =
      resolved.length === 0
        ? 0
        : isIntl
          ? Number(site.brand.intlShippingFee ?? 4500)
          : subtotal >= threshold
            ? 0
            : Number(site.brand.shippingFee ?? 650);

    const progEl = document.getElementById('shipping-progress');
    if (isIntl) {
      progEl.textContent = `🌍 International Export Crating (${formatPrice(shipping)} air/sea dispatch)`;
    } else if (subtotal >= threshold) {
      progEl.textContent = '✓ You unlocked complimentary Pan-India shipping!';
    } else {
      progEl.textContent = `Add ${formatPrice(threshold - subtotal)} more for free Pan-India shipping`;
    }

    const itemsEl = document.getElementById('cart-items');
    if (!resolved.length) {
      itemsEl.innerHTML = `<p style="color:var(--muted);text-align:center;margin-top:40px;">Your bag is empty. Explore our CNC murtis, jalis, doors, flooring &amp; name plates.</p>`;
      document.getElementById('cart-footer').innerHTML = '';
      return;
    }

    itemsEl.innerHTML = resolved
      .map(
        (r) => `
      <div class="cart-item">
        <img src="${escapeHtml(r.prod.image)}" alt="${escapeHtml(r.prod.name)}" />
        <div>
          <strong style="font-size:0.9rem;">${escapeHtml(r.prod.name)}</strong>
          <div style="font-size:0.82rem;color:var(--muted);">${formatPrice(r.prod.price)}</div>
          <div class="qty-ctrl">
            <button type="button" data-qty-dec="${escapeHtml(r.productId)}">−</button>
            <span>${r.qty}</span>
            <button type="button" data-qty-inc="${escapeHtml(r.productId)}">+</button>
          </div>
        </div>
        <strong>${formatPrice(r.prod.price * r.qty)}</strong>
      </div>`
      )
      .join('');

    itemsEl.querySelectorAll('[data-qty-dec]').forEach((b) => {
      b.onclick = () => {
        const id = b.getAttribute('data-qty-dec');
        const item = state.cart.find((x) => x.productId === id);
        if (item) {
          item.qty -= 1;
          if (item.qty <= 0) state.cart = state.cart.filter((x) => x.productId !== id);
          saveCart();
          renderCartDrawer();
        }
      };
    });
    itemsEl.querySelectorAll('[data-qty-inc]').forEach((b) => {
      b.onclick = () => {
        const id = b.getAttribute('data-qty-inc');
        const item = state.cart.find((x) => x.productId === id);
        if (item) {
          item.qty += 1;
          saveCart();
          renderCartDrawer();
        }
      };
    });

    document.getElementById('cart-footer').innerHTML = `
      <div style="display:flex;justify-content:space-between;margin-bottom:6px;font-size:0.88rem;">
        <span>Subtotal</span><span>${formatPrice(subtotal)}</span>
      </div>
      <div style="display:flex;justify-content:space-between;margin-bottom:10px;font-size:0.88rem;">
        <span>${isIntl ? 'Export Shipping' : 'India Shipping'}</span><span>${shipping === 0 ? 'Free' : formatPrice(shipping)}</span>
      </div>
      <div style="display:flex;justify-content:space-between;margin-bottom:14px;font-weight:700;font-size:1.05rem;">
        <span>Total</span><span>${formatPrice(subtotal + shipping)}</span>
      </div>
      <form id="checkout-form" class="stacked-form">
        <input name="customerName" type="text" placeholder="Full Name" required />
        <input name="customerEmail" type="email" placeholder="Email Address" required />
        <input name="shippingAddress" type="text" placeholder="Full Address (City, State, Country, PIN/ZIP)" required />
        <input name="notes" type="text" placeholder="Custom engraving / size notes (optional)" />
        <button class="btn-primary full" type="submit">Place Order</button>
      </form>
    `;

    document.getElementById('checkout-form').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = {
        ...Object.fromEntries(fd.entries()),
        shippingRegion: state.currencyMode,
        items: state.cart
      };
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) return showToast(data.error || 'Order failed');
      state.cart = [];
      saveCart();
      closeCartDrawer();
      await loadSiteData();
      showToast(`Order ${data.order.id} placed! View it inside Admin Panel.`);
    };
  }

  function openCartDrawer() {
    renderCartDrawer();
    document.getElementById('cart-backdrop').classList.remove('hidden');
    document.getElementById('cart-drawer').classList.remove('hidden');
  }

  function closeCartDrawer() {
    document.getElementById('cart-backdrop').classList.add('hidden');
    document.getElementById('cart-drawer').classList.add('hidden');
  }

  function setupGlobalControls() {
    document.getElementById('btn-currency-toggle').onclick = () => {
      state.currencyMode = state.currencyMode === 'IN' ? 'INTL' : 'IN';
      localStorage.setItem('shd_currency', state.currencyMode);
      renderAllSections();
      showToast(
        state.currencyMode === 'INTL'
          ? 'Switched to International Pricing ($ USD)'
          : 'Switched to India Pricing (₹ INR)'
      );
    };

    document.getElementById('mobile-menu-btn').onclick = () => {
      document.getElementById('mobile-nav-drawer').classList.toggle('hidden');
    };

    document.getElementById('btn-open-cart').onclick = openCartDrawer;
    document.getElementById('close-cart-btn').onclick = closeCartDrawer;
    document.getElementById('cart-backdrop').onclick = closeCartDrawer;

    document.getElementById('close-product-modal').onclick = () => {
      document.getElementById('product-modal').classList.add('hidden');
    };

    const searchModal = document.getElementById('search-modal');
    const searchInput = document.getElementById('search-input');
    const searchResults = document.getElementById('search-results');

    const renderSearch = () => {
      const q = searchInput.value.trim().toLowerCase();
      const site = getActiveSite();
      const matches = (site.products || []).filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.materials || '').toLowerCase().includes(q)
      );
      searchResults.innerHTML = matches
        .map(
          (p) => `
        <div class="search-row" data-search-id="${escapeHtml(p.id)}">
          <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" />
          <div style="flex:1;">
            <strong>${escapeHtml(p.name)}</strong>
            <div style="font-size:0.8rem;color:var(--muted);">${escapeHtml(p.category)}</div>
          </div>
          <strong>${formatPrice(p.price)}</strong>
        </div>`
        )
        .join('');
      searchResults.querySelectorAll('[data-search-id]').forEach((row) => {
        row.onclick = () => {
          searchModal.classList.add('hidden');
          openQuickView(row.getAttribute('data-search-id'));
        };
      });
    };

    document.getElementById('btn-open-search').onclick = () => {
      searchModal.classList.remove('hidden');
      searchInput.value = '';
      renderSearch();
      searchInput.focus();
    };
    document.getElementById('close-search-btn').onclick = () => searchModal.classList.add('hidden');
    searchInput.addEventListener('input', renderSearch);

    document.getElementById('newsletter-form').onsubmit = async (e) => {
      e.preventDefault();
      const emailInput = document.getElementById('newsletter-email');
      const res = await fetch('/api/subscribers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailInput.value })
      });
      if (res.ok) {
        emailInput.value = '';
        showToast('Subscribed to Sun Rise Morning Drops!');
      } else {
        showToast('Please enter a valid email address');
      }
    };
  }

  async function loadSiteData() {
    const [siteRes, sessRes] = await Promise.all([
      fetch('/api/site'),
      fetch('/api/auth/session')
    ]);
    state.site = await siteRes.json();
    const sess = await sessRes.json();
    state.authenticated = Boolean(sess.authenticated);
    renderAllSections();
  }
  window.reloadSiteData = loadSiteData;

  document.addEventListener('DOMContentLoaded', async () => {
    setupGlobalControls();
    await loadSiteData();
    if (window.SHD_INIT_EDITOR) {
      window.SHD_INIT_EDITOR();
    }
  });
})();
