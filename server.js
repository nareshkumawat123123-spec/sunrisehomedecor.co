const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');
const {
  ensureInitialized,
  getSiteData,
  saveSiteData,
  getPublicSiteData,
  resetSiteData,
  getAdminAuth,
  saveAdminAuth
} = require('./lib/store');
const {
  hashPassword,
  verifyPassword,
  createSession,
  getSession,
  destroySession
} = require('./lib/auth');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const UPLOADS_DIR = path.join(PUBLIC_DIR, 'uploads');
const IMAGES_DIR = path.join(PUBLIC_DIR, 'images');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon'
};

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(body);
}

function readBody(req, maxBytes = 10 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function requireAuth(req, res) {
  const session = getSession(req);
  if (!session) {
    sendJson(res, 401, { error: 'Authentication required' });
    return null;
  }
  return session;
}

function serveStatic(res, filePath) {
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(path.resolve(PUBLIC_DIR))) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }
  const ext = path.extname(resolved).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream'
  });
  fs.createReadStream(resolved).pipe(res);
}

function mergeAllowedSiteSections(current, patch) {
  const editableKeys = [
    'brand',
    'announcement',
    'theme',
    'sectionOrder',
    'sectionVisibility',
    'navigation',
    'hero',
    'categories',
    'products',
    'story',
    'lookbook',
    'customSections',
    'testimonials',
    'contact',
    'footer'
  ];
  const next = { ...current };
  for (const key of editableKeys) {
    if (patch[key] !== undefined) {
      if (
        typeof patch[key] === 'object' &&
        patch[key] !== null &&
        !Array.isArray(patch[key]) &&
        typeof current[key] === 'object' &&
        current[key] !== null &&
        !Array.isArray(current[key])
      ) {
        next[key] = { ...current[key], ...patch[key] };
      } else {
        next[key] = patch[key];
      }
    }
  }
  return next;
}

function listMediaFiles() {
  const items = [];
  const collect = (dir, urlPrefix, removable) => {
    if (!fs.existsSync(dir)) return;
    for (const file of fs.readdirSync(dir)) {
      const full = path.join(dir, file);
      if (!fs.statSync(full).isFile()) continue;
      const ext = path.extname(file).toLowerCase();
      if (!['.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif'].includes(ext)) continue;
      items.push({
        name: file,
        url: `${urlPrefix}/${file}`,
        size: fs.statSync(full).size,
        removable
      });
    }
  };
  collect(UPLOADS_DIR, '/uploads', true);
  collect(IMAGES_DIR, '/images', false);
  return items;
}

