const caseIndex = new Map(caseReports.map((entry) => [entry.id, entry]));
const caseStatus = { open: "悬案", solved: "已破案" };
const regionNames = new Intl.DisplayNames(["zh-CN"], { type: "region" });
const caseCountries = new Map([...new Set(caseReports.map(({ country }) => country).filter((code) => /^[A-Z]{2}$/.test(code)))]
  .map((code) => [code, regionNames.of(code)])
  .sort((a, b) => a[1].localeCompare(b[1], "zh-CN")));

function caseYear(entry) {
  return entry.date.match(/^\d{4}/)?.[0] ?? "";
}

function caseStatusOptions() {
  return '<option value="">全部状态</option>' + Object.entries(caseStatus)
    .map(([id, label]) => `<option value="${id}">${label}</option>`).join("");
}

function caseCountryOptions() {
  return '<option value="">全部国家</option>' + [...caseCountries]
    .map(([code, label]) => `<option value="${code}">${label}</option>`).join("");
}

function caseFilterState(params) {
  const status = params.get("status");
  const country = params.get("country")?.toUpperCase();
  const year = params.get("year");
  return {
    status: Object.hasOwn(caseStatus, status) ? status : "",
    country: caseCountries.has(country) ? country : "",
    year: caseYears.includes(year) ? year : "",
    q: (params.get("q") || "").slice(0, 120),
  };
}

function caseListHref(filters) {
  const params = new URLSearchParams();
  for (const key of ["status", "country", "year", "q"]) {
    if (filters[key]) params.set(key, filters[key]);
  }
  return "#/cases" + (params.size ? "?" + params : "");
}

function caseMatchesQuery(entry, query) {
  return [entry.title, entry.date, entry.place, entry.summary, caseStatus[entry.status], caseCountries.get(entry.country)]
    .some((value) => value?.toLowerCase().includes(query));
}

function caseCard(entry, details = "", href = `#/cases/${entry.id}`) {
  return `<li><a class="feature-card discovery-card" href="${href}">
    <div class="discovery-card-heading">
      <h3>${entry.title}</h3><span class="discovery-badge">${caseStatus[entry.status]}</span>
      <span class="discovery-open" aria-hidden="true">↗</span>
    </div>
    <p class="discovery-summary">${entry.summary}</p>
    <div class="work-meta discovery-meta"><p>${entry.date} · ${entry.place}</p>${details}</div>
  </a></li>`;
}

function casesPage() {
  return `<section class="chapter cases-page">
    ${archiveRoomPanel("cases", `<form class="filter-form archive-room-filters" role="search" aria-label="筛选案件">
      <input name="q" type="search" aria-label="搜索案件" placeholder="搜案名、地点或关键词" maxlength="120">
      <div class="archive-case-fields">
        <label>案件状态<select name="status">${caseStatusOptions()}</select></label>
        <label>国家<select name="country">${caseCountryOptions()}</select></label>
        ${filterToggle("case-filters")}
      </div>
      <div class="catalog-fields" id="case-filters" hidden>
        <label>年份<select name="year">${yearOptions(caseYears)}</select></label>
      </div>
    </form>`)}
    <p class="result-count" role="status"></p><div data-case-results></div>
  </section>`;
}

function connectCaseCatalog(page, initialFilters) {
  const form = page.querySelector("form");
  const count = page.querySelector("[role=status]");
  const output = page.querySelector("[data-case-results]");
  const advanced = connectFilterToggle(form, ["status", "country", "year"]);
  for (const [key, value] of Object.entries(initialFilters)) form.elements.namedItem(key).value = value;
  if (initialFilters.year) advanced.open(true);
  function paint(writeAddress) {
    const { q, status, country, year } = form.elements;
    advanced.update();
    const query = q.value.trim().toLowerCase();
    const matches = caseReports.filter((entry) => (!status.value || entry.status === status.value) &&
      (!country.value || entry.country === country.value) && (!year.value || caseYear(entry) === year.value) &&
      caseMatchesQuery(entry, query));
    count.textContent = `找到 ${matches.length} 个案件`;
    output.innerHTML = matches.length ? `<ul class="feature-grid">${matches.map((entry) => caseCard(entry)).join("")}</ul>`
      : '<p class="empty-state">没有符合条件的案件。</p>';
    if (writeAddress) {
      const filters = { status: status.value, country: country.value, year: year.value, q: q.value };
      history.replaceState(null, "", caseListHref(filters));
    }
  }
  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("input", () => paint(true));
  paint(false);
}

function caseTimeline(entry, rows) {
  return `<ol class="case-timeline">${rows.map(({ id, date, text, source }) => `<li id="timeline-${id}" tabindex="-1">
    <strong>${date}</strong><p>${text}</p>
    <div class="reader-actions"><a class="text-link" href="${entry.sources[source].url}">${entry.sources[source].label}</a>
    <button class="button" type="button" data-cite-timeline="${id}">引用此条</button></div>
  </li>`).join("")}</ol>`;
}

function casePage(entry) {
  return `<article class="chapter case-detail">
    <a class="back-link" href="#/cases">真实案件</a>
    <h1>${entry.title}</h1>
    <p class="work-meta feature-lede">${caseStatus[entry.status]} · ${entry.date} · ${entry.place}</p>
    <a class="button button-primary" data-discussion-link href="#/cases/${entry.id}?view=discussion">查看讨论</a>
    <section class="detail-section reading-width"><h2>案情简介</h2><p>${entry.intro}</p></section>
    ${entry.facts ? `<section class="detail-section reading-width"><h2>已确认的事实</h2>
      <ul>${entry.facts.map((fact) => `<li>${fact}</li>`).join("")}</ul>
      <h2>待解问题</h2><ul>${entry.questions.map((question) => `<li>${question}</li>`).join("")}</ul>
      <p class="work-meta">资料核对更新于 <time datetime="${entry.updated}">${entry.updated}</time></p></section>` : ""}
    <section class="detail-section reading-width"><h2>时间线</h2>
      ${caseTimeline(entry, entry.timeline.filter((row) => !row.ending))}
      ${entry.outcome ? `<details class="case-ending"><summary>揭晓结局</summary>
        <p>${entry.outcome}</p>${caseTimeline(entry, entry.timeline.filter((row) => row.ending))}</details>` : ""}
    </section>
    <section class="detail-section reading-width"><h2>公开来源</h2>
      ${entry.outcome ? '<p class="margin-note">公开材料可能包含案件结局。</p>' : ""}
      <ul>${Object.values(entry.sources).map(({ label, url }) => `<li><a class="text-link" href="${url}">${label}</a></li>`).join("")}</ul>
    </section>
    ${discussionMarkup(entry)}
  </article>`;
}

function focusCaseTimeline(id) {
  const row = document.getElementById("timeline-" + id);
  if (!row) return;
  const ending = row.closest("details");
  if (ending) ending.open = true;
  row.scrollIntoView({ block: "start" });
  row.focus({ preventScroll: true });
}
