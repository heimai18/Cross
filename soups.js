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
  return `<section class="chapter soup-page">
    ${id || editor ? '<a class="back-link" href="#/soups">海龟汤</a>' : ""}
    <h1>${title}</h1>
    <div data-soup-content><p role="status">正在读取海龟汤…</p></div>
  </section>`;
}

function soupCard(puzzle) {
  const tags = [soupLevels[puzzle.difficulty], puzzle.minutes ? `约 ${puzzle.minutes} 分钟` : soupStatus[puzzle.status]];
  return `<li><a class="feature-card" href="#/soups/${puzzle.id}">
    <span class="work-meta">${tags.filter(Boolean).join(" · ")}</span>
    <h3>${escapeHtml(puzzle.title)}</h3>
    <p>${escapeHtml(puzzle.premise)}</p>
  </a></li>`;
}

function showSoupCatalog(content, { featured, published, drafts, signedIn }) {
  content.innerHTML = `<div class="section-heading feature-lede">
    <p class="page-intro">读汤面，从几个看似矛盾的细节推回整个故事。</p>
    <a class="button button-primary" href="${signedIn ? "#/soups/new" : soupAuthLink("soups/new")}">创作题目</a>
  </div>
  <section class="detail-section"><h2>精选原创</h2><ul class="feature-grid">${featured.map(soupCard).join("")}</ul></section>
  ${drafts.length ? `<section class="detail-section"><h2>我的草稿</h2><ul class="soup-drafts">${drafts.map((draft) =>
    `<li><a class="text-link" href="#/soups/${draft.id}/edit">${escapeHtml(draft.title || "未命名题目")}</a> <small>更新于 ${shortDate.format(new Date(draft.updated))}</small></li>`).join("")}</ul></section>` : ""}
  <section class="detail-section"><h2>玩家创作</h2>${published.length
    ? `<ul class="feature-grid">${published.map(soupCard).join("")}</ul>`
    : '<p class="empty-state">还没有玩家发布题目。</p>'}</section>`;
}

function showSoupEditor(content, draft) {
  let draftId = draft?.id;
  content.innerHTML = `<form class="reader-form soup-editor" aria-label="题目创作表单">
    <label>标题<input name="title" maxlength="72" value="${escapeHtml(draft?.title)}"></label>
    <label>难度<select name="difficulty">${Object.entries(soupLevels).map(([id, label]) =>
      `<option value="${id}"${draft?.difficulty === id ? " selected" : ""}>${label}</option>`).join("")}</select></label>
    <label>汤面<textarea name="premise" rows="4" maxlength="1000">${escapeHtml(draft?.premise)}</textarea></label>
    <label>汤底<textarea name="solution" rows="5" maxlength="1300">${escapeHtml(draft?.solution)}</textarea></label>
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
  const { id, difficulty, author, minutes, premise, hints } = puzzle;
  const heading = content.parentElement.querySelector("h1");
  heading.textContent = puzzle.title;
  document.title = `${puzzle.title} | ${archiveName}`;
  const single = puzzle.status === "single";
  content.innerHTML = `<div class="section-heading feature-lede">
    <p class="work-meta">${[soupLevels[difficulty], author && `出题人 ${escapeHtml(author)}`, minutes && `约 ${minutes} 分钟`].filter(Boolean).join(" · ")}</p>
    <button class="button" type="button" data-soup-share>复制题目链接</button>
    </div><p class="margin-note" role="status" data-share-status></p>
    <section class="detail-section reading-width">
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
