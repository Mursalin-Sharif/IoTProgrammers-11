/* ===== User Dashboard logic ===== */

let ME = null;
const TITLES = {
  overview: ['Overview', 'Your learning at a glance.'],
  courses:  ['My Courses', 'Continue where you left off.'],
  orders:   ['Order History', 'All your purchases.'],
  profile:  ['Profile', 'Manage your account details.'],
};

document.addEventListener('DOMContentLoaded', boot);

async function boot() {
  const res = await API.get('/api/me');
  const gate = document.getElementById('auth-gate');
  if (!res.ok || !res.data.user) {
    document.getElementById('gate-msg').textContent = 'You need to log in to view your dashboard.';
    setTimeout(() => { window.location.href = '/login.html'; }, 1200);
    return;
  }
  ME = res.data;
  gate.style.display = 'none';
  document.getElementById('dash-shell').style.display = 'grid';

  const name = ME.user.firstName + ' ' + (ME.user.lastName || '');
  document.getElementById('brand-user').textContent = name;
  document.getElementById('user-chip').innerHTML = '<i class="fa-solid fa-user"></i> ' + name;
  if (ME.user.role === 'admin') {
    const a = document.createElement('a');
    a.href = '/admin.html'; a.className = 'side-item-link'; a.style.marginTop = '6px';
    a.innerHTML = '<i class="fa-solid fa-user-shield"></i> Admin Panel';
    document.querySelector('.side-nav').appendChild(a);
  }

  document.querySelectorAll('.side-item').forEach(b => b.addEventListener('click', () => switchView(b.dataset.view)));
  document.getElementById('ud-logout').addEventListener('click', async (e) => {
    e.preventDefault(); await API.post('/api/logout', {}); window.location.href = '/login.html';
  });

  switchView('overview');
}

function switchView(view) {
  document.querySelectorAll('.side-item').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  document.querySelectorAll('.view').forEach(v => v.style.display = 'none');
  document.getElementById('view-' + view).style.display = 'block';
  document.getElementById('page-title').textContent = TITLES[view][0];
  document.getElementById('page-sub').textContent = TITLES[view][1];
  renderers[view] && renderers[view]();
}

const renderers = {};

renderers.overview = function () {
  const enrolled = ME.enrolled || [];
  const prog = ME.user.progress || {};
  const total = enrolled.length;
  const completed = enrolled.filter(c => (prog[c.id] || 0) >= 100).length;
  const inProg = total - completed;
  const cont = enrolled.filter(c => (prog[c.id] || 0) < 100);

  document.getElementById('view-overview').innerHTML = `
    <div class="stats-grid">
      ${card('bg-blue','fa-book-open', total, 'Enrolled Courses')}
      ${card('bg-amber','fa-spinner', inProg, 'In Progress')}
      ${card('bg-green','fa-award', completed, 'Completed')}
    </div>
    <div class="panel">
      <div class="panel-head"><h2>Continue Learning</h2></div>
      <div class="panel-body">
        ${cont.length ? cont.map(c => courseRow(c, prog[c.id])).join('') :
          '<div class="empty">Nothing in progress. <a href="/courses.html">Browse courses</a> to get started.</div>'}
      </div>
    </div>`;
};

renderers.courses = function () {
  const enrolled = ME.enrolled || [];
  const prog = ME.user.progress || {};
  document.getElementById('view-courses').innerHTML = `
    <div class="panel"><div class="panel-head"><h2>My Courses (${enrolled.length})</h2></div>
      <div class="panel-body">
        ${enrolled.length ? enrolled.map(c => courseRow(c, prog[c.id])).join('') :
          '<div class="empty">You haven\'t enrolled in any course yet. <a href="/courses.html">Browse courses</a>.</div>'}
      </div></div>`;
};

renderers.orders = async function () {
  const res = await API.get('/api/orders');
  const orders = (res.ok && res.data.orders) || [];
  const total = orders.reduce((s, o) => s + (o.amount || 0), 0);
  document.getElementById('view-orders').innerHTML = `
    <div class="stats-grid">${card('bg-green','fa-coins', total.toLocaleString()+'৳', 'Total Spent')}</div>
    <div class="panel"><div class="panel-head"><h2>Order History</h2></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Order</th><th>Course</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
        <tbody>${orders.map(o => `<tr>
          <td>#${o.id}</td><td>${o.courseTitle}</td><td>${o.amount}৳</td>
          <td><span class="tag-on">${o.status||'completed'}</span></td><td class="muted" style="color:var(--muted)">${fmt(o.date)}</td></tr>`).join('')
          || `<tr><td colspan="5" class="empty">No orders yet.</td></tr>`}
        </tbody></table></div></div>`;
};

