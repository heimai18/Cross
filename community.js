const onlineCommunity = /^https?:$/.test(location.protocol);

async function communityRequest(path, body) {
  const response = await fetch(path, body === undefined ? undefined : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error || "请求失败，请稍后再试。"), { status: response.status });
  return result;
}

const shortDate = new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium" });
const commentDate = new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeStyle: "short" });

function guestbookPage() {
  return `<section class="chapter guestbook-page">
    <header class="page-panel">
      <h1>留言室</h1>
      <p class="page-intro">分享站点建议、作品收录提议，或和其他读者交流。</p>
    </header>
    <div data-guestbook-compose></div>
    <section class="detail-section reading-width" aria-labelledby="guestbook-title">
      <h2 id="guestbook-title">公开留言</h2>
      <p class="margin-note" role="status" data-guestbook-status>正在读取留言…</p>
      <ol class="comment-list" data-guestbook-list></ol>
    </section>
  </section>`;
}

async function connectGuestbook(page, signedIn) {
  const compose = page.querySelector("[data-guestbook-compose]");
  const status = page.querySelector("[data-guestbook-status]");
  const list = page.querySelector("[data-guestbook-list]");
  const endpoint = "/api/guestbook";
  const loginHref = readerLink("login") + "?" + new URLSearchParams({ next: "guestbook" });
  const existingForm = compose.querySelector("form");
  if (signedIn && existingForm) {
    existingForm.querySelector("a").hidden = true;
    existingForm.querySelector("[role=status]").textContent = "已登录，可以继续发表留言。";
    return;
  }

  function paint(comments) {
    status.textContent = comments.length ? "" : "还没有公开留言。";
    list.innerHTML = comments.map(({ name, created, body }) => `<li>
      <header><strong>${escapeHtml(name)}</strong>
        <time datetime="${escapeHtml(created)}">${commentDate.format(new Date(created))}</time></header>
      <p>${escapeHtml(body)}</p>
    </li>`).join("");
  }

  if (!onlineCommunity) {
    status.textContent = "请通过「打开网站.cmd」启动 Cross 后查看留言。";
    return;
  }
  let data;
  try {
    data = await communityRequest(endpoint);
  } catch {
    status.textContent = "留言暂时无法读取，请刷新重试。";
    return;
  }
  if (!page.isConnected) return;
  paint(data.comments);
  if (!data.signedIn) {
    compose.innerHTML = `<a class="button button-primary" href="${loginHref}">登录后留言</a>`;
    return;
  }
  compose.innerHTML = `<form class="comment-form reading-width" aria-label="发表留言">
    <label>留言<textarea name="body" rows="4" maxlength="800" required></textarea></label>
    <div class="reader-actions">
      <button class="button button-primary" type="submit">发表留言</button>
      <a class="text-link" href="${loginHref}" hidden>重新登录</a>
    </div>
    <p class="margin-note" role="status"></p>
  </form>`;
  const form = compose.querySelector("form");
  const field = form.elements.body;
  const submit = form.querySelector("button");
  const feedback = form.querySelector("[role=status]");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    const body = field.value.trim();
    if (!body) {
      feedback.textContent = "请输入留言内容。";
      field.focus();
      return;
    }
    submit.disabled = field.readOnly = true;
    feedback.textContent = "正在发表…";
    try {
      const { comments } = await communityRequest(endpoint, { body });
      paint(comments);
      field.value = "";
      feedback.textContent = "留言已发表。";
    } catch (error) {
      feedback.textContent = error.message;
      if (error.status === 401) form.querySelector("a").hidden = false;
    } finally {
      submit.disabled = field.readOnly = false;
    }
  });
}

function compactWorkLink(work, { details = "", href = `#/works/${work.id}`, metadata = workMeta(work) } = {}) {
  return `<a class="compact-work" href="${href}">
    ${artwork(work, true)}
    <span><strong>${work.title}</strong><span class="work-meta">${metadata}</span>${details}</span>
  </a>`;
}

