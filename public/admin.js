/* ===== Admin Panel logic ===== */

let CURRENT = { users: [], courses: [], orders: [], messages: [], stats: {} };

const TITLES = {
  dashboard: ['Dashboard', 'Welcome back, overview of your platform.'],
  users:     ['Users', 'Manage students and administrators.'],
  courses:   ['Courses', 'Create, edit and publish courses.'],
  orders:    ['Orders', 'All transactions across the platform.'],
  messages:  ['Messages', 'Contact form submissions.'],
  videos:    ['Videos', 'Upload and manage course videos.'],
  blogs:     ['Blog Posts', 'Create and publish blog content.'],
  qa:        ['Q & A', 'Manage course questions and answers.'],
  payment:   ['Payment Settings', 'Configure payment gateways (SSLCommerz, bKash, Nagad, etc.)'],
  surjopay:  ['SurjoPay JSON', 'Alada JSON - SurjoPay payment method config (data/surjopay.json)'],
  mongodb:   ['MongoDB JSON', 'Alada JSON - MongoDB connection config (data/mongodb.json)'],
};

document.addEventListener('DOMContentLoaded', boot);

async function boot() {
  const me = await API.get('/api/me');
  const gate = document.getElementById('auth-gate');
  const msg = document.getElementById('gate-msg');
  if (!me.ok || !me.data.user) {
    msg.textContent = 'Please log in to continue.';
    return;
  }
  if (me.data.user.role !== 'admin') {
    msg.textContent = 'Your account does not have admin access.';
    return;
  }
  document.getElementById('admin-name').textContent = me.data.user.firstName + ' ' + me.data.user.lastName;
  gate.style.display = 'none';
  document.getElementById('admin-shell').style.display = 'grid';

  // sidebar nav
  document.querySelectorAll('.side-item').forEach(btn => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });
  document.getElementById('admin-logout').addEventListener('click', async (e) => {
    e.preventDefault(); await API.post('/api/logout', {}); window.location.href = '/login.html';
  });
  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });

  await refreshAll();
  switchView('dashboard');
}

function switchView(view) {
  document.querySelectorAll('.side-item').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  document.querySelectorAll('.view').forEach(v => v.style.display = 'none');
  const el = document.getElementById('view-' + view);
  if (el) el.style.display = 'block';
  document.getElementById('page-title').textContent = TITLES[view][0];
  document.getElementById('page-sub').textContent = TITLES[view][1];
  renderers[view] && renderers[view]();
}

async function refreshAll() {
  const [stats, users, courses, orders, messages, videos, blogs, qa, paySet] = await Promise.all([
    API.get('/api/admin/stats'), API.get('/api/admin/users'),
    API.get('/api/admin/courses'), API.get('/api/admin/orders'),
    API.get('/api/admin/messages'),
    API.get('/api/admin/videos'), API.get('/api/admin/blogs'), API.get('/api/admin/qa'),
    API.get('/api/admin/payment-settings').catch(()=>({data:{settings:{}}})),
  ]);
  CURRENT.stats    = stats.data.stats || {};
  CURRENT.users    = users.data.users || [];
  CURRENT.courses  = courses.data.courses || [];
  CURRENT.orders   = orders.data.orders || [];
  CURRENT.messages = messages.data.messages || [];
  CURRENT.videos   = (videos && videos.data && videos.data.videos) || [];
  CURRENT.blogs    = (blogs && blogs.data && blogs.data.blogs) || [];
  CURRENT.qa       = (qa && qa.data && qa.data.qa) || [];
  CURRENT.paymentSettings = (paySet && paySet.data && paySet.data.settings) || CURRENT.paymentSettings || { sslcommerz:{}, surjopay:{}, manualMode:true, methods:[] };
  const unread = CURRENT.messages.filter(m => !m.read).length;
  document.getElementById('msg-pill').textContent = unread;
  document.getElementById('msg-pill').style.display = unread ? 'inline-flex' : 'none';
}

/* ---------- renderers ---------- */
const renderers = {};

renderers.dashboard = function () {
  const s = CURRENT.stats;
  const v = document.getElementById('view-dashboard');
  const recentOrders = CURRENT.orders.slice(-5).reverse();
  const recentMsgs = CURRENT.messages.slice(-4).reverse();
  v.innerHTML = `
    <div class="stats-grid">
      ${card('bg-blue', 'fa-users', s.students ?? 0, 'Students')}
      ${card('bg-purple', 'fa-graduation-cap', s.courses ?? 0, 'Courses')}
      ${card('bg-green', 'fa-receipt', s.orders ?? 0, 'Orders')}
      ${card('bg-amber', 'fa-coins', (s.revenue ?? 0).toLocaleString() + '৳', 'Revenue')}
      ${card('bg-red', 'fa-envelope', s.unreadMessages ?? 0, 'Unread Messages')}
      ${card('bg-slate', 'fa-user-group', s.users ?? 0, 'Total Accounts')}
    </div>
    <div class="panel">
      <div class="panel-head"><h2>Recent Orders</h2></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Order</th><th>Student</th><th>Course</th><th>Amount</th><th>Date</th></tr></thead>
        <tbody>${recentOrders.map(o => `<tr>
          <td>#${o.id}</td><td>${studentName(o.userId)}</td><td>${o.courseTitle}</td>
          <td>${o.amount}৳</td><td class="muted">${fmt(o.date)}</td></tr>`).join('') || emptyRow(5)}
        </tbody>
      </table></div>
    </div>
    <div class="panel">
      <div class="panel-head"><h2>Recent Messages</h2>
        <button class="btn btn-ghost btn-sm" onclick="switchView('messages')">View all</button></div>
      <div class="panel-body">
        ${recentMsgs.map(m => `<div class="msg-item ${m.read ? '' : 'unread'}">
          <div class="msg-avatar">${(m.firstName||'?').charAt(0)}</div>
          <div><strong>${m.firstName} ${m.lastName||''}</strong>
            <div class="msg-meta">${m.email} · ${fmt(m.createdAt)}</div>
            <div style="margin-top:6px;">${escapeHtml(m.message).slice(0,120)}</div></div>
        </div>`).join('') || '<div class="muted" style="padding:22px;">No messages.</div>'}
      </div>
    </div>`;
};

renderers.users = function () {
  const v = document.getElementById('view-users');
  v.innerHTML = `
    <div class="panel">
      <div class="panel-head"><h2>All Users (${CURRENT.users.length})</h2>
        <button class="btn btn-primary btn-sm" onclick="userModal()"><i class="fa-solid fa-plus"></i> Add User</button></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Name</th><th>Username</th><th>Email</th><th>Role</th><th>Enrolled</th><th>Actions</th></tr></thead>
        <tbody>${CURRENT.users.map(u => `<tr>
          <td><strong>${u.firstName} ${u.lastName}</strong></td>
          <td>${u.username}</td><td class="muted">${u.email}</td>
          <td><span class="tag ${u.role === 'admin' ? 'tag-admin' : 'tag-student'}">${u.role}</span></td>
          <td>${(u.enrolledCourses||[]).length}</td>
          <td>
            <button class="btn btn-ghost btn-sm" onclick="userModal('${u.id}')"><i class="fa-solid fa-pen"></i></button>
            <button class="btn btn-danger btn-sm" onclick="delUser('${u.id}')"><i class="fa-solid fa-trash"></i></button>
          </td></tr>`).join('')}
        </tbody>
      </table></div>
    </div>`;
};

