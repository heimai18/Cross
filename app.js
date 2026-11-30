const main = document.querySelector("#main-content");
const readingPane = main.parentElement;
const archiveLayout = readingPane.parentElement;
const navigationLinks = document.querySelectorAll("[data-section]");
const genreIndex = new Map(genres.map((genre) => [genre.id, genre]));
const workIndex = new Map(works.map((work) => [work.id, work]));
const workTopics = [...new Set(works.flatMap((work) => work.tags))].sort((a, b) => a.localeCompare(b, "zh-CN"));
const workCountries = new Map([...new Set(works.map(({ country }) => country).filter(Boolean))]
  .map((code) => [code, regionNames.of(code)]).sort((a, b) => a[1].localeCompare(b[1], "zh-CN")));
const catalogFields = { query: "q", type: "type", country: "country", genre: "genre", tag: "tag" };
const catalogMedia = { "": "全部", "书籍": "小说", "电影": "电影", "剧集": "剧集" };
const catalogPageSize = 12;
const narrowCatalog = matchMedia("(max-width: 52rem)");
narrowCatalog.addEventListener("change", ({ matches }) => {
  const advanced = main.querySelector(".catalog-advanced");
  if (advanced) advanced.open = !matches;
});
const directory = document.querySelector("#archive-directory");
const directoryButton = document.querySelector(".directory-toggle");
directory.innerHTML = archiveDirectory();
const artworkDirectoryLinks = directory.querySelectorAll('[aria-labelledby="directory-artworks"] a');
const allCasesDirectoryLink = directory.querySelector("#directory-cases a");
const caseDirectoryLinks = directory.querySelectorAll("[data-case-filter]");
const masthead = document.querySelector(".masthead");
const homeBrand = masthead.querySelector(".brand-lockup");
const searchForm = document.querySelector("#site-search");
const siteQuery = searchForm.elements.query;
const searchToggle = masthead.querySelector(".search-toggle");
let disconnectCrosshair;

function measureMasthead() {
  document.documentElement.style.setProperty("--masthead-height", `${masthead.offsetHeight}px`);
}
measureMasthead();
if (typeof ResizeObserver === "function") new ResizeObserver(measureMasthead).observe(masthead);
else window.addEventListener("resize", measureMasthead);

function setSearchOpen(open) {
  searchToggle.setAttribute("aria-expanded", String(open));
  searchToggle.setAttribute("aria-label", open ? "收起搜索" : "展开搜索");
}
searchToggle.addEventListener("click", () => {
  const open = searchToggle.getAttribute("aria-expanded") === "false";
  setSearchOpen(open);
  if (open) {
    directoryButton.setAttribute("aria-expanded", "false");
    siteQuery.focus();
  }
});
searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  setSearchOpen(false);
  const query = siteQuery.value.trim();
  const destination = "#/works" + (query ? "?" + new URLSearchParams({ q: query }) : "");
  if (location.hash === destination) render(true);
  else location.hash = destination;
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || searchToggle.getAttribute("aria-expanded") !== "true") return;
  setSearchOpen(false);
  if (searchToggle.getClientRects().length) searchToggle.focus();
});
document.addEventListener("pointerdown", (event) => {
  if (searchToggle.getAttribute("aria-expanded") === "true" &&
    !searchForm.contains(event.target) && !searchToggle.contains(event.target)) setSearchOpen(false);
});

for (const link of [homeBrand, masthead.querySelector('[data-section="home"]')]) {
  link.addEventListener("click", (event) => {
    if ((location.hash && location.hash !== link.hash) || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    render(true);
  });
}
directoryButton.addEventListener("click", () => {
  const expanded = directoryButton.getAttribute("aria-expanded") === "true";
  directoryButton.setAttribute("aria-expanded", String(!expanded));
  if (!expanded) setSearchOpen(false);
});
directory.parentElement.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || directoryButton.getAttribute("aria-expanded") !== "true") return;
  directoryButton.setAttribute("aria-expanded", "false");
  directoryButton.focus();
});
directory.addEventListener("click", (event) => {
  if (event.target.closest("a")?.hash !== location.hash || directoryButton.getAttribute("aria-expanded") !== "true") return;
  directoryButton.setAttribute("aria-expanded", "false");
  directoryButton.focus();
});

