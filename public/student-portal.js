/* ============================================================
 *  student-portal.js — hydrates the existing Student Portal
 *  with real backend data. Does not alter the page's design.
 * ============================================================ */

function initialsOf(user) {
  return ((user.firstName || '').charAt(0) + (user.lastName || '').charAt(0)).toUpperCase() || 'U';
}
function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

// find an input/select/textarea whose preceding <label> matches text
function fieldByLabel(scope, labelText) {
  const groups = scope.querySelectorAll('.app-form-group');
  for (const g of groups) {
    const lbl = g.querySelector('label');
    if (lbl && lbl.textContent.trim().startsWith(labelText)) {
      return g.querySelector('input, select, textarea');
    }
  }
  return null;
}

function courseStrip(course, progress) {
  const p = (progress || 0);
  return `
    <div class="app-card-course-strip">
      <div class="app-card-img-container">
        <img src="${course.thumbnail || ''}" alt="Course Thumbnail">
      </div>
      <div class="app-card-body-content">
        <h5>${course.title}</h5>
        <div class="app-ui-progress-wrapper">
          <div class="app-ui-progress-info"><span>Progress</span><span>${p}%</span></div>
          <div class="app-ui-progress-track"><div class="app-ui-progress-bar" style="width: ${p}%;"></div></div>
        </div>
        <a href="/About%20Course.html?id=${course.id}" style="display:inline-block;margin-top:8px;font-size:13px;font-weight:600;color:var(--app-clr-primary);text-decoration:none;">View Course →</a>
      </div>
    </div>`;
}