renderers.courses = function () {
  const v = document.getElementById('view-courses');
  v.innerHTML = `
    <div class="panel">
      <div class="panel-head"><h2>Courses (${CURRENT.courses.length})</h2>
        <button class="btn btn-primary btn-sm" onclick="courseModal()"><i class="fa-solid fa-plus"></i> Add Course</button></div>
      <div class="course-grid">
        ${CURRENT.courses.map(c => `
          <div class="cmini">
            <img src="${c.thumbnail || 'https://via.placeholder.com/400x200/ede9fe/6b21a8?text=Course'}" alt="">
            <div class="cmini-body">
              <h4>${c.title}</h4>
              <div class="muted" style="font-size:12px;">${c.instructor} · ${c.level}</div>
              <div class="price" style="margin-top:6px;">${(c.price||0).toLocaleString()}৳ <span class="muted" style="font-weight:400;font-size:12px;">${c.period}</span></div>
              <div style="margin-top:6px;"><span class="tag ${c.published ? 'tag-on' : 'tag-off'}">${c.published ? 'Published' : 'Hidden'}</span></div>
              <div class="cmini-actions">
                <button class="btn btn-ghost btn-sm" onclick="courseModal('${c.id}')"><i class="fa-solid fa-pen"></i> Edit</button>
                <button class="btn btn-danger btn-sm" onclick="delCourse('${c.id}')"><i class="fa-solid fa-trash"></i></button>
              </div>
            </div>
          </div>`).join('') || '<div class="muted" style="padding:22px;">No courses yet.</div>'}
      </div>
    </div>`;
};

renderers.orders = function () {
  const v = document.getElementById('view-orders');
  const total = CURRENT.orders.reduce((s, o) => s + (o.amount || 0), 0);
  const pendingCount = CURRENT.orders.filter(o => o.status === 'pending').length;
  const STATUSES = ['completed', 'pending', 'processing', 'refunded', 'failed'];
  v.innerHTML = `
    <div class="stats-grid">
      ${card('bg-green','fa-coins', total.toLocaleString()+'\u09F3', 'Total Revenue')}
      ${card('bg-blue','fa-receipt', CURRENT.orders.length, 'Total Orders')}
      ${card('bg-amber','fa-clock', pendingCount, 'Pending Confirmation')}
    </div>
    <div class="panel"><div class="panel-head"><h2>All Orders (${CURRENT.orders.length})</h2>
        <button class="btn btn-primary btn-sm" onclick="orderModal()"><i class="fa-solid fa-plus"></i> Add Order</button></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Order</th><th>Student</th><th>Course</th><th>Amount</th><th>Payment Info</th><th>Status</th><th>Date</th><th>Actions</th></tr></thead>
        <tbody>${CURRENT.orders.map(o => {
          const p = o.payment || {};
          const payInfo = p.cardLast4
            ? '<div style="font-size:12px;line-height:1.6;"><strong>'+escapeHtml(p.cardType||'card')+'</strong> \u2022\u2022\u2022\u2022 '+escapeHtml(p.cardLast4)+'<br><span class="muted">'+escapeHtml(p.cardName||'')+'</span><br><span class="muted">'+escapeHtml(p.billingEmail||'')+'</span><br><span class="muted">'+escapeHtml(p.billingPhone||'')+'</span></div>'
            : '<span class="muted">Manual</span>';
          const confirmBtn = o.status==='pending'
            ? '<button class="btn btn-blue btn-sm" onclick="confirmOrder('+o.id+')" style="margin-right:4px;"><i class="fa-solid fa-check"></i> Confirm</button>'
            : '';
          return '<tr><td>#'+o.id+'</td><td>'+studentName(o.userId)+'</td><td>'+escapeHtml(o.courseTitle)+'</td>'+
            '<td><input type="number" value="'+o.amount+'" style="width:80px" onchange="editOrderAmount('+o.id+',this.value)"></td>'+
            '<td>'+payInfo+'</td>'+
            '<td><select onchange="editOrderStatus('+o.id+',this.value)" class="status-sel '+statusClass(o.status)+'">'+
              STATUSES.map(st=>'<option value="'+st+'" '+(o.status===st?'selected':'')+'>'+st+'</option>').join('')+
            '</select></td><td class="muted">'+fmt(o.date)+'</td>'+
            '<td>'+confirmBtn+'<button class="btn btn-danger btn-sm" onclick="delOrder('+o.id+')"><i class="fa-solid fa-trash"></i></button></td></tr>';
        }).join('') || emptyRow(8)}
        </tbody>
      </table></div>
    </div>`;
};

async function confirmOrder(id) {
  if (!confirm('Confirm this payment? The student will be enrolled in the course.')) return;
  const { ok, data } = await API.put('/api/admin/orders', { id, status: 'completed' });
  if (!ok) return showToast(data.error || 'Failed', 'error');
  showToast('Payment confirmed! Student enrolled.', 'success');
  await refreshAll(); renderers.orders();
}

renderers.messages = function () {
  const v = document.getElementById('view-messages');
  v.innerHTML = `<div class="panel"><div class="panel-head"><h2>Messages (${CURRENT.messages.length})</h2></div>
    <div class="panel-body">
      ${CURRENT.messages.slice().reverse().map(m => `
        <div class="msg-item ${m.read ? '' : 'unread'}">
          <div class="msg-avatar">${(m.firstName||'?').charAt(0)}</div>
          <div style="flex:1;">
            <strong>${m.firstName} ${m.lastName||''}</strong>
            <div class="msg-meta">${m.email} · ${fmt(m.createdAt)}</div>
            <div style="margin-top:4px;font-weight:600;">${escapeHtml(m.subject)}</div>
            <div style="margin-top:4px;color:#334155;">${escapeHtml(m.message)}</div>
          </div>
          <div class="msg-actions">
            <button class="btn btn-ghost btn-sm" onclick="toggleMsg(${m.id})">${m.read ? 'Mark unread' : 'Mark read'}</button>
            <button class="btn btn-danger btn-sm" onclick="delMsg(${m.id})"><i class="fa-solid fa-trash"></i></button>
          </div>
        </div>`).join('') || '<div class="muted" style="padding:22px;">No messages.</div>'}
    </div></div>`;
};