function rankingsPage() {
  return `<section class="chapter rankings-page">
    <header class="page-panel">
      <h1>榜单室</h1>
      <div class="ranking-switch" role="group" aria-label="榜单类别">
        <button type="button" data-ranking="public" aria-pressed="true">大众排行</button>
        <button type="button" data-ranking="ross" aria-pressed="false">Ross 排行</button>
        <button type="button" data-ranking="personal" aria-pressed="false">个人排行</button>
      </div>
      <p class="page-intro" data-ross-intro hidden>Ross 是 Cross 悬疑档案馆的侦探。这里收录他推荐的小说、电影和剧集。</p>
      <form class="filter-form ranking-filters" aria-label="筛选榜单">
        ${filterToggle("ranking-fields")}
        <div id="ranking-fields" hidden>
          <label>年份<select name="year">${yearOptions(workYears)}</select></label>
          <label>流派<select name="genre">${genreOptions()}</select></label>
        </div>
      </form>
    </header>
    <p class="result-count" role="status"></p>
    <div data-ranking-results></div>
  </section>`;
}

function rankingGroups(scores, { year = "", genre = "" } = {}) {
  const entries = works.filter((work) => (!year || String(work.year) === year) &&
    (!genre || work.genre === genre) && (!scores || scores.has(work.id)));
  if (scores) entries.sort((a, b) => {
    const first = scores.get(a.id);
    const second = scores.get(b.id);
    return second.average - first.average || second.count - first.count || a.title.localeCompare(b.title, "zh-CN");
  });
  return Object.entries(shelves).map(([id, { type }]) =>
    ({ id, label: catalogMedia[type], entries: entries.filter((work) => work.type === type) }));
}

async function readPublicScores() {
  const { scores } = await communityRequest("/api/community");
  return new Map(scores.map((entry) => [entry.work, entry]));
}

async function connectRankPreview(sidebar) {
  let scores = new Map();
  let message = "暂无站内评分";
  if (onlineCommunity) {
    sidebar.textContent = "正在读取大众排行…";
    try {
      scores = await readPublicScores();
    } catch {
      message = "评分暂不可用";
    }
  } else message = "启动 Cross 服务后可查看评分";
  if (!sidebar.isConnected) return;
  sidebar.innerHTML = rankingGroups(scores).map(({ id, label, entries }) => `
    <section class="rank-preview-group">
      <h2>${label}大众排行</h2>
      ${entries.length ? `<ol>${entries.slice(0, 3).map((work, index) => `<li>
        <span aria-hidden="true">${index + 1}</span>
        <a href="${workDetailHref(work.id)}" title="${escapeHtml(work.title)}">${work.title}</a>
        <span class="rank-preview-score" title="Cross 站内均分">${scores.get(work.id).average.toFixed(1)}</span>
      </li>`).join("")}</ol>` : `<p>${message}</p>`}
      <a class="text-link" href="#/rankings?media=${id}" aria-label="查看${label}完整榜单">查看完整榜单</a>
    </section>`).join("");
}

