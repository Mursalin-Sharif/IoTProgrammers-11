/* ============================================================
 *  main.js — shared client logic (auth, cart, toasts, auto-forms)
 *  Loaded on every page. Does NOT change any page's visual design;
 *  it only wires behaviour onto existing markup via data-* hooks.
 * ============================================================ */

const API = {
  base: '',
  async request(method, path, body) {
    const opt = { method, credentials: 'include', headers: {} };
    if (body !== undefined) {
      opt.headers['Content-Type'] = 'application/json';
      opt.body = JSON.stringify(body);
    }
    const res = await fetch(API.base + path, opt);
    let data = null;
    try { data = await res.json(); } catch (e) { /* non-json */ }
    return { ok: res.ok, status: res.status, data: data || {} };
  },
  get(path)      { return this.request('GET', path); },
  post(path, b)  { return this.request('POST', path, b); },
  put(path, b)   { return this.request('PUT', path, b); },
  del(path, b)   { return this.request('DELETE', path, b); },
};
window.API = API;

// Prevent browser from restoring scroll position after refresh/navigation
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.addEventListener('pageshow', event => {
  if (event.persisted || event.type === 'pageshow') {
    if (!location.hash) window.scrollTo(0, 0);
  }
});

/* ---------- Toast notifications (injected, layout-safe) ---------- */
function showToast(message, type = 'success') {
  let host = document.getElementById('toast-host');
  if (!host) {
    host = document.createElement('div');
    host.id = 'toast-host';
    host.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:9999;display:flex;flex-direction:column;gap:10px;';
    document.body.appendChild(host);
  }
  const colors = {
    success: '#10b981', error: '#ef4444', info: '#3b66f5', warn: '#f59e0b',
  };
  const el = document.createElement('div');
  el.style.cssText = `background:${colors[type] || colors.info};color:#fff;padding:14px 20px;border-radius:10px;
    box-shadow:0 8px 24px rgba(0,0,0,.18);font:600 14px/1.4 'Segoe UI',system-ui,sans-serif;max-width:340px;
    opacity:0;transform:translateY(10px);transition:all .25s ease;`;
  el.textContent = message;
  host.appendChild(el);
  requestAnimationFrame(() => { el.style.opacity = '1'; el.style.transform = 'translateY(0)'; });
  setTimeout(() => {
    el.style.opacity = '0'; el.style.transform = 'translateY(10px)';
    setTimeout(() => el.remove(), 260);
  }, 3600);
}
window.showToast = showToast;

/* ---------- Collect form fields by name (fallback to id) ---------- */
function collectForm(form) {
  const payload = {};
  const ignoreType = ['submit', 'button', 'reset', 'image'];
  form.querySelectorAll('input, textarea, select').forEach(el => {
    if (ignoreType.includes(el.type)) return;
    const key = el.name || el.id;
    if (!key) return;
    if (el.type === 'checkbox') { if (el.checked) payload[key] = el.value === 'on' ? true : el.value; }
    else if (el.type === 'radio') { if (el.checked) payload[key] = el.value; }
    else payload[key] = el.value;
  });
  return payload;
}

