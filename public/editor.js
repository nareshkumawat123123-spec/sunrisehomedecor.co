(function () {
  let activeTab = 'content';
  let hasUnsaved = false;
  let editorOpen = false;

  const THEME_PRESETS = [
    {
      name: 'Royal Gold & Obsidian',
      accentColor: '#C89B3C',
      accentSecondary: '#B8292F',
      bgColor: '#FAF6EF',
      surfaceColor: '#FFFFFF',
      surfaceAltColor: '#F2ECE1',
      textColor: '#1A1715',
      mutedTextColor: '#665E57',
      darkSectionBg: '#12100E'
    },
    {
      name: 'Sunlit Terracotta',
      accentColor: '#C86D44',
      accentSecondary: '#D99B4E',
      bgColor: '#FAF6F0',
      surfaceColor: '#FFFFFF',
      surfaceAltColor: '#F2EAE0',
      textColor: '#231F1D',
      mutedTextColor: '#6B615A',
      darkSectionBg: '#231F1D'
    },
    {
      name: 'Sacred Sage & Brass',
      accentColor: '#5B6E58',
      accentSecondary: '#C89B3C',
      bgColor: '#F6F7F4',
      surfaceColor: '#FFFFFF',
      surfaceAltColor: '#EAECE5',
      textColor: '#1C221B',
      mutedTextColor: '#5B6359',
      darkSectionBg: '#192118'
    },
    {
      name: 'Deep Espresso Studio',
      accentColor: '#D4AF37',
      accentSecondary: '#E04F33',
      bgColor: '#F4F0EA',
      surfaceColor: '#FFFFFF',
      surfaceAltColor: '#E8E0D5',
      textColor: '#171412',
      mutedTextColor: '#605850',
      darkSectionBg: '#0E0D0C'
    }
  ];

  const SECTION_LABELS = {
    hero: 'Hero Banner',
    categories: 'CNC Craft Categories',
    collection: 'Products Catalog',
    story: 'Craft & Global Vision Story',
    lookbook: 'Installations Showcase',
    customSections: 'Custom Plans & Banners',
    testimonials: 'Client Testimonials',
    contact: 'Custom Quote & Contact'
  };

  function getByPath(obj, pathStr) {
    return pathStr.split('.').reduce((acc, part) => (acc ? acc[part] : undefined), obj);
  }

  function setByPath(obj, pathStr, value) {
    const parts = pathStr.split('.');
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      if (cur[parts[i]] === undefined) cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = value;
  }

  function escapeAttr(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function markDirty() {
    hasUnsaved = true;
    document.getElementById('unsaved-pill').classList.remove('hidden');
  }

  function clearDirty() {
    hasUnsaved = false;
    document.getElementById('unsaved-pill').classList.add('hidden');
  }

  function ensureDraft() {
    const st = window.SHD_STATE;
    if (!st.draftSite) {
      st.draftSite = JSON.parse(JSON.stringify(st.site));
    }
    return st.draftSite;
  }

  async function uploadImageFile(file) {
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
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

  function openEditorMode() {
    const st = window.SHD_STATE;
    if (!st.authenticated) {
      document.getElementById('login-modal').classList.remove('hidden');
      return;
    }
    ensureDraft();
    editorOpen = true;
    document.body.classList.add('editor-open');
    document.getElementById('studio-topbar').classList.remove('hidden');
    document.getElementById('editor-drawer').classList.remove('hidden');
    renderEditorTab();
    window.renderStorefront();
  }

  function closeEditorMode() {
    editorOpen = false;
    document.body.classList.remove('editor-open');
    document.getElementById('studio-topbar').classList.add('hidden');
    document.getElementById('editor-drawer').classList.add('hidden');
    document.getElementById('inline-popover').classList.add('hidden');
  }

  function bindFieldInputs(container) {
    container.querySelectorAll('[data-bind]').forEach((input) => {
      const pathStr = input.getAttribute('data-bind');
      const isBool = input.type === 'checkbox';
      const eventName = input.tagName === 'SELECT' || isBool || input.type === 'color' ? 'change' : 'input';
      input.addEventListener(eventName, () => {
        const draft = ensureDraft();
        let val = isBool ? input.checked : input.value;
        if (input.type === 'number') val = Number(val);
        setByPath(draft, pathStr, val);
        markDirty();
        window.renderStorefront();
      });
    });

    container.querySelectorAll('[data-upload-target]').forEach((fileInput) => {
      fileInput.addEventListener('change', async () => {
        const file = fileInput.files?.[0];
        if (!file) return;
        try {
          window.showToast('Uploading image...');
          const url = await uploadImageFile(file);
          const pathStr = fileInput.getAttribute('data-upload-target');
          const draft = ensureDraft();
          setByPath(draft, pathStr, url);
          markDirty();
          window.renderStorefront();
          renderEditorTab();
          window.showToast('Image uploaded!');
        } catch (err) {
          window.showToast(err.message || 'Upload error');
        }
      });
    });
  }

  function renderContentTab(draft) {
    const csecs = draft.customSections || [];
    return `
      <div class="ed-group">
        <h4>Brand &amp; Logo</h4>
        <div class="ed-field">
          <label>Logo Image URL</label>
          <input type="text" data-bind="brand.logoImage" value="${escapeAttr(draft.brand.logoImage || '')}" />
          <input type="file" accept="image/*" data-upload-target="brand.logoImage" style="font-size:0.76rem;margin-top:4px;" />
        </div>
        <div class="ed-field" style="flex-direction:row;align-items:center;gap:8px;">
          <input id="ed-show-logo" type="checkbox" data-bind="brand.showLogoImage" ${draft.brand.showLogoImage !== false ? 'checked' : ''} />
          <label for="ed-show-logo" style="margin:0;">Show Logo Image in Header</label>
        </div>
        <div class="ed-field">
          <label>Brand Title</label>
          <input type="text" data-bind="brand.logoText" value="${escapeAttr(draft.brand.logoText)}" />
        </div>
        <div class="ed-field">
          <label>Brand Subtitle</label>
          <input type="text" data-bind="brand.logoSubtext" value="${escapeAttr(draft.brand.logoSubtext)}" />
        </div>
        <div class="ed-field">
          <label>Phone / WhatsApp</label>
          <input type="text" data-bind="brand.phone" value="${escapeAttr(draft.brand.phone)}" />
        </div>
        <div class="ed-field">
          <label>Contact Email</label>
          <input type="text" data-bind="brand.email" value="${escapeAttr(draft.brand.email)}" />
        </div>
        <div class="ed-field">
          <label>Workshop Address</label>
          <input type="text" data-bind="brand.address" value="${escapeAttr(draft.brand.address)}" />
        </div>
        <div class="ed-field">
          <label>INR per 1 USD (Export Rate)</label>
          <input type="number" data-bind="brand.inrPerUsd" value="${escapeAttr(draft.brand.inrPerUsd || 84)}" />
        </div>
      </div>

      <div class="ed-group">
        <h4>Announcement Bar</h4>
        <div class="ed-field" style="flex-direction:row;align-items:center;gap:8px;">
          <input id="ed-ann-on" type="checkbox" data-bind="announcement.enabled" ${draft.announcement?.enabled ? 'checked' : ''} />
          <label for="ed-ann-on" style="margin:0;">Show Top Announcement Bar</label>
        </div>
        <div class="ed-field">
          <label>Banner Message</label>
          <input type="text" data-bind="announcement.text" value="${escapeAttr(draft.announcement?.text)}" />
        </div>
        <div class="ed-field">
          <label>Link Label</label>
          <input type="text" data-bind="announcement.ctaLabel" value="${escapeAttr(draft.announcement?.ctaLabel)}" />
        </div>
      </div>

      <div class="ed-group">
        <h4>Hero Banner</h4>
        <div class="ed-field">
          <label>Eyebrow Tag</label>
          <input type="text" data-bind="hero.eyebrow" value="${escapeAttr(draft.hero.eyebrow)}" />
        </div>
        <div class="ed-field">
          <label>Main Headline</label>
          <textarea rows="2" data-bind="hero.headline">${escapeAttr(draft.hero.headline)}</textarea>
        </div>
        <div class="ed-field">
          <label>Subheadline</label>
          <textarea rows="3" data-bind="hero.subheadline">${escapeAttr(draft.hero.subheadline)}</textarea>
        </div>
        <div class="ed-field">
          <label>Primary Button Text</label>
          <input type="text" data-bind="hero.primaryCtaLabel" value="${escapeAttr(draft.hero.primaryCtaLabel)}" />
        </div>
        <div class="ed-field">
          <label>Hero Image URL / Upload</label>
          <input type="text" data-bind="hero.image" value="${escapeAttr(draft.hero.image)}" />
          <input type="file" accept="image/*" data-upload-target="hero.image" style="font-size:0.76rem;margin-top:4px;" />
        </div>
      </div>

      <div class="ed-group">
        <h4>Custom Plans &amp; Future Sections</h4>
        <p style="font-size:0.78rem;color:#6B615A;margin:0 0 10px;">Add announcements, upcoming expansions, dealer programs, or festival offers.</p>
        ${csecs
          .map(
            (cs, i) => `
          <div style="border:1px solid #E5DDD3;border-radius:8px;padding:10px;margin-bottom:10px;background:#fff;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <strong style="font-size:0.8rem;">Section ${i + 1}</strong>
              <div style="display:flex;gap:6px;align-items:center;">
                <label style="font-size:0.74rem;"><input type="checkbox" data-bind="customSections.${i}.enabled" ${cs.enabled !== false ? 'checked' : ''} /> Visible</label>
                <button type="button" class="mini-btn" data-del-csec="${i}">Delete</button>
              </div>
            </div>
            <div class="ed-field"><label>Eyebrow</label><input type="text" data-bind="customSections.${i}.eyebrow" value="${escapeAttr(cs.eyebrow)}" /></div>
            <div class="ed-field"><label>Title</label><input type="text" data-bind="customSections.${i}.title" value="${escapeAttr(cs.title)}" /></div>
            <div class="ed-field"><label>Body</label><textarea rows="2" data-bind="customSections.${i}.body">${escapeAttr(cs.body)}</textarea></div>
            <div class="ed-field"><label>Button Text</label><input type="text" data-bind="customSections.${i}.ctaLabel" value="${escapeAttr(cs.ctaLabel)}" /></div>
            <div class="ed-field">
              <label>Card Style</label>
              <select data-bind="customSections.${i}.style">
                <option value="dark" ${cs.style !== 'light' ? 'selected' : ''}>Obsidian Dark + Gold</option>
                <option value="light" ${cs.style === 'light' ? 'selected' : ''}>Light Ivory Card</option>
              </select>
            </div>
          </div>`
          )
          .join('')}
        <button id="btn-add-csec" type="button" class="mini-btn" style="width:100%;padding:8px;">+ Add New Custom Section</button>
      </div>

      <div class="ed-group">
        <h4>Footer</h4>
        <div class="ed-field">
          <label>About Text</label>
          <textarea rows="3" data-bind="footer.about">${escapeAttr(draft.footer?.about)}</textarea>
        </div>
        <div class="ed-field">
          <label>Copyright Line</label>
          <input type="text" data-bind="footer.copyright" value="${escapeAttr(draft.footer?.copyright)}" />
        </div>
      </div>
    `;
  }

  function renderDesignTab(draft) {
    const t = draft.theme;
    return `
      <div class="ed-group">
        <h4>Quick Color Presets</h4>
        <div class="preset-grid">
          ${THEME_PRESETS.map(
            (p, idx) => `
            <button type="button" class="preset-btn" data-preset="${idx}">
              <span class="swatch" style="background:${p.accentColor}"></span>
              <span>${p.name}</span>
            </button>`
          ).join('')}
        </div>
      </div>

      <div class="ed-group">
        <h4>Custom Colors</h4>
        <div class="ed-field">
          <label>Primary Accent (Gold / Highlight)</label>
          <div class="ed-color-row">
            <input type="color" data-bind="theme.accentColor" value="${escapeAttr(t.accentColor)}" />
            <span>${escapeAttr(t.accentColor)}</span>
          </div>
        </div>
        <div class="ed-field">
          <label>Secondary Accent (Crimson / Badge)</label>
          <div class="ed-color-row">
            <input type="color" data-bind="theme.accentSecondary" value="${escapeAttr(t.accentSecondary)}" />
            <span>${escapeAttr(t.accentSecondary)}</span>
          </div>
        </div>
        <div class="ed-field">
          <label>Page Background</label>
          <div class="ed-color-row">
            <input type="color" data-bind="theme.bgColor" value="${escapeAttr(t.bgColor)}" />
            <span>${escapeAttr(t.bgColor)}</span>
          </div>
        </div>
        <div class="ed-field">
          <label>Dark Banner / Footer Background</label>
          <div class="ed-color-row">
            <input type="color" data-bind="theme.darkSectionBg" value="${escapeAttr(t.darkSectionBg)}" />
            <span>${escapeAttr(t.darkSectionBg)}</span>
          </div>
        </div>
        <div class="ed-field">
          <label>Text Color</label>
          <div class="ed-color-row">
            <input type="color" data-bind="theme.textColor" value="${escapeAttr(t.textColor)}" />
            <span>${escapeAttr(t.textColor)}</span>
          </div>
        </div>
      </div>

      <div class="ed-group">
        <h4>Typography &amp; Shapes</h4>
        <div class="ed-field">
          <label>Font Pairing</label>
          <select data-bind="theme.fontPairing">
            <option value="editorial" ${t.fontPairing === 'editorial' ? 'selected' : ''}>Editorial Serif + Sans (Luxury)</option>
            <option value="modern" ${t.fontPairing === 'modern' ? 'selected' : ''}>Modern Clean Sans</option>
            <option value="classic" ${t.fontPairing === 'classic' ? 'selected' : ''}>Classic Heritage Serif</option>
          </select>
        </div>
        <div class="ed-field">
          <label>Button Style</label>
          <select data-bind="theme.buttonStyle">
            <option value="pill" ${t.buttonStyle === 'pill' ? 'selected' : ''}>Pill Rounded</option>
            <option value="rounded" ${t.buttonStyle === 'rounded' ? 'selected' : ''}>Soft Architectural</option>
            <option value="square" ${t.buttonStyle === 'square' ? 'selected' : ''}>Sharp Editorial</option>
          </select>
        </div>
        <div class="ed-field">
          <label>Card Corner Radius (${escapeAttr(t.borderRadius)}px)</label>
          <input type="range" min="0" max="26" data-bind="theme.borderRadius" value="${escapeAttr(t.borderRadius || 14)}" />
        </div>
      </div>
    `;
  }

  function renderSectionsTab(draft) {
    const order = draft.sectionOrder || [];
    const vis = draft.sectionVisibility || {};
    return `
      <div class="ed-group">
        <h4>Page Sections Order &amp; Visibility</h4>
        <p style="font-size:0.78rem;color:#6B615A;margin:0 0 12px;">Move sections up/down or hide sections anytime as your business grows.</p>
        ${order
          .map(
            (key, idx) => `
          <div class="section-item">
            <label style="display:flex;align-items:center;gap:8px;font-size:0.84rem;font-weight:600;">
              <input type="checkbox" data-sec-vis="${key}" ${vis[key] !== false ? 'checked' : ''} />
              <span>${SECTION_LABELS[key] || key}</span>
            </label>
            <div class="section-controls">
              <button type="button" class="mini-btn" data-sec-up="${idx}" ${idx === 0 ? 'disabled' : ''}>↑</button>
              <button type="button" class="mini-btn" data-sec-dn="${idx}" ${idx === order.length - 1 ? 'disabled' : ''}>↓</button>
            </div>
          </div>`
          )
          .join('')}
      </div>
    `;
  }

  function renderNavTab(draft) {
    const nav = draft.navigation || [];
    return `
      <div class="ed-group">
        <h4>Header Navigation Links</h4>
        ${nav
          .map(
            (item, i) => `
          <div style="border:1px solid #E5DDD3;border-radius:8px;padding:10px;margin-bottom:8px;background:#fff;">
            <div class="ed-field"><label>Label</label><input type="text" data-bind="navigation.${i}.label" value="${escapeAttr(item.label)}" /></div>
            <div class="ed-field"><label>Target (#section or URL)</label><input type="text" data-bind="navigation.${i}.href" value="${escapeAttr(item.href)}" /></div>
            <button type="button" class="mini-btn" data-del-nav="${i}">Remove Link</button>
          </div>`
          )
          .join('')}
        <button id="btn-add-nav" type="button" class="mini-btn" style="width:100%;padding:8px;">+ Add Navigation Link</button>
      </div>
      <div class="ed-group">
        <h4>Products &amp; Orders</h4>
        <p style="font-size:0.8rem;color:#6B615A;margin:0 0 10px;">Manage CNC products, prices, inventory, orders, and export quotes in the full Administrator Panel.</p>
        <a href="/admin" class="btn-primary full" style="text-align:center;">Open Administrator Panel →</a>
      </div>
    `;
  }

  function renderEditorTab() {
    const draft = ensureDraft();
    const body = document.getElementById('editor-body');
    if (activeTab === 'content') body.innerHTML = renderContentTab(draft);
    else if (activeTab === 'design') body.innerHTML = renderDesignTab(draft);
    else if (activeTab === 'sections') body.innerHTML = renderSectionsTab(draft);
    else body.innerHTML = renderNavTab(draft);

    bindFieldInputs(body);

    const addCsec = document.getElementById('btn-add-csec');
    if (addCsec) {
      addCsec.onclick = () => {
        draft.customSections = draft.customSections || [];
        draft.customSections.push({
          id: `csec-${Date.now()}`,
          enabled: true,
          eyebrow: 'Upcoming Plan / Offer',
          title: 'New Custom CNC Initiative',
          body: 'Describe your upcoming showroom, new service, or seasonal export offer here.',
          ctaLabel: 'Learn More',
          ctaHref: '#contact',
          style: 'dark'
        });
        markDirty();
        window.renderStorefront();
        renderEditorTab();
      };
    }

    body.querySelectorAll('[data-del-csec]').forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.getAttribute('data-del-csec'));
        draft.customSections.splice(idx, 1);
        markDirty();
        window.renderStorefront();
        renderEditorTab();
      };
    });

    body.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.onclick = () => {
        const p = THEME_PRESETS[Number(btn.getAttribute('data-preset'))];
        Object.assign(draft.theme, {
          accentColor: p.accentColor,
          accentSecondary: p.accentSecondary,
          bgColor: p.bgColor,
          surfaceColor: p.surfaceColor,
          surfaceAltColor: p.surfaceAltColor,
          textColor: p.textColor,
          mutedTextColor: p.mutedTextColor,
          darkSectionBg: p.darkSectionBg
        });
        markDirty();
        window.renderStorefront();
        renderEditorTab();
      };
    });

    body.querySelectorAll('[data-sec-vis]').forEach((chk) => {
      chk.onchange = () => {
        draft.sectionVisibility[chk.getAttribute('data-sec-vis')] = chk.checked;
        markDirty();
        window.renderStorefront();
      };
    });

    body.querySelectorAll('[data-sec-up]').forEach((btn) => {
      btn.onclick = () => {
        const i = Number(btn.getAttribute('data-sec-up'));
        if (i <= 0) return;
        const arr = draft.sectionOrder;
        [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
        markDirty();
        window.renderStorefront();
        renderEditorTab();
      };
    });

    body.querySelectorAll('[data-sec-dn]').forEach((btn) => {
      btn.onclick = () => {
        const i = Number(btn.getAttribute('data-sec-dn'));
        const arr = draft.sectionOrder;
        if (i >= arr.length - 1) return;
        [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
        markDirty();
        window.renderStorefront();
        renderEditorTab();
      };
    });

    const addNav = document.getElementById('btn-add-nav');
    if (addNav) {
      addNav.onclick = () => {
        draft.navigation.push({ id: `nav-${Date.now()}`, label: 'New Link', href: '#collection' });
        markDirty();
        window.renderStorefront();
        renderEditorTab();
      };
    }

    body.querySelectorAll('[data-del-nav]').forEach((btn) => {
      btn.onclick = () => {
        draft.navigation.splice(Number(btn.getAttribute('data-del-nav')), 1);
        markDirty();
        window.renderStorefront();
        renderEditorTab();
      };
    });
  }

  function openInlinePopover(targetEl) {
    if (!editorOpen) return;
    const pathStr = targetEl.getAttribute('data-edit-path');
    const label = targetEl.getAttribute('data-edit-label') || pathStr;
    const type = targetEl.getAttribute('data-edit-type') || 'text';
    const draft = ensureDraft();
    const curVal = getByPath(draft, pathStr) || '';

    const pop = document.getElementById('inline-popover');
    document.getElementById('inline-popover-title').textContent = label;
    const popBody = document.getElementById('inline-popover-body');

    if (type === 'image') {
      popBody.innerHTML = `
        <div class="ed-field">
          <label>Image URL</label>
          <input id="pop-img-url" type="text" value="${escapeAttr(curVal)}" />
        </div>
        <div class="ed-field">
          <label>Or Upload New Photo</label>
          <input id="pop-img-file" type="file" accept="image/*" />
        </div>
      `;
      document.getElementById('pop-img-url').addEventListener('input', (e) => {
        setByPath(draft, pathStr, e.target.value);
        markDirty();
        window.renderStorefront();
      });
      document.getElementById('pop-img-file').addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          window.showToast('Uploading image...');
          const url = await uploadImageFile(file);
          document.getElementById('pop-img-url').value = url;
          setByPath(draft, pathStr, url);
          markDirty();
          window.renderStorefront();
          renderEditorTab();
          window.showToast('Image updated!');
        } catch (err) {
          window.showToast(err.message);
        }
      });
    } else {
      popBody.innerHTML = `
        <div class="ed-field">
          <textarea id="pop-text-val" rows="3">${escapeAttr(curVal)}</textarea>
        </div>
      `;
      const ta = document.getElementById('pop-text-val');
      ta.addEventListener('input', () => {
        setByPath(draft, pathStr, ta.value);
        markDirty();
        window.renderStorefront();
      });
      setTimeout(() => ta.focus(), 20);
    }

    const rect = targetEl.getBoundingClientRect();
    const top = Math.min(window.innerHeight - 220, Math.max(66, rect.bottom + 8));
    const left = Math.min(window.innerWidth - 360, Math.max(16, rect.left));
    pop.style.top = `${top}px`;
    pop.style.left = `${left}px`;
    pop.classList.remove('hidden');
  }

  async function saveAndPublish() {
    const draft = ensureDraft();
    const res = await fetch('/api/site', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(draft)
    });
    const data = await res.json();
    if (!res.ok) {
      window.showToast(data.error || 'Could not save changes');
      return;
    }
    window.SHD_STATE.site = data.site;
    window.SHD_STATE.draftSite = JSON.parse(JSON.stringify(data.site));
    clearDirty();
    window.renderStorefront();
    window.showToast('All changes saved & published live!');
  }

  function discardChanges() {
    window.SHD_STATE.draftSite = JSON.parse(JSON.stringify(window.SHD_STATE.site));
    clearDirty();
    window.renderStorefront();
    renderEditorTab();
    window.showToast('Unsaved changes discarded');
  }

  window.SHD_ON_RENDER = function () {
    if (!editorOpen) return;
    document.querySelectorAll('[data-edit-path]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (!editorOpen) return;
        e.preventDefault();
        e.stopPropagation();
        openInlinePopover(el);
      });
    });
  };

  window.SHD_INIT_EDITOR = function () {
    document.getElementById('dock-edit-btn').onclick = openEditorMode;
    document.getElementById('footer-open-edit').onclick = openEditorMode;
    document.getElementById('btn-close-editor').onclick = closeEditorMode;
    document.getElementById('editor-close-btn').onclick = closeEditorMode;
    document.getElementById('btn-publish-edits').onclick = saveAndPublish;
    document.getElementById('editor-save-btn').onclick = saveAndPublish;
    document.getElementById('btn-discard-edits').onclick = discardChanges;
    document.getElementById('inline-popover-close').onclick = () => {
      document.getElementById('inline-popover').classList.add('hidden');
    };

    document.querySelectorAll('.ed-tab').forEach((tabBtn) => {
      tabBtn.onclick = () => {
        document.querySelectorAll('.ed-tab').forEach((b) => b.classList.remove('active'));
        tabBtn.classList.add('active');
        activeTab = tabBtn.getAttribute('data-tab');
        renderEditorTab();
      };
    });

    document.getElementById('close-login-modal').onclick = () => {
      document.getElementById('login-modal').classList.add('hidden');
    };

    document.getElementById('inline-login-form').onsubmit = async (e) => {
      e.preventDefault();
      const username = document.getElementById('login-username').value;
      const password = document.getElementById('login-password').value;
      const errBox = document.getElementById('login-error');
      errBox.classList.add('hidden');

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (!res.ok) {
        errBox.textContent = data.error || 'Login failed';
        errBox.classList.remove('hidden');
        return;
      }
      window.SHD_STATE.authenticated = true;
      document.getElementById('login-modal').classList.add('hidden');
      openEditorMode();
      window.showToast('Unlocked Visual Edit Panel!');
    };

    const params = new URLSearchParams(window.location.search);
    if (params.get('edit') === '1') {
      openEditorMode();
    }
  };
})();
