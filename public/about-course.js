/* ============================================================
 *  about-course.js — full dynamic course detail page
 *  Loads: course info, price, about, curriculum (ACCESS CONTROLLED),
 *  Q&A. Controls tabs (show only selected). Manages purchase box.
 *
 *  ACCESS CONTROL: if NOT enrolled -> videos are LOCKED (can't watch).
 *                  if enrolled     -> videos are UNLOCKED (clickable -> watch.html)
 * ============================================================ */

const courseId = new URLSearchParams(location.search).get('id')
  || document.body.getAttribute('data-course-id')
  || 'c1';

async function apiGet(path) {
  try {
    const r = await fetch(path, { credentials: 'include' });
    return await r.json();
  } catch (e) { return { ok: false }; }
}
function esc(s) { return (s || '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])); }
function money(n) { return Number(n || 0).toLocaleString('en-US') + '.00\u09F3'; } // \u09F3 = ৳

let COURSE = null, ENROLLED = false, IN_CART = false;

async function init() {
  // Load course + enrollment status in parallel
  const [courseRes, meRes] = await Promise.all([
    apiGet('/api/courses'),
    apiGet('/api/me'),
  ]);

  const courses = (courseRes.ok && courseRes.courses) || [];
  COURSE = courses.find(c => c.id === courseId) || courses[0];
  if (!COURSE) {
    document.querySelector('main').innerHTML = '<p style="padding:60px;text-align:center;color:#dc2626;">Course not found.</p>';
    return;
  }

  const me = (meRes.ok && meRes.user) ? meRes : { user: null, wishlist: [], cart: [] };
  ENROLLED = me.user && (me.user.role === 'admin' || (me.user.enrolledCourses || []).includes(COURSE.id));
  IN_CART = me.user && (me.user.cart || []).includes(COURSE.id);
  const inWishlist = me.user && (me.user.wishlist || []).includes(COURSE.id);

  renderMeta();
  renderPriceBox(me, inWishlist);
  renderWishlist(inWishlist);
  loadCurriculum();
  loadQA();
}

/* ---- Header / meta ---- */
function renderMeta() {
  document.title = COURSE.title + ' - Hridoy Chowdhury';
  document.getElementById('meta-title').textContent = COURSE.title;
  document.getElementById('meta-rating').textContent = (COURSE.rating || 0).toFixed(2) + ' (' + (COURSE.ratingCount || 0) + ' Ratings)';
  document.getElementById('meta-level').textContent = COURSE.level || 'Course';
  if (COURSE.thumbnail) {
    const img = document.getElementById('course-banner');
    img.src = COURSE.thumbnail; img.style.display = 'block';
    document.getElementById('banner-label').style.display = 'none';
  }
  // about content
  const desc = COURSE.shortDescription || 'This course is designed to take you from beginner to professional with practical, real-world strategies taught by Hridoy Chowdhury.';
  document.getElementById('about-content').innerHTML = `
    <p>${esc(desc)}</p>
    <p class="font-medium text-gray-900">What you'll learn in this course:</p>
    <ul class="list-disc pl-5 space-y-2">
      <li>Complete step-by-step practical training</li>
      <li>Real client communication &amp; workflow methods</li>
      <li>Proven strategies used in real projects</li>
      <li>Lifetime access to recorded video lessons</li>
      <li>Certificate of completion</li>
    </ul>`;
  // instructor
  document.getElementById('instructor-name').textContent = COURSE.instructor || 'Hridoy Chowdhury';
  document.getElementById('instructor-title').textContent = COURSE.instructorTitle || 'Top Rated Plus SEO Expert';
  const initials = ((COURSE.instructor || 'HC').split(' ').map(w => w[0]).join('').slice(0, 2)).toUpperCase();
  document.getElementById('instructor-initials').textContent = initials;
}

/* ---- Price / purchase box ---- */
function renderPriceBox(me, inCart) {
  const isMonthly = COURSE.period === 'month';
  const price = Number(COURSE.price || 0);
  const priceStr = money(price);
  // Monthly: "From: 499.00৳ for 1 month"  |  One-time: "5,000.00৳"
  if (isMonthly) {
    document.getElementById('price-main').innerHTML = priceStr;
    document.getElementById('price-sub').innerHTML =
      '<span class="text-gray-400">From</span> <strong class="text-gray-700">' + priceStr + '</strong> <span class="text-gray-400">for 1 month</span>';
  } else {
    document.getElementById('price-main').innerHTML = priceStr;
    document.getElementById('price-sub').textContent = 'one-time payment';
  }

  document.getElementById('info-level').textContent = COURSE.level || 'All Levels';
  document.getElementById('info-enrolled').textContent = (COURSE.enrolled || 0).toLocaleString() + ' Total Enrolled';
  document.getElementById('info-updated').textContent = (COURSE.lastUpdated || '') + ' Last Updated';
  document.getElementById('info-cert').textContent = COURSE.certificate ? 'Certificate of completion' : 'No certificate';

  const buyBtn = document.getElementById('buy-btn');
  const checkoutBtn = document.getElementById('checkout-btn');
  const ownedMsg = document.getElementById('owned-msg');
  const watchBtn = document.getElementById('watch-btn');

  if (ENROLLED) {
    buyBtn.classList.add('hidden');
    checkoutBtn.classList.add('hidden');
    ownedMsg.classList.remove('hidden');
    watchBtn.classList.remove('hidden');
    watchBtn.addEventListener('click', (e) => {
      e.preventDefault();
      document.querySelector('.tab-btn[data-tab="curriculum"]').click();
    });
  } else if (!me.user) {
    buyBtn.innerHTML = '<i class="fas fa-right-to-bracket"></i> Login to Buy';
    buyBtn.addEventListener('click', () => { window.location.href = '/login.html'; });
  } else {
    if (IN_CART) {
      buyBtn.classList.add('hidden');
      checkoutBtn.classList.remove('hidden');
    } else {
      buyBtn.addEventListener('click', addToCart);
    }
  }
}

async function addToCart() {
  const r = await API.post('/api/cart', { courseId: COURSE.id });
  if (r.ok && r.data.added) {
    IN_CART = true;
    document.getElementById('buy-btn').classList.add('hidden');
    document.getElementById('checkout-btn').classList.remove('hidden');
    showToast('Added to cart!', 'success');
    if (window.updateCartBadges) window.updateCartBadges();
  } else if (r.ok && r.data.added === false) {
    showToast(r.data.reason === 'enrolled' ? 'Already enrolled.' : 'Already in cart.', 'info');
  } else {
    showToast((r.data && r.data.error) || 'Failed', 'error');
  }
}

/* ---- Wishlist ---- */
function renderWishlist(inWishlist) {
  const btn = document.getElementById('wish-btn');
  const txt = document.getElementById('wish-text');
  btn.setAttribute('data-wishlist', COURSE.id);
  function update(on) {
    const icon = btn.querySelector('i');
    if (on) { icon.classList.remove('far'); icon.classList.add('fas'); icon.style.color = '#dc2626'; txt.textContent = 'Wishlisted'; }
    else { icon.classList.remove('fas'); icon.classList.add('far'); icon.style.color = ''; txt.textContent = 'Wishlist'; }
  }
  update(inWishlist);
  btn.addEventListener('click', async (e) => {
    e.preventDefault();
    const r = await API.post('/api/wishlist', { courseId: COURSE.id });
    if (r.ok) update(r.data.added);
  });
}

/* ---- Curriculum (ACCESS CONTROLLED) ---- */
async function loadCurriculum() {
  const accord = document.getElementById('course-accordion');
  const res = await apiGet('/api/videos?courseId=' + encodeURIComponent(COURSE.id));
  const videos = (res.ok && res.videos) || [];
  document.getElementById('curriculum-count').textContent = videos.length + ' lessons';

  if (videos.length === 0) {
    accord.innerHTML = '<p class="text-gray-400 px-5 py-8 text-center">No content uploaded yet.</p>';
    return;
  }

  // Show lock banner if not enrolled
  if (!ENROLLED) {
    document.getElementById('enroll-banner').classList.remove('hidden');
    const link = document.getElementById('enroll-link');
    link.href = '#';
    link.addEventListener('click', (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      document.getElementById('buy-btn').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }

  // Group by module
  const modules = {};
  videos.forEach(v => { (modules[v.module || 'General'] = modules[v.module || 'General'] || []).push(v); });
  const names = Object.keys(modules);
  const firstActive = names[0];

  accord.innerHTML = names.map(mName => {
    const isActive = mName === firstActive;
    const rows = modules[mName].map((v, idx) => {
      if (ENROLLED) {
        // ===== UNLOCKED: can watch =====
        return `<a class="vid-row vid-unlocked" href="watch.html?id=${encodeURIComponent(v.id)}">
          <div class="vid-num"><i class="fas fa-circle-play"></i></div>
          <div class="vid-info">
            <span class="vid-title">${esc(v.title)}</span>
            <span class="vid-meta-row"><span class="vid-dur">${esc(v.duration || '')}</span> <span class="vid-play-tag">▶ Play Video</span></span>
          </div>
          <i class="fas fa-chevron-right vid-arrow"></i>
        </a>`;
      }
      // ===== LOCKED: cannot watch =====
      return `<div class="vid-row vid-locked" data-locked="1">
        <div class="vid-num vid-num-locked"><i class="fas fa-lock"></i></div>
        <div class="vid-info">
          <span class="vid-title vid-title-locked">${esc(v.title)}</span>
          <span class="vid-meta-row"><span class="vid-dur">${esc(v.duration || '')}</span> <span class="vid-lock-tag">🔒 Locked — Purchase to unlock</span></span>
        </div>
      </div>`;
    }).join('');

    return `<div class="accordion-item border ${isActive ? 'border-blue-200 active' : 'border-gray-200'} rounded-lg overflow-hidden bg-white shadow-sm">
      <div class="accordion-header ${isActive ? 'bg-blue-50/50' : ''} px-5 py-4 flex justify-between items-center cursor-pointer select-none hover:bg-gray-50">
        <span class="${isActive ? 'font-semibold text-blue-700 text-lg' : 'font-medium text-gray-800'}">${esc(mName)}</span>
        <i class="fas ${isActive ? 'fa-chevron-up rotate-180' : 'fa-chevron-right'} text-blue-600 text-sm transition-transform duration-300"></i>
      </div>
      <div class="accordion-content divide-y divide-gray-100">${rows}</div>
    </div>`;
  }).join('');

  accord.querySelectorAll('.vid-locked').forEach(row => {
    row.addEventListener('click', () => {
      showToast('🔒 This video is locked. Purchase the course to unlock it.', 'warn');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  bindAccordion();

  // Auto-expand the first module so locked videos are immediately visible
  setTimeout(() => {
    const firstActive = document.querySelector('#course-accordion .accordion-item.active .accordion-content');
    if (firstActive) firstActive.style.maxHeight = firstActive.scrollHeight + 'px';
  }, 100);
}

function bindAccordion() {
  document.querySelectorAll('#course-accordion .accordion-header').forEach(header => {
    const item = header.parentElement;
    const content = header.nextElementSibling;
    if (item.classList.contains('active')) content.style.maxHeight = content.scrollHeight + 'px';
    header.addEventListener('click', () => {
      const cur = document.querySelector('#course-accordion .accordion-item.active');
      if (cur && cur !== item) {
        cur.classList.remove('active');
        cur.querySelector('.accordion-content').style.maxHeight = null;
        const ci = cur.querySelector('.accordion-header i');
        if (ci) { ci.classList.replace('fa-chevron-up','fa-chevron-right'); ci.classList.remove('rotate-180'); }
      }
      item.classList.toggle('active');
      const icon = header.querySelector('i');
      if (item.classList.contains('active')) {
        content.style.maxHeight = content.scrollHeight + 'px';
        if (icon) { icon.classList.replace('fa-chevron-right','fa-chevron-up'); icon.classList.add('rotate-180'); }
      } else {
        content.style.maxHeight = null;
        if (icon) { icon.classList.replace('fa-chevron-up','fa-chevron-right'); icon.classList.remove('rotate-180'); }
      }
    });
  });
}

/* ---- Q&A ---- */
async function loadQA() {
  const qaList = document.getElementById('qa-list');
  const res = await apiGet('/api/qa?courseId=' + encodeURIComponent(COURSE.id));
  const qa = (res.ok && res.qa) || [];
  if (qa.length === 0) {
    qaList.innerHTML = '<p class="text-gray-400 px-5 py-6 text-center">No questions yet for this course.</p>';
    return;
  }
  qaList.innerHTML = qa.map(q => `
    <div class="bg-white border border-gray-200 rounded-lg p-5 shadow-sm">
      <div class="flex items-start gap-3 mb-3">
        <span class="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center flex-shrink-0"><i class="fas fa-question text-sm"></i></span>
        <h4 class="font-semibold text-gray-900">${esc(q.question)}</h4>
      </div>
      <div class="flex items-start gap-3 text-gray-600 pl-11">
        <i class="fas fa-check text-green-500 mt-1 text-sm flex-shrink-0"></i>
        <p>${esc(q.answer)}</p>
      </div>
    </div>`).join('');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