/* ---------- Users CRUD ---------- */
function userModal(id) {
  const u = id ? CURRENT.users.find(x => x.id === id) : {};
  const enrolled = id ? (u.enrolledCourses || []) : [];
  const progress = id ? (u.progress || {}) : {};
  openModal(id ? 'Edit User' : 'Add User', `
    <form id="user-form">
      <div class="form-row">
        <div class="field"><label>First Name</label><input name="firstName" value="${u.firstName||''}" required></div>
        <div class="field"><label>Last Name</label><input name="lastName" value="${u.lastName||''}"></div>
      </div>
      <div class="form-row">
        <div class="field"><label>Username</label><input name="username" value="${u.username||''}" required></div>
        <div class="field"><label>Email</label><input name="email" type="email" value="${u.email||''}" required></div>
      </div>
      <div class="form-row">
        <div class="field"><label>Role</label><select name="role">
          <option value="student" ${u.role!=='admin'?'selected':''}>Student</option>
          <option value="admin" ${u.role==='admin'?'selected':''}>Admin</option>
        </select></div>
        <div class="field"><label>${id?'Reset Password (optional)':'Password'}</label><input name="password" type="password" ${id?'':'required'} placeholder="${id?'leave blank to keep':'••••'}"></div>
      </div>
      ${id ? `<div class="enroll-section">
        <div class="enroll-head"><i class="fa-solid fa-graduation-cap"></i> Course Enrollments &amp; Progress</div>
        ${CURRENT.courses.map(c => {
          const isEn = enrolled.includes(c.id);
          const pr = progress[c.id] || 0;
          return `<div class="enroll-row" id="enr-${c.id}">
            <div class="enroll-info"><strong>${c.title}</strong>
              <span class="tag ${isEn?'tag-on':'tag-off'}">${isEn?'Enrolled':'Not enrolled'}</span></div>
            <div class="enroll-controls">
              ${isEn ? `<div class="prog-wrap"><input type="range" min="0" max="100" value="${pr}" oninput="this.nextElementSibling.textContent=this.value+'%'" onchange="setProgress('${u.id}','${c.id}',this.value)"><span class="prog-val">${pr}%</span></div>` : ''}
              <button type="button" class="btn ${isEn?'btn-danger':'btn-blue'} btn-sm" onclick="toggleEnroll('${u.id}','${c.id}')">${isEn?'Unenroll':'Enroll'}</button>
            </div>
          </div>`;
        }).join('')}
      </div>` : ''}
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">${id?'Save Changes':'Create User'}</button>
      </div>
    </form>`);
  document.getElementById('user-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = collectForm(e.target);
    if (fd.password === '') delete fd.password;
    if (id) fd.id = id;
    const { ok, data } = await API[id ? 'put' : 'post'](id ? '/api/admin/users' : '/api/admin/users', fd);
    if (!ok) return showToast(data.error || 'Failed', 'error');
    showToast(id ? 'User updated.' : 'User created.', 'success');
    closeModal(); await refreshAll(); renderers.users();
  });
}
async function toggleEnroll(userId, courseId) {
  const u = CURRENT.users.find(x => x.id === userId);
  const isEn = (u.enrolledCourses||[]).includes(courseId);
  const { ok, data } = await API.post('/api/admin/enroll', { userId, courseId, action: isEn?'unenroll':'enroll' });
  if (!ok) return showToast(data.error || 'Failed', 'error');
  showToast(isEn ? 'User unenrolled.' : 'User enrolled.', 'success');
  await refreshAll();
  userModal(userId);
}
async function setProgress(userId, courseId, val) {
  const { ok } = await API.post('/api/admin/enroll', { userId, courseId, progress: Number(val) });
  if (ok) showToast('Progress set to ' + val + '%.', 'success');
}
async function delUser(id) {
  if (!confirm('Delete this user permanently?')) return;
  const { ok, data } = await API.del('/api/admin/users', { id });
  if (!ok) return showToast(data.error || 'Failed', 'error');
  showToast('User deleted.', 'success'); await refreshAll(); renderers.users();
}

/* ---------- Courses CRUD ---------- */
function courseModal(id) {
  const c = id ? CURRENT.courses.find(x => x.id === id) : { published: true, certificate: true, period: 'one-time', level: 'Beginner' };
  openModal(id ? 'Edit Course' : 'Add Course', `
    <form id="course-form">
      <div class="field"><label>Title</label><input name="title" value="${c.title||''}" required></div>
      <div class="field"><label>Short Description</label><textarea name="shortDescription" rows="2">${c.shortDescription||''}</textarea></div>
      <div class="form-row">
        <div class="field"><label>Instructor</label><input name="instructor" value="${c.instructor||'Hridoy Chowdhury'}"></div>
        <div class="field"><label>Level</label><select name="level">
          ${['Beginner','Intermediate','Expert'].map(l=>`<option ${c.level===l?'selected':''}>${l}</option>`).join('')}
        </select></div>
      </div>
      <div class="form-row">
        <div class="field"><label>Price (৳)</label><input name="price" type="number" value="${c.price??0}"></div>
        <div class="field"><label>Period</label><select name="period">
          <option value="one-time" ${c.period!=='month'?'selected':''}>One-time</option>
          <option value="month" ${c.period==='month'?'selected':''}>Monthly</option>
        </select></div>
      </div>
      <div class="field"><label>Thumbnail URL</label><input name="thumbnail" value="${c.thumbnail||''}"></div>
      <div class="form-row">
        <div class="field"><label>Rating</label><input name="rating" type="number" step="0.1" value="${c.rating??0}"></div>
        <div class="field"><label>Enrolled count</label><input name="enrolled" type="number" value="${c.enrolled??0}"></div>
      </div>
      <div class="form-row">
        <div class="field"><label>Published</label><select name="published">
          <option value="true" ${c.published?'selected':''}>Yes</option><option value="false" ${!c.published?'selected':''}>No</option>
        </select></div>
        <div class="field"><label>Certificate</label><select name="certificate">
          <option value="true" ${c.certificate?'selected':''}>Yes</option><option value="false" ${!c.certificate?'selected':''}>No</option>
        </select></div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">${id?'Save Changes':'Create Course'}</button>
      </div>
    </form>`);
  document.getElementById('course-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = collectForm(e.target);
    fd.published = fd.published === 'true';
    fd.certificate = fd.certificate === 'true';
    if (id) fd.id = id;
    const { ok, data } = await API[id ? 'put' : 'post']('/api/admin/courses', fd);
    if (!ok) return showToast(data.error || 'Failed', 'error');
    showToast(id ? 'Course updated.' : 'Course created.', 'success');
    closeModal(); await refreshAll(); renderers.courses();
  });
}
async function delCourse(id) {
  if (!confirm('Delete this course?')) return;
  const { ok, data } = await API.del('/api/admin/courses', { id });
  if (!ok) return showToast(data.error || 'Failed', 'error');
  showToast('Course deleted.', 'success'); await refreshAll(); renderers.courses();
}

