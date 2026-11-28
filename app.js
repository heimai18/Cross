const main = document.querySelector("#main-content");
const navigationLinks = document.querySelectorAll("[data-section]");
const genreIndex = new Map(genres.map((genre) => [genre.id, genre]));
const workIndex = new Map(works.map((work) => [work.id, work]));
const filters = { query: "", type: "", genre: "" };
let headingOrigin;

const reduceReadingMotion = matchMedia("(prefers-reduced-motion: reduce)");
const entryObserver = typeof IntersectionObserver === "function" ? new IntersectionObserver((entries, observer) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const item = entry.target;
    observer.unobserve(item);
    if (reduceReadingMotion.matches || !item.animate) continue;
    item.animate([
      { opacity: .48, transform: "translateY(8px)" },
      { opacity: 1, transform: "translateY(0)" },
    ], { duration: 260, easing: "cubic-bezier(.22,.8,.24,1)" });
  }
}, { threshold: .16 }) : null;

// 在书页上移动柔光。委托到正文，筛选或切换章节后新链接也能使用。
main.addEventListener("pointermove", (event) => {
  if (event.pointerType === "touch" || reduceReadingMotion.matches) return;
  const target = event.target.closest("[data-reading-light]");
  if (!target) return;
  const rect = target.getBoundingClientRect();
  target.style.setProperty("--light-x", `${event.clientX - rect.left}px`);
  target.style.setProperty("--light-y", `${event.clientY - rect.top}px`);
}, { passive: true });

function tags(items) {
  return '<ul class="tags" aria-label="题材标签">' +
    items.map((item) => `<li>${item}</li>`).join("") + '</ul>';
}

function workMeta(work) {
  return [work.type, work.creator, work.year].filter(Boolean).join(" · ");
}

function artwork(work, decorative = false) {
  const label = decorative ? "" : work.title + (work.type === "书籍" ? "封面" : "海报");
  return `<span class="work-art" data-art-type="${work.type}" data-art-genre="${work.genre}">
    ${work.art ? `<img loading="lazy" src="assets/covers/${work.id}.webp" alt="${label}" width="320" height="460">`
      : `<span class="original-jacket" role="img" aria-label="${work.title}的档案馆配图">
        <strong>${work.title}</strong><small>${work.creator}</small></span>`}
  </span>`;
}

function workCard(work) {
  const genre = genreIndex.get(work.genre);
  return `
    <li>
      <a class="work-card" href="#/works/${work.id}" data-reading-light>
        ${artwork(work)}
        <div class="work-card-copy">
          <p class="work-meta">${workMeta(work)}</p>
          <h3>${work.title}</h3>
          <p>${work.description}</p>
          <div class="work-genre">${genre.name} · ${work.tags[0]}</div>
        </div>
      </a>
    </li>`;
}

function workList(items) {
  return `<ul class="work-grid">${items.map(workCard).join("")}</ul>`;
}

function genreList() {
  return `<ul class="genre-grid">${genres.map((genre) => `
    <li>
      <a class="genre-card genre-${genre.id}" href="#/genres/${genre.id}">
        <h3>${genre.name}</h3>
        <p class="genre-question">${genre.question}</p>
        ${tags(genre.tags)}
      </a>
    </li>`).join("")}</ul>`;
}

function genreOverview() {
  return `
    <section class="chapter">
      <h1>七大主流悬疑推理流派</h1>
      <p class="page-intro">有些故事邀请你比对线索，有些故事让你追问动机。从你最想弄清的问题开始。</p>
      ${genreList()}
    </section>`;
}

function genrePage(genre) {
  const similar = genreIndex.get(genre.related);
  const examples = works.filter((work) => work.genre === genre.id);
  return `
    <article class="chapter">
      <a class="back-link" href="#/genres">流派指南</a>
      <h1>${genre.name}</h1>
      <p class="page-intro">${genre.question}</p>
      <p class="reading-width">${genre.intro}</p>
      ${tags(genre.tags)}
      ${genre.features ? `<section class="detail-section reading-width">
        <h2>阅读时可以留意什么</h2>
        <dl class="feature-list">
          ${genre.features.map(([label, description]) => `<div><dt>${label}</dt><dd>${description}</dd></div>`).join("")}
        </dl>
        <p>${genre.comparison} <a class="text-link" href="#/genres/${similar.id}">了解${similar.name}</a></p>
      </section>` : ""}
      <section class="detail-section">
        <h2>代表作品</h2>
        ${workList(examples)}
      </section>
    </article>`;
}

