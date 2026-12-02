const soupLevels = { easy: "入门", medium: "进阶", hard: "烧脑" };
const soupStatus = { single: "单人", open: "开汤中", revealed: "已揭晓" };
const htmlEntities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => htmlEntities[char]);
}

function soupAuthLink(path) {
  return "#/archive/login?" + new URLSearchParams({ next: path });
}

function soupPage(id, editor) {
  const title = editor ? "创作海龟汤" : id ? "海龟汤题目" : "海龟汤";
  const from = new URLSearchParams(location.hash.split("?", 2)[1]).get("from");
  const back = /^#\/soups(?:\?[^#]*)?$/.test(from ?? "") ? from : "#/soups";
  return `<section class="chapter soup-page">
    ${id || editor ? `<a class="back-link" href="${escapeHtml(back)}">海龟汤</a>` : ""}
    ${id || editor ? `<h1>${title}</h1>` : `<header class="page-panel"><h1>${title}</h1><div data-soup-toolbar></div></header>`}
    <div data-soup-content><p role="status">正在读取海龟汤…</p></div>
  </section>`;
}

function soupCard(puzzle, from) {
  const href = `#/soups/${encodeURIComponent(puzzle.id)}?${new URLSearchParams({ from })}`;
  const credit = puzzle.source ? `来源：${puzzle.source}` : `作者：${puzzle.author || "未署名"}`;
  return `<li><article class="feature-card discovery-card soup-card">
    <div class="discovery-card-heading">
      <h3><a class="soup-card-title" href="${href}">${escapeHtml(puzzle.title)}</a></h3>
      <span class="discovery-badge" data-difficulty="${puzzle.difficulty}">${soupLevels[puzzle.difficulty]}</span>
      <a class="discovery-open" href="${href}" aria-label="查看题目《${escapeHtml(puzzle.title)}》"><span aria-hidden="true">↗</span></a>
    </div>
    <p class="discovery-summary">${escapeHtml(puzzle.premise)}</p>
    ${puzzle.tags?.length ? `<ul class="discovery-tags" aria-label="题目标签">${puzzle.tags.map((tag) => `<li>
      <button type="button" data-soup-tag="${escapeHtml(tag)}">#${escapeHtml(tag)}</button></li>`).join("")}</ul>` : ""}
    <div class="work-meta discovery-meta"><p>${escapeHtml(credit)}</p><p>暂无评分</p></div>
  </article></li>`;
}