/* ---------- Orders management ---------- */
async function editOrderStatus(id, status) {
  const { ok, data } = await API.put('/api/admin/orders', { id, status });
  showToast(ok ? 'Order status updated.' : (data.error || 'Failed'), ok ? 'success' : 'error');
  if (ok) { await refreshAll(); renderers.orders(); }
}
async function editOrderAmount(id, amount) {
  const { ok, data } = await API.put('/api/admin/orders', { id, amount: Number(amount) });
  showToast(ok ? 'Amount updated.' : (data.error || 'Failed'), ok ? 'success' : 'error');
  if (ok) { await refreshAll(); renderers.orders(); }
}
async function delOrder(id) {
  if (!confirm('Delete this order record?')) return;
  const { ok, data } = await API.del('/api/admin/orders', { id });
  showToast(ok ? 'Order deleted.' : (data.error || 'Failed'), ok ? 'success' : 'error');
  await refreshAll(); renderers.orders();
}
function orderModal() {
  const userOpts = CURRENT.users.map(u => `<option value="${u.id}">${u.firstName} ${u.lastName} (${u.username})</option>`).join('');
  const courseOpts = CURRENT.courses.map(c => `<option value="${c.id}" data-price="${c.price}">${c.title}</option>`).join('');
  openModal('Add Order (Manual)', `
    <form id="order-form">
      <div class="field"><label>Student</label><select name="userId" required><option value="">Select student…</option>${userOpts}</select></div>
      <div class="field"><label>Course</label><select name="courseId" required id="ord-course"><option value="">Select course…</option>${courseOpts}</select></div>
      <div class="field"><label>Amount (৳)</label><input name="amount" type="number" id="ord-amount" required></div>
      <div class="field"><label>Status</label><select name="status">
        ${['completed','pending','processing','refunded','failed'].map(s=>`<option ${s==='completed'?'selected':''}>${s}</option>`).join('')}
      </select></div>
      <p class="muted" style="font-size:12px;margin-bottom:12px;">A completed order also enrols the student in the course.</p>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">Create Order</button>
      </div>
    </form>`);
  document.getElementById('ord-course').addEventListener('change', (e) => {
    const opt = e.target.selectedOptions[0];
    if (opt) document.getElementById('ord-amount').value = opt.getAttribute('data-price') || 0;
  });
  document.getElementById('order-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = collectForm(e.target);
    const course = CURRENT.courses.find(c => c.id === fd.courseId);
    const user = CURRENT.users.find(u => u.id === fd.userId);
    if (!course || !user) return showToast('Select a valid student and course.', 'error');
    const order = { userId: user.id, courseId: course.id, courseTitle: course.title, amount: Number(fd.amount), status: fd.status };
    const { ok, data } = await API.post('/api/admin/create-order', order);
    if (!ok) return showToast(data.error || 'Failed', 'error');
    showToast('Order created.', 'success');
    closeModal(); await refreshAll(); renderers.orders();
  });
}

/* ---------- Messages ---------- */
async function toggleMsg(id) {
  const m = CURRENT.messages.find(x => x.id === id);
  await API.put('/api/admin/messages', { id, read: !m.read });
  await refreshAll(); renderers.messages();
}
async function delMsg(id) {
  if (!confirm('Delete this message?')) return;
  await API.del('/api/admin/messages', { id });
  showToast('Message deleted.', 'success'); await refreshAll(); renderers.messages();
}



/* ---------- VIDEO management (with upload + URL) ---------- */
renderers.videos = function () {
  const v = document.getElementById('view-videos');
  v.innerHTML = `
    <div class="panel">
      <div class="panel-head"><h2>Course Videos (${CURRENT.videos.length})</h2>
        <button class="btn btn-primary btn-sm" onclick="videoModal()"><i class="fa-solid fa-plus"></i> Add Video</button></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Title</th><th>Course</th><th>Module</th><th>Type</th><th>Duration</th><th>Order</th><th>Actions</th></tr></thead>
        <tbody>${CURRENT.videos.map(vd => {
          const cn = (CURRENT.courses.find(c=>c.id===vd.courseId)||{}).title || vd.courseId;
          const tp = vd.file ? 'Uploaded' : (vd.url ? 'URL' : '-');
          return `<tr>
            <td><strong>${escapeHtml(vd.title)}</strong></td>
            <td>${escapeHtml(cn)}</td>
            <td>${escapeHtml(vd.module||'')}</td>
            <td><span class="tag ${vd.file?'tag-on':'tag-off'}">${tp}</span></td>
            <td>${escapeHtml(vd.duration||'')}</td>
            <td>${vd.order||0}</td>
            <td>
              <button class="btn btn-ghost btn-sm" onclick="videoModal('${vd.id}')"><i class="fa-solid fa-pen"></i></button>
              <button class="btn btn-danger btn-sm" onclick="delVideo('${vd.id}')"><i class="fa-solid fa-trash"></i></button>
            </td></tr>`;
        }).join('') || emptyRow(7)}
        </tbody>
      </table></div>
    </div>`;
};

function videoModal(id) {
  const vd = id ? CURRENT.videos.find(x => x.id === id) : {};
  const courseOpts = CURRENT.courses.map(c => `<option value="${c.id}" ${vd.courseId===c.id?'selected':''}>${c.title}</option>`).join('');
  openModal(id ? 'Edit Video' : 'Add Video', `
    <form id="video-form">
      <div class="field"><label>Course</label><select name="courseId" required id="vid-course">${courseOpts}</select></div>
      <div class="field"><label>Title</label><input name="title" value="${escapeHtml(vd.title||'')}" required></div>
      <div class="form-row">
        <div class="field"><label>Module / Session</label><input name="module" value="${escapeHtml(vd.module||'')}" placeholder="e.g. June 2026"></div>
        <div class="field"><label>Duration</label><input name="duration" value="${escapeHtml(vd.duration||'')}" placeholder="36:34"></div>
      </div>
      <div class="form-row">
        <div class="field"><label>Order</label><input name="order" type="number" value="${vd.order||0}"></div>
        <div class="field"><label>Video URL (YouTube/Vimeo/mp4)</label><input name="url" value="${escapeHtml(vd.url||'')}" placeholder="https://..."></div>
      </div>
      <div class="field">
        <label>OR Upload a video file</label>
        <input type="file" id="vid-file" accept="video/*" style="padding:10px;border:1px dashed var(--line);border-radius:9px;">
        <p class="muted" style="font-size:12px;margin-top:6px;">${vd.file ? 'Current: ' + escapeHtml(vd.file) : 'Select a file to upload (mp4 recommended)'}</p>
        <div id="upload-status" style="margin-top:6px;"></div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">${id?'Save Changes':'Add Video'}</button>
      </div>
    </form>`);
  // handle file upload
  const fileInput = document.getElementById('vid-file');
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files[0]; if (!f) return;
    const st = document.getElementById('upload-status');
    st.innerHTML = '<span class="muted"><i class="fa-solid fa-spinner fa-spin"></i> Uploading ' + f.name + '…</span>';
    const fd = new FormData(); fd.append('video', f);
    try {
      const r = await fetch('/api/admin/upload', { method: 'POST', credentials: 'include', body: fd });
      const d = await r.json();
      if (d.ok) { st.innerHTML = '<span style="color:#15803d;font-weight:600;"><i class="fa-solid fa-check"></i> Uploaded: ' + d.file + '</span>'; window._uploadedFile = d.file; }
      else st.innerHTML = '<span style="color:#dc2626;">' + (d.error || 'Upload failed') + '</span>';
    } catch (e) { st.innerHTML = '<span style="color:#dc2626;">Upload error</span>'; }
  });
  document.getElementById('video-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = collectForm(e.target);
    if (window._uploadedFile) fd.file = window._uploadedFile;
    // if editing and no new upload, keep existing file
    if (id && !fd.file) { const ex = CURRENT.videos.find(x=>x.id===id); if (ex) fd.file = ex.file; }
    if (id) fd.id = id;
    const { ok, data } = await API[id ? 'put' : 'post']('/api/admin/videos', fd);
    if (!ok) return showToast(data.error || 'Failed', 'error');
    window._uploadedFile = null;
    showToast(id ? 'Video updated.' : 'Video added.', 'success');
    closeModal(); await refreshAll(); renderers.videos();
  });
}
async function delVideo(id) {
  if (!confirm('Delete this video?')) return;
  const { ok, data } = await API.del('/api/admin/videos', { id });
  showToast(ok ? 'Video deleted.' : (data.error || 'Failed'), ok ? 'success' : 'error');
  await refreshAll(); renderers.videos();
}

