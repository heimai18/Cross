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
  const featuredIds = [
    "orient-express", "the-invisible-guest", "the-message-film", "the-long-night",
  ];
  const featured = featuredIds.map((id) => workIndex.get(id));
  const entry = caseIndex.get("gardner-museum");

  return `
    <div class="archive-home">
      <section class="archive-intro" aria-labelledby="archive-title">
        <div class="archive-crosshair" aria-hidden="true"></div>
        <div class="archive-intro-copy">
          <h1 id="archive-title">线索在此交会，<span>谜底留到最后。</span></h1>
          <p>浏览悬疑小说、电影与剧集，探索真实案件，解一道海龟汤。</p>
          <a class="button button-primary home-browse" href="#/works">浏览悬疑作品</a>
        </div>
      </section>
      <section class="archive-section" aria-labelledby="archive-featured">
        <div class="section-heading">
          <div>
            <h2 id="archive-featured">馆藏精选</h2>
            <p class="home-featured-theme">同一桩案，几种说法</p>
          </div>
          <a class="text-link home-all" href="#/works">查看全部作品</a>
        </div>
        <ul class="featured-grid">
          ${featured.map((work) => catalogWorkCard(work)).join("")}
        </ul>
      </section>
      <nav class="home-categories" aria-label="馆藏分类">
        <a href="#/genres">流派指南</a>
        ${Object.entries(shelves).map(([id, shelf]) => `<a href="#/shelf/${id}">${shelf.label}</a>`).join("")}
      </nav>
      <div class="home-previews">
        <section aria-labelledby="home-cases">
          <h2 id="home-cases"><a href="#/cases">真实案件</a></h2>
          <a class="feature-card" href="#/cases/${entry.id}">
            <span class="work-meta">${caseStatus[entry.status]}</span>
            <h3>${entry.title}</h3>
            <p>${entry.summary}</p>
          </a>
        </section>
        <section aria-labelledby="home-soups">
          <h2 id="home-soups"><a href="#/soups">海龟汤</a></h2>
          <a class="feature-card" href="#/soups" data-home-soup>
            <h3>浏览精选题目</h3>
          </a>
        </section>
      </div>
    </div>`;
}

async function connectHomeSoup(card) {
  if (!onlineCommunity) return;
  try {
    const { featured: [puzzle] } = await communityRequest("/api/soups");
    if (!puzzle || !card.isConnected) return;
    card.href = `#/soups/${puzzle.id}`;
    card.innerHTML = `<span class="work-meta">${soupLevels[puzzle.difficulty]} · 约 ${puzzle.minutes} 分钟</span>
      <h3>${escapeHtml(puzzle.title)}</h3><p>${escapeHtml(puzzle.premise.split("。", 1)[0])}。</p>`;
  } catch {
    // Keep the link to the collection available if the preview cannot load.
  }
}