function markDirectoryLink(link, current) {
  if (current) link.setAttribute("aria-current", current);
  else link.removeAttribute("aria-current");
}

function updateArtworkDirectory(path, directoryPath, activeFilters) {
  const highlighted = new Set([directoryPath]);
  if (activeFilters?.genre) highlighted.add("genres/" + activeFilters.genre);
  if (path === "works" && activeFilters?.type) {
    const shelf = Object.keys(shelves).find((key) => shelves[key].type === activeFilters.type);
    if (shelf) highlighted.add("shelf/" + shelf);
  }
  for (const link of artworkDirectoryLinks) {
    const target = link.hash.slice(2);
    markDirectoryLink(link, highlighted.has(target) ? (target === path ? "page" : "location") : null);
  }
}

function updateCaseDirectory(filters) {
  const isUnfiltered = filters && !filters.status && !filters.country && !filters.q;
  markDirectoryLink(allCasesDirectoryLink, isUnfiltered ? "page" : null);
  for (const link of caseDirectoryLinks) {
    const { caseFilter, filterValue } = link.dataset;
    link.href = caseListHref({ ...filters, [caseFilter]: filterValue });
    markDirectoryLink(link, filters?.[caseFilter] === filterValue ? "location" : null);
  }
}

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

// 委托到正文，让筛选或导航后出现的新卡片也能使用柔光。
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

function workTags(work, limit = work.tags.length) {
  const genre = genreIndex.get(work.genre);
  return `<ul class="tags work-tags" aria-label="作品标签">
    <li><a href="#/works?genre=${genre.id}">${genre.name}</a></li>
    ${work.tags.slice(0, limit).map((tag) => `<li><a href="#/works?tag=${encodeURIComponent(tag)}">${tag}</a></li>`).join("")}
  </ul>`;
}

function mediaOptions() {
  return `<option value="">全部媒介</option>
    ${Object.values(shelves).map(({ type }) => `<option>${type}</option>`).join("")}`;
}

function genreOptions() {
  return `<option value="">全部流派</option>
    ${genres.map(({ id, name }) => `<option value="${id}">${name}</option>`).join("")}`;
}

function workMatchesQuery(work, query) {
  const isbn = query.replace(/[\s-]/g, "");
  if (isbn && work.isbn?.replace(/-/g, "").toLowerCase().includes(isbn)) return true;
  return [work.title, work.originalTitle, work.creator, work.credit, work.series, work.publisher,
    ...(work.cast ?? []), genreIndex.get(work.genre).name, ...work.tags]
    .some((value) => value?.toLowerCase().includes(query));
}

function artwork(work, decorative = false) {
  const label = decorative ? "" : work.title + (work.type === "书籍" ? "封面" : "海报");
  return `<span class="work-art" data-art-type="${work.type}" data-art-genre="${work.genre}">
    ${work.art ? `<img loading="lazy" src="assets/covers/${work.id}.webp" alt="${label}" width="320" height="460">`
      : `<span class="original-jacket" ${decorative ? 'aria-hidden="true"' : `role="img" aria-label="${work.title}的档案馆配图"`}>
        <strong>${work.title}</strong><small>${work.creator}</small></span>`}
  </span>`;
}

function doubanScore(work) {
  const rating = work.douban;
  let text = "豆瓣评分待核对";
  if (!rating) return `<span class="douban-score">${text}</span>`;
  if (rating.score === null) text = "豆瓣暂无评分";
  if (Number.isFinite(rating.score)) text = `豆瓣 ${rating.score.toFixed(1)} / 10`;
  if (rating.scope) text += `（${rating.scope}）`;
  return `<a class="douban-score" href="${rating.url}" title="核对日期 ${rating.checkedOn}">${text}</a>`;
}