function showSoupCatalog(content, { featured, published, drafts, signedIn }) {
  const items = [...featured, ...published].sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
  const series = [...new Set(items.map((puzzle) => puzzle.series).filter(Boolean))];
  const tagCounts = new Map();
  for (const puzzle of items) {
    for (const tag of puzzle.tags ?? []) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
  }
  const tags = [...tagCounts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-CN"));
  const radio = (name, value, label, count) => `<label>
    <input class="visually-hidden" type="radio" name="${name}" value="${escapeHtml(value)}"${value === "" ? " checked" : ""}>
    <span>${escapeHtml(label)}${count === undefined ? "" : ` <small>${count}</small>`}</span>
  </label>`;
  const toolbar = content.parentElement.querySelector("[data-soup-toolbar]");
  toolbar.innerHTML = `<div class="section-heading feature-lede">
    <p class="page-intro">读汤面，从几个看似矛盾的细节推回整个故事。</p>
    <a class="button button-primary" href="${signedIn ? "#/soups/new" : soupAuthLink("soups/new")}">创作题目</a>
  </div>
  <form class="filter-form soup-discovery" role="search" aria-label="检索海龟汤">
    <div class="soup-toolbar">
      <input type="search" name="q" aria-label="搜索谜题、作者" placeholder="搜索谜题、作者…" maxlength="120">
      <select name="series" aria-label="专题系列"><option value="">专题系列</option>
        ${series.map((name) => `<option>${escapeHtml(name)}</option>`).join("")}</select>
      <fieldset class="discovery-options"><legend class="visually-hidden">榜单</legend>
        ${radio("order", "popular", "热门")}${radio("order", "", "最新")}
      </fieldset>
      <select name="sort" aria-label="排序">
        <option value="">排序</option><option value="easier">难度从低到高</option>
        <option value="harder">难度从高到低</option><option value="title">按题名</option>
      </select>
      ${filterToggle("soup-filters")}
    </div>
    <div class="soup-filters" id="soup-filters" hidden>
      <label>年份<select name="year">${yearOptions(distinctYears(items.map((item) => item.publishedAt?.slice(0, 4))))}</select></label>
      <fieldset class="discovery-options"><legend>难度</legend>
        ${radio("difficulty", "", "所有难度")}
        ${Object.entries(soupLevels).map(([key, label]) => radio("difficulty", key, label)).join("")}
      </fieldset>
      <fieldset class="discovery-options"><legend>标签</legend>
        ${radio("tag", "", "全部标签")}
        ${tags.map(([label, count]) => radio("tag", label, label, count)).join("")}
      </fieldset>
    </div>
  </form>`;
  content.innerHTML = `${drafts.length ? `<section class="detail-section"><h2>我的草稿</h2><ul class="soup-drafts">${drafts.map((draft) =>
    `<li><a class="text-link" href="#/soups/${draft.id}/edit">${escapeHtml(draft.title || "未命名题目")}</a> <small>更新于 ${shortDate.format(new Date(draft.updated))}</small></li>`).join("")}</ul></section>` : ""}
  <div class="soup-results-bar"><p class="result-count" role="status"></p>
    <button class="button" type="button" data-clear-soup-filters hidden>清空条件</button>
  </div>
  <div data-soup-results></div>`;
  const form = toolbar.querySelector("form");
  const advanced = connectFilterToggle(form, ["series", "difficulty", "tag", "year"]);
  const results = content.querySelector("[data-soup-results]");
  const count = content.querySelector(".result-count");
  const clear = content.querySelector("[data-clear-soup-filters]");
  const fields = form.elements;
  const names = ["q", "series", "order", "sort", "difficulty", "tag", "year"];
  const params = new URLSearchParams(location.hash.split("?", 2)[1]);
  for (const key of names) {
    if (key === "q") fields.q.value = (params.get("q") || "").slice(0, 120);
    else if ([...form.querySelectorAll(`[name="${key}"] option, input[name="${key}"]`)]
      .some((option) => option.value === params.get(key))) fields[key].value = params.get(key);
  }
  function paint(writeAddress = true) {
    advanced.update();
    const state = Object.fromEntries(names.map((key) => [key, fields[key].value.trim()]));
    const query = state.q.toLowerCase();
    const matches = items.filter((item) => (!state.series || state.series === item.series) &&
      (!state.difficulty || state.difficulty === item.difficulty) && (!state.tag || item.tags?.includes(state.tag)) &&
      (!state.year || item.publishedAt?.startsWith(state.year)) &&
      [item.title, item.author, item.source, ...(item.tags ?? [])].some((text) => text?.toLowerCase().includes(query)));
    const rank = Object.keys(soupLevels);
    matches.sort((a, b) => {
      if (state.sort === "title") return a.title.localeCompare(b.title, "zh-CN");
      const difficulty = rank.indexOf(a.difficulty) - rank.indexOf(b.difficulty);
      if (state.sort === "easier" && difficulty) return difficulty;
      if (state.sort === "harder" && difficulty) return -difficulty;
      if (state.order === "popular") return (b.activity ?? 0) - (a.activity ?? 0);
      return 0;
    });
    const address = new URLSearchParams(Object.entries(state).filter(([, value]) => value));
    const from = "#/soups" + (address.size ? "?" + address : "");
    if (writeAddress) history.replaceState(null, "", from);
    count.textContent = `找到 ${matches.length} 道题`;
    clear.hidden = !address.size;
    results.innerHTML = matches.length ? `<ul class="feature-grid discovery-grid">${matches.map((item) => soupCard(item, from)).join("")}</ul>`
      : '<p class="empty-state">没有符合条件的题目。</p>';
  }
  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("input", () => paint());
  clear.addEventListener("click", () => { form.reset(); paint(); fields.q.focus(); });
  results.addEventListener("click", (event) => {
    const tag = event.target.closest("[data-soup-tag]")?.dataset.soupTag;
    if (!tag) return;
    fields.tag.value = tag;
    advanced.open(true);
    paint();
    form.querySelector('input[name="tag"]:checked').focus();
  });
  if (fields.difficulty.value || fields.tag.value || fields.year.value) advanced.open(true);
  paint(false);
}

function showSoupEditor(content, draft) {
  let draftId = draft?.id;
  content.innerHTML = `<form class="reader-form soup-editor" aria-label="题目创作表单">
    <label>标题<input name="title" maxlength="72" value="${escapeHtml(draft?.title)}"></label>
    <label>难度<select name="difficulty">${Object.entries(soupLevels).map(([id, label]) =>
      `<option value="${id}"${draft?.difficulty === id ? " selected" : ""}>${label}</option>`).join("")}</select></label>
    <label>汤面<textarea name="premise" rows="4" maxlength="1000">${escapeHtml(draft?.premise)}</textarea></label>
    <label>汤底<textarea name="solution" rows="5" maxlength="1300">${escapeHtml(draft?.solution)}</textarea></label>
    <label>标签（选填）<input name="tags" maxlength="80" placeholder="例如：逻辑、观察"
      value="${escapeHtml(draft?.tags?.join("、"))}"></label>
    <fieldset><legend>分级提示</legend>
      <p class="margin-note">按从轻微到直接的顺序填写，发布至少需要一条。</p>
      ${[1, 2, 3, 4].map((n) => `<label>提示 ${n}<input name="hint" maxlength="160" value="${escapeHtml(draft?.hints[n - 1])}"></label>`).join("")}
    </fieldset>
    <div class="reader-actions">
      <button class="button" type="submit" name="action" value="save">保存草稿</button>
      <button class="button" type="submit" name="action" value="preview">预览</button>
      <button class="button button-primary" type="submit" name="action" value="publish">发布题目</button>
      <button class="button" type="submit" name="action" value="room">发布并开启异步开汤</button>
    </div>
    <p role="status" data-soup-feedback></p>
  </form><section class="detail-section soup-preview" data-soup-preview hidden></section>`;
  const form = content.querySelector("form");
  const feedback = form.querySelector("[role=status]");
  const preview = content.querySelector("[data-soup-preview]");
  const buttons = [...form.querySelectorAll("button")];
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const action = event.submitter?.value || "save";
    const data = new FormData(form);
    const payload = {
      title: data.get("title"), premise: data.get("premise"), solution: data.get("solution"),
      difficulty: data.get("difficulty"), hints: data.getAll("hint"),
      tags: data.get("tags").split(/[、，,]/).map((tag) => tag.trim()).filter(Boolean),
    };
    if (action === "preview") {
      preview.innerHTML = `<h2>题目预览</h2><h3>${escapeHtml(payload.title || "未命名题目")}</h3>
        <p class="work-meta">${soupLevels[payload.difficulty]}</p><p class="feature-text">${escapeHtml(payload.premise)}</p>
        <details><summary>查看提示</summary><ol>${payload.hints.filter((hint) => hint.trim()).map((hint) => `<li>${escapeHtml(hint)}</li>`).join("")}</ol></details>
        <details><summary>预览汤底</summary><p class="feature-text">${escapeHtml(payload.solution)}</p></details>`;
      preview.hidden = false;
      preview.scrollIntoView({ block: "nearest" });
      return;
    }
    buttons.forEach((button) => { button.disabled = true; });
    try {
      if (!draftId) {
        const saved = await communityRequest("/api/soups/draft", payload);
        draftId = saved.id;
        if (!content.isConnected) return;
        history.replaceState(null, "", `#/soups/${draftId}/edit`);
      } else if (action === "save") {
        await communityRequest(`/api/soups/${draftId}/save`, payload);
      }
      if (action === "publish" || action === "room") {
        await communityRequest(`/api/soups/${draftId}/publish`, { ...payload, mode: action === "room" ? "room" : "single" });
        if (content.isConnected) location.replace(`#/soups/${draftId}`);
      } else {
        feedback.textContent = "草稿已保存。";
      }
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      buttons.forEach((button) => { button.disabled = false; });
    }
  });
}

