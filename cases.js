const caseIndex = new Map(caseReports.map((entry) => [entry.id, entry]));
const caseStatus = { open: "悬案", solved: "已破案" };
const regionNames = new Intl.DisplayNames(["zh-CN"], { type: "region" });
const caseCountries = new Map([...new Set(caseReports.map(({ country }) => country).filter((code) => /^[A-Z]{2}$/.test(code)))]
  .map((code) => [code, regionNames.of(code)])
  .sort((a, b) => a[1].localeCompare(b[1], "zh-CN")));

function caseFilterState(params) {
  const status = params.get("status");
  const country = params.get("country")?.toUpperCase();
  return {
    status: Object.hasOwn(caseStatus, status) ? status : "",
    country: caseCountries.has(country) ? country : "",
    q: (params.get("q") || "").slice(0, 120),
  };
}

function caseListHref(filters) {
  const params = new URLSearchParams();
  for (const key of ["status", "country", "q"]) {
    if (filters[key]) params.set(key, filters[key]);
  }
  return "#/cases" + (params.size ? "?" + params : "");
}

function caseMatchesQuery(entry, query) {
  return [entry.title, entry.date, entry.place, entry.summary, caseStatus[entry.status], caseCountries.get(entry.country)]
    .some((value) => value?.toLowerCase().includes(query));
}

function caseCard(entry, details = "", href = `#/cases/${entry.id}`) {
  return `<li><a class="feature-card" href="${href}">
    <span class="work-meta">${caseStatus[entry.status]} · ${entry.date} · ${entry.place}</span>
    <h3>${entry.title}</h3><p>${entry.summary}</p>${details}
  </a></li>`;
}

function casesPage() {
  return `<section class="chapter cases-page">
    <h1>真实案件</h1>
    ${archiveRoomLinks("cases")}
    <p class="page-intro">从公开记录回看案情、时间线与仍在等待证据的问题。</p>
    <form class="filter-form discussion-filters" role="search" aria-label="筛选案件">
      <label class="search-field">搜索案件<input name="q" type="search" placeholder="搜案名、地点或关键词" maxlength="120"></label>
      <label>案件状态<select name="status"><option value="">全部</option>${Object.entries(caseStatus).map(([id, label]) =>
        `<option value="${id}">${label}</option>`).join("")}</select></label>
      <label>国家<select name="country"><option value="">全部国家</option>${[...caseCountries].map(([code, label]) =>
        `<option value="${code}">${label}</option>`).join("")}</select></label>
    </form>
    <p class="result-count" role="status"></p><div data-case-results></div>
  </section>`;
}

function connectCaseCatalog(page, initialFilters, onFiltersChanged) {
  const form = page.querySelector("form");
  const count = page.querySelector("[role=status]");
  const output = page.querySelector("[data-case-results]");
  for (const [key, value] of Object.entries(initialFilters)) form.elements.namedItem(key).value = value;
  function paint(writeAddress) {
    const { q, status, country } = form.elements;
    const query = q.value.trim().toLowerCase();
    const matches = caseReports.filter((entry) => (!status.value || entry.status === status.value) &&
      (!country.value || entry.country === country.value) && caseMatchesQuery(entry, query));
    count.textContent = `找到 ${matches.length} 个案件`;
    output.innerHTML = matches.length ? `<ul class="feature-grid">${matches.map((entry) => caseCard(entry)).join("")}</ul>`
      : '<p class="empty-state">没有符合条件的案件。</p>';
    if (writeAddress) {
      const filters = { status: status.value, country: country.value, q: q.value };
      history.replaceState(null, "", caseListHref(filters));
      onFiltersChanged(filters);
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