/* ---------- BLOG management ---------- */
renderers.blogs = function () {
  const v = document.getElementById('view-blogs');
  v.innerHTML = `
    <div class="panel">
      <div class="panel-head"><h2>Blog Posts (${CURRENT.blogs.length})</h2>
        <button class="btn btn-primary btn-sm" onclick="blogModal()"><i class="fa-solid fa-plus"></i> Add Post</button></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Title</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>${CURRENT.blogs.map(b => `<tr>
          <td><strong>${escapeHtml(b.title)}</strong></td>
          <td class="muted">${b.date||''}</td>
          <td><span class="tag ${b.published?'tag-on':'tag-off'}">${b.published?'Published':'Hidden'}</span></td>
          <td>
            <button class="btn btn-ghost btn-sm" onclick="blogModal('${b.id}')"><i class="fa-solid fa-pen"></i></button>
            <button class="btn btn-danger btn-sm" onclick="delBlog('${b.id}')"><i class="fa-solid fa-trash"></i></button>
          </td></tr>`).join('') || emptyRow(4)}
        </tbody>
      </table></div>
    </div>`;
};
function blogModal(id) {
  const b = id ? CURRENT.blogs.find(x => x.id === id) : { published: true };
  openModal(id ? 'Edit Blog Post' : 'Add Blog Post', `
    <form id="blog-form">
      <div class="field"><label>Title</label><input name="title" value="${escapeHtml(b.title||'')}" required></div>
      <div class="field"><label>Thumbnail URL</label><input name="thumbnail" value="${escapeHtml(b.thumbnail||'')}"></div>
      <div class="field"><label>Excerpt</label><input name="excerpt" value="${escapeHtml(b.excerpt||'')}"></div>
      <div class="field"><label>Date</label><input name="date" type="date" value="${b.date||''}"></div>
      <div class="field"><label>Content</label><textarea name="content" rows="6" placeholder="Write the blog content here...">${escapeHtml(b.content||'')}</textarea></div>
      <div class="field"><label>Published</label><select name="published"><option value="true" ${b.published?'selected':''}>Yes</option><option value="false" ${!b.published?'selected':''}>No</option></select></div>
      <div class="modal-actions"><button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button><button type="submit" class="btn btn-primary">${id?'Save':'Create'}</button></div>
    </form>`);
  document.getElementById('blog-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = collectForm(e.target);
    fd.published = fd.published === 'true';
    if (id) fd.id = id;
    const { ok, data } = await API[id ? 'put' : 'post']('/api/admin/blogs', fd);
    if (!ok) return showToast(data.error || 'Failed', 'error');
    showToast(id ? 'Blog updated.' : 'Blog created.', 'success');
    closeModal(); await refreshAll(); renderers.blogs();
  });
}
async function delBlog(id) {
  if (!confirm('Delete this blog post?')) return;
  const { ok, data } = await API.del('/api/admin/blogs', { id });
  showToast(ok ? 'Blog deleted.' : (data.error || 'Failed'), ok ? 'success' : 'error');
  await refreshAll(); renderers.blogs();
}

/* ---------- Q&A management ---------- */
renderers.qa = function () {
  const v = document.getElementById('view-qa');
  v.innerHTML = `
    <div class="panel">
      <div class="panel-head"><h2>Questions &amp; Answers (${CURRENT.qa.length})</h2>
        <button class="btn btn-primary btn-sm" onclick="qaModal()"><i class="fa-solid fa-plus"></i> Add Q&amp;A</button></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Question</th><th>Answer</th><th>Course</th><th>Actions</th></tr></thead>
        <tbody>${CURRENT.qa.map(q => {
          const cn = (CURRENT.courses.find(c=>c.id===q.courseId)||{}).title || q.courseId;
          return `<tr>
            <td style="max-width:250px;"><strong>${escapeHtml(q.question)}</strong></td>
            <td style="max-width:280px;color:#475569;">${escapeHtml((q.answer||'').slice(0,80))}${(q.answer||'').length>80?'…':''}</td>
            <td>${escapeHtml(cn)}</td>
            <td>
              <button class="btn btn-ghost btn-sm" onclick="qaModal('${q.id}')"><i class="fa-solid fa-pen"></i></button>
              <button class="btn btn-danger btn-sm" onclick="delQa('${q.id}')"><i class="fa-solid fa-trash"></i></button>
            </td></tr>`;
        }).join('') || emptyRow(4)}
        </tbody>
      </table></div>
    </div>`;
};
function qaModal(id) {
  const q = id ? CURRENT.qa.find(x => x.id === id) : {};
  const courseOpts = CURRENT.courses.map(c => `<option value="${c.id}" ${q.courseId===c.id?'selected':''}>${c.title}</option>`).join('');
  openModal(id ? 'Edit Q&A' : 'Add Q&A', `
    <form id="qa-form">
      <div class="field"><label>Course</label><select name="courseId" required>${courseOpts}</select></div>
      <div class="field"><label>Question</label><textarea name="question" rows="2" required>${escapeHtml(q.question||'')}</textarea></div>
      <div class="field"><label>Answer</label><textarea name="answer" rows="4">${escapeHtml(q.answer||'')}</textarea></div>
      <div class="field"><label>Order</label><input name="order" type="number" value="${q.order||0}"></div>
      <div class="modal-actions"><button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button><button type="submit" class="btn btn-primary">${id?'Save':'Create'}</button></div>
    </form>`);
  document.getElementById('qa-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = collectForm(e.target);
    if (id) fd.id = id;
    const { ok, data } = await API[id ? 'put' : 'post']('/api/admin/qa', fd);
    if (!ok) return showToast(data.error || 'Failed', 'error');
    showToast(id ? 'Q&A updated.' : 'Q&A added.', 'success');
    closeModal(); await refreshAll(); renderers.qa();
  });
}
async function delQa(id) {
  if (!confirm('Delete this Q&A?')) return;
  const { ok, data } = await API.del('/api/admin/qa', { id });
  showToast(ok ? 'Q&A deleted.' : (data.error || 'Failed'), ok ? 'success' : 'error');
  await refreshAll(); renderers.qa();
}


