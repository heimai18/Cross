const archiveName = "Cross";
const worksLabel = "悬疑作品";
const shelves = {
  books: { type: "书籍", label: "推理小说", title: "悬疑推理小说推荐" },
  films: { type: "电影", label: "悬疑电影", title: "悬疑推理电影推荐" },
  series: { type: "剧集", label: "悬疑剧集", title: "悬疑推理电视剧推荐" },
};

function archiveDirectory() {
  const caseLink = (facet, value, label) =>
    `<a href="${caseListHref({ [facet]: value })}" data-case-filter="${facet}" data-filter-value="${value}">${label}</a>`;
  return `
    <p class="sidebar-title">档案目录</p>
    <section class="sidebar-category" aria-labelledby="directory-artworks">
      <h2 id="directory-artworks"><a class="sidebar-category-link" href="#/works">${worksLabel}</a></h2>
      <div class="sidebar-group" role="group" aria-labelledby="directory-media">
        <p id="directory-media">按媒介</p>
        ${Object.entries(shelves).map(([id, shelf]) => `<a href="#/shelf/${id}">${shelf.label}</a>`).join("")}
      </div>
      <details class="sidebar-group">
        <summary>按流派</summary>
        <a href="#/genres">流派指南</a>
        ${genres.map((genre) => `<a href="#/genres/${genre.id}">${genre.name}</a>`).join("")}
      </details>
    </section>
    <section class="sidebar-category" aria-labelledby="directory-cases">
      <h2 id="directory-cases"><a class="sidebar-category-link" href="${caseListHref({})}">真实案件</a></h2>
      <div class="sidebar-group" role="group" aria-labelledby="directory-status">
        <p id="directory-status">按案件状态</p>
        ${Object.entries(caseStatus).map(([id, label]) => caseLink("status", id, label)).join("")}
      </div>
      <details class="sidebar-group">
        <summary>按国家</summary>
        ${[...caseCountries].map(([code, label]) => caseLink("country", code, label)).join("")}
      </details>
    </section>`;
}

const crosshairMotion = matchMedia("(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)");

function connectArchiveCrosshair(intro) {
  const overlay = intro.querySelector(".archive-crosshair");
  const styles = getComputedStyle(overlay);
  const resting = {
    x: parseFloat(styles.getPropertyValue("--crosshair-rest-x")),
    y: parseFloat(styles.getPropertyValue("--crosshair-rest-y")),
  };
  const listeners = new AbortController();
  let position = resting;
  let target = resting;
  let following = false;
  let frame = 0;

  function paint(next) {
    position = next;
    overlay.style.setProperty("--crosshair-x", `${next.x}%`);
    overlay.style.setProperty("--crosshair-y", `${next.y}%`);
  }

  function glide(duration) {
    cancelAnimationFrame(frame);
    const from = position;
    const startedAt = performance.now();
    function step(now) {
      const progress = Math.min(1, Math.max(0, (now - startedAt) / duration));
      const eased = 1 - (1 - progress) ** 3;
      paint({
        x: from.x + (target.x - from.x) * eased,
        y: from.y + (target.y - from.y) * eased,
      });
      frame = progress < 1 ? requestAnimationFrame(step) : 0;
    }
    frame = requestAnimationFrame(step);
  }

  function track(event) {
    if (event.pointerType !== "mouse" || !crosshairMotion.matches) return;
    const bounds = overlay.getBoundingClientRect();
    target = {
      x: Math.max(0, Math.min(100, 100 * (event.clientX - bounds.left) / bounds.width)),
      y: Math.max(0, Math.min(100, 100 * (event.clientY - bounds.top) / bounds.height)),
    };
    if (!following) {
      following = true;
      glide(320);
    } else if (!frame) {
      paint(target);
    }
  }

  function returnToRest(event) {
    if (event.pointerType !== "mouse" || !following) return;
    following = false;
    target = resting;
    glide(420);
  }

  const { signal } = listeners;
  intro.addEventListener("pointerenter", track, { passive: true, signal });
  intro.addEventListener("pointermove", track, { passive: true, signal });
  intro.addEventListener("pointerleave", returnToRest, { signal });
  intro.addEventListener("pointercancel", returnToRest, { signal });
  crosshairMotion.addEventListener("change", () => {
    cancelAnimationFrame(frame);
    frame = 0;
    following = false;
    target = resting;
    paint(resting);
  }, { signal });

  return () => {
    listeners.abort();
    cancelAnimationFrame(frame);
  };
}

function archiveHome() {
  const shelfLinks = Object.entries(shelves).map(([id, shelf]) => {
    const count = works.filter((work) => work.type === shelf.type).length;
    return { label: shelf.label, href: "#/shelf/" + id, icon: id, description: count + " 部作品" };
  });
  const categories = [
    { label: "流派指南", href: "#/genres", icon: "genres", description: genres.length + " 个流派" },
    ...shelfLinks,
    { label: "真实案件", href: "#/cases", icon: "cases", description: "案件时间线与公开来源", featured: true },
    { label: "海龟汤", href: "#/soups", icon: "soups", description: "单人推理与玩家创作", featured: true },
  ];
  const featuredIds = [
    "orient-express", "the-bad-kids", "witness-for-the-prosecution", "tokyo-zodiac-murders", "the-long-night",
  ];
  const featured = featuredIds.map((id) => workIndex.get(id)).filter(Boolean);

  return `
    <section class="archive-intro" aria-labelledby="archive-title">
      <div class="archive-crosshair" aria-hidden="true"></div>
      <div class="archive-intro-copy">
        <h1 id="archive-title">${archiveName}</h1>
        <p class="archive-tagline">线索在此交会，谜底留到最后。</p>
        <p>每个谜案都有一个交点。有人在这里做了选择，有人留下了线索，读者往往走到最后，才看清它们如何相连。Cross 收录悬疑推理小说、电影与剧集。循着线索找下一部作品，读完或看完，再到密语区聊聊你是从哪里开始怀疑的。</p>
      </div>
    </section>
    <ul class="category-grid" aria-label="分类入口">
      ${categories.map(({ label, href, icon, description, featured }) => `
        <li${featured ? ' class="category-feature"' : ""}><a href="${href}" class="category-card" data-reading-light>
          <span class="category-icon icon-${icon}" aria-hidden="true"></span>
          <span><strong>${label}</strong><small>${description}</small></span>
        </a></li>`).join("")}
    </ul>
    <section class="archive-section" aria-labelledby="archive-featured">
      <div class="section-heading">
        <h2 id="archive-featured">馆藏精选</h2>
        <a class="archive-all" href="#/works">查看全部作品</a>
      </div>
      <ul class="featured-grid">
        ${featured.map((work) => `
          <li class="featured-card" data-reading-light>
            ${artwork(work, true)}
            <div class="featured-meta">
              <span>${workMeta(work)}</span>
              <h3><a class="card-link" href="#/works/${work.id}">${work.title}</a></h3>
              ${workTags(work, 1)}
            </div>
          </li>`).join("")}
      </ul>
    </section>`;
}
