const shelves = {
  books: { type: "书籍", label: "推理小说", title: "悬疑推理小说推荐" },
  films: { type: "电影", label: "悬疑电影", title: "悬疑推理电影推荐" },
  series: { type: "剧集", label: "悬疑剧集", title: "悬疑推理电视剧推荐" },
};

function archiveHome() {
  const shelfLinks = Object.entries(shelves).map(([id, shelf]) => {
    const count = works.filter((work) => work.type === shelf.type).length;
    return { label: shelf.label, href: "#/shelf/" + id, icon: id, description: count + " 部作品" };
  });
  const categories = [
    { label: "流派指南", href: "#/genres", icon: "genres", description: genres.length + " 个流派" },
    ...shelfLinks,
  ];
  const featuredIds = [
    "orient-express", "the-bad-kids", "witness-for-the-prosecution", "tokyo-zodiac-murders", "the-long-night",
  ];
  const featured = featuredIds.map((id) => workIndex.get(id)).filter(Boolean);

  return `
    <div class="shell archive-layout">
      <nav class="archive-sidebar" aria-label="档案目录">
        <div class="sidebar-group">
          <p>档案目录</p>
          <a href="#/" aria-current="page">首页</a>
          <a href="#/works">全部作品</a>
          <a href="#/genres">流派指南</a>
        </div>
        <div class="sidebar-group">
          <p>按媒介</p>
          ${shelfLinks.map(({ label, href }) => `<a href="${href}">${label}</a>`).join("")}
        </div>
        <div class="sidebar-group">
          <p>按流派</p>
          ${genres.map((genre) => `<a href="#/genres/${genre.id}">${genre.name}</a>`).join("")}
        </div>
      </nav>
      <div class="archive-content">
        <section class="archive-intro" aria-labelledby="archive-title">
          <div class="archive-intro-art" aria-hidden="true"></div>
          <div class="archive-intro-copy">
            <h1 id="archive-title">悬疑档案馆</h1>
            <p>按流派探索推理小说、电影和剧集。</p>
            <form class="archive-search" role="search" aria-label="档案检索">
              <label class="visually-hidden" for="archive-query">搜索作品、作者、导演或题材</label>
              <span class="search-mark" aria-hidden="true"></span>
              <input type="search" id="archive-query" name="query" placeholder="搜作品、作者、导演或题材" maxlength="120">
              <button type="submit">搜索</button>
            </form>
          </div>
        </section>
        <section class="archive-section" aria-labelledby="archive-categories">
          <h2 id="archive-categories">分类浏览</h2>
          <ul class="category-grid">
            ${categories.map(({ label, href, icon, description }) => `
              <li><a href="${href}" class="category-card" data-reading-light>
                <span class="category-icon icon-${icon}" aria-hidden="true"></span>
                <span><strong>${label}</strong><small>${description}</small></span>
              </a></li>`).join("")}
          </ul>
        </section>
        <section class="archive-section" aria-labelledby="archive-featured">
          <div class="section-heading">
            <h2 id="archive-featured">馆藏精选</h2>
            <a class="archive-all" href="#/works">查看全部作品</a>
          </div>
          <ul class="featured-grid">
            ${featured.map((work) => `
              <li><a class="featured-card" href="#/works/${work.id}" data-reading-light>
                ${artwork(work, true)}
                <div class="featured-meta">
                  <span>${work.type} · ${genreIndex.get(work.genre).name}</span>
                  <h3>${work.title}</h3>
                </div>
              </a></li>`).join("")}
          </ul>
        </section>
      </div>
    </div>`;
}