/* ---------- PAYMENT SETTINGS - SurjoPay ONLY ---------- */
renderers.payment = function () {
  const v = document.getElementById('view-payment');
  const s = CURRENT.paymentSettings || { surjopay:{}, manualMode:false, methods:[] };
  const sj = s.surjopay || { username:'mayer_doyashoes', password:'maye4b8cudkm3shg', prefix:'MDS', endpoint:'https://engine.shurjopayment.com', enabled:true, sandboxMode:false };
  v.innerHTML = `
    <div class="panel">
      <div class="panel-head"><h2>Payment Gateway - SurjoPay ONLY <span class="tag tag-on">Only Method Active</span></h2></div>
      <div class="panel-body" style="padding:24px;">
        <div style="background:linear-gradient(135deg,#a855f7,#6b21a8);border-radius:12px;padding:16px;margin-bottom:20px;color:white;">
          <p style="margin:0;font-size:15px;font-weight:700;"><i class="fa-solid fa-bolt"></i> Only SurjoPay - No Other Gateway</p>
          <p style="margin:6px 0 0;font-size:12px;opacity:0.9;">As per your request: SurjoPay thakbe, anno kono payment method thakbe na. bKash, Nagad, Rocket, Upay, VISA, MC, IBBL sob SurjoPay er vitorei asbe.</p>
        </div>

        <div style="background:#fdf4ff;border:1px solid #f0abfc;border-radius:12px;padding:16px;margin-bottom:20px;">
          <p style="margin:0;font-size:14px;color:#86198f;"><strong>🔥 SurjoPay - Bangladeshi #1 Gateway</strong></p>
          <p style="margin:6px 0 0;font-size:12px;color:#6b7280;">Sandbox: sp_sandbox / pyyk97hu&6u6 | Live: engine.shurjopayment.com<br>
          Get live: <a href="https://shurjopay.com.bd/" target="_blank" style="color:#9333ea;font-weight:600;">shurjopay.com.bd → Be a Merchant</a> | Docs: POST /api/get_token → /api/secret-pay → checkout_url</p>
        </div>

        <form id="payment-form">
          <h3 style="font-size:16px;margin:0 0 14px;color:#6b21a8;"><i class="fa-solid fa-bolt"></i> SurjoPay ONLY Configuration - data/surjopay.json + data/payment-settings.json</h3>
          
          <div class="field" style="display:flex;align-items:center;gap:10px;margin-bottom:14px;background:#f0fdf4;border:1px solid #86efac;border-radius:8px;padding:10px;">
            <input type="checkbox" id="sp-enabled" ${sj.enabled!==false?'checked':''} style="width:22px;height:22px;" checked>
            <label for="sp-enabled" style="margin:0;font-size:14px;font-weight:700;color:#15803d;"><i class="fa-solid fa-check"></i> Enable SurjoPay (ONLY payment method)</label>
          </div>

          <div class="form-row">
            <div class="field"><label>Merchant Username (SP Username) *</label><input name="spUsername" value="${esc(sj.username||'sp_sandbox')}" placeholder="sp_sandbox" required></div>
            <div class="field"><label>Merchant Password *</label><input name="spPassword" type="text" value="${esc(sj.password||'pyyk97hu&6u6')}" placeholder="pyyk97hu&6u6"></div>
          </div>
          <div class="form-row">
            <div class="field"><label>Prefix (SP)</label><input name="spPrefix" value="${esc(sj.prefix||'SP')}" placeholder="SP"></div>
            <div class="field"><label>Endpoint *</label><select name="spEndpoint" style="width:100%;padding:10px;border:1px solid #e2e8f0;border-radius:8px;">
              <option value="https://sandbox.shurjopayment.com" ${sj.endpoint?.includes('sandbox')?'selected':''}>Sandbox (Testing) - https://sandbox.shurjopayment.com</option>
              <option value="https://engine.shurjopayment.com" ${sj.endpoint?.includes('engine')&&!sj.endpoint?.includes('sandbox')?'selected':''}>Live (Production) - https://engine.shurjopayment.com</option>
            </select></div>
          </div>
          <div class="field" style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
            <input type="checkbox" id="sp-sandbox" ${sj.sandboxMode!==false?'checked':''} style="width:18px;height:18px;">
            <label for="sp-sandbox" style="margin:0;font-size:13px;">Sandbox Mode (uncheck for live real money)</label>
          </div>
          <div style="background:#ecfdf5;border:1px solid #86efac;border-radius:8px;padding:10px;margin-bottom:20px;font-size:12px;color:#065f46;">
            <strong>Flow:</strong> Username/Pass → get_token → secret-pay (amount, order_id, customer) → checkout_url → customer pays via bKash/Nagad/Card → return_url?order_id= → verification → enrollment. No other gateway needed!
          </div>

          <div style="background:#f8fafc;border:1px dashed #cbd5e1;border-radius:10px;padding:12px;margin-bottom:16px;">
            <p style="margin:0;font-size:12px;color:#64748b;"><strong>Note:</strong> SSLCommerz and Manual are disabled as per your request. Only SurjoPay will be shown at checkout. To re-enable others, edit <code>data/payment-settings.json</code> manually.</p>
          </div>

          <div style="margin-top:20px;display:flex;gap:10px;flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary" style="background:#6b21a8;"><i class="fa-solid fa-bolt"></i> Save SurjoPay ONLY (data/surjopay.json)</button>
            <button type="button" class="btn btn-ghost btn-sm" onclick="testSurjoPay()"><i class="fa-solid fa-flask"></i> Test Token</button>
          </div>
          <div id="sp-test-result" style="margin-top:12px;font-size:13px;"></div>

          <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0;">
          <p style="font-size:12px;color:#64748b;">Config Files (Alada JSON): <code>data/surjopay.json</code> - SurjoPay only, <code>data/mongodb.json</code> - MongoDB, <code>data/payment-settings.json</code> - methods=[SurjoPay only]</p>
        </form>
      </div>
    </div>`;

  window.testSurjoPay = async function() {
    const resEl = document.getElementById('sp-test-result');
    resEl.innerHTML = '<span class="muted"><i class="fa-solid fa-spinner fa-spin"></i> Testing SurjoPay get_token...</span>';
    const { ok, data } = await API.post('/api/payment/surjopay/test-token', {
      username: document.querySelector('[name=spUsername]').value,
      password: document.querySelector('[name=spPassword]').value,
      endpoint: document.querySelector('[name=spEndpoint]').value
    });
    if (ok) resEl.innerHTML = '<span style="color:#15803d;font-weight:600;">✅ Token OK! store_id: '+(data.store_id||'')+' | token: '+(data.token||'').slice(0,20)+'... | SurjoPay ONLY active</span>';
    else resEl.innerHTML = '<span style="color:#dc2626;">❌ Failed: '+(data.error||'Unknown')+'</span>';
  };

  document.getElementById('payment-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = collectForm(e.target);
    const body = {
      surjopay: { username: fd.spUsername||'sp_sandbox', password: fd.spPassword||'', prefix: fd.spPrefix||'SP', endpoint: fd.spEndpoint||'https://sandbox.shurjopayment.com', sandboxMode: document.getElementById('sp-sandbox').checked, enabled: document.getElementById('sp-enabled').checked },
      sslcommerz: { storeId: '', storePassword: '', sandboxMode: true, enabled: false },
      manualMode: false,
      currency: 'BDT',
      methods: [{ id:'surjopay', name:'SurjoPay', icon:'bolt', color:'#6b21a8' }],
    };
    const { ok, data } = await API.put('/api/admin/payment-settings', body);
    showToast(ok ? 'SurjoPay ONLY saved! No other gateway.' : (data.error||'Failed'), ok ? 'success':'error');
    if(ok){ await refreshAll(); renderers.payment(); }
  });
};