/* ---------- Auto-wire forms marked with data-api ---------- */
function wireForms() {
  document.querySelectorAll('form[data-api]').forEach(form => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const endpoint = form.getAttribute('data-api');
      const method = (form.getAttribute('data-method') || 'POST').toUpperCase();
      const redirect = form.getAttribute('data-redirect');
      const successMsg = form.getAttribute('data-success');

      // Password confirmation check (if a *-confirm / passwordConfirm field exists)
      const pw = form.querySelector('[name="password"], #password');
      const pwc = form.querySelector('[name="password-confirm"], [name="passwordConfirm"], #password-confirm');
      if (pw && pwc && pw.value !== pwc.value) {
        showToast('Passwords do not match.', 'error');
        return;
      }

      const payload = collectForm(form);
      const btn = form.querySelector('[type="submit"]');
      const original = btn ? btn.textContent : '';
      if (btn) { btn.disabled = true; btn.dataset.originalText = original; btn.textContent = 'Please wait…'; }

      const { ok, data } = await API.request(method, endpoint, payload);

      if (btn) { btn.disabled = false; btn.textContent = original; }

      // Inline message box (optional): <div data-form-msg></div> inside the form
      const msgBox = form.querySelector('[data-form-msg]');
      if (msgBox) {
        msgBox.style.display = 'block';
        msgBox.style.padding = '14px 18px';
        msgBox.style.borderRadius = '10px';
        msgBox.style.fontWeight = '600';
        msgBox.style.fontSize = '14px';
        msgBox.style.marginTop = '12px';
        if (ok) {
          msgBox.textContent = successMsg || 'Saved successfully.';
          msgBox.style.background = '#dcfce7';
          msgBox.style.color = '#15803d';
          msgBox.style.border = '1px solid #bbf7d0';
        } else {
          msgBox.textContent = (data && data.error) || 'Something went wrong. Please try again.';
          msgBox.style.background = '#fee2e2';
          msgBox.style.color = '#b91c1c';
          msgBox.style.border = '1px solid #fecaca';
        }
      }

      if (!ok) {
        showToast((data && data.error) || 'Something went wrong. Please try again.', 'error');
        return;
      }
      if (successMsg) showToast(successMsg, 'success');
      else showToast('Saved successfully.', 'success');

      const dest = (data && data.redirect) || redirect;
      if (dest) { setTimeout(() => { window.location.href = dest; }, 500); }
      else { form.reset(); }
    });
  });
}

/* ---------- Add-to-cart buttons (event delegation — works for dynamic cards too) ---------- */
function wireCartButtons() {
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-add-cart]');
    if (!btn) return;
    const courseId = btn.getAttribute('data-add-cart');
    const { ok, status, data } = await API.post('/api/cart', { courseId });
    if (!ok) {
      if (status === 401) {
        showToast('Please log in to add courses to your cart.', 'info');
        setTimeout(() => { window.location.href = '/login.html'; }, 900);
        return;
      }
      showToast(data.error || 'Could not add to cart.', 'error');
      return;
    }
    if (data.added === false) {
      showToast(data.reason === 'enrolled'
        ? "You're already enrolled in this course."
        : 'This course is already in your cart.', 'info');
      return;
    }
    showToast('Added to cart! Click the cart icon to checkout.', 'success');
    updateCartBadges();
  });
}

/* ---------- Cart link in header -> go to cart page ---------- */
function wireCartLinks() {
  document.querySelectorAll('.cart-link, #openCartTrigger, .floating-cart-badge, .floating-cart-widget').forEach(el => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      window.location.href = '/cart.html';
    });
  });
}

/* ---------- Inject a live count badge into the header Cart link ---------- */
function ensureCartBadge() {
  document.querySelectorAll('.header-actions .cart-link, header.site-header .cart-link').forEach(link => {
    if (link.querySelector('.cart-count-badge')) return; // already there
    link.style.position = 'relative';
    const badge = document.createElement('span');
    badge.className = 'cart-count-badge';
    badge.textContent = '0';
    badge.style.cssText = [
      'position:absolute','top:-9px','left:13px',
      'min-width:19px','height:19px','padding:0 5px',
      'background:#ef4444','color:#fff',
      'border-radius:20px',
      'font-size:11px','font-weight:700','line-height:19px','text-align:center',
      'box-shadow:0 0 0 2px #fff',
      'display:none','pointer-events:none','z-index:5',
      'font-family:Segoe UI,system-ui,sans-serif',
    ].join(';');
    link.appendChild(badge);
  });
}

