/* blogs.js — renders blog posts dynamically from backend */
async function loadBlogs() {
  const grid = document.getElementById('blog-grid');
  if (!grid) return;
  try {
    const res = await fetch('/api/blogs');
    const data = await res.json();
    const blogs = data.blogs || [];
    if (blogs.length === 0) {
      grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;padding:50px 20px;color:#777;">No blog posts yet. Check back soon!</p>';
      return;
    }
    grid.innerHTML = blogs.map(b => `
      <article class="post-card">
        <a class="post-thumbnail-link" href="blog-post.html?id=${b.id}">
          <img class="post-thumbnail-img" src="${b.thumbnail || 'https://via.placeholder.com/600x340/ede9fe/6b21a8?text=Blog'}" alt="${b.title}">
        </a>
        <div class="post-content">
          <h3 class="post-title"><a href="blog-post.html?id=${b.id}">${b.title}</a></h3>
          <p style="color:#777;font-size:14px;margin-bottom:12px;">${b.excerpt || ''}</p>
          <a class="read-more" href="blog-post.html?id=${b.id}">Read More »</a>
        </div>
        <div class="post-meta"><span class="post-date">${b.date || ''}</span></div>
      </article>`).join('');
  } catch (e) {
    grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;padding:50px;color:#dc2626;">Could not load blog posts.</p>';
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loadBlogs);
else loadBlogs();