function showSoupHints(hints) {
  return hints.length ? `<section class="detail-section reading-width">
    <h2>分级提示</h2><ol class="soup-hints"></ol>
    <button class="button" type="button" data-soup-hint>查看提示 1</button>
  </section>` : "";
}

function showSoupDetail(content, puzzle) {
  const { id, difficulty, author, source, number, minutes, premise, hints } = puzzle;
  const heading = content.parentElement.querySelector("h1");
  heading.textContent = puzzle.title;
  document.title = `${puzzle.title} | ${archiveName}`;
  const single = puzzle.status === "single";
  content.innerHTML = `<div class="section-heading feature-lede">
    <p class="work-meta">${[number && `第 ${String(number).padStart(3, "0")} 题`, soupLevels[difficulty],
    source && `来源 ${escapeHtml(source)}`, author && `出题人 ${escapeHtml(author)}`, minutes && `约 ${minutes} 分钟`].filter(Boolean).join(" · ")}</p>
    <button class="button" type="button" data-soup-share>复制题目链接</button>
    </div><p class="margin-note" role="status" data-share-status></p>
    <section class="detail-section reading-width soup-premise">
      <h2>汤面</h2><p class="feature-text">${escapeHtml(premise)}</p>
    </section>
    ${showSoupHints(hints)}
    ${single ? `<section class="detail-section reading-width">
      <button class="button button-primary" type="button" data-soup-solution>揭晓汤底</button>
      <p role="status" data-soup-answer></p>
    </section>` : '<section class="detail-section" data-soup-room></section>'}`;
  const shareButton = content.querySelector("[data-soup-share]");
  const shareStatus = content.querySelector("[data-share-status]");
  shareButton.addEventListener("click", async () => {
    const url = new URL(`#/soups/${id}`, location.href).href;
    try {
      await navigator.clipboard.writeText(url);
      shareStatus.textContent = "题目链接已复制。";
    } catch {
      shareStatus.textContent = url;
    }
  });
  let hintIndex = 0;
  const hintButton = content.querySelector("[data-soup-hint]");
  hintButton?.addEventListener("click", () => {
    const note = document.createElement("li");
    note.textContent = hints[hintIndex++];
    content.querySelector(".soup-hints").append(note);
    hintButton.disabled = hintIndex === hints.length;
    hintButton.textContent = hintButton.disabled ? "提示已全部展开" : `查看提示 ${hintIndex + 1}`;
  });
  if (!single) {
    connectSoupRoom(content.querySelector("[data-soup-room]"), puzzle);
    return;
  }
  const button = content.querySelector("[data-soup-solution]");
  const answer = content.querySelector("[data-soup-answer]");
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      const result = await communityRequest(`/api/soups/${id}/solution`, {});
      answer.textContent = result.solution;
      answer.classList.add("feature-text");
      button.textContent = "汤底已揭晓";
    } catch (error) {
      answer.textContent = error.message;
      button.disabled = false;
    }
  });
}