async function initPortal() {
  const user = await window.requireAuth();
  if (!user) return;

  const me = await API.get('/api/me');
  const full = (me.ok && me.data) ? me.data : { enrolled: [], user };
  const u = full.user || user;
  const enrolled = full.enrolled || [];
  const progress = u.progress || {};

  // --- Identity ---
  document.querySelectorAll('.app-dash-avatar-placeholder').forEach(el => el.textContent = initialsOf(u));
  document.querySelectorAll('.app-dash-user-meta h4').forEach(el => el.textContent = (u.firstName + ' ' + u.lastName).trim());
  document.querySelectorAll('.app-dash-view-header h1').forEach(el => el.textContent = 'Hello, ' + (u.firstName || 'Student'));

  // --- Stats (dashboard) ---
  const total = enrolled.length;
  const completed = enrolled.filter(c => (progress[c.id] || 0) >= 100).length;
  const active = total - completed;
  const statNums = document.querySelectorAll('#dashboard-panel .app-dash-stat-data h3');
  if (statNums.length >= 3) {
    statNums[0].textContent = total;
    statNums[1].textContent = active;
    statNums[2].textContent = completed;
  }

  // --- Enrolled lists (dashboard recent + courses panel) ---
  const strips = enrolled.map(c => courseStrip(c, progress[c.id])).join('') ||
    '<p style="color:var(--app-clr-text-muted);font-size:14px;">You are not enrolled in any course yet. <a href="courses.html">Browse courses</a>.</p>';
  const dashList = document.querySelector('#dashboard-panel .app-dash-cards-layout');
  if (dashList) dashList.innerHTML = strips;
  const coursesList = document.querySelector('#courses-panel .app-dash-cards-layout');
  if (coursesList) coursesList.innerHTML = strips;

  // --- Orders ---
  const ordersRes = await API.get('/api/orders');
  const orders = (ordersRes.ok && ordersRes.data.orders) || [];
  const tbody = document.querySelector('#orders-panel tbody');
  if (tbody) {
    tbody.innerHTML = orders.length ? orders.map(o => `
      <tr>
        <td>#${o.id}</td>
        <td>${o.courseTitle}</td>
        <td>${fmtDate(o.date || o.createdAt)}</td>
        <td><span class="app-ui-status-tag app-tag-completed">${o.status || 'completed'}</span></td>
      </tr>`).join('')
      : '<tr><td colspan="4" style="color:var(--app-clr-text-muted);text-align:center;padding:24px;">No orders yet.</td></tr>';
  }

  // --- Wishlist panel ---
  const wishPanel = document.querySelector('#wishlist-panel');
  if (wishPanel) {
    const wishItems = (me.data.wishlist || []);
    if (wishItems.length === 0) {
      wishPanel.innerHTML = '<h4 class="app-dash-panel-heading">Saved Wishlist Items</h4><p style="color:var(--app-clr-text-muted);font-size:14px;">No courses have been saved to your wishlist yet. <a href="courses.html">Browse courses</a>.</p>';
    } else {
      const strips = wishItems.map(course => courseStrip(course, 0)).join('');
      wishPanel.innerHTML = '<h4 class="app-dash-panel-heading">Saved Wishlist Items</h4><div class="app-dash-cards-layout">' + strips + '</div>';
    }
  }

  // --- Profile settings ---
  const profForm = document.querySelector('#settings-profile-pane form');
  if (profForm) {
    const set = (label, val) => { const f = fieldByLabel(profForm, label); if (f && !f.disabled) f.value = val ?? ''; };
    set('First Name', u.firstName);
    set('Last Name', u.lastName);
    set('User Name', u.username);
    set('Phone Number', u.phone);
    set('Skill/Occupation', u.skill);
    set('Timezone', u.timezone);
    set('Bio', u.bio);
    profForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const get = (label) => { const f = fieldByLabel(profForm, label); return f ? f.value : ''; };
      const { ok, data } = await API.put('/api/profile', {
        firstName: get('First Name'), lastName: get('Last Name'),
        phone: get('Phone Number'), skill: get('Skill/Occupation'),
        timezone: get('Timezone'), bio: get('Bio'),
      });
      showToast(ok ? 'Profile updated.' : (data.error || 'Update failed.'), ok ? 'success' : 'error');
    });
  }

  // --- Password ---
  const pwForm = document.querySelector('#settings-password-pane form');
  if (pwForm) {
    pwForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const inputs = pwForm.querySelectorAll('input[type="password"]');
      const current = inputs[0] ? inputs[0].value : '';
      const newPw = inputs[1] ? inputs[1].value : '';
      const confirmPw = inputs[2] ? inputs[2].value : '';
      if (newPw !== confirmPw) { showToast('New passwords do not match.', 'error'); return; }
      const { ok, data } = await API.post('/api/change-password', { current, newPassword: newPw });
      showToast(ok ? 'Password changed.' : (data.error || 'Could not change password.'), ok ? 'success' : 'error');
      if (ok) pwForm.reset();
    });
  }

  // --- Social profile ---
  const socForm = document.querySelector('#settings-social-pane form');
  if (socForm) {
    const map = { 'Facebook': 'facebook', 'X': 'twitter', 'Linkedin': 'linkedin', 'Website': 'website', 'Github': 'github' };
    const wrappers = socForm.querySelectorAll('.app-social-input-wrapper');
    wrappers.forEach(w => {
      const label = w.querySelector('.app-social-icon-label');
      const input = w.querySelector('input');
      const key = label ? Object.keys(map).find(k => label.textContent.includes(k)) : null;
      if (key && input) input.value = (u.socials || {})[map[key]] || '';
    });
    socForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const socials = {};
      wrappers.forEach(w => {
        const label = w.querySelector('.app-social-icon-label');
        const input = w.querySelector('input');
        const key = label ? Object.keys(map).find(k => label.textContent.includes(k)) : null;
        if (key && input) socials[map[key]] = input.value.trim();
      });
      const { ok, data } = await API.put('/api/profile', { socials });
      showToast(ok ? 'Social links updated.' : (data.error || 'Update failed.'), ok ? 'success' : 'error');
    });
  }

  // --- Logout (the red nav item) ---
  document.querySelectorAll('.app-dash-nav-item').forEach(item => {
    const a = item.querySelector('a');
    if (a && a.textContent.toLowerCase().includes('logout')) {
      a.addEventListener('click', async (e) => {
        e.preventDefault();
        await API.post('/api/logout', {});
        window.location.href = '/login.html';
      });
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPortal);
} else {
  initPortal();
}