function workCard(work) {
  return `
    <li class="work-card" data-reading-light>
        ${artwork(work, true)}
        <div class="work-card-copy">
          <p class="work-meta">${workMeta(work)}</p>
          <h3><a class="card-link" href="${workDetailHref(work.id)}">${work.title}</a></h3>
          <p class="work-preview">${work.description}</p>
          ${workTags(work, 2)}
        </div>
    </li>`;
}

function workList(items) {
  return `<ul class="work-grid">${items.map(workCard).join("")}</ul>`;
}

function catalogWorkCard(work, back) {
  const href = workDetailHref(work.id, back);
  const original = work.originalTitle !== work.title ? work.originalTitle : "";
  const meta = [work.creator, work.year, work.season].filter(Boolean).join(" · ");
  return `
    <li class="work-card catalog-card">
      <a class="catalog-cover" href="${href}" aria-label="${work.type}《${work.title}》封面，查看详情">
        ${artwork(work, true)}
        <span class="catalog-bookmark" aria-hidden="true">${work.type}</span>
      </a>
      <div class="work-card-copy">
        <h3><a class="catalog-title" href="${href}">${work.title}</a></h3>
        ${original ? `<p class="work-meta catalog-original">${original}</p>` : ""}
        <p class="work-meta">${meta}</p>
        ${workTags(work, 2)}
        <p class="catalog-rating">${doubanScore(work)}</p>
      </div>
    </li>`;
}

function archiveRoomLinks(active) {
  return `<nav class="archive-room-links" aria-label="档案室分类">
    <a href="#/works"${active === "works" ? ' aria-current="location"' : ""}>${worksLabel}</a>
    <a href="#/cases"${active === "cases" ? ' aria-current="location"' : ""}>真实案件</a>
  </nav>`;
}