/* ---------- SURJOPAY ALADA JSON ---------- */
renderers.surjopay = async function() {
  const v = document.getElementById('view-surjopay');
  const { ok, data } = await API.get('/api/admin/surjopay-config');
  if (!ok) { v.innerHTML = '<div class="panel"><div class="panel-body" style="padding:24px;color:#dc2626;">Failed to load SurjoPay config</div></div>'; return; }
  const cfg = data.config || {};
  v.innerHTML = `
    <div class="panel">
      <div class="panel-head"><h2>SurjoPay Alada JSON (data/surjopay.json)</h2><span class="tag ${cfg.enabled?'tag-on':'tag-off'}">${cfg.enabled?'Enabled':'Disabled'}</span></div>
      <div class="panel-body" style="padding:24px;">
        <div style="background:#fdf4ff;border:1px solid #f0abfc;border-radius:12px;padding:14px;margin-bottom:18px;font-size:13px;color:#6b21a8;">
          <strong>🔗 SurjoPay Separate JSON:</strong> Ei file edit korlei SurjoPay connect hobe. Admin panel theke save korle <code>data/surjopay.json</code> + <code>data/payment-settings.json</code> duitai update hobe.
          <br>File path: <code>/data/surjopay.json</code> | Test: Admin Payment Settings → Test Token
        </div>
        <form id="surjopay-json-form">
          <div class="field" style="display:flex;align-items:center;gap:10px;"><input type="checkbox" id="sj-enabled" ${cfg.enabled?'checked':''} style="width:20px;height:20px;"><label for="sj-enabled" style="margin:0;font-weight:600;">Enable SurjoPay</label></div>
          <div class="form-row">
            <div class="field"><label>Username (sp_sandbox / live)</label><input name="username" value="${esc(cfg.username||'sp_sandbox')}"></div>
            <div class="field"><label>Password</label><input name="password" type="password" value="${esc(cfg.password||'')}"></div>
          </div>
          <div class="form-row">
            <div class="field"><label>Prefix (SP)</label><input name="prefix" value="${esc(cfg.prefix||'SP')}"></div>
            <div class="field"><label>Endpoint</label><select name="endpoint"><option value="https://sandbox.shurjopayment.com" ${cfg.endpoint?.includes('sandbox')?'selected':''}>Sandbox (https://sandbox.shurjopayment.com)</option><option value="https://engine.shurjopayment.com" ${cfg.endpoint?.includes('engine')&&!cfg.endpoint?.includes('sandbox')?'selected':''}>Live (https://engine.shurjopayment.com)</option></select></div>
          </div>
          <div class="field" style="display:flex;align-items:center;gap:8px;"><input type="checkbox" id="sj-sandbox" ${cfg.sandboxMode!==false?'checked':''} style="width:18px;height:18px;"><label for="sj-sandbox" style="margin:0;">Sandbox Mode</label></div>
          <div class="field"><label>Raw JSON Preview</label><textarea rows="8" style="font-family:monospace;font-size:12px;background:#f8fafc;" readonly>${esc(JSON.stringify(cfg,null,2))}</textarea></div>
          <div style="display:flex;gap:10px;margin-top:12px;"><button type="submit" class="btn btn-primary"><i class="fa-solid fa-floppy-disk"></i> Save SurjoPay JSON</button><button type="button" class="btn btn-ghost" onclick="testSJFromHere()"><i class="fa-solid fa-flask"></i> Test Token</button></div>
          <div id="sj-test-res" style="margin-top:10px;font-size:13px;"></div>
        </form>
      </div>
    </div>`;
  window.testSJFromHere = async function(){
    const r=document.getElementById('sj-test-res');
    r.innerHTML='<span class="muted">Testing...</span>';
    const fd=collectForm(document.getElementById('surjopay-json-form'));
    const {ok,data}=await API.post('/api/payment/surjopay/test-token',{username:fd.username,password:fd.password,endpoint:fd.endpoint});
    r.innerHTML= ok ? '<span style="color:#15803d;font-weight:600;">✅ Token OK! store_id: '+(data.store_id||'')+'</span>' : '<span style="color:#dc2626;">❌ '+(data.error||'Failed')+'</span>';
  };
  document.getElementById('surjopay-json-form').addEventListener('submit', async (e)=>{
    e.preventDefault();
    const fd=collectForm(e.target);
    const body={ username:fd.username, password:fd.password, prefix:fd.prefix, endpoint:fd.endpoint, enabled:document.getElementById('sj-enabled').checked, sandboxMode:document.getElementById('sj-sandbox').checked };
    const {ok,data}=await API.put('/api/admin/surjopay-config', body);
    showToast(ok?'SurjoPay JSON saved!':'Failed',''+(ok?'success':'error'));
    if(ok) refreshAll();
  });
};