const soupReplies = { yes: "是", no: "否", irrelevant: "无关" };

function connectSoupRoom(room, initial) {
  const endpoint = `/api/soups/${initial.id}`;
  let puzzle = initial;
  let busy = false;

  function paint() {
    const isOpen = puzzle.status === "open";
    const host = puzzle.owner;
    room.innerHTML = `<div class="section-heading"><h2>异步开汤</h2><span class="room-state">${soupStatus[puzzle.status]}</span></div>
      <button class="button" type="button" data-room-action="refresh">刷新问答</button>
      <p class="margin-note" role="status" data-room-status></p>
      ${isOpen && host ? `<details class="room-answer"><summary>查看主持汤底</summary>
        <p class="feature-text">${escapeHtml(puzzle.solution)}</p></details>` : ""}
      ${isOpen && !host ? (puzzle.signedIn ? `<form class="comment-form room-form" data-room-form="ask">
        <label>你的问题<textarea name="question" rows="2" maxlength="300" required placeholder="例如：灯光的位置重要吗？"></textarea></label>
        <button class="button button-primary" type="submit">提交问题</button></form>`
        : `<p><a class="text-link" href="${soupAuthLink("soups/" + puzzle.id)}">登录后提问</a></p>`) : ""}
      ${puzzle.questions.length ? `<ol class="comment-list room-questions">${puzzle.questions.map((question) => `<li>
        <header><strong>${escapeHtml(question.username)}</strong><time datetime="${question.created}">${commentDate.format(new Date(question.created))}</time></header>
        <p class="feature-text">${escapeHtml(question.question)}</p>
        ${question.answer ? `<p class="room-reply">出题人回复：<strong>${soupReplies[question.answer]}</strong>${question.correct ? " · 猜中" : ""}</p>`
          : '<p class="margin-note">等待出题人回复。回复后公开。</p>'}
        ${isOpen && host && !question.answer ? `<form class="comment-form room-form room-reply-form" data-room-form="reply" data-question-id="${question.id}">
          <label>出题人回复<select name="answer" required><option value="" disabled selected>请选择</option>${Object.entries(soupReplies).map(([value, label]) =>
            `<option value="${value}">${label}</option>`).join("")}</select></label>
          <label class="spoiler-toggle"><input type="checkbox" name="correct">猜中并公开汤底</label>
          <button class="button" type="submit">回复</button></form>` : ""}
      </li>`).join("")}</ol>` : '<p class="margin-note">还没有可查看的问答。</p>'}
      ${isOpen && host ? '<button class="button" type="button" data-room-action="reveal">结束开汤并公开汤底</button>' : ""}
      ${!isOpen ? `<div class="room-answer"><h3>汤底</h3><p class="feature-text">${escapeHtml(puzzle.solution)}</p></div>` : ""}`;
  }

  async function update(action, payload) {
    if (busy) return;
    busy = true;
    const buttons = [...room.querySelectorAll("button")];
    buttons.forEach((button) => { button.disabled = true; });
    const draftQuestion = action === "refresh" ? room.querySelector("[name=question]")?.value : undefined;
    const focusButton = room.contains(document.activeElement);
    try {
      puzzle = action === "refresh" ? await communityRequest(endpoint) : await communityRequest(`${endpoint}/${action}`, payload);
      if (!room.isConnected) return;
      paint();
      const message = { refresh: "问答已刷新。", ask: "问题已提交。", reply: "回复已保存。", reveal: "汤底已公开。" };
      room.querySelector("[data-room-status]").textContent = message[action];
      const input = room.querySelector("[name=question]");
      if (input && draftQuestion !== undefined) input.value = draftQuestion;
      if (focusButton) room.querySelector("[data-room-action=refresh]").focus({ preventScroll: true });
    } catch (error) {
      room.querySelector("[data-room-status]").textContent = error.message;
    } finally {
      busy = false;
      buttons.forEach((button) => { button.disabled = false; });
    }
  }

  room.addEventListener("click", (event) => {
    const button = event.target.closest("[data-room-action]");
    if (button) void update(button.dataset.roomAction, {});
  });
  room.addEventListener("soup-account-change", ({ detail: focusQuestion }) => {
    void update("refresh").then(() => {
      if (focusQuestion && !accountDialog.open) room.querySelector('[name="question"]')?.focus({ preventScroll: true });
    });
  });
  room.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.target;
    const data = new FormData(form);
    if (form.dataset.roomForm === "ask") void update("ask", { question: data.get("question") });
    else void update("reply", {
      questionId: Number(form.dataset.questionId), answer: data.get("answer"), correct: data.has("correct"),
    });
  });
  paint();
}

async function connectSoupPage(page, id, extra) {
  const content = page.querySelector("[data-soup-content]");
  const editor = id === "new" || extra === "edit";
  if (!onlineCommunity) {
    content.textContent = "通过「打开网站.cmd」启动 Cross 后可游玩或创作海龟汤。";
    return;
  }
  try {
    if (id === "new") {
      const account = await readReaderAccount();
      if (!content.isConnected) return;
      if (account.user) showSoupEditor(content);
      else content.innerHTML = `<a class="button button-primary" href="${soupAuthLink("soups/new")}">登录后创作</a>`;
      return;
    }
    const value = await communityRequest("/api/soups" + (id ? "/" + id : ""));
    if (!content.isConnected) return;
    if (!id) showSoupCatalog(content, value);
    else if (editor && value.status === "draft") showSoupEditor(content, value);
    else if (value.status === "draft") location.replace(`#/soups/${id}/edit`);
    else if (editor) location.replace(`#/soups/${id}`);
    else showSoupDetail(content, value);
  } catch (error) {
    content.textContent = error.message;
  }
}