function worksPage(title = "作品库", shelfType = "") {
  return `
    <section class="chapter">
      <h1>${title}</h1>
      <p class="page-intro">按流派和媒介浏览书籍、电影与剧集。</p>
      <form class="filter-form" role="search" aria-label="筛选作品">
        <label class="search-field">关键词
          <input name="query" type="search" placeholder="搜作品、作者、导演或题材" maxlength="120">
        </label>
        ${shelfType ? "" : `<label>媒介
          <select name="type">
            <option value="">全部媒介</option>
            <option>书籍</option>
            <option>电影</option>
            <option>剧集</option>
          </select>
        </label>`}
        <label>流派
          <select name="genre">
            <option value="">全部流派</option>
            ${genres.map((genre) => `<option value="${genre.id}">${genre.name}</option>`).join("")}
          </select>
        </label>
        <button class="button clear-button" type="button">清除筛选</button>
      </form>
      <p id="result-count" class="result-count" role="status"></p>
      <div id="work-results"></div>
    </section>`;
}

function connectFilters(path) {
  const form = main.querySelector("form");
  const count = main.querySelector("#result-count");
  const results = main.querySelector("#work-results");
  const fields = Object.keys(filters).filter((field) => form.elements.namedItem(field));
  for (const field of fields) {
    form.elements.namedItem(field).value = filters[field];
  }

  function update(writeAddress = true) {
    for (const field of fields) {
      filters[field] = form.elements.namedItem(field).value;
    }
    const query = filters.query.trim().toLowerCase();
    const matching = works.filter((work) =>
      (!filters.type || work.type === filters.type) &&
      (!filters.genre || work.genre === filters.genre) &&
      [work.title, work.originalTitle, work.creator, genreIndex.get(work.genre).name, ...work.tags]
        .some((value) => value?.toLowerCase().includes(query))
    );
    count.textContent = `找到 ${matching.length} 部作品`;
    // 输入时立即刷新结果，避免每次按键都让列表重播入场动画。
    entryObserver?.disconnect();
    results.innerHTML = matching.length
      ? workList(matching)
      : '<p class="empty-state">可以换个关键词，或清除筛选后再试。</p>';
    if (writeAddress) {
      const params = new URLSearchParams();
      for (const field of fields) {
        if (filters[field]) params.set(field === "query" ? "q" : field, filters[field]);
      }
      history.replaceState(null, "", "#/" + path + (params.size ? "?" + params : ""));
    }
  }

  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("input", () => update());
  form.querySelector(".clear-button").addEventListener("click", () => {
    form.reset();
    update();
  });
  update(false);
}

function workPage(work) {
  const genre = genreIndex.get(work.genre);
  const related = workIndex.get(work.related);
  return `
    <article class="chapter work-detail">
      <a class="back-link" href="#/works">作品库</a>
      <div class="work-heading">
        ${artwork(work)}
        <div>
          <p class="work-meta">${workMeta(work)}</p>
          <h1>${work.title}</h1>
          ${work.originalTitle ? `<p class="original-title" lang="en">${work.originalTitle}</p>` : ""}
          ${tags(work.tags)}
        </div>
      </div>
      <section class="detail-section reading-width">
        <h2>无剧透简介</h2>
        <p>${work.description}</p>
      </section>
      <section class="detail-section reading-width">
        <h2>为什么推荐</h2>
        <p>${work.recommendation}</p>
        <p><a class="text-link" href="#/genres/${genre.id}">${genre.name}流派指南</a></p>
      </section>
      ${related ? `
        <section class="detail-section">
          <h2>${related.type === "书籍" ? "原著" : "影视改编"}</h2>
          ${workList([related])}
        </section>` : ""}
      <p class="source-line">资料来源 <a class="text-link" href="${work.source.url}">${work.source.label}</a>
      ${work.art ? ` · <a href="${work.art}" class="text-link">封面或海报出处</a>` : " · 封面为档案馆配图"}</p>
      ${discussionMarkup()}
    </article>`;
}

// 内页保留标题过渡，首页入口直接进入目标页面。
document.addEventListener("click", (event) => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  if (document.body.classList.contains("archive-home") || reduceReadingMotion.matches) return;
  const link = event.target.closest('a[href^="#/"]');
  if (!link || link.hash === "#/" || link.hash === location.hash) return;
  const label = link.querySelector("h3") || link;
  const text = label.textContent.trim();
  const range = document.createRange();
  range.selectNodeContents(label);
  const rect = range.getBoundingClientRect();
  headingOrigin = { hash: link.hash, left: rect.left, top: rect.top, text, fontSize: parseFloat(getComputedStyle(label).fontSize) };
});

