const main = document.querySelector("#main-content");
const navigationLinks = document.querySelectorAll("[data-section]");
const genreIndex = new Map(genres.map((genre) => [genre.id, genre]));
const workIndex = new Map(works.map((work) => [work.id, work]));
const filters = { query: "", type: "", genre: "" };

function tags(items) {
  return '<ul class="tags" aria-label="题材标签">' +
    items.map((item) => `<li>${item}</li>`).join("") + '</ul>';
}

function workMeta(work) {
  return [work.type, work.creator, work.year].filter(Boolean).join(" · ");
}

function workCard(work) {
  const genre = genreIndex.get(work.genre);
  return `
    <li>
      <a class="work-card" href="#/works/${work.id}">
        <div class="work-meta">${workMeta(work)}</div>
        <h3>${work.title}</h3>
        <p>${work.description}</p>
        <div class="work-genre">${genre.name} · ${work.tags[0]}</div>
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

function homePage() {
  return `
    <section class="hero">
      <div class="shell hero-inner">
        <div class="hero-copy">
          <p class="eyebrow">悬疑与推理指南</p>
          <h1>谜底揭晓之前</h1>
          <p class="hero-intro">了解推理流派，寻找下一本书、下一部电影或剧集。</p>
          <div class="actions">
            <a class="button button-primary" href="#/works">浏览作品</a>
            <a class="text-link hero-link" href="#/genres">了解流派</a>
          </div>
        </div>
        <img class="hero-art" src="assets/reading-room.png" alt="" fetchpriority="high">
      </div>
    </section>
    <section class="shell block" aria-labelledby="home-genres">
      <div class="section-heading">
        <h2 id="home-genres">从流派入门</h2>
        <a class="text-link" href="#/genres">流派指南</a>
      </div>
      ${genreList()}
    </section>
    <section class="shell block featured" aria-labelledby="home-works">
      <div class="section-heading">
        <h2 id="home-works">入门作品</h2>
        <a class="text-link" href="#/works">查看作品库</a>
      </div>
      ${workList([workIndex.get("and-then-there-were-none"), workIndex.get("witness-for-the-prosecution"), workIndex.get("the-bad-kids")])}
    </section>`;
}

function genreOverview() {
  return `
    <section class="shell page">
      <h1>流派指南</h1>
      <p class="page-intro">有些故事邀请你比对线索，有些故事让你追问动机。从你最想弄清的问题开始。</p>
      ${genreList()}
    </section>`;
}

function genrePage(genre) {
  const similar = genreIndex.get(genre.related);
  const examples = works.filter((work) => work.genre === genre.id);
  return `
    <article class="shell page">
      <a class="back-link" href="#/genres">流派指南</a>
      <h1>${genre.name}</h1>
      <p class="page-intro">${genre.question}</p>
      <p class="reading-width">${genre.intro}</p>
      ${tags(genre.tags)}
      <section class="detail-section reading-width">
        <h2>阅读时可以留意什么</h2>
        <dl class="feature-list">
          ${genre.features.map(([label, description]) => `<div><dt>${label}</dt><dd>${description}</dd></div>`).join("")}
        </dl>
        <p>${genre.comparison} <a class="text-link" href="#/genres/${similar.id}">了解${similar.name}</a></p>
      </section>
      <section class="detail-section">
        <h2>代表作品</h2>
        ${workList(examples)}
      </section>
    </article>`;
}

function worksPage() {
  return `
    <section class="shell page">
      <h1>作品库</h1>
      <p class="page-intro">按流派和媒介浏览书籍、电影与剧集。</p>
      <form class="filter-form" role="search">
        <label class="search-field">关键词
          <input name="query" type="search" placeholder="搜作品名、作者或导演">
        </label>
        <label>媒介
          <select name="type">
            <option value="">全部媒介</option>
            <option>书籍</option>
            <option>电影</option>
            <option>剧集</option>
          </select>
        </label>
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

function connectFilters() {
  const form = main.querySelector("form");
  const count = main.querySelector("#result-count");
  const results = main.querySelector("#work-results");
  const fields = Object.keys(filters);
  for (const field of fields) {
    form.elements.namedItem(field).value = filters[field];
  }

  function update() {
    for (const field of fields) {
      filters[field] = form.elements.namedItem(field).value;
    }
    const query = filters.query.trim().toLowerCase();
    const matching = works.filter((work) =>
      (!filters.type || work.type === filters.type) &&
      (!filters.genre || work.genre === filters.genre) &&
      [work.title, work.originalTitle, work.creator].some((value) => value?.toLowerCase().includes(query))
    );
    count.textContent = `找到 ${matching.length} 部作品`;
    results.innerHTML = matching.length
      ? workList(matching)
      : '<p class="empty-state">可以换个关键词，或清除筛选后再试。</p>';
  }

  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("input", update);
  form.querySelector(".clear-button").addEventListener("click", () => {
    form.reset();
    update();
  });
  update();
}

function workPage(work) {
  const genre = genreIndex.get(work.genre);
  const related = workIndex.get(work.related);
  return `
    <article class="shell page work-detail">
      <a class="back-link" href="#/works">作品库</a>
      <p class="work-meta">${workMeta(work)}</p>
      <h1>${work.title}</h1>
      ${work.originalTitle ? `<p class="original-title" lang="en">${work.originalTitle}</p>` : ""}
      ${tags(work.tags)}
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
      <p class="source-line">资料来源 <a class="text-link" href="${work.source.url}">${work.source.label}</a></p>
    </article>`;
}

function render(focusMain = false) {
  const path = location.hash.startsWith("#/") ? location.hash.slice(2) : "";
  const [section, id, extra] = path.split("/");
  const genre = genreIndex.get(id);
  const work = workIndex.get(id);
  let page = { title: "找不到页面", html: '<section class="shell page"><h1>找不到页面</h1><p><a class="text-link" href="#/">返回首页</a></p></section>' };
  if (!path) {
    page = { title: "", html: homePage() };
  } else if (section === "genres" && !extra) {
    if (!id) page = { title: "流派指南", html: genreOverview() };
    if (genre) page = { title: genre.name, html: genrePage(genre) };
  } else if (section === "works" && !extra) {
    if (!id) page = { title: "作品库", html: worksPage() };
    if (work) page = { title: work.title, html: workPage(work) };
  }

  main.innerHTML = page.html;
  document.title = page.title ? `${page.title} | 悬疑索引` : "悬疑索引";
  for (const link of navigationLinks) {
    const active = link.dataset.section === (section || "home");
    if (active) link.setAttribute("aria-current", id ? "location" : "page");
    else link.removeAttribute("aria-current");
  }
  if (main.querySelector(".filter-form")) connectFilters();
  if (focusMain) {
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

document.querySelector(".skip-link").addEventListener("click", (event) => {
  event.preventDefault();
  main.focus();
});
window.addEventListener("hashchange", () => render(true));
render();
