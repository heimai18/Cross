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
    <h1>留言区</h1>
    <p class="page-intro">分享站点建议、作品收录提议，或和其他读者交流。</p>
    <div data-guestbook-compose></div>
    <section class="detail-section reading-width" aria-labelledby="guestbook-title">
      <h2 id="guestbook-title">公开留言</h2>
      <p class="margin-note" role="status" data-guestbook-status>正在读取留言…</p>
      <ol class="comment-list" data-guestbook-list></ol>
    </section>
  </section>`;
}

async function connectGuestbook(page) {
  const compose = page.querySelector("[data-guestbook-compose]");
  const status = page.querySelector("[data-guestbook-status]");
  const list = page.querySelector("[data-guestbook-list]");
  const endpoint = "/api/guestbook";
  const loginHref = readerLink("login") + "?" + new URLSearchParams({ next: "guestbook" });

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
    <h1>榜单区</h1>
    <p class="page-intro">按媒介和流派浏览站内推荐与读者评分。</p>
    <div class="ranking-switch" role="group" aria-label="榜单类别">
      <button type="button" data-ranking="editor" aria-pressed="true">个人推荐</button>
      <button type="button" data-ranking="public" aria-pressed="false">大众排行</button>
    </div>
    <form class="filter-form ranking-filters" aria-label="筛选榜单">
      <label>媒介<select name="type">${mediaOptions()}</select></label>
      <label>流派<select name="genre">${genreOptions()}</select></label>
    </form>
    <p class="result-count" role="status"></p>
    <div data-ranking-results></div>
  </section>`;
}

function connectRankingPage(panel) {
  const output = panel.querySelector("[data-ranking-results]");
  const status = panel.querySelector("[role=status]");
  const form = panel.querySelector("form");
  const buttons = [...panel.querySelectorAll("[data-ranking]")];
  let mode = "editor";
  let scores;
  let loading = false;
  let errorMessage = "";
  function paint() {
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.ranking === mode)));
    const publicMode = mode === "public";
    if (publicMode && !scores) {
      status.textContent = errorMessage || "正在读取评分…";
      output.replaceChildren();
      return;
    }
    const { type, genre } = form.elements;
    let entries = works.filter((work) => (!type.value || work.type === type.value) && (!genre.value || work.genre === genre.value));
    if (publicMode) entries = entries.filter((work) => scores.has(work.id)).sort((a, b) => {
      const first = scores.get(a.id);
      const second = scores.get(b.id);
      return second.average - first.average || second.count - first.count || a.title.localeCompare(b.title, "zh-CN");
    });
    status.textContent = `共 ${entries.length} 部作品`;
    output.innerHTML = entries.length ? `<ol class="ranked-works">${entries.map((work) => {
      const detail = publicMode
        ? `<span class="compact-stat"><strong>${scores.get(work.id).average.toFixed(1)} / 5 星</strong> · ${scores.get(work.id).count} 人评分</span>`
        : "";
      return `<li>${compactWorkLink(work, { details: `<span class="compact-stat">${genreIndex.get(work.genre).name}</span>${detail}` })}</li>`;
    }).join("")}</ol>` : '<p class="empty-state">当前筛选下没有上榜作品。</p>';
  }
  async function refresh() {
    if (!onlineCommunity) {
      errorMessage = "通过「打开网站.cmd」启动 Cross 后可查看大众排行。";
      paint();
      return;
    }
    if (loading) return;
    loading = true;
    errorMessage = "";
    paint();
    try {
      const data = await communityRequest("/api/community");
      scores = new Map(data.scores.map((entry) => [entry.work, entry]));
    } catch {
      errorMessage = "大众排行暂时无法加载。";
    } finally {
      loading = false;
    }
    if (panel.isConnected) paint();
  }
  buttons.forEach((button) => button.addEventListener("click", () => {
    mode = button.dataset.ranking;
    paint();
    if (mode === "public" && !scores) void refresh();
  }));
  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("change", paint);
  paint();
}

function whispersPage() {
  return `<section class="chapter whispers-page">
    <h1>密语区</h1>
    <p class="page-intro">找一部作品聊伏笔，或循着公开资料讨论真实案件。</p>
    <form class="filter-form discussion-filters" role="search" aria-label="搜索讨论">
      <label class="search-field">查找讨论
        <input type="search" name="query" placeholder="搜作品、作者或案名" maxlength="120">
      </label>
      <label>讨论范围<select name="type"><option value="">全部</option><option value="works">作品</option><option value="cases">真实案件</option></select></label>
      <label>排序<select name="sort"><option value="recent">最近发言</option><option value="count">评论最多</option></select></label>
    </form>
    <p class="result-count" role="status">正在读取讨论…</p>
    <div data-whisper-results></div>
  </section>`;
}

async function connectWhispers(page) {
  const form = page.querySelector("form");
  const output = page.querySelector("[data-whisper-results]");
  const status = page.querySelector("[role=status]");
  let discussions;
  let caseDiscussions;
  let errorMessage = "";
  function paint() {
    const query = form.elements.query.value.trim().toLowerCase();
    const type = form.elements.type.value;
    const matches = [
      ...(type === "cases" ? [] : works.filter((work) => workMatchesQuery(work, query)).map((work) => ({ entry: work, type: "works", stats: discussions?.get(work.id) }))),
      ...(type === "works" ? [] : caseReports.filter((entry) => caseMatchesQuery(entry, query)).map((entry) => ({ entry, type: "cases", stats: caseDiscussions?.get(entry.id) }))),
    ];
    const most = form.elements.sort.value === "count";
    matches.sort((a, b) => (most ? (b.stats?.count ?? 0) - (a.stats?.count ?? 0) : 0) ||
      (b.stats?.latest ?? "").localeCompare(a.stats?.latest ?? ""));
    status.textContent = errorMessage || `找到 ${matches.length} 个讨论`;
    output.innerHTML = matches.length ? `<ul class="compact-grid">${matches.map(({ entry, type, stats }) => {
      const { count = 0, latest } = stats ?? {};
      const activity = discussions
        ? `<span class="compact-stat">${count} 条评论 · ${latest ? "最近发言 " + shortDate.format(new Date(latest)) : "还没人发言"}</span>` : "";
      const href = `#/${type}/${entry.id}?view=discussion`;
      return type === "cases" ? caseCard(entry, activity, href) : `<li>${compactWorkLink(entry, { details: activity, href })}</li>`;
    }).join("")}</ul>` : '<p class="empty-state">未找到讨论，试试作品名或案名。</p>';
  }

  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("input", paint);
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