function moveChapterTitle(origin, target) {
  if (!origin || !target || !target.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const rect = target.getBoundingClientRect();
  const style = getComputedStyle(target);
  const copy = document.createElement("span");
  copy.className = "turning-title";
  copy.setAttribute("aria-hidden", "true");
  copy.textContent = origin.text || target.textContent;
  Object.assign(copy.style, {
    left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`,
    font: `${style.fontWeight} ${style.fontSize}/${style.lineHeight} ${style.fontFamily}`,
  });
  document.body.append(copy);
  copy.animate([
    { transform: `translate(${origin.left - rect.left}px, ${origin.top - rect.top}px) scale(${origin.fontSize / parseFloat(style.fontSize)})`, opacity: .98 },
    { offset: .78, opacity: .98 },
    { transform: "translate(0, 0) scale(1)", opacity: 0 },
  ], { duration: 460, easing: "cubic-bezier(.22,.8,.24,1)" }).finished.then(() => copy.remove(), () => copy.remove());
  target.animate([{ opacity: 0 }, { offset: .76, opacity: 0 }, { opacity: 1 }], { duration: 460 });
  target.closest(".reading-frame").classList.add("chapter-turn");
}

function render(focusMain = false) {
  const origin = headingOrigin?.hash === location.hash ? headingOrigin : null;
  headingOrigin = null;
  const route = location.hash.startsWith("#/") ? location.hash.slice(2) : "";
  const [path, query = ""] = route.split("?", 2);
  const [section, id, extra] = path.split("/");
  const genre = genreIndex.get(id);
  const work = workIndex.get(id);
  let groups = [];
  let page = { title: "找不到页面", html: '<section class="chapter"><h1>找不到页面</h1><p><a class="text-link" href="#/">返回首页</a></p></section>' };
  if (!path) {
    page = { title: "", html: archiveHome() };
  } else if (section === "genres" && !extra) {
    if (!id) {
      page = { title: "七大主流悬疑推理流派", html: genreOverview() };
      groups = rankingGroups();
    }
    if (genre) {
      page = { title: genre.name, html: genrePage(genre) };
      groups = [{ name: genre.name, items: works.filter((entry) => entry.genre === id) }];
    }
  } else if (section === "shelf" && Object.hasOwn(shelves, id) && !extra) {
    const shelf = shelves[id];
    page = { title: shelf.title, html: worksPage(shelf.title, shelf.type) };
    groups = [{ name: shelf.type, items: works.filter((entry) => entry.type === shelf.type) }];
  } else if (section === "works" && !extra) {
    if (!id) {
      page = { title: "作品库", html: worksPage() };
      groups = Object.values(shelves).map(({ type }) => ({ name: type, items: works.filter((entry) => entry.type === type) }));
    }
    if (work) {
      page = { title: work.title, html: workPage(work) };
      groups = [{ name: work.type, items: works.filter((entry) => entry.type === work.type) }];
    }
  }

  document.body.classList.toggle("archive-home", !path);
  entryObserver?.disconnect();
  main.innerHTML = path ? `<div class="reading-frame shell"><div class="reading-leaf">${page.html}</div>
    ${groups.length ? rankingPanel(groups) : ""}</div>` : page.html;
  document.title = page.title ? `${page.title} | 悬疑档案馆` : "悬疑档案馆";
  for (const link of navigationLinks) {
    const active = link.dataset.section === (section === "shelf" ? "works" : section || "home");
    if (active) link.setAttribute("aria-current", id ? "location" : "page");
    else link.removeAttribute("aria-current");
  }
  if (main.querySelector(".filter-form")) {
    const params = new URLSearchParams(query);
    const type = params.get("type");
    const genre = params.get("genre");
    filters.query = (params.get("q") || "").slice(0, 120);
    filters.type = section === "shelf" ? shelves[id].type
      : Object.values(shelves).some((shelf) => shelf.type === type) ? type : "";
    filters.genre = genreIndex.has(genre) ? genre : "";
    connectFilters(path);
  }
  const panel = main.querySelector(".ranking-panel");
  const refreshRankings = panel ? connectRankings(panel, groups) : null;
  const discussion = main.querySelector(".discussion");
  if (discussion) void connectDiscussion(discussion, work, refreshRankings);
  if (entryObserver && !reduceReadingMotion.matches) {
    for (const item of main.querySelectorAll(".work-grid > li, .genre-grid > li")) entryObserver.observe(item);
  }
  if (focusMain) {
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  if (path) moveChapterTitle(origin, main.querySelector("h1"));
}

main.addEventListener("submit", (event) => {
  if (!event.target.matches(".archive-search")) return;
  event.preventDefault();
  const query = event.target.elements.query.value.trim();
  location.hash = "#/works" + (query ? "?" + new URLSearchParams({ q: query }) : "");
});

document.querySelector(".skip-link").addEventListener("click", (event) => {
  event.preventDefault();
  main.focus();
});
window.addEventListener("hashchange", () => render(true));
render();