/* ---------- MONGODB ALADA JSON ---------- */
renderers.mongodb = async function() {
  const v = document.getElementById('view-mongodb');
  const { ok, data } = await API.get('/api/admin/mongodb-config');
  const health = await API.get('/api/health');
  const isConnected = health.ok && health.data.mongoConnected;
  const cfg = (ok && data.config) || {};
  v.innerHTML = `
    <div class="panel">
      <div class="panel-head"><h2>MongoDB Alada JSON (data/mongodb.json)</h2><span class="tag ${isConnected?'tag-on':'tag-off'}">${isConnected?'Connected: MongoDB':'Fallback: JSON File'}</span></div>
      <div class="panel-body" style="padding:24px;">
        <div style="background:#ecfdf5;border:1px solid #86efac;border-radius:12px;padding:14px;margin-bottom:18px;font-size:13px;color:#065f46;">
          <strong>🍃 MongoDB Separate JSON:</strong> Ei file edit korlei MongoDB connect hobe. <code>data/mongodb.json</code> e URI bosao, save koro, server restart koro (pm2 restart / npm start).<br>
          Fallback: Jodi MongoDB fail hoy, auto JSON file DB (<code>data/*.json</code>) cholbe - kono error hobena.
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:18px;">
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px;"><div class="muted" style="font-size:12px;">Current DB</div><div style="font-weight:700;margin-top:4px;">${isConnected?'MongoDB':'JSON File'}</div></div>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px;"><div class="muted" style="font-size:12px;">URI</div><div style="font-weight:600;margin-top:4px;word-break:break-all;font-size:12px;">${esc(cfg.uri||'')}</div></div>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px;"><div class="muted" style="font-size:12px;">Collections</div><div style="font-weight:600;margin-top:4px;">Users: ${health.ok?health.data.collections.users:0}, Courses: ${health.ok?health.data.collections.courses:0}</div></div>
        </div>
        <form id="mongo-json-form">
          <div class="field" style="display:flex;align-items:center;gap:10px;"><input type="checkbox" id="mg-enabled" ${cfg.enabled!==false?'checked':''} style="width:20px;height:20px;"><label for="mg-enabled" style="margin:0;font-weight:600;">Enable MongoDB (uncheck = force JSON fallback)</label></div>
          <div class="field"><label>MongoDB URI (Local or Atlas)</label><input name="uri" value="${esc(cfg.uri||'mongodb://localhost:27017/hridoy_lms')}" placeholder="mongodb://localhost:27017/hridoy_lms OR mongodb+srv://..."><p class="muted" style="font-size:12px;margin-top:6px;">Local: <code>mongodb://localhost:27017/hridoy_lms</code> | Atlas: <code>mongodb+srv://user:pass@cluster.mongodb.net/hridoy_lms</code></p></div>
          <div class="field"><label>Raw JSON Preview</label><textarea rows="8" style="font-family:monospace;font-size:12px;background:#f8fafc;" readonly>${esc(JSON.stringify(cfg,null,2))}</textarea></div>
          <div style="display:flex;gap:10px;margin-top:12px;flex-wrap:wrap;"><button type="submit" class="btn btn-primary"><i class="fa-solid fa-floppy-disk"></i> Save MongoDB JSON</button><button type="button" class="btn btn-ghost" onclick="window.location.href='/api/health'" target="_blank"><i class="fa-solid fa-heart-pulse"></i> Check Health API</button></div>
          <p class="muted" style="font-size:12px;margin-top:12px;">⚠️ URI change korle server restart korte hobe: <code>npm start</code> or <code>pm2 restart</code>. Atlas e IP whitelist 0.0.0.0/0 korte bhulben na.</p>
        </form>
        <div style="margin-top:20px;background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:14px;">
          <strong style="font-size:13px;">📚 Kivabe Connect Korba (Bangla):</strong>
          <ol style="font-size:12px;margin:8px 0 0 18px;line-height:1.8;color:#475569;">
            <li><strong>Local:</strong> Docker e <code>docker run -d -p 27017:27017 --name mongo mongo:6</code> → URI <code>mongodb://localhost:27017/hridoy_lms</code> → Save → Restart</li>
            <li><strong>Atlas Cloud Free:</strong> mongodb.com/cloud/atlas e free cluster → DB user + IP whitelist 0.0.0.0/0 → Connect string copy → URI te bosao → Save → Restart</li>
            <li><strong>No Mongo:</strong> Enable uncheck kore JSON fallback e chalao - kono setup lagbena</li>
          </ol>
        </div>
      </div>
    </div>`;
  document.getElementById('mongo-json-form').addEventListener('submit', async (e)=>{
    e.preventDefault();
    const fd=collectForm(e.target);
    const body={ uri:fd.uri, enabled:document.getElementById('mg-enabled').checked };
    const {ok,data}=await API.put('/api/admin/mongodb-config', body);
    showToast(ok?'MongoDB JSON saved! Restart server to apply.':'Failed', ok?'success':'error');
    if(ok) setTimeout(()=>refreshAll(), 500);
  });
};

/* ---------- helpers ---------- */
function collectForm(form) {
  const p = {}; const skip = ['submit','button','reset','image'];
  form.querySelectorAll('input, textarea, select').forEach(el => {
    if (skip.includes(el.type)) return;
    const k = el.name || el.id; if (!k) return;
    if (el.type === 'checkbox') { if (el.checked) p[k] = true; }
    else if (el.type === 'number') { if (el.value !== '') p[k] = Number(el.value); }
    else p[k] = el.value;
  });
  return p;
}
function openModal(title, html) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = html;
  document.getElementById('modal').style.display = 'flex';
}
function closeModal() { document.getElementById('modal').style.display = 'none'; }
function card(bg, ico, val, label) {
  return `<div class="stat-card"><div class="ico ${bg}"><i class="fa-solid ${ico}"></i></div><h3>${val}</h3><p>${label}</p></div>`;
}
function studentName(uid) {
  const u = CURRENT.users.find(x => x.id === uid);
  return u ? (u.firstName + ' ' + (u.lastName||'')) : '<span class="muted">—</span>';
}
function fmt(iso) { try { return new Date(iso).toLocaleDateString('en-US', { year:'numeric', month:'short', day:'numeric' }); } catch { return '—'; } }
function emptyRow(cols) { return `<tr><td colspan="${cols}" class="muted" style="text-align:center;padding:24px;">No records yet.</td></tr>`; }
function statusClass(s) {
  return ({ completed:'tag-on', pending:'tag-pending', processing:'tag-pending', refunded:'tag-off', failed:'tag-fail' })[s] || 'tag-off';
}
function escapeHtml(s) { return (s||'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

// expose for inline onclick handlers
window.switchView = switchView;
window.userModal = userModal; window.delUser = delUser;
window.toggleEnroll = toggleEnroll; window.setProgress = setProgress;
window.courseModal = courseModal; window.delCourse = delCourse;
window.toggleMsg = toggleMsg; window.delMsg = delMsg; window.closeModal = closeModal;
window.editOrderStatus = editOrderStatus; window.editOrderAmount = editOrderAmount;
window.delOrder = delOrder; window.orderModal = orderModal;
window.confirmOrder = confirmOrder;
window.videoModal = videoModal; window.delVideo = delVideo;
window.blogModal = blogModal; window.delBlog = delBlog;
window.qaModal = qaModal; window.delQa = delQa;
