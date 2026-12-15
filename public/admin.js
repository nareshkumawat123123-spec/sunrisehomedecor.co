(function () {
  let overview = null;
  let currentView = 'overview';
  let productQuery = '';
  let productCatFilter = 'All';

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function inr(n) {
    return `₹${Math.round(Number(n || 0)).toLocaleString('en-IN')}`;
  }

  function usd(n) {
    const rate = Number(overview?.site?.brand?.inrPerUsd || 84);
    return `$${Math.max(1, Math.round(Number(n || 0) / rate)).toLocaleString('en-US')}`;
  }

  function toast(msg) {
    const el = document.getElementById('adm-toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add('hidden'), 3000);
  }

  async function uploadFile(file) {
    const dataUrl = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = reject;
      r.readAsDataURL(file);
    });
    const res = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename: file.name, dataUrl })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Upload failed');
    return data.url;
  }

  async function fetchOverview() {
    const res = await fetch('/api/admin/overview');
    if (res.status === 401) {
      document.getElementById('admin-app').classList.add('hidden');
      document.getElementById('admin-login-view').classList.remove('hidden');
      return false;
    }
    overview = await res.json();
    document.getElementById('admin-login-view').classList.add('hidden');
    document.getElementById('admin-app').classList.remove('hidden');
    renderView();
    return true;
  }

  function renderOverview() {
    const m = overview.metrics;
    const orders = overview.site.orders || [];
    const inquiries = overview.site.inquiries || [];
    return `
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-lbl">Total Order Value</div>
          <div class="kpi-val">${inr(m.revenue)}</div>
          <div class="kpi-sub">≈ ${usd(m.revenue)} Export Equivalent</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-lbl">CNC Catalog Items</div>
          <div class="kpi-val">${m.productCount}</div>
          <div class="kpi-sub">${(overview.site.categories || []).length} Craft Categories</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-lbl">Customer Orders</div>
          <div class="kpi-val">${m.orderCount}</div>
          <div class="kpi-sub">${m.pendingOrders} Pending Fulfillment</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-lbl">Custom Quote Requests</div>
          <div class="kpi-val">${m.inquiryCount}</div>
          <div class="kpi-sub">${m.newInquiries} New · ${m.subscriberCount} Subscribers</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="panel-card">
          <div class="panel-head">
            <h3>Recent Orders</h3>
            <button class="btn ghost sm" type="button" data-jump="orders">Manage All →</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th></tr></thead>
              <tbody>
                ${orders
                  .slice(0, 5)
                  .map(
                    (o) => `
                  <tr>
                    <td><strong>${esc(o.id)}</strong></td>
                    <td>${esc(o.customerName)}</td>
                    <td>${inr(o.total)}</td>
                    <td><span class="badge ${o.status === 'Delivered' || o.status === 'Shipped' ? 'green' : 'amber'}">${esc(o.status)}</span></td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel-card">
          <div class="panel-head">
            <h3>Recent Custom CNC Quotes</h3>
            <button class="btn ghost sm" type="button" data-jump="inquiries">View All →</button>
          </div>
          ${inquiries
            .slice(0, 4)
            .map(
              (inq) => `
            <div style="padding:10px 0;border-bottom:1px solid var(--border);">
              <div style="display:flex;justify-content:space-between;">
                <strong>${esc(inq.name)}</strong>
                <span class="badge ${inq.status === 'New' ? 'amber' : 'green'}">${esc(inq.status)}</span>
              </div>
              <div class="muted" style="font-size:0.78rem;">${esc(inq.roomType)}</div>
              <p style="margin:4px 0 0;font-size:0.84rem;">${esc(inq.message)}</p>
            </div>`
            )
            .join('')}
        </div>
      </div>
    `;
  }

  function renderProducts() {
    const cats = overview.site.categories || [];
    const products = (overview.site.products || []).filter((p) => {
      const matchCat = productCatFilter === 'All' || p.category === productCatFilter;
      const q = productQuery.trim().toLowerCase();
      const matchQ =
        !q || p.name.toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q);
      return matchCat && matchQ;
    });

    return `
      <div class="panel-card">
        <div class="panel-head">
          <h3>Products &amp; CNC Artifacts (${products.length})</h3>
          <div class="toolbar">
            <input id="prod-search" type="search" placeholder="Search name or SKU..." value="${esc(productQuery)}" />
            <select id="prod-cat-filter">
              <option value="All">All Categories</option>
              ${cats.map((c) => `<option value="${esc(c.name)}" ${productCatFilter === c.name ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
            </select>
            <button id="btn-new-prod" class="btn gold" type="button">+ Add Product</button>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Image</th><th>Product / SKU</th><th>Category</th><th>Price (INR / USD)</th><th>Stock</th><th>Actions</th></tr>
            </thead>
            <tbody>
              ${products
                .map(
                  (p) => `
                <tr>
                  <td><img class="thumb" src="${esc(p.image)}" alt="" /></td>
                  <td>
                    <strong>${esc(p.name)}</strong>
                    <div class="muted" style="font-size:0.76rem;">${esc(p.sku)} ${p.featured ? '· ★ Featured' : ''}</div>
                  </td>
                  <td>${esc(p.category)}</td>
                  <td><strong>${inr(p.price)}</strong> <span class="muted">(${usd(p.price)})</span></td>
                  <td>${p.stock}</td>
                  <td>
                    <button class="btn ghost sm" type="button" data-edit-prod="${esc(p.id)}">Edit</button>
                    <button class="btn danger sm" type="button" data-del-prod="${esc(p.id)}">Delete</button>
                  </td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderCategories() {
    const cats = overview.site.categories || [];
    return `
      <div class="panel-card">
        <div class="panel-head">
          <h3>CNC Service &amp; Product Categories</h3>
          <button id="btn-new-cat" class="btn gold" type="button">+ Add Category</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Image</th><th>Category Name</th><th>Description</th><th>Actions</th></tr></thead>
            <tbody>
              ${cats
                .map(
                  (c) => `
                <tr>
                  <td><img class="thumb" src="${esc(c.image)}" alt="" /></td>
                  <td><strong>${esc(c.name)}</strong></td>
                  <td>${esc(c.description)}</td>
                  <td>
                    <button class="btn ghost sm" type="button" data-edit-cat="${esc(c.id)}">Edit</button>
                    <button class="btn danger sm" type="button" data-del-cat="${esc(c.id)}">Delete</button>
                  </td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderOrders() {
    const orders = overview.site.orders || [];
    const statuses = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
    return `
      <div class="panel-card">
        <div class="panel-head">
          <h3>Domestic &amp; International Orders (${orders.length})</h3>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Order ID</th><th>Customer &amp; Destination</th><th>Items</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>
              ${orders
                .map(
                  (o) => `
                <tr>
                  <td>
                    <strong>${esc(o.id)}</strong>
                    <div class="muted" style="font-size:0.75rem;">${new Date(o.createdAt).toLocaleDateString()}</div>
                  </td>
                  <td>
                    <strong>${esc(o.customerName)}</strong> (${esc(o.customerEmail)})
                    <div class="muted" style="font-size:0.78rem;">${esc(o.shippingAddress)}</div>
                    ${o.notes ? `<div style="font-size:0.76rem;color:#92400E;">Note: ${esc(o.notes)}</div>` : ''}
                  </td>
                  <td>
                    ${(o.items || []).map((i) => `<div>${i.qty}× ${esc(i.name)}</div>`).join('')}
                  </td>
                  <td><strong>${inr(o.total)}</strong><div class="muted" style="font-size:0.75rem;">${usd(o.total)}</div></td>
                  <td>
                    <select data-order-status="${esc(o.id)}" style="padding:6px 8px;border-radius:6px;border:1px solid var(--border);">
                      ${statuses.map((s) => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${s}</option>`).join('')}
                    </select>
                  </td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderInquiries() {
    const inquiries = overview.site.inquiries || [];
    const subs = overview.site.subscribers || [];
    return `
      <div class="grid-2">
        <div class="panel-card">
          <div class="panel-head"><h3>Custom CNC &amp; Export Quotes (${inquiries.length})</h3></div>
          ${inquiries
            .map(
              (inq) => `
            <div style="padding:12px 0;border-bottom:1px solid var(--border);">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <div><strong>${esc(inq.name)}</strong> · <span class="muted">${esc(inq.email)}</span></div>
                <select data-inq-status="${esc(inq.id)}" style="padding:4px 8px;border-radius:6px;border:1px solid var(--border);">
                  ${['New', 'Quoted', 'Completed'].map((s) => `<option value="${s}" ${inq.status === s ? 'selected' : ''}>${s}</option>`).join('')}
                </select>
              </div>
              <div class="muted" style="font-size:0.78rem;margin:2px 0;">${esc(inq.roomType)}</div>
              <p style="margin:6px 0 0;font-size:0.86rem;">${esc(inq.message)}</p>
            </div>`
            )
            .join('')}
        </div>

        <div class="panel-card">
          <div class="panel-head"><h3>Newsletter Subscribers (${subs.length})</h3></div>
          <ul style="padding-left:18px;margin:0;line-height:1.9;">
            ${subs.map((s) => `<li>${esc(s)}</li>`).join('')}
          </ul>
        </div>
      </div>
    `;
  }

  async function renderMedia() {
    const res = await fetch('/api/media');
    const { items } = await res.json();
    const container = document.getElementById('admin-content');
    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-head">
          <h3>Media Library (${items.length} Assets)</h3>
          <label class="btn gold" style="cursor:pointer;">
            + Upload Image
            <input id="media-upload-input" type="file" accept="image/*" style="display:none;" />
          </label>
        </div>
        <div class="media-grid">
          ${items
            .map(
              (item) => `
            <div class="media-card">
              <img src="${esc(item.url)}" alt="${esc(item.name)}" />
              <div class="media-meta">
                <div style="font-weight:600;word-break:break-all;">${esc(item.name)}</div>
                <div style="display:flex;gap:6px;margin-top:8px;">
                  <button class="btn ghost sm" type="button" data-copy-url="${esc(item.url)}">Copy URL</button>
                  ${item.removable ? `<button class="btn danger sm" type="button" data-del-media="${esc(item.name)}">Delete</button>` : ''}
                </div>
              </div>
            </div>`
            )
            .join('')}
        </div>
      </div>
    `;

    document.getElementById('media-upload-input').onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        await uploadFile(file);
        toast('Image uploaded to Media Library');
        renderMedia();
      } catch (err) {
        toast(err.message);
      }
    };

    container.querySelectorAll('[data-copy-url]').forEach((btn) => {
      btn.onclick = () => {
        navigator.clipboard?.writeText(btn.getAttribute('data-copy-url'));
        toast(`Copied: ${btn.getAttribute('data-copy-url')}`);
      };
    });

    container.querySelectorAll('[data-del-media]').forEach((btn) => {
      btn.onclick = async () => {
        await fetch(`/api/media/${encodeURIComponent(btn.getAttribute('data-del-media'))}`, {
          method: 'DELETE'
        });
        toast('Asset deleted');
        renderMedia();
      };
    });
  }

  function renderSettings() {
    const b = overview.site.brand;
    return `
      <div class="grid-2">
        <div class="panel-card">
          <div class="panel-head"><h3>Storefront, Export &amp; SEO Settings</h3></div>
          <form id="settings-form" class="form-stack">
            <label><span>Business Name</span><input name="name" value="${esc(b.name)}" required /></label>
            <label><span>Domain Label</span><input name="domain" value="${esc(b.domain)}" /></label>
            <div class="grid-2">
              <label><span>Email</span><input name="email" value="${esc(b.email)}" /></label>
              <label><span>Phone / WhatsApp</span><input name="phone" value="${esc(b.phone)}" /></label>
            </div>
            <label><span>Workshop Address</span><input name="address" value="${esc(b.address)}" /></label>
            <div class="grid-3">
              <label><span>INR per 1 USD</span><input name="inrPerUsd" type="number" value="${esc(b.inrPerUsd || 84)}" /></label>
              <label><span>India Shipping (₹)</span><input name="shippingFee" type="number" value="${esc(b.shippingFee || 650)}" /></label>
              <label><span>Intl Export Fee (₹)</span><input name="intlShippingFee" type="number" value="${esc(b.intlShippingFee || 4500)}" /></label>
            </div>
            <label><span>Free India Shipping Above (₹)</span><input name="freeShippingThreshold" type="number" value="${esc(b.freeShippingThreshold || 12000)}" /></label>
            <label><span>SEO Page Title</span><input name="seoTitle" value="${esc(b.seoTitle)}" /></label>
            <label><span>SEO Meta Description</span><textarea name="seoDescription" rows="2">${esc(b.seoDescription)}</textarea></label>
            <button type="submit" class="btn gold">Save Storefront Settings</button>
          </form>
        </div>

        <div class="form-stack">
          <div class="panel-card">
            <div class="panel-head"><h3>Admin Login Credentials</h3></div>
            <form id="cred-form" class="form-stack">
              <label><span>Current Password</span><input name="currentPassword" type="password" required /></label>
              <label><span>New Username</span><input name="newUsername" value="admin" required /></label>
              <label><span>New Password (min 6 chars, optional)</span><input name="newPassword" type="password" /></label>
              <button type="submit" class="btn dark">Update Credentials</button>
            </form>
          </div>

          <div class="panel-card">
            <div class="panel-head"><h3>Backup &amp; Recovery</h3></div>
            <p class="muted">Download your entire website configuration, products, orders &amp; custom sections as JSON, or reset to factory defaults.</p>
            <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;">
              <a href="/api/backup" download="sunrisehomedecor-backup.json" class="btn gold">Download JSON Backup</a>
              <label class="btn dark" style="cursor:pointer;">
                Restore JSON Backup
                <input id="btn-restore-backup" type="file" accept=".json,application/json" style="display:none;" />
              </label>
              <button id="btn-factory-reset" type="button" class="btn danger">Reset to Factory Defaults</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderView() {
    const titles = {
      overview: 'Dashboard Overview',
      products: 'Products & CNC Catalog',
      categories: 'CNC Craft Categories',
      orders: 'Orders & Export Management',
      inquiries: 'Custom Quotes & Subscribers',
      media: 'Media Library',
      settings: 'Site Settings & Security'
    };
    document.getElementById('view-title').textContent = titles[currentView] || 'Admin';

    if (currentView === 'media') {
      renderMedia();
      return;
    }

    const container = document.getElementById('admin-content');
    if (currentView === 'overview') container.innerHTML = renderOverview();
    else if (currentView === 'products') container.innerHTML = renderProducts();
    else if (currentView === 'categories') container.innerHTML = renderCategories();
    else if (currentView === 'orders') container.innerHTML = renderOrders();
    else if (currentView === 'inquiries') container.innerHTML = renderInquiries();
    else if (currentView === 'settings') container.innerHTML = renderSettings();

    bindViewEvents(container);
  }

  function openProductModal(prod = null) {
    const cats = overview.site.categories || [];
    document.getElementById('pf-cat').innerHTML = cats
      .map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`)
      .join('');
    document.getElementById('prod-modal-title').textContent = prod ? 'Edit Product' : 'Add New Product';
    document.getElementById('pf-id').value = prod?.id || '';
    document.getElementById('pf-name').value = prod?.name || '';
    document.getElementById('pf-sku').value = prod?.sku || '';
    if (prod?.category) document.getElementById('pf-cat').value = prod.category;
    document.getElementById('pf-badge').value = prod?.badge || '';
    document.getElementById('pf-price').value = prod?.price ?? 12000;
    document.getElementById('pf-compare').value = prod?.compareAtPrice ?? '';
    document.getElementById('pf-stock').value = prod?.stock ?? 10;
    document.getElementById('pf-materials').value = prod?.materials || '';
    document.getElementById('pf-dimensions').value = prod?.dimensions || '';
    document.getElementById('pf-image').value = prod?.image || '/images/prod-cnc-murti.jpg';
    document.getElementById('pf-desc').value = prod?.description || '';
    document.getElementById('pf-featured').checked = Boolean(prod?.featured);
    document.getElementById('prod-modal').classList.remove('hidden');
  }

  function openCategoryModal(cat = null) {
    document.getElementById('cat-modal-title').textContent = cat ? 'Edit Category' : 'Add Category';
    document.getElementById('cf-id').value = cat?.id || '';
    document.getElementById('cf-name').value = cat?.name || '';
    document.getElementById('cf-desc').value = cat?.description || '';
    document.getElementById('cf-image').value = cat?.image || '/images/prod-cnc-murti.jpg';
    document.getElementById('cat-modal').classList.remove('hidden');
  }

  function bindViewEvents(container) {
    container.querySelectorAll('[data-jump]').forEach((btn) => {
      btn.onclick = () => switchView(btn.getAttribute('data-jump'));
    });

    const pSearch = document.getElementById('prod-search');
    if (pSearch) {
      pSearch.oninput = () => {
        productQuery = pSearch.value;
        renderView();
      };
    }
    const pCat = document.getElementById('prod-cat-filter');
    if (pCat) {
      pCat.onchange = () => {
        productCatFilter = pCat.value;
        renderView();
      };
    }

    const newProd = document.getElementById('btn-new-prod');
    if (newProd) newProd.onclick = () => openProductModal(null);

    container.querySelectorAll('[data-edit-prod]').forEach((btn) => {
      btn.onclick = () => {
        const p = overview.site.products.find((x) => x.id === btn.getAttribute('data-edit-prod'));
        openProductModal(p);
      };
    });

    container.querySelectorAll('[data-del-prod]').forEach((btn) => {
      btn.onclick = async () => {
        if (!confirm('Delete this product?')) return;
        await fetch(`/api/products/${encodeURIComponent(btn.getAttribute('data-del-prod'))}`, {
          method: 'DELETE'
        });
        toast('Product deleted');
        await fetchOverview();
      };
    });

    const newCat = document.getElementById('btn-new-cat');
    if (newCat) newCat.onclick = () => openCategoryModal(null);

    container.querySelectorAll('[data-edit-cat]').forEach((btn) => {
      btn.onclick = () => {
        const c = overview.site.categories.find((x) => x.id === btn.getAttribute('data-edit-cat'));
        openCategoryModal(c);
      };
    });

    container.querySelectorAll('[data-del-cat]').forEach((btn) => {
      btn.onclick = async () => {
        if (!confirm('Delete this category?')) return;
        await fetch(`/api/categories/${encodeURIComponent(btn.getAttribute('data-del-cat'))}`, {
          method: 'DELETE'
        });
        toast('Category deleted');
        await fetchOverview();
      };
    });

    container.querySelectorAll('[data-order-status]').forEach((sel) => {
      sel.onchange = async () => {
        await fetch(`/api/orders/${encodeURIComponent(sel.getAttribute('data-order-status'))}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: sel.value })
        });
        toast(`Order status updated to ${sel.value}`);
        await fetchOverview();
      };
    });

    container.querySelectorAll('[data-inq-status]').forEach((sel) => {
      sel.onchange = async () => {
        await fetch(`/api/inquiries/${encodeURIComponent(sel.getAttribute('data-inq-status'))}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: sel.value })
        });
        toast(`Quote marked ${sel.value}`);
        await fetchOverview();
      };
    });

    const settingsForm = document.getElementById('settings-form');
    if (settingsForm) {
      settingsForm.onsubmit = async (e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(settingsForm).entries());
        fd.inrPerUsd = Number(fd.inrPerUsd);
        fd.shippingFee = Number(fd.shippingFee);
        fd.intlShippingFee = Number(fd.intlShippingFee);
        fd.freeShippingThreshold = Number(fd.freeShippingThreshold);
        const res = await fetch('/api/site', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ brand: fd })
        });
        if (res.ok) {
          toast('Storefront settings saved!');
          await fetchOverview();
        }
      };
    }

    const credForm = document.getElementById('cred-form');
    if (credForm) {
      credForm.onsubmit = async (e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(credForm).entries());
        const res = await fetch('/api/auth/credentials', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(fd)
        });
        const data = await res.json();
        if (!res.ok) return toast(data.error || 'Update failed');
        credForm.reset();
        toast('Admin credentials updated!');
      };
    }

    const restoreInput = document.getElementById('btn-restore-backup');
    if (restoreInput) {
      restoreInput.onchange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const text = await file.text();
          const json = JSON.parse(text);
          const res = await fetch('/api/restore', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(json)
          });
          if (!res.ok) throw new Error('Invalid backup file');
          toast('Backup restored successfully!');
          await fetchOverview();
        } catch (err) {
          toast(err.message || 'Could not restore backup');
        }
      };
    }

    const resetBtn = document.getElementById('btn-factory-reset');
    if (resetBtn) {
      resetBtn.onclick = async () => {
        if (!confirm('Reset all site text, theme, and sample catalog back to factory defaults?')) return;
        await fetch('/api/reset', { method: 'POST' });
        toast('Site reset to defaults');
        await fetchOverview();
      };
    }
  }

  function switchView(view) {
    currentView = view;
    document.querySelectorAll('.nav-item').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-view') === view);
    });
    renderView();
  }

  document.addEventListener('DOMContentLoaded', async () => {
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.onclick = () => switchView(btn.getAttribute('data-view'));
    });

    document.getElementById('admin-login-form').onsubmit = async (e) => {
      e.preventDefault();
      const err = document.getElementById('adm-login-err');
      err.classList.add('hidden');
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: document.getElementById('adm-user').value,
          password: document.getElementById('adm-pass').value
        })
      });
      const data = await res.json();
      if (!res.ok) {
        err.textContent = data.error || 'Login failed';
        err.classList.remove('hidden');
        return;
      }
      document.getElementById('signed-user-badge').textContent = data.username;
      await fetchOverview();
    };

    document.getElementById('btn-logout').onclick = async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
      location.reload();
    };

    // Product modal wiring
    const closePm = () => document.getElementById('prod-modal').classList.add('hidden');
    document.getElementById('close-prod-modal').onclick = closePm;
    document.getElementById('cancel-prod-modal').onclick = closePm;

    document.getElementById('pf-upload').onchange = async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        toast('Uploading image...');
        document.getElementById('pf-image').value = await uploadFile(f);
        toast('Image uploaded!');
      } catch (err) {
        toast(err.message);
      }
    };

    document.getElementById('prod-form').onsubmit = async (e) => {
      e.preventDefault();
      const id = document.getElementById('pf-id').value;
      const payload = {
        name: document.getElementById('pf-name').value,
        sku: document.getElementById('pf-sku').value,
        category: document.getElementById('pf-cat').value,
        badge: document.getElementById('pf-badge').value,
        price: Number(document.getElementById('pf-price').value),
        compareAtPrice: document.getElementById('pf-compare').value
          ? Number(document.getElementById('pf-compare').value)
          : null,
        stock: Number(document.getElementById('pf-stock').value),
        materials: document.getElementById('pf-materials').value,
        dimensions: document.getElementById('pf-dimensions').value,
        image: document.getElementById('pf-image').value,
        description: document.getElementById('pf-desc').value,
        featured: document.getElementById('pf-featured').checked
      };
      const url = id ? `/api/products/${encodeURIComponent(id)}` : '/api/products';
      const method = id ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        closePm();
        toast(id ? 'Product updated!' : 'Product added!');
        await fetchOverview();
      }
    };

    // Category modal wiring
    const closeCm = () => document.getElementById('cat-modal').classList.add('hidden');
    document.getElementById('close-cat-modal').onclick = closeCm;
    document.getElementById('cancel-cat-modal').onclick = closeCm;

    document.getElementById('cf-upload').onchange = async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        document.getElementById('cf-image').value = await uploadFile(f);
        toast('Cover image uploaded!');
      } catch (err) {
        toast(err.message);
      }
    };

    document.getElementById('cat-form').onsubmit = async (e) => {
      e.preventDefault();
      const id = document.getElementById('cf-id').value;
      const payload = {
        name: document.getElementById('cf-name').value,
        description: document.getElementById('cf-desc').value,
        image: document.getElementById('cf-image').value
      };
      const url = id ? `/api/categories/${encodeURIComponent(id)}` : '/api/categories';
      const method = id ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        closeCm();
        toast(id ? 'Category updated!' : 'Category added!');
        await fetchOverview();
      }
    };

    await fetchOverview();
  });
})();