function connectRankingPage(panel, params) {
  const output = panel.querySelector("[data-ranking-results]");
  const status = panel.querySelector("[role=status]");
  const form = panel.querySelector("form");
  const intro = panel.querySelector("[data-ross-intro]");
  const buttons = [...panel.querySelectorAll("[data-ranking]")];
  const advanced = connectFilterToggle(form, ["year", "genre"]);
  const category = params.get("media");
  let focusCategory = Object.hasOwn(shelves, category) ? category : "";
  let mode = ["ross", "personal"].includes(params.get("mode")) ? params.get("mode") : "public";
  let scores;
  let scoreLoading = false;
  let scoreMessage = "";
  let account;
  let accountLoading = false;
  let accountMessage = "";
  let saving = false;
  for (const field of [form.elements.year, form.elements.genre]) {
    if ([...field.options].some((option) => option.value === params.get(field.name))) field.value = params.get(field.name);
  }
  if (form.elements.year.value || form.elements.genre.value) advanced.open(true);

  function paintPersonal() {
    status.textContent = accountMessage || (account ? "" : "正在读取个人排行…");
    if (!account) {
      output.replaceChildren();
      return;
    }
    if (!account.user) {
      output.innerHTML = `<div class="empty-state"><p>登录后可建立并查看自己的排行。</p>
        <a class="button button-primary" href="${readerLink("login")}">登录</a></div>`;
      return;
    }
    status.textContent = accountMessage || `共 ${account.ranking.length} 部作品`;
    output.innerHTML = account.ranking.length ? `<ol class="ranked-works personal-rank-list">${account.ranking.map((id, index) => {
      const work = workIndex.get(id);
      const control = (action, label, disabled = false) => `<button class="button" type="button" data-rank-action="${action}"
        aria-label="${label}《${escapeHtml(work.title)}》"${disabled ? " disabled" : ""}>${label}</button>`;
      return `<li data-rank-work="${id}">${compactWorkLink(work)}
        <div class="reader-actions">
          ${control("up", "上移", index === 0)}
          ${control("down", "下移", index === account.ranking.length - 1)}
          ${control("remove", "移除")}
        </div></li>`;
    }).join("")}</ol>` : '<p class="empty-state">个人排行还是空的。<a class="text-link" href="#/works">去档案室选作品</a></p>';
  }

  function paint() {
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.ranking === mode)));
    const publicMode = mode === "public";
    intro.hidden = mode !== "ross";
    form.hidden = mode === "personal";
    if (mode === "personal") {
      paintPersonal();
      return;
    }
    advanced.update();
    if (publicMode && !scores) {
      status.textContent = scoreMessage || "正在读取评分…";
      output.replaceChildren();
      return;
    }
    const groups = rankingGroups(publicMode ? scores : null, { year: form.elements.year.value, genre: form.elements.genre.value });
    status.textContent = `共 ${groups.reduce((total, group) => total + group.entries.length, 0)} 部作品`;
    output.innerHTML = `<div class="ranking-columns">${groups.map(({ id, label, entries }) => `
      <section class="ranking-group" aria-labelledby="rank-${id}">
        <h2 id="rank-${id}" tabindex="-1">${label}${publicMode ? "大众排行" : " Ross 排行"}</h2>
        ${entries.length ? `<ol class="ranked-works">${entries.map((work) => {
          const score = publicMode ? scores.get(work.id) : null;
          const detail = score ? `<span class="compact-stat"><strong>${score.average.toFixed(1)} / 5 星</strong> · ${score.count} 人评分</span>` : "";
          return `<li>${compactWorkLink(work, { details: detail })}</li>`;
        }).join("")}</ol>` : '<p class="empty-state">当前筛选下暂无上榜作品。</p>'}
      </section>`).join("")}</div>`;
    if (publicMode && focusCategory) {
      const target = output.querySelector("#rank-" + focusCategory);
      focusCategory = "";
      requestAnimationFrame(() => {
        if (!target.isConnected) return;
        target.scrollIntoView({ block: "nearest" });
        target.focus({ preventScroll: true });
      });
    }
  }

  function saveAddress() {
    const address = new URLSearchParams();
    if (mode !== "public") address.set("mode", mode);
    for (const name of ["year", "genre"]) {
      if (form.elements[name].value && mode !== "personal") address.set(name, form.elements[name].value);
    }
    history.replaceState(null, "", "#/rankings" + (address.size ? "?" + address : ""));
  }

  async function loadScores() {
    if (!onlineCommunity) {
      scoreMessage = "通过「打开网站.cmd」启动 Cross 后可查看大众排行。";
      paint();
      return;
    }
    if (scoreLoading || scores) return;
    scoreLoading = true;
    try {
      scores = await readPublicScores();
    } catch {
      scoreMessage = "大众排行暂时无法加载。";
    } finally {
      scoreLoading = false;
    }
    if (panel.isConnected && mode === "public") paint();
  }

  async function openPersonal(trigger) {
    if (accountLoading) return;
    if (!account) {
      accountLoading = true;
      accountMessage = "";
      try {
        const snapshot = await readReaderAccount();
        account ??= snapshot;
      } catch (error) {
        accountMessage = onlineCommunity ? error.message : "启动 Cross 服务后可使用个人排行。";
      } finally {
        accountLoading = false;
      }
    }
    if (!panel.isConnected || mode !== "personal") return;
    paintPersonal();
    if (account && !account.user) openReaderDialog({ trigger, personalRanking: true });
  }

  panel.addEventListener("reader-account-change", (event) => {
    account = event.detail;
    accountMessage = "";
    if (mode === "personal") paintPersonal();
  });
  output.addEventListener("click", async (event) => {
    const control = event.target.closest("[data-rank-action]");
    if (!control || saving || mode !== "personal") return;
    const work = control.closest("[data-rank-work]").dataset.rankWork;
    const action = control.dataset.rankAction;
    saving = control.disabled = true;
    accountMessage = "";
    try {
      account = await communityRequest(accountEndpoint + "/ranking", { work, action });
      accountMessage = action === "remove" ? "已移除作品。" : "名次已调整。";
      if (!panel.isConnected || mode !== "personal") return;
      paintPersonal();
      const row = output.querySelector(`[data-rank-work="${work}"]`);
      const sameAction = row?.querySelector(`[data-rank-action="${action}"]:enabled`);
      (sameAction ?? row?.querySelector(".compact-work") ?? buttons.find((button) => button.dataset.ranking === mode)).focus();
    } catch (error) {
      if (!panel.isConnected || mode !== "personal") return;
      if (error.status === 401) {
        paintMastheadReader(null);
        account = { user: null, ranking: [] };
        paintPersonal();
        openReaderDialog({ trigger: buttons.find((button) => button.dataset.ranking === mode), personalRanking: true });
      } else {
        status.textContent = error.message;
        control.disabled = false;
      }
    } finally {
      saving = false;
    }
  });
  buttons.forEach((button) => button.addEventListener("click", () => {
    mode = button.dataset.ranking;
    focusCategory = "";
    saveAddress();
    paint();
    if (mode === "public") void loadScores();
    if (mode === "personal") void openPersonal(button);
  }));
  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("change", () => { saveAddress(); paint(); });
  paint();
  if (mode === "public") void loadScores();
  if (mode === "personal") void openPersonal(buttons.find((button) => button.dataset.ranking === mode));
}