function genreList() {
  return `<ul class="genre-grid">${genres.map((genre) => `
    <li>
      <a class="genre-card" href="#/genres/${genre.id}" data-reading-light>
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
    <article class="chapter genre-detail">
      <a class="back-link" href="#/genres">流派指南</a>
      <h1>${genre.name}</h1>
      <div class="genre-detail-columns">
        <section class="genre-examples" aria-labelledby="genre-examples-title">
          <h2 id="genre-examples-title">代表作品</h2>
          <ul class="compact-grid">
            ${examples.slice(0, 3).map((work) => `<li>${compactWorkLink(work, { metadata: work.type })}</li>`).join("")}
          </ul>
          ${examples.length > 3 ? `<a class="text-link" href="#/works?genre=${genre.id}">查看该流派全部作品</a>` : ""}
        </section>
        <div class="genre-description reading-width">
          <section aria-labelledby="genre-description-title">
            <h2 id="genre-description-title">流派介绍</h2>
            <p class="page-intro">${genre.question}</p>
            <p>${genre.intro}</p>
            ${tags(genre.tags)}
          </section>
          ${genre.features ? `<section class="detail-section">
            <h2>阅读时可以留意什么</h2>
            <dl class="feature-list">
              ${genre.features.map(([label, description]) => `<div><dt>${label}</dt><dd>${description}</dd></div>`).join("")}
            </dl>
            <p>${genre.comparison} <a class="text-link" href="#/genres/${similar.id}">了解${similar.name}</a></p>
          </section>` : ""}
        </div>
      </div>
    </article>`;
}

function worksPage(title = worksLabel, shelfType = "") {
  return `
    <section class="chapter catalog-page">
      <h1>${title}</h1>
      ${archiveRoomLinks("works")}
      <form class="filter-form catalog-filters" role="search" aria-label="筛选作品">
        <label class="search-field">关键词
          <input name="query" type="search" placeholder="搜作品名、创作者、主演或系列" maxlength="120">
        </label>
        ${shelfType ? "" : `<fieldset class="catalog-media"><legend class="visually-hidden">媒介</legend>
          ${Object.entries(catalogMedia).map(([type, label]) => `<label><input class="visually-hidden" type="radio" name="type" value="${type}" ${type ? "" : "checked"}><span>${label}</span></label>`).join("")}
        </fieldset>`}
        <details class="catalog-advanced" ${narrowCatalog.matches ? "" : "open"}>
          <summary>筛选</summary>
          <div class="catalog-fields">
            <label>国家或地区<select name="country"><option value="">全部国家或地区</option>
              ${[...workCountries].map(([code, label]) => `<option value="${code}">${label}</option>`).join("")}
            </select></label>
            <label>流派<select name="genre">${genreOptions()}</select></label>
            <label>题材<select name="tag"><option value="">全部题材</option>
              ${workTopics.map((tag) => `<option>${tag}</option>`).join("")}
            </select></label>
          </div>
        </details>
      </form>
      <div class="catalog-result-bar">
        <p id="result-count" class="result-count" role="status" tabindex="-1"></p>
        <button class="button catalog-recent" type="button" aria-pressed="false">最新收录</button>
      </div>
      <div class="catalog-active" aria-label="已选条件" hidden></div>
      <div id="work-results"></div>
      <nav class="catalog-pagination" aria-label="作品分页" hidden></nav>
    </section>`;
}

function workCatalogHref(path, filters, recent, page) {
  const params = new URLSearchParams();
  for (const [field, key] of Object.entries(catalogFields)) {
    if (filters[field] && (field !== "type" || path === "works")) params.set(key, filters[field]);
  }
  if (recent) params.set("sort", "recent");
  if (page > 1) params.set("page", String(page));
  return "#/" + path + (params.size ? "?" + params : "");
}

function catalogPagination(current, total, href) {
  const link = (number, text, label) => `<a class="button" href="${href(number)}" data-catalog-page="${number}" aria-label="${label}">${text}</a>`;
  const disabled = (text) => `<span class="button" aria-disabled="true">${text}</span>`;
  const pages = Array.from({ length: total }, (_, index) => {
    const number = index + 1;
    return number === current
      ? `<span class="button" aria-current="page" aria-label="第 ${number} 页">${number}</span>`
      : link(number, number, `第 ${number} 页`);
  });
  const previous = current > 1 ? link(current - 1, "上一页", "上一页") : disabled("上一页");
  const next = current < total ? link(current + 1, "下一页", "下一页") : disabled("下一页");
  return [previous, ...pages, next].join("");
}

function workDetailHref(id, back, view) {
  const params = new URLSearchParams();
  if (back) params.set("from", back);
  if (view) params.set("view", view);
  return "#/works/" + id + (params.size ? "?" + params : "");
}

function workCatalogReturn(value) {
  if (!value) return "";
  const [hash, query] = value.split("?", 2);
  if (hash !== "#/works" && !Object.keys(shelves).some((id) => hash === `#/shelf/${id}`)) return "";
  const params = new URLSearchParams(query);
  return hash + (params.size ? "?" + params : "");
}