/* ---------- Cart badges (header badge + floating badges) ---------- */
async function updateCartBadges() {
  ensureCartBadge();
  const { ok, data } = await API.get('/api/me');
  const count = ok && data.user ? (data.user.cart || []).length : 0;
  // header injected badges
  document.querySelectorAll('.cart-count-badge').forEach(b => {
    b.textContent = count;
    b.style.display = count > 0 ? 'block' : 'none';
    if (count > 9) b.textContent = '9+';
  });
  // pre-existing floating badges (courses.html, login.html)
  document.querySelectorAll('.counter-badge, .widget-badge').forEach(b => {
    b.textContent = count;
    b.style.display = count > 0 ? 'flex' : 'none';
  });
}

/* ---------- Logout triggers ---------- */
function wireLogout() {
  document.querySelectorAll('[data-logout]').forEach(el => {
    el.addEventListener('click', async (e) => {
      e.preventDefault();
      await API.post('/api/logout', {});
      window.location.href = '/login.html';
    });
  });
}

/* ---------- Header auth state (repurpose the existing .login-btn) ---------- */
async function updateAuthHeader() {
  const loginBtn = document.querySelector('.header-actions .login-btn');
  if (!loginBtn) return;
  const { ok, data } = await API.get('/api/me');
  if (!ok || !data.user) return; // stay as "Login"

  const user = data.user;
  const dash = user.role === 'admin' ? '/admin.html' : '/student-portal.html';

  // Insert a small greeting + dashboard link, keep it visually subtle
  const greeting = document.createElement('a');
  greeting.href = dash;
  greeting.className = 'login-btn';
  greeting.style.cssText = 'background:transparent;color:#10b981;border:1.5px solid #10b981;margin-left:6px;';
  greeting.textContent = 'Hi, ' + user.firstName;

  loginBtn.textContent = 'Logout';
  loginBtn.setAttribute('data-logout', '');
  loginBtn.href = '#';
  loginBtn.style.marginLeft = '0';

  loginBtn.parentElement.insertBefore(greeting, loginBtn);

  // re-wire the new logout listener
  loginBtn.addEventListener('click', async (e) => {
    e.preventDefault();
    await API.post('/api/logout', {});
    window.location.href = '/login.html';
  });
}

/* ---------- Protect a page: redirect to login if not authed ---------- */
async function requireAuth(redirectToDashboardIfAdmin) {
  const { ok, data } = await API.get('/api/me');
  if (!ok || !data.user) { window.location.href = '/login.html'; return null; }
  if (redirectToDashboardIfAdmin && data.user.role === 'admin') {
    window.location.href = '/admin.html'; return null;
  }
  return data.user;
}
window.requireAuth = requireAuth;

/* ---------- Wishlist buttons (event delegation) ---------- */
function wireWishlistButtons() {
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-wishlist]');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    const courseId = btn.getAttribute('data-wishlist');
    const { ok, status, data } = await API.post('/api/wishlist', { courseId });
    if (!ok) {
      if (status === 401) {
        showToast('Please log in to use your wishlist.', 'info');
        setTimeout(() => { window.location.href = '/login.html'; }, 900);
        return;
      }
      showToast(data.error || 'Could not update wishlist.', 'error');
      return;
    }
    // toggle visual state
    if (data.added) {
      btn.setAttribute('data-wishlisted', '1');
      const icon = btn.querySelector('i');
      if (icon) { icon.classList.remove('fa-regular'); icon.classList.add('fa-solid'); icon.style.color = '#ef4444'; }
      showToast('Added to wishlist.', 'success');
    } else {
      btn.removeAttribute('data-wishlisted');
      const icon = btn.querySelector('i');
      if (icon) { icon.classList.remove('fa-solid'); icon.classList.add('fa-regular'); icon.style.color = ''; }
      showToast('Removed from wishlist.', 'info');
    }
  });
}

/* ---------- Boot ---------- */
document.addEventListener('DOMContentLoaded', () => {
  wireForms();
  wireCartButtons();
  wireWishlistButtons();
  wireCartLinks();
  wireLogout();
  updateCartBadges();
  updateAuthHeader();
});
