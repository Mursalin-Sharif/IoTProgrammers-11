/* ============================================================
 *  courses.js — renders the "All Courses" grid dynamically
 *  from the backend, so admin-added courses appear instantly.
 *  Uses the EXACT same card design already in courses.html.
 * ============================================================ */

function courseCardHTML(c) {
  const stars = '<i class="fa-solid fa-star"></i>'.repeat(5);
  const badgeClass = (c.level || '').toLowerCase() === 'expert' ? 'badge-expert' : 'badge-beginner';
  const rating = (c.rating || 0).toFixed(2);
  const priceTxt = c.period === 'month'
    ? `<span class="subscription-period-text">From:</span> ${(c.price || 0).toLocaleString()}.00৳ <span class="subscription-period-text">for 1 month</span>`
    : `${(c.price || 0).toLocaleString()}.00৳`;
  const thumb = c.thumbnail || 'https://via.placeholder.com/768x432/ede9fe/6b21a8?text=Course';
  const avatar = c.instructorAvatar || 'https://via.placeholder.com/150x150/c4b5fd/ffffff?text=HC';

  return `
    <article class="tutor-course-card">
      <div class="thumbnail-wrapper">
        <span class="floating-badge ${badgeClass}">${c.level || 'Course'}</span>
        <span class="floating-bookmark" data-wishlist="${c.id}" title="Add to wishlist" style="cursor:pointer;"><i class="fa-regular fa-bookmark"></i></span>
        <img src="${thumb}" alt="${c.title}">
      </div>
      <div class="card-inner-body">
        <div class="rating-row">
          <div class="stars-container">${stars}</div>
          <div class="rating-metrics"><span class="rating-average">${rating}</span> (${c.ratingCount || 0})</div>
        </div>
        <h3 class="course-heading-title"><a href="About Course.html?id=${c.id}">${c.title}</a></h3>
        <div class="instructor-meta-profile">
          <div class="instructor-avatar"><img src="${avatar}" alt="${c.instructor || 'Instructor'}"></div>
          <div class="author-label">By <a href="#" class="author-name-link">${c.instructor || 'Hridoy Chowdhury'}</a></div>
        </div>
      </div>
      <div class="card-inner-footer">
        <div class="pricing-box">${priceTxt}</div>
        <button class="btn-card-action" data-add-cart="${c.id}">
          <i class="fa-solid fa-cart-shopping"></i> Add to cart
        </button>
      </div>
    </article>`;
}

async function loadCourses() {
  const grid = document.getElementById('course-grid');
  if (!grid) return;
  try {
    const res = await fetch('/api/courses');
    const data = await res.json();
    const courses = (data.courses || []).filter(c => c.published !== false);
    if (courses.length === 0) {
      grid.innerHTML = '<p style="text-align:center;padding:60px 20px;color:#718096;font-size:16px;">No courses available yet. Please check back soon.</p>';
      return;
    }
    grid.innerHTML = courses.map(courseCardHTML).join('');
  } catch (e) {
    grid.innerHTML = '<p style="text-align:center;padding:60px 20px;color:#dc2626;">Could not load courses. Please refresh the page.</p>';
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', loadCourses);
} else {
  loadCourses();
}