function connectFilters(path, params, shelfType) {
  const page = main.querySelector(".catalog-page");
  const form = main.querySelector(".catalog-filters");
  const count = main.querySelector("#result-count");
  const results = main.querySelector("#work-results");
  const active = page.querySelector(".catalog-active");
  const recentButton = page.querySelector(".catalog-recent");
  const pagination = page.querySelector(".catalog-pagination");
  const type = params.get("type");
  const country = params.get("country");
  const genre = params.get("genre");
  const tag = params.get("tag");
  const filters = {
    query: (params.get("q") || "").slice(0, 120),
    type: shelfType || (Object.hasOwn(catalogMedia, type) ? type : ""),
    country: workCountries.has(country) ? country : "",
    genre: genreIndex.has(genre) ? genre : "",
    tag: workTopics.includes(tag) ? tag : "",
  };
  const fields = Object.keys(catalogFields).filter((field) => form.elements.namedItem(field));
  let recent = params.get("sort") === "recent";
  const requestedPage = params.get("page");
  let currentPage = /^\d+$/.test(requestedPage) ? Math.max(1, Number(requestedPage)) : 1;
  for (const field of fields) {
    form.elements.namedItem(field).value = filters[field];
  }

  function update(historyMode = "replace") {
    for (const field of fields) {
      filters[field] = form.elements.namedItem(field).value;
    }
    const query = filters.query.trim().toLowerCase();
    const matching = works.filter((work) =>
      (!filters.type || work.type === filters.type) &&
      (!filters.country || work.country === filters.country) &&
      (!filters.genre || work.genre === filters.genre) &&
      (!filters.tag || work.tags.includes(filters.tag)) && workMatchesQuery(work, query)
    );
    if (recent) matching.sort((a, b) => (b.addedAt || "").localeCompare(a.addedAt || ""));
    const totalPages = Math.max(1, Math.ceil(matching.length / catalogPageSize));
    currentPage = Math.min(currentPage, totalPages);
    const first = (currentPage - 1) * catalogPageSize;
    const address = { ...filters, query: filters.query.trim() };
    const pageHref = (number) => workCatalogHref(path, address, recent, number);
    const returnTo = pageHref(currentPage);
    const labels = {
      query: filters.query.trim(), type: filters.type ? catalogMedia[filters.type] : "",
      country: workCountries.get(filters.country), genre: genreIndex.get(filters.genre)?.name, tag: filters.tag,
    };
    const selected = fields.filter((field) => labels[field]);
    active.hidden = !selected.length;
    active.innerHTML = selected.map((field) => `<button class="button catalog-chip" type="button" data-clear-work-filter="${field}"
      aria-label="移除${escapeHtml(labels[field])}">${escapeHtml(labels[field])}<span aria-hidden="true">×</span></button>`).join("")
      + (selected.length ? '<button class="button catalog-clear" type="button" data-clear-work-filter="all">清空筛选</button>' : "");
    recentButton.hidden = selected.length > 0 && !recent;
    recentButton.setAttribute("aria-pressed", String(recent));
    count.textContent = `找到 ${matching.length} 部作品`;
    entryObserver?.disconnect();
    results.innerHTML = matching.length
      ? `<ul class="work-grid">${matching.slice(first, first + catalogPageSize).map((work) => catalogWorkCard(work, returnTo)).join("")}</ul>`
      : '<div class="empty-state"><p>没有符合条件的作品。</p><button class="button catalog-clear" type="button" data-clear-work-filter="all">清空筛选</button></div>';
    pagination.hidden = totalPages <= 1;
    pagination.innerHTML = totalPages > 1 ? catalogPagination(currentPage, totalPages, pageHref) : "";
    updateArtworkDirectory(path, path, filters);
    siteQuery.value = filters.query;
    if (historyMode === "push") history.pushState(null, "", returnTo);
    else if (historyMode === "replace" || (requestedPage !== null && requestedPage !== String(currentPage))) {
      history.replaceState(null, "", returnTo);
    }
  }

  function applyFilters() {
    currentPage = 1;
    update();
  }

  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("input", applyFilters);
  recentButton.addEventListener("click", () => { recent = !recent; applyFilters(); });
  pagination.addEventListener("click", (event) => {
    const link = event.target.closest("[data-catalog-page]");
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    currentPage = Number(link.dataset.catalogPage);
    update("push");
    count.focus({ preventScroll: true });
    count.scrollIntoView({ block: "start" });
  });
  page.addEventListener("click", (event) => {
    const field = event.target.closest("[data-clear-work-filter]")?.dataset.clearWorkFilter;
    if (!field) return;
    if (field === "all") form.reset();
    else form.elements.namedItem(field).value = "";
    applyFilters();
    form.elements.query.focus();
  });
  update("initial");
}