function whispersPage() {
  return `<section class="chapter whispers-page">
    <header class="page-panel">
      <h1>密语室</h1>
      <div class="archive-room-links" role="group" aria-label="讨论范围">
        <button type="button" data-discussion-type="works" aria-pressed="true">作品讨论</button>
        <button type="button" data-discussion-type="cases" aria-pressed="false">案件讨论</button>
      </div>
      <form class="filter-form archive-room-filters" role="search" aria-label="搜索讨论">
        <input type="search" name="query" aria-label="查找讨论" placeholder="搜作品名或创作者" maxlength="120">
        <div class="catalog-toolbar">
          <div data-discussion-media>${catalogMediaChoices()}</div>
          ${filterToggle("discussion-fields")}
          <select name="sort" aria-label="排序"><option value="recent">最近发言</option><option value="count">评论最多</option></select>
        </div>
        <div id="discussion-fields" hidden>
          <fieldset class="catalog-fields discussion-fields" data-discussion-fields="works">
            <legend class="visually-hidden">作品筛选</legend>
            <label>年份<select name="workYear">${yearOptions(workYears)}</select></label>
            <label>流派<select name="genre">${genreOptions()}</select></label>
          </fieldset>
          <fieldset class="catalog-fields discussion-fields" data-discussion-fields="cases" hidden disabled>
            <legend class="visually-hidden">案件筛选</legend>
            <label>案件状态<select name="status">${caseStatusOptions()}</select></label>
            <label>国家<select name="country">${caseCountryOptions()}</select></label>
            <label>年份<select name="caseYear">${yearOptions(caseYears)}</select></label>
          </fieldset>
        </div>
      </form>
    </header>
    <p class="result-count" role="status">正在读取讨论…</p>
    <div data-whisper-results></div>
  </section>`;
}