const server = http.createServer(async (req, res) => {
  try {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = parsedUrl.pathname;
    const method = req.method.toUpperCase();

    // --- API ROUTES ---
    if (pathname === '/api/site' && method === 'GET') {
      return sendJson(res, 200, getPublicSiteData());
    }

    if (pathname === '/api/site' && method === 'PUT') {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req);
      const current = getSiteData();
      const updated = mergeAllowedSiteSections(current, body);
      saveSiteData(updated);
      const { orders, inquiries, subscribers, ...publicData } = updated;
      return sendJson(res, 200, { ok: true, site: publicData });
    }

    if (pathname === '/api/auth/session' && method === 'GET') {
      const session = getSession(req);
      return sendJson(res, 200, {
        authenticated: Boolean(session),
        username: session ? session.username : null
      });
    }

    if (pathname === '/api/auth/login' && method === 'POST') {
      const { username, password } = await readBody(req);
      const auth = getAdminAuth();
      if (
        String(username || '').trim() === auth.username &&
        verifyPassword(String(password || ''), auth.passwordHash)
      ) {
        const token = createSession(auth.username);
        return sendJson(
          res,
          200,
          { ok: true, username: auth.username },
          {
            'Set-Cookie': `shd_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${60 * 60 * 24 * 7}`
          }
        );
      }
      return sendJson(res, 401, { error: 'Invalid username or password' });
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      destroySession(req);
      return sendJson(
        res,
        200,
        { ok: true },
        { 'Set-Cookie': 'shd_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0' }
      );
    }

    if (pathname === '/api/auth/credentials' && method === 'POST') {
      if (!requireAuth(req, res)) return;
      const { currentPassword, newUsername, newPassword } = await readBody(req);
      const auth = getAdminAuth();
      if (!verifyPassword(String(currentPassword || ''), auth.passwordHash)) {
        return sendJson(res, 400, { error: 'Current password is incorrect' });
      }
      const nextUsername = String(newUsername || auth.username).trim();
      if (!nextUsername) {
        return sendJson(res, 400, { error: 'Username cannot be empty' });
      }
      const nextHash =
        newPassword && String(newPassword).length >= 6
          ? hashPassword(String(newPassword))
          : auth.passwordHash;
      if (newPassword && String(newPassword).length < 6) {
        return sendJson(res, 400, { error: 'New password must be at least 6 characters' });
      }
      saveAdminAuth({
        username: nextUsername,
        passwordHash: nextHash,
        updatedAt: new Date().toISOString()
      });
      return sendJson(res, 200, { ok: true, username: nextUsername });
    }

    if (pathname === '/api/admin/overview' && method === 'GET') {
      if (!requireAuth(req, res)) return;
      const data = getSiteData();
      const revenue = (data.orders || [])
        .filter((o) => o.status !== 'Cancelled')
        .reduce((sum, o) => sum + Number(o.total || 0), 0);
      return sendJson(res, 200, {
        site: data,
        metrics: {
          revenue,
          productCount: (data.products || []).length,
          orderCount: (data.orders || []).length,
          pendingOrders: (data.orders || []).filter((o) => o.status === 'Pending').length,
          inquiryCount: (data.inquiries || []).length,
          newInquiries: (data.inquiries || []).filter((i) => i.status === 'New').length,
          subscriberCount: (data.subscribers || []).length
        }
      });
    }

    // --- PRODUCTS CRUD ---
    if (pathname === '/api/products' && method === 'POST') {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req);
      const data = getSiteData();
      const product = {
        id: `prod-${crypto.randomBytes(4).toString('hex')}`,
        sku: String(body.sku || `SHD-${Date.now().toString().slice(-4)}`).trim(),
        name: String(body.name || 'Untitled Decor Piece').trim(),
        category: String(body.category || (data.categories[0]?.name || 'Ceramics & Vessels')).trim(),
        price: Number(body.price || 0),
        compareAtPrice: body.compareAtPrice ? Number(body.compareAtPrice) : null,
        stock: Number(body.stock ?? 10),
        badge: String(body.badge || '').trim(),
        featured: Boolean(body.featured),
        image: String(body.image || '/images/prod-ceramic-vases.jpg').trim(),
        materials: String(body.materials || '').trim(),
        dimensions: String(body.dimensions || '').trim(),
        description: String(body.description || '').trim()
      };
      data.products.unshift(product);
      saveSiteData(data);
      return sendJson(res, 201, { ok: true, product });
    }

    if (pathname.startsWith('/api/products/') && method === 'PUT') {
      if (!requireAuth(req, res)) return;
      const id = decodeURIComponent(pathname.slice('/api/products/'.length));
      const body = await readBody(req);
      const data = getSiteData();
      const idx = data.products.findIndex((p) => p.id === id);
      if (idx === -1) return sendJson(res, 404, { error: 'Product not found' });
      data.products[idx] = {
        ...data.products[idx],
        ...body,
        id,
        price: body.price !== undefined ? Number(body.price) : data.products[idx].price,
        compareAtPrice:
          body.compareAtPrice !== undefined
            ? body.compareAtPrice
              ? Number(body.compareAtPrice)
              : null
            : data.products[idx].compareAtPrice,
        stock: body.stock !== undefined ? Number(body.stock) : data.products[idx].stock
      };
      saveSiteData(data);
      return sendJson(res, 200, { ok: true, product: data.products[idx] });
    }

    if (pathname.startsWith('/api/products/') && method === 'DELETE') {
      if (!requireAuth(req, res)) return;
      const id = decodeURIComponent(pathname.slice('/api/products/'.length));
      const data = getSiteData();
      data.products = data.products.filter((p) => p.id !== id);
      saveSiteData(data);
      return sendJson(res, 200, { ok: true });
    }

    // --- CATEGORIES CRUD ---
    if (pathname === '/api/categories' && method === 'POST') {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req);
      const data = getSiteData();
      const name = String(body.name || 'New Category').trim();
      const cat = {
        id: `cat-${crypto.randomBytes(4).toString('hex')}`,
        name,
        slug: name,
        description: String(body.description || '').trim(),
        image: String(body.image || '/images/prod-ceramic-vases.jpg').trim()
      };
      data.categories.push(cat);
      saveSiteData(data);
      return sendJson(res, 201, { ok: true, category: cat });
    }

    if (pathname.startsWith('/api/categories/') && method === 'PUT') {
      if (!requireAuth(req, res)) return;
      const id = decodeURIComponent(pathname.slice('/api/categories/'.length));
      const body = await readBody(req);
      const data = getSiteData();
      const idx = data.categories.findIndex((c) => c.id === id);
      if (idx === -1) return sendJson(res, 404, { error: 'Category not found' });
      const oldName = data.categories[idx].name;
      const nextName = String(body.name || oldName).trim();
      data.categories[idx] = {
        ...data.categories[idx],
        ...body,
        id,
        name: nextName,
        slug: nextName
      };
      if (nextName !== oldName) {
        data.products = data.products.map((p) =>
          p.category === oldName ? { ...p, category: nextName } : p
        );
      }
      saveSiteData(data);
      return sendJson(res, 200, { ok: true, category: data.categories[idx] });
    }

    if (pathname.startsWith('/api/categories/') && method === 'DELETE') {
      if (!requireAuth(req, res)) return;
      const id = decodeURIComponent(pathname.slice('/api/categories/'.length));
      const data = getSiteData();
      data.categories = data.categories.filter((c) => c.id !== id);
      saveSiteData(data);
      return sendJson(res, 200, { ok: true });
    }

    // --- ORDERS ---
    if (pathname === '/api/orders' && method === 'POST') {
      const body = await readBody(req);
      const data = getSiteData();
      const cartItems = Array.isArray(body.items) ? body.items : [];
      if (!cartItems.length) {
        return sendJson(res, 400, { error: 'Your cart is empty' });
      }
      if (!body.customerName || !body.customerEmail || !body.shippingAddress) {
        return sendJson(res, 400, { error: 'Please complete your name, email, and shipping address' });
      }
      const resolvedItems = [];
      let subtotal = 0;
      for (const item of cartItems) {
        const prod = data.products.find((p) => p.id === item.productId);
        if (!prod) continue;
        const qty = Math.max(1, Number(item.qty || 1));
        resolvedItems.push({
          productId: prod.id,
          name: prod.name,
          price: prod.price,
          qty
        });
        subtotal += prod.price * qty;
        prod.stock = Math.max(0, Number(prod.stock || 0) - qty);
      }
      if (!resolvedItems.length) {
        return sendJson(res, 400, { error: 'No valid products in cart' });
      }
      const threshold = Number(data.brand.freeShippingThreshold ?? 12000);
      const isIntl = body.shippingRegion === 'INTL';
      const shippingFee = isIntl
        ? Number(data.brand.intlShippingFee ?? 4500)
        : Number(data.brand.shippingFee ?? 650);
      const shipping = !isIntl && subtotal >= threshold ? 0 : shippingFee;
      const order = {
        id: `ORD-${Math.floor(1050 + Math.random() * 8900)}`,
        customerName: String(body.customerName).trim(),
        customerEmail: String(body.customerEmail).trim(),
        shippingAddress: String(body.shippingAddress).trim(),
        items: resolvedItems,
        subtotal,
        shipping,
        total: subtotal + shipping,
        status: 'Pending',
        notes: String(body.notes || '').trim(),
        createdAt: new Date().toISOString()
      };
      data.orders = data.orders || [];
      data.orders.unshift(order);
      saveSiteData(data);
      return sendJson(res, 201, { ok: true, order });
    }

    if (pathname.startsWith('/api/orders/') && method === 'PATCH') {
      if (!requireAuth(req, res)) return;
      const id = decodeURIComponent(pathname.slice('/api/orders/'.length));
      const body = await readBody(req);
      const data = getSiteData();
      const idx = (data.orders || []).findIndex((o) => o.id === id);
      if (idx === -1) return sendJson(res, 404, { error: 'Order not found' });
      if (body.status) data.orders[idx].status = String(body.status);
      if (body.notes !== undefined) data.orders[idx].notes = String(body.notes);
      saveSiteData(data);
      return sendJson(res, 200, { ok: true, order: data.orders[idx] });
    }

    // --- INQUIRIES & SUBSCRIBERS ---
    if (pathname === '/api/inquiries' && method === 'POST') {
      const body = await readBody(req);
      if (!body.name || !body.email || !body.message) {
        return sendJson(res, 400, { error: 'Please fill in your name, email, and message' });
      }
      const data = getSiteData();
      const inquiry = {
        id: `INQ-${Math.floor(210 + Math.random() * 780)}`,
        name: String(body.name).trim(),
        email: String(body.email).trim(),
        roomType: String(body.roomType || 'General Styling').trim(),
        message: String(body.message).trim(),
        status: 'New',
        createdAt: new Date().toISOString()
      };
      data.inquiries = data.inquiries || [];
      data.inquiries.unshift(inquiry);
      saveSiteData(data);
      return sendJson(res, 201, { ok: true, inquiry });
    }

    if (pathname.startsWith('/api/inquiries/') && method === 'PATCH') {
      if (!requireAuth(req, res)) return;
      const id = decodeURIComponent(pathname.slice('/api/inquiries/'.length));
      const body = await readBody(req);
      const data = getSiteData();
      const idx = (data.inquiries || []).findIndex((i) => i.id === id);
      if (idx === -1) return sendJson(res, 404, { error: 'Inquiry not found' });
      if (body.status) data.inquiries[idx].status = String(body.status);
      saveSiteData(data);
      return sendJson(res, 200, { ok: true, inquiry: data.inquiries[idx] });
    }

    if (pathname === '/api/subscribers' && method === 'POST') {
      const body = await readBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      if (!email || !email.includes('@')) {
        return sendJson(res, 400, { error: 'Please enter a valid email address' });
      }
      const data = getSiteData();
      data.subscribers = data.subscribers || [];
      if (!data.subscribers.includes(email)) {
        data.subscribers.unshift(email);
        saveSiteData(data);
      }
      return sendJson(res, 201, { ok: true });
    }

    // --- MEDIA UPLOADS ---
    if (pathname === '/api/media' && method === 'GET') {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, { items: listMediaFiles() });
    }

    if (pathname === '/api/upload' && method === 'POST') {
      if (!requireAuth(req, res)) return;
      const { filename, dataUrl } = await readBody(req);
      const match = String(dataUrl || '').match(
        /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,(.+)$/i
      );
      if (!match) {
        return sendJson(res, 400, { error: 'Unsupported image format' });
      }
      const extMap = {
        png: '.png',
        jpeg: '.jpg',
        jpg: '.jpg',
        webp: '.webp',
        gif: '.gif',
        'svg+xml': '.svg'
      };
      const ext = extMap[match[1].toLowerCase()] || '.png';
      const baseName = path
        .basename(String(filename || 'upload'), path.extname(String(filename || '')))
        .replace(/[^a-zA-Z0-9_-]/g, '-')
        .slice(0, 40) || 'asset';
      const finalName = `${baseName}-${Date.now()}${ext}`;
      if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      const buf = Buffer.from(match[2], 'base64');
      fs.writeFileSync(path.join(UPLOADS_DIR, finalName), buf);
      return sendJson(res, 201, {
        ok: true,
        url: `/uploads/${finalName}`,
        name: finalName
      });
    }

    if (pathname.startsWith('/api/media/') && method === 'DELETE') {
      if (!requireAuth(req, res)) return;
      const name = path.basename(decodeURIComponent(pathname.slice('/api/media/'.length)));
      const target = path.join(UPLOADS_DIR, name);
      if (fs.existsSync(target) && fs.statSync(target).isFile()) {
        fs.unlinkSync(target);
      }
      return sendJson(res, 200, { ok: true });
    }

    // --- BACKUP / RESTORE / RESET ---
    if (pathname === '/api/backup' && method === 'GET') {
      if (!requireAuth(req, res)) return;
      return sendJson(res, 200, getSiteData());
    }

    if (pathname === '/api/restore' && method === 'POST') {
      if (!requireAuth(req, res)) return;
      const body = await readBody(req);
      if (!body || !body.brand || !Array.isArray(body.products)) {
        return sendJson(res, 400, { error: 'Invalid backup JSON structure' });
      }
      saveSiteData(body);
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === '/api/reset' && method === 'POST') {
      if (!requireAuth(req, res)) return;
      const restored = resetSiteData();
      return sendJson(res, 200, { ok: true, site: restored });
    }

    // --- STATIC HTML & ASSETS ---
    if (pathname === '/' || pathname === '/index.html') {
      return serveStatic(res, path.join(PUBLIC_DIR, 'index.html'));
    }
    if (pathname === '/admin' || pathname === '/admin/' || pathname === '/admin.html') {
      return serveStatic(res, path.join(PUBLIC_DIR, 'admin.html'));
    }

    const safeRel = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
    const assetPath = path.join(PUBLIC_DIR, safeRel);
    return serveStatic(res, assetPath);
  } catch (err) {
    console.error('[Server Error]', err);
    if (!res.headersSent) {
      sendJson(res, 500, { error: err.message || 'Internal server error' });
    }
  }
});

ensureInitialized();
server.listen(PORT, () => {
  console.log(`\n  Sunrise Home Decor (sunrisehomedecor.co) running at:`);
  console.log(`  Storefront:  http://localhost:${PORT}/`);
  console.log(`  Edit Panel:  http://localhost:${PORT}/?edit=1`);
  console.log(`  Admin Panel: http://localhost:${PORT}/admin\n`);
});