function workPage(work, back) {
  const genre = genreIndex.get(work.genre);
  const related = workIndex.get(work.related);
  return `
    <article class="chapter work-detail">
      <a class="back-link" href="${back || "#/works"}">${worksLabel}</a>
      <div class="work-heading">
        ${artwork(work)}
        <div class="work-heading-copy">
          <h1>${work.title}</h1>
          ${work.originalTitle ? `<p class="original-title">${work.originalTitle}</p>` : ""}
          <dl class="work-facts">
            <div><dt>媒介</dt><dd>${work.type}</dd></div>
            <div><dt>${work.credit || (work.type === "书籍" ? "作者" : "导演")}</dt><dd>${work.creator}</dd></div>
            ${work.year ? `<div><dt>年份</dt><dd>${work.year}</dd></div>` : ""}
            ${work.country ? `<div><dt>国家或地区</dt><dd>${workCountries.get(work.country)}</dd></div>` : ""}
            ${work.series ? `<div><dt>系列</dt><dd>${work.series}</dd></div>` : ""}
            ${work.season ? `<div><dt>收录范围</dt><dd>${work.season}</dd></div>` : ""}
            ${work.cast?.length ? `<div><dt>主演</dt><dd>${work.cast.join("、")}</dd></div>` : ""}
            ${work.publisher ? `<div><dt>出版社</dt><dd>${work.publisher}</dd></div>` : ""}
            ${work.isbn ? `<div><dt>ISBN</dt><dd>${work.isbn}</dd></div>` : ""}
          </dl>
          <div class="work-overview">
            <div><strong>Cross 站内评分</strong><p data-work-score role="status">正在读取评分…</p></div>
            <div><strong>豆瓣评分</strong><p>${doubanScore(work)}</p></div>
            <a class="button button-primary" data-discussion-link href="${workDetailHref(work.id, back, "discussion")}">查看讨论</a>
          </div>
          <div class="work-marks" data-work-marks="${work.id}"></div>
        </div>
      </div>
      <section class="detail-section work-tag-section">
        <h2>作品标签</h2>
        ${workTags(work)}
      </section>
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

function render(focusMain = false) {
  const route = location.hash.startsWith("#/") ? location.hash.slice(2) : "";
  const [path, query = ""] = route.split("?", 2);
  const params = new URLSearchParams(query);
  const [section, id, extra] = path.split("/");
  const home = !path;
  const archiveRoom = ["works", "shelf", "genres", "cases"].includes(section);
  const navSection = home ? "home" : archiveRoom ? "catalog" : section;
  const genre = genreIndex.get(id);
  const work = workIndex.get(id);
  const caseEntry = section === "cases" ? caseIndex.get(id) : undefined;
  let directoryPath = path;
  let page = { title: "找不到页面", html: '<section class="chapter"><h1>找不到页面</h1><p><a class="text-link" href="#/">返回首页</a></p></section>' };
  if (home) {
    page = { title: "", html: archiveHome() };
  } else if (section === "genres" && !extra) {
    if (!id) {
      page = { title: "七大主流悬疑推理流派", html: genreOverview() };
    }
    if (genre) {
      page = { title: genre.name, html: genrePage(genre) };
    }
  } else if (section === "shelf" && Object.hasOwn(shelves, id) && !extra) {
    const shelf = shelves[id];
    page = { title: shelf.title, html: worksPage(shelf.title, shelf.type) };
  } else if (section === "works" && !extra) {
    if (!id) {
      page = { title: worksLabel, html: worksPage() };
    }
    if (work) {
      page = { title: work.title, html: workPage(work, workCatalogReturn(params.get("from"))) };
      const shelfId = Object.keys(shelves).find((key) => shelves[key].type === work.type);
      directoryPath = shelfId ? "shelf/" + shelfId : "works";
    }
  } else if (path === "whispers") {
    page = { title: "密语区", html: whispersPage() };
  } else if (path === "rankings") {
    page = { title: "榜单区", html: rankingsPage() };
  } else if (path === "guestbook") {
    page = { title: "留言区", html: guestbookPage() };
  } else if (path === "cases") {
    page = { title: "真实案件", html: casesPage() };
  } else if (caseEntry && !extra) {
    page = { title: caseEntry.title, html: casePage(caseEntry) };
  } else if (section === "soups" && (!id || /^[a-z0-9-]+$/.test(id)) && (!extra || (extra === "edit" && id !== "new" && path === `soups/${id}/edit`))) {
    const editor = id === "new" || extra === "edit";
    page = { title: editor ? "创作海龟汤" : "海龟汤", html: soupPage(id, editor) };
  } else if (path === "archive" || path === "archive/login" || path === "archive/register") {
    page = { title: "个人档案", html: readerPage() };
  }

  entryObserver?.disconnect();
  disconnectCrosshair?.();
  archiveLayout.classList.toggle("archive-layout--home", home);
  directory.parentElement.hidden = home;
  main.innerHTML = page.html;
  if (focusMain) setSearchOpen(false);
  const intro = main.querySelector(".archive-intro");
  disconnectCrosshair = intro ? connectArchiveCrosshair(intro) : undefined;
  if (home) void connectHomeSoup(main.querySelector("[data-home-soup]"));
  document.title = page.title ? `${page.title} | ${archiveName}` : archiveName;
  for (const link of navigationLinks) {
    const active = link.dataset.section === navSection;
    if (active) link.setAttribute("aria-current", link.hash.slice(2) === path ? "page" : "location");
    else link.removeAttribute("aria-current");
  }
  updateArtworkDirectory(path, directoryPath);
  const activeCaseFilters = path === "cases" ? caseFilterState(params) : null;
  updateCaseDirectory(activeCaseFilters);
  if (main.querySelector(".catalog-filters")) connectFilters(path, params, section === "shelf" ? shelves[id].type : "");
  const discussion = main.querySelector(".discussion");
  if (discussion) {
    void connectDiscussion(discussion, caseEntry || work, Boolean(caseEntry));
    if (!caseEntry) void connectWorkMarks(main.querySelector("[data-work-marks]"), work);
  }
  if (activeCaseFilters) connectCaseCatalog(main.querySelector(".cases-page"), activeCaseFilters, updateCaseDirectory);
  if (path === "whispers") void connectWhispers(main.querySelector(".whispers-page"));
  if (path === "rankings") void connectRankingPage(main.querySelector(".rankings-page"));
  if (path === "guestbook") void connectGuestbook(main.querySelector(".guestbook-page"));
  const reader = main.querySelector(".reader-page");
  if (reader) void connectReaderPage(reader, id, params);
  const soup = main.querySelector(".soup-page");
  if (soup) void connectSoupPage(soup, id, extra);
  if (entryObserver && !reduceReadingMotion.matches) {
    for (const item of main.querySelectorAll(".work-grid > li, .genre-grid > li")) entryObserver.observe(item);
  }
  const timeline = caseEntry?.timeline.find((row) => row.id === params.get("line"));
  if (timeline && discussion) {
    directoryButton.setAttribute("aria-expanded", "false");
    requestAnimationFrame(() => focusCaseTimeline(timeline.id));
  } else if (discussion && params.get("view") === "discussion") {
    directoryButton.setAttribute("aria-expanded", "false");
    requestAnimationFrame(() => {
      const comments = discussion.querySelector(".comments");
      if (!comments.isConnected) return;
      comments.scrollIntoView();
      comments.focus({ preventScroll: true });
    });
  } else if (focusMain) {
    directoryButton.setAttribute("aria-expanded", "false");
    main.focus({ preventScroll: true });
    readingPane.scrollTop = 0;
    window.scrollTo(0, 0);
  }
}

main.addEventListener("click", (event) => {
  const link = event.target.closest("[data-discussion-link], [data-timeline-link]");
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (link.hash !== location.hash) history.pushState(null, "", link.hash);
  if (link.dataset.timelineLink) {
    focusCaseTimeline(link.dataset.timelineLink);
    return;
  }
  const comments = main.querySelector(".comments");
  comments.scrollIntoView();
  comments.focus({ preventScroll: true });
});

document.querySelector(".skip-link").addEventListener("click", (event) => {
  event.preventDefault();
  main.focus();
});
window.addEventListener("hashchange", () => render(true));
connectMastheadAccount();
render();