async function connectWhispers(page) {
  const form = page.querySelector("form");
  const output = page.querySelector("[data-whisper-results]");
  const status = page.querySelector("[role=status]");
  const buttons = [...page.querySelectorAll("[data-discussion-type]")];
  const media = form.querySelector("[data-discussion-media]");
  const groups = form.querySelectorAll("[data-discussion-fields]");
  const fields = form.elements;
  const advanced = connectFilterToggle(form, ["workYear", "genre", "status", "country", "caseYear"]);
  let type = "works";
  let discussions;
  let caseDiscussions;
  let errorMessage = "";
  function paint() {
    const query = fields.query.value.trim().toLowerCase();
    const viewingCases = type === "cases";
    advanced.update();
    const matches = viewingCases
      ? caseReports.filter((entry) => (!fields.status.value || entry.status === fields.status.value) &&
        (!fields.country.value || entry.country === fields.country.value) &&
        (!fields.caseYear.value || caseYear(entry) === fields.caseYear.value) && caseMatchesQuery(entry, query))
        .map((entry) => ({ entry, stats: caseDiscussions?.get(entry.id) }))
      : works.filter((work) => (!fields.type.value || work.type === fields.type.value) &&
        (!fields.genre.value || work.genre === fields.genre.value) &&
        (!fields.workYear.value || String(work.year) === fields.workYear.value) && workMatchesQuery(work, query))
        .map((entry) => ({ entry, stats: discussions?.get(entry.id) }));
    const most = fields.sort.value === "count";
    matches.sort((a, b) => (most ? (b.stats?.count ?? 0) - (a.stats?.count ?? 0) : 0) ||
      (b.stats?.latest ?? "").localeCompare(a.stats?.latest ?? ""));
    status.textContent = errorMessage || `找到 ${matches.length} 个讨论`;
    output.innerHTML = matches.length ? `<ul class="compact-grid">${matches.map(({ entry, stats }) => {
      const { count = 0, latest } = stats ?? {};
      const activity = discussions
        ? `<span class="compact-stat">${count} 条评论 · ${latest ? "最近发言 " + shortDate.format(new Date(latest)) : "还没人发言"}</span>` : "";
      const href = `#/${type}/${entry.id}?view=discussion`;
      return viewingCases ? caseCard(entry, activity, href) : `<li>${compactWorkLink(entry, { details: activity, href })}</li>`;
    }).join("")}</ul>` : '<p class="empty-state">未找到讨论，试试作品名或案名。</p>';
  }

  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("input", paint);
  buttons.forEach((button) => button.addEventListener("click", () => {
    type = button.dataset.discussionType;
    const viewingCases = type === "cases";
    buttons.forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
    media.hidden = viewingCases;
    fields.query.placeholder = viewingCases ? "搜案名、地点或关键词" : "搜作品名或创作者";
    for (const group of groups) group.hidden = group.disabled = group.dataset.discussionFields !== type;
    if (viewingCases) advanced.open(true);
    paint();
  }));
  paint();
  if (!onlineCommunity) {
    errorMessage = "通过「打开网站.cmd」启动 Cross 后可查看评论活动。";
  } else {
    try {
      const data = await communityRequest("/api/community");
      discussions = new Map(data.discussions.map((entry) => [entry.work, entry]));
      caseDiscussions = new Map((data.caseDiscussions ?? []).map((entry) => [entry.id, entry]));
    } catch {
      errorMessage = "评论活动暂时无法加载，仍可按作品浏览。";
    }
  }
  if (page.isConnected) paint();
}

function discussionMarkup(caseEntry) {
  return `<section class="detail-section discussion">
    ${caseEntry ? "" : `<h2>给这部作品评分</h2>
    <p data-score-summary>正在读取读者评分…</p>
    <fieldset class="star-field" disabled>
      <legend>你的评分</legend>
      <div class="star-options">${[1, 2, 3, 4, 5].map((score) =>
        `<button type="button" data-score="${score}" aria-label="${score} 星" aria-pressed="false">★</button>`).join("")}</div>
    </fieldset>
    <p class="margin-note" data-rating-status role="status"></p>`}
    <section class="comments" id="work-discussion" tabindex="-1" aria-labelledby="work-discussion-title">
      <h2 id="work-discussion-title">${caseEntry ? "案件讨论" : "读者讨论"}</h2>
      ${caseEntry ? '<p class="margin-note">请围绕可核查的公开资料讨论，避免发布个人资料或未经证实的指控。</p>' : ""}
      <form class="comment-form">
        <label>昵称（选填）<input name="name" maxlength="24" placeholder="匿名读者" autocomplete="nickname"></label>
        <label>评论<textarea name="body" rows="4" maxlength="800" required placeholder="${caseEntry ? "讨论公开资料与时间线" : "分享你对这部作品的看法"}"></textarea></label>
        ${caseEntry ? `<label>引用时间线（选填）<select name="reference">
          <option value="">无引用</option>${caseEntry.timeline.map((row, index) =>
            `<option value="${row.id}">${row.ending ? `记录 ${index + 1}（结局）` : row.date}</option>`).join("")}</select></label>` : ""}
        <label class="spoiler-toggle"><input type="checkbox" name="spoiler">含剧透</label>
        <button class="button button-primary" type="submit" disabled>发表评论</button>
      </form>
      <p class="margin-note" role="status" data-comment-status></p>
      <ol class="comment-list"></ol>
    </section>
  </section>`;
}

async function connectDiscussion(section, entry, isCase = false) {
  const endpoint = `/api/${isCase ? "cases" : "works"}/${entry.id}`;
  const summary = section.querySelector("[data-score-summary]");
  const overview = section.parentElement.querySelector("[data-work-score]");
  const discussionLink = section.parentElement.querySelector("[data-discussion-link]");
  const stars = section.querySelector(".star-field");
  const ratingStatus = section.querySelector("[data-rating-status]");
  const commentStatus = section.querySelector("[data-comment-status]");
  const form = section.querySelector("form");
  const submit = form.querySelector("button");
  const list = section.querySelector(".comment-list");
  const starButtons = stars ? [...stars.querySelectorAll("[data-score]")] : [];
  const referenceField = form.elements.namedItem("reference");
  if (referenceField) {
    for (const button of section.parentElement.querySelectorAll("[data-cite-timeline]")) {
      button.addEventListener("click", () => {
        referenceField.value = button.dataset.citeTimeline;
        form.elements.body.focus();
        form.scrollIntoView({ block: "nearest" });
      });
    }
  }
  function display(data) {
    if (summary) {
      summary.textContent = overview.textContent = data.count
        ? `${data.average.toFixed(1)} / 5 星 · ${data.count} 人评分` : "暂无评分";
      ratingStatus.textContent = data.myScore ? `你给了 ${data.myScore} 星，可以重新选择。` : "";
    }
    discussionLink.textContent = `查看讨论（${data.comments.length}）`;
    for (const button of starButtons) {
      const score = Number(button.dataset.score);
      button.classList.toggle("star-filled", score <= (data.myScore || 0));
      button.setAttribute("aria-pressed", String(score === data.myScore));
    }
    list.replaceChildren();
    for (const comment of data.comments) {
      const item = document.createElement("li");
      const header = document.createElement("header");
      const name = document.createElement("strong");
      const date = document.createElement("time");
      const text = document.createElement("p");
      name.textContent = comment.name;
      date.dateTime = comment.created;
      date.textContent = commentDate.format(new Date(comment.created));
      text.textContent = comment.body;
      header.append(name, date);
      item.append(header);
      const reference = isCase ? entry.timeline.find((row) => row.id === comment.reference) : null;
      if (reference) {
        const link = document.createElement("a");
        link.className = "text-link comment-reference";
        link.href = `#/cases/${entry.id}?line=${reference.id}`;
        link.dataset.timelineLink = reference.id;
        link.textContent = reference.ending ? "查看引用的结局时间线" : `引用：${reference.date}`;
        item.append(link);
      }
      if (comment.spoiler) {
        const spoiler = document.createElement("details");
        const toggle = document.createElement("summary");
        toggle.textContent = "展开剧透";
        spoiler.addEventListener("toggle", () => { toggle.textContent = spoiler.open ? "收起剧透" : "展开剧透"; });
        spoiler.append(toggle, text);
        item.append(spoiler);
      } else {
        item.append(text);
      }
      list.append(item);
    }
    if (!data.comments.length) {
      const empty = document.createElement("li");
      empty.textContent = "目前还没有留言。";
      list.append(empty);
    }
  }
  if (!onlineCommunity) {
    if (overview) overview.textContent = "服务未启动";
    (summary || commentStatus).textContent = "通过「打开网站.cmd」启动后即可参与讨论。";
    return;
  }
  try {
    const data = await communityRequest(endpoint);
    if (!section.isConnected) return;
    display(data);
  } catch {
    if (overview) overview.textContent = "评分暂不可用";
    (summary || commentStatus).textContent = "讨论暂时无法加载，请刷新重试。";
    return;
  }
  if (stars) stars.disabled = false;
  submit.disabled = false;
  let saving = false;
  async function send(action, payload, status) {
    if (saving) return false;
    saving = true;
    if (stars) stars.disabled = true;
    submit.disabled = true;
    try {
      const data = await communityRequest(`${endpoint}/${action}`, payload);
      if (section.isConnected) display(data);
      return true;
    } catch (error) {
      status.textContent = error.message;
      return false;
    } finally {
      if (stars) stars.disabled = false;
      submit.disabled = saving = false;
    }
  }
  stars?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-score]");
    if (button) void send("rating", { score: Number(button.dataset.score) }, ratingStatus);
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    if (await send("comments", { name: data.get("name"), body: data.get("body"), spoiler: data.has("spoiler"), reference: data.get("reference") }, commentStatus)) {
      form.elements.body.value = "";
      form.elements.spoiler.checked = false;
      if (referenceField) referenceField.value = "";
      commentStatus.textContent = "评论已发表。";
    }
  });
}
