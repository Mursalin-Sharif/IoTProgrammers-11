/* ============================================================
 *  home.js — renders the "Featured Courses" grid on index.html
 *  dynamically from the backend. Same design as the original cards.
 * ============================================================ */

function featuredCardHTML(c) {
  const rating = (c.rating || 0).toFixed(2);
  const stars = '⭐'.repeat(5);
  const thumb = c.thumbnail || 'https://via.placeholder.com/600x340/ede9fe/6b21a8?text=Course';
  const avatar = c.instructorAvatar || 'https://via.placeholder.com/150x150/c4b5fd/ffffff?text=HC';
  const isMonthly = c.period === 'month';
  const priceTxt = isMonthly
    ? `From: <strong>${(c.price || 0).toLocaleString()}.00 ৳</strong> / month`
    : `<strong>${(c.price || 0).toLocaleString()}.00 ৳</strong>`;
  const btnClass = isMonthly ? 'btn btn-outline' : 'btn btn-primary';
  const btnLabel = isMonthly ? 'Select Options' : 'Add to Cart';

  return `
    <article class="course-card">
      <div class="course-thumb"><img src="${thumb}" alt="${c.title}"></div>
      <div class="course-body">
        <div class="rating">${stars} <span>${rating} (${c.ratingCount || 0})</span></div>
        <h3><a href="About Course.html?id=${c.id}">${c.title}</a></h3>
        <div class="meta">
          <img src="${avatar}" alt="${c.instructor || 'Instructor'}" class="avatar">
          <span>By <strong>${c.instructor || 'Hridoy Chowdhury'}</strong></span>
        </div>
      </div>
      <div class="course-footer">
        <span class="price">${priceTxt}</span>
        <a href="#" class="${btnClass}" data-add-cart="${c.id}">${btnLabel}</a>
      </div>
    </article>`;
}

async function loadFeatured() {
  const grid = document.getElementById('featured-grid');
  if (!grid) return;
  try {
    const res = await fetch('/api/courses');
    const data = await res.json();
    const courses = (data.courses || []).filter(c => c.published !== false).slice(0, 4);
    if (courses.length === 0) {
      grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;padding:50px 20px;color:#718096;">No courses available yet.</p>';
      return;
    }
    grid.innerHTML = courses.map(featuredCardHTML).join('');
  } catch (e) {
    grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;padding:50px 20px;color:#dc2626;">Could not load courses.</p>';
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', loadFeatured);
} else {
  loadFeatured();
}