renderers.profile = function () {
  const u = ME.user; const s = u.socials || {};
  document.getElementById('view-profile').innerHTML = `
    <div class="profile-grid">
      <div class="panel"><div class="panel-head"><h2>Profile Details</h2></div>
        <div class="panel-body">
          <form id="prof-form">
            <div class="field"><label>First Name</label><input name="firstName" value="${u.firstName||''}"></div>
            <div class="field"><label>Last Name</label><input name="lastName" value="${u.lastName||''}"></div>
            <div class="field"><label>Email</label><input value="${u.email||''}" disabled></div>
            <div class="field"><label>Phone</label><input name="phone" value="${u.phone||''}"></div>
            <div class="field"><label>Skill / Occupation</label><input name="skill" value="${u.skill||''}"></div>
            <div class="field"><label>Timezone</label><input name="timezone" value="${u.timezone||''}"></div>
            <div class="field"><label>Bio</label><textarea name="bio" rows="3">${u.bio||''}</textarea></div>
            <button class="btn btn-save" type="submit"><i class="fa-solid fa-floppy-disk"></i> Save Profile</button>
          </form>
        </div></div>

      <div>
        <div class="panel" style="margin-bottom:22px;"><div class="panel-head"><h2>Change Password</h2></div>
          <div class="panel-body">
            <form id="pw-form">
              <div class="field"><label>Current Password</label><input name="current" type="password" required></div>
              <div class="field"><label>New Password</label><input name="newPassword" type="password" required></div>
              <div class="field"><label>Confirm New Password</label><input name="confirm" type="password" required></div>
              <button class="btn btn-save" type="submit"><i class="fa-solid fa-key"></i> Update Password</button>
            </form>
          </div></div>

        <div class="panel"><div class="panel-head"><h2>Social Links</h2></div>
          <div class="panel-body">
            <form id="soc-form">
              <div class="field"><label>Facebook</label><input name="facebook" value="${s.facebook||''}"></div>
              <div class="field"><label>Twitter / X</label><input name="twitter" value="${s.twitter||''}"></div>
              <div class="field"><label>LinkedIn</label><input name="linkedin" value="${s.linkedin||''}"></div>
              <div class="field"><label>Website</label><input name="website" value="${s.website||''}"></div>
              <div class="field"><label>GitHub</label><input name="github" value="${s.github||''}"></div>
              <button class="btn btn-save" type="submit"><i class="fa-solid fa-floppy-disk"></i> Save Links</button>
            </form>
          </div></div>
      </div>
    </div>`;

  document.getElementById('prof-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = collectForm(e.target);
    const { ok, data } = await API.put('/api/profile', fd);
    if (ok) { Object.assign(ME.user, fd); showToast('Profile saved.', 'success'); }
    else showToast(data.error || 'Failed', 'error');
  });
  document.getElementById('pw-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = collectForm(e.target);
    if (fd.newPassword !== fd.confirm) return showToast('Passwords do not match.', 'error');
    const { ok, data } = await API.post('/api/change-password', { current: fd.current, newPassword: fd.newPassword });
    if (ok) { e.target.reset(); showToast('Password updated.', 'success'); }
    else showToast(data.error || 'Failed', 'error');
  });
  document.getElementById('soc-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = collectForm(e.target);
    const { ok, data } = await API.put('/api/profile', { socials: fd });
    if (ok) { ME.user.socials = fd; showToast('Social links saved.', 'success'); }
    else showToast(data.error || 'Failed', 'error');
  });
};

/* helpers */
function collectForm(form) {
  const p = {}; const skip = ['submit','button','reset','image'];
  form.querySelectorAll('input, textarea, select').forEach(el => {
    if (skip.includes(el.type) || el.disabled) return;
    const k = el.name || el.id; if (!k) return;
    p[k] = el.value;
  });
  return p;
}
function courseRow(c, progress) {
  const p = progress || 0;
  return `<div class="course-row">
    <img src="${c.thumbnail||''}" alt="">
    <div class="info">
      <h4>${c.title}</h4>
      <div class="muted">By ${c.instructor||'Hridoy Chowdhury'}</div>
      <div class="progress-wrap">
        <div class="progress-info"><span>${p>=100?'Completed':'In progress'}</span><span>${p}%</span></div>
        <div class="progress-track"><div class="progress-bar" style="width:${p}%;"></div></div>
      </div>
    </div>
  </div>`;
}
function card(bg, ico, val, label) {
  return `<div class="stat-card"><div class="ico ${bg}"><i class="fa-solid ${ico}"></i></div><h3>${val}</h3><p>${label}</p></div>`;
}
function fmt(iso) { try { return new Date(iso).toLocaleDateString('en-US', { year:'numeric', month:'short', day:'numeric' }); } catch { return '—'; } }
