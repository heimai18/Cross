const markLabels = { want: "想看", seen: "已看" };
const accountEndpoint = "/api/account";
const mastheadGuest = document.querySelector("[data-guest-links]");
const mastheadReader = document.querySelector("[data-reader-links]");
const mastheadReaderName = mastheadReader.querySelector("[data-masthead-reader]");
const accountDialog = document.querySelector(".account-dialog");
const accountForm = accountDialog.querySelector("form");
const accountClose = accountDialog.querySelector(".account-close");
const accountSwitch = accountDialog.querySelector(".account-switch");
const accountSubmit = accountForm.querySelector('[type="submit"]');
const accountFeedback = accountForm.querySelector('[role="status"]');
let accountRead;
let signingOut;
let dialogContext;
let authenticating = false;

function readReaderAccount() {
  if (!accountRead) accountRead = communityRequest(accountEndpoint).finally(() => { accountRead = undefined; });
  return accountRead;
}

function paintMastheadReader(user) {
  mastheadGuest.hidden = Boolean(user);
  mastheadReader.hidden = !user;
  mastheadReaderName.textContent = user?.username ?? "";
  mastheadReaderName.title = mastheadReaderName.textContent;
  mastheadReaderName.setAttribute("aria-label", user ? `个人档案 · ${user.username}` : "个人档案");
}

function signOutReader() {
  if (signingOut) return signingOut;
  signingOut = communityRequest(accountEndpoint + "/logout", {}).then((account) => {
    paintMastheadReader(account.user);
    refreshReaderViews(account);
    main.querySelector("[data-reader-content] .button-primary")?.focus({ preventScroll: true });
  }).finally(() => { signingOut = undefined; });
  return signingOut;
}

function connectMastheadAccount() {
  if (!onlineCommunity) return;
  void readReaderAccount().then(({ user }) => paintMastheadReader(user)).catch(() => {});
}

function pendingMark(params) {
  const work = params.get("work");
  const status = params.get("mark");
  return workIndex.has(work) && Object.hasOwn(markLabels, status) ? { work, status } : null;
}

function readerLink(screen) { return "#/archive/" + screen; }

function readerAuthOptions(hash) {
  const [path, query] = hash.split("?", 2);
  const screen = path === readerLink("login") ? "login" : path === readerLink("register") ? "register" : null;
  if (!screen) return null;
  const params = new URLSearchParams(query);
  const mark = pendingMark(params);
  const next = params.get("next") ?? "";
  return { screen, mark, next: !mark && (next === "guestbook" || /^soups\/[a-z0-9-]+$/.test(next)) ? next : "" };
}

document.addEventListener("click", (event) => {
  const link = event.target.closest("a[href]");
  if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const href = link.getAttribute("href");
  if (!href.startsWith("#/archive/")) return;
  const options = readerAuthOptions(href);
  if (options) {
    event.preventDefault();
    openReaderDialog({ ...options, trigger: link });
  }
});

function readerPage() {
  return `<section class="chapter reader-page">
    <header class="page-panel"><h1>个人档案</h1></header>
    <div data-reader-content><p class="page-intro" role="status">正在读取档案…</p></div>
  </section>`;
}

function setReaderDialogScreen(screen) {
  dialogContext.screen = screen;
  const register = screen === "register";
  accountDialog.querySelector("h2").textContent = accountSubmit.textContent = register ? "创建账号" : "登录";
  accountSwitch.textContent = register ? "已有账号，去登录" : "还没有账号，去注册";
  accountForm.elements.password.autocomplete = register ? "new-password" : "current-password";
  accountForm.elements.password.value = "";
  accountForm.querySelectorAll("[data-register-hint]").forEach((hint) => { hint.hidden = !register; });
  accountFeedback.textContent = "";
}

function openReaderDialog({
  screen = "login", trigger = document.activeElement, mark = null, next = "", rankWork = "", personalRanking = false,
} = {}) {
  if (accountDialog.open || authenticating) return;
  accountForm.reset();
  dialogContext = { trigger, mark, next, rankWork, hash: location.hash };
  const note = accountDialog.querySelector("#account-dialog-note");
  note.textContent = "登录后可管理个人档案，参与网站交流。";
  if (mark) note.textContent = `登录后将《${workIndex.get(mark.work).title}》标为「${markLabels[mark.status]}」。`;
  else if (rankWork) note.textContent = `登录后将《${workIndex.get(rankWork).title}》加入个人排行。`;
  else if (personalRanking) note.textContent = "登录后可建立并查看自己的排行。";
  else if (next === "guestbook") note.textContent = "登录后可在留言室发表留言。";
  else if (next.startsWith("soups/")) note.textContent = "登录后可继续海龟汤操作。";
  setReaderDialogScreen(screen);
  accountSubmit.disabled = !onlineCommunity;
  if (!onlineCommunity) accountFeedback.textContent = "请通过「打开网站.cmd」启动 Cross 后使用账号。";
  accountDialog.showModal();
}

accountClose.addEventListener("click", () => accountDialog.close());
accountSwitch.addEventListener("click", () => {
  setReaderDialogScreen(dialogContext.screen === "login" ? "register" : "login");
  if (!onlineCommunity) accountFeedback.textContent = "请通过「打开网站.cmd」启动 Cross 后使用账号。";
  accountForm.elements.username.focus();
});
accountDialog.addEventListener("keydown", (event) => {
  if (event.key !== "Tab") return;
  const last = accountSwitch.disabled ? accountForm.elements.password : accountSwitch;
  const boundary = event.shiftKey ? accountClose : last;
  if (document.activeElement !== boundary) return;
  event.preventDefault();
  (event.shiftKey ? last : accountClose).focus();
});
accountDialog.addEventListener("close", () => {
  if (accountDialog.open) return;
  const { trigger, hash, mark, rankWork } = dialogContext;
  accountForm.reset();
  if (location.hash !== hash) return;
  if (trigger?.getClientRects().length) trigger.focus({ preventScroll: true });
  else if (mastheadGuest.contains(trigger)) mastheadReaderName.focus({ preventScroll: true });
  else {
    const updatedMark = mark && main.querySelector(`[data-mark="${mark.status}"]`);
    const updatedRank = rankWork && main.querySelector("[data-work-rank]");
    if (updatedMark || updatedRank) (updatedMark || updatedRank).focus({ preventScroll: true });
    else if (!main.contains(document.activeElement)) main.focus({ preventScroll: true });
  }
});
accountForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (accountSubmit.disabled) return;
  const { screen, mark, next, hash, rankWork } = dialogContext;
  const values = new FormData(accountForm);
  const body = { username: values.get("username"), password: values.get("password") };
  if (mark) body.mark = mark;
  if (rankWork) body.rankWork = rankWork;
  authenticating = accountSubmit.disabled = accountSwitch.disabled = true;
  accountFeedback.textContent = screen === "register" ? "正在创建账号…" : "正在登录…";
  try {
    const account = await communityRequest(accountEndpoint + "/" + screen, body);
    const continueAction = accountDialog.open && location.hash === hash;
    paintMastheadReader(account.user);
    if (accountDialog.open) accountDialog.close();
    const path = location.hash.slice(2).split("?")[0];
    if (continueAction && next && next !== path) location.hash = "#/" + next;
    else {
      refreshReaderViews(account, continueAction ? next : "");
      if (continueAction && mark && path === "works/" + mark.work) {
        const status = main.querySelector("[data-work-marks] [role=status]");
        if (status) status.textContent = `已标为「${markLabels[mark.status]}」。`;
      }
      if (continueAction && rankWork && path === "works/" + rankWork) {
        main.querySelector("[data-work-rank]")?.focus({ preventScroll: true });
        const status = main.querySelector("[data-work-marks] [role=status]");
        if (status) status.textContent = "已加入个人排行。";
      }
    }
  } catch (error) {
    accountFeedback.textContent = error.message;
  } finally {
    authenticating = accountSubmit.disabled = accountSwitch.disabled = false;
  }
});

function showReaderGate(content) {
  content.innerHTML = `<p class="page-intro">登录后可查看自己的想看和已看记录。</p>
    <div class="reader-actions">
      <a class="button button-primary" href="${readerLink("login")}">登录</a>
      <a class="button" href="${readerLink("register")}">注册</a>
    </div>`;
}

function refreshReaderViews(account, next = "") {
  const reader = main.querySelector("[data-reader-content]");
  if (reader) {
    if (account.user) connectReaderArchive(reader, account);
    else showReaderGate(reader);
  }
  const marks = main.querySelector("[data-work-marks]");
  if (marks) void connectWorkMarks(marks, workIndex.get(marks.dataset.workMarks), account);
  const rankings = main.querySelector(".rankings-page");
  if (rankings) rankings.dispatchEvent(new CustomEvent("reader-account-change", { detail: account }));
  const guestbook = main.querySelector(".guestbook-page");
  if (guestbook) void connectGuestbook(guestbook, Boolean(account.user)).then(() => {
    if (next === "guestbook" && !accountDialog.open) guestbook.querySelector("[name=body]")?.focus({ preventScroll: true });
  });
  const soup = main.querySelector(".soup-page");
  const room = soup?.querySelector("[data-soup-room]");
  if (room) room.dispatchEvent(new CustomEvent("soup-account-change", { detail: Boolean(next) }));
  else if (soup && !soup.querySelector("[data-soup-solution]")) {
    const [, id, extra] = location.hash.slice(2).split("?")[0].split("/");
    void connectSoupPage(soup, id, extra);
  }
}

function connectReaderArchive(content, account) {
  content.innerHTML = `<div class="reader-heading">
      <p class="page-intro">登录账号 <strong data-reader-name></strong></p>
      <button class="button" type="button" data-logout>退出登录</button>
    </div>
    <div class="reader-toolbar">
      <div class="ranking-switch" role="group" aria-label="档案分类">
        <button type="button" data-tab="want" aria-pressed="true">想看</button>
        <button type="button" data-tab="seen" aria-pressed="false">已看</button>
      </div>
      <label class="reader-media">媒介<select name="type">${mediaOptions()}</select></label>
    </div>
    <p class="result-count" role="status"></p>
    <div data-reader-results></div>`;

  content.querySelector("[data-reader-name]").textContent = account.user.username;
  const select = content.querySelector("select");
  const status = content.querySelector("[role=status]");
  const output = content.querySelector("[data-reader-results]");
  const tabs = [...content.querySelectorAll("[data-tab]")];
  const logout = content.querySelector("[data-logout]");
  let tab = "want";
  let busy = false;

  function paint() {
    tabs.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.tab === tab)));
    const entries = account.marks.filter((entry) => entry.status === tab)
      .filter((entry) => !select.value || workIndex.get(entry.work).type === select.value);
    const other = tab === "want" ? "seen" : "want";
    status.textContent = `共 ${entries.length} 部作品`;
    output.innerHTML = entries.length ? `<ul class="reader-list">${entries.map(({ work, updated }) => `<li class="reader-item">
      ${compactWorkLink(workIndex.get(work), { details: `<span class="compact-stat">标记于 ${shortDate.format(new Date(updated))}</span>` })}
      <div class="reader-actions" data-reader-work="${work}">
        <button class="button" type="button" data-new-mark="${other}">改为${markLabels[other]}</button>
        <button class="button" type="button" data-new-mark="">取消标记</button>
      </div>
    </li>`).join("")}</ul>` : `<p class="empty-state">这里还没有「${markLabels[tab]}」作品。<a class="text-link" href="#/works">浏览作品</a></p>`;
  }

  tabs.forEach((button) => button.addEventListener("click", () => {
    tab = button.dataset.tab;
    paint();
  }));
  select.addEventListener("change", paint);
  output.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-new-mark]");
    if (!button || busy) return;
    const work = button.closest("[data-reader-work]").dataset.readerWork;
    const next = button.dataset.newMark || null;
    busy = button.disabled = true;
    try {
      account = await communityRequest(accountEndpoint + "/marks", { work, status: next });
      if (!content.isConnected) return;
      paint();
      tabs.find((item) => item.dataset.tab === tab).focus();
      status.textContent = next ? `已改为「${markLabels[next]}」。${status.textContent}` : `已取消标记。${status.textContent}`;
    } catch (error) {
      if (error.status === 401) {
        paintMastheadReader(null);
        button.disabled = false;
        openReaderDialog({ trigger: button });
        return;
      }
      status.textContent = error.message;
      button.disabled = false;
    } finally {
      busy = false;
    }
  });
  logout.addEventListener("click", async () => {
    if (busy) return;
    busy = logout.disabled = true;
    try {
      await signOutReader();
    } catch (error) {
      status.textContent = error.message;
      busy = logout.disabled = false;
    }
  });
  paint();
}

async function connectReaderPage(page) {
  const content = page.querySelector("[data-reader-content]");
  if (!onlineCommunity) {
    content.textContent = "请通过「打开网站.cmd」启动 Cross，再登录使用个人档案。";
    return;
  }
  try {
    const account = await readReaderAccount();
    if (!page.isConnected) return;
    if (account.user) connectReaderArchive(content, account);
    else showReaderGate(content);
  } catch {
    content.textContent = "暂时无法读取个人档案，请刷新重试。";
  }
}

async function connectWorkMarks(container, work, knownAccount) {
  if (!onlineCommunity) {
    container.innerHTML = '<a class="text-link" href="#/archive">个人档案</a>';
    return;
  }
  container.innerHTML = `<div class="reader-actions" role="group" aria-label="标记作品">
      <button class="button" type="button" data-mark="want" aria-pressed="false" disabled>加入想看</button>
      <button class="button" type="button" data-mark="seen" aria-pressed="false" disabled>标为已看</button>
      <button class="button" type="button" data-work-rank disabled>加入个人排行</button>
    </div>
    <p class="margin-note" role="status"></p>`;
  const status = container.querySelector("[role=status]");
  const buttons = [...container.querySelectorAll("[data-mark]")];
  const rankButton = container.querySelector("[data-work-rank]");
  const controls = [...buttons, rankButton];
  let account;
  let current;
  function paint() {
    current = account.marks.find((entry) => entry.work === work.id)?.status;
    for (const button of buttons) {
      const active = button.dataset.mark === current;
      button.setAttribute("aria-pressed", String(active));
      button.textContent = active ? markLabels[current] + " · 取消标记" : button.dataset.mark === "want" ? "加入想看" : "标为已看";
      button.disabled = false;
    }
    rankButton.textContent = account.ranking?.includes(work.id) ? "查看个人排行" : "加入个人排行";
    rankButton.disabled = false;
  }

  try {
    account = knownAccount ?? await readReaderAccount();
    if (!container.isConnected) return;
    paint();
  } catch {
    status.textContent = "个人标记暂不可用。";
    return;
  }
  for (const button of buttons) {
    button.addEventListener("click", async () => {
      const intended = { work: work.id, status: button.dataset.mark };
      if (!account.user) {
        openReaderDialog({ trigger: button, mark: intended });
        return;
      }
      const next = current === intended.status ? null : intended.status;
      controls.forEach((item) => { item.disabled = true; });
      try {
        account = await communityRequest(accountEndpoint + "/marks", { ...intended, status: next });
        if (!button.isConnected) return;
        paint();
        button.focus();
        status.textContent = next ? `已加入「${markLabels[next]}」。` : "已取消标记。";
      } catch (error) {
        if (!button.isConnected) return;
        if (error.status === 401) {
          paintMastheadReader(null);
          account = { user: null, marks: [], ranking: [] };
          paint();
          openReaderDialog({ trigger: button, mark: next ? intended : null });
          return;
        }
        status.textContent = error.message;
        paint();
        button.focus();
      }
    });
  }
  rankButton.addEventListener("click", async () => {
    const workId = work.id;
    if (!account.user) {
      openReaderDialog({ trigger: rankButton, rankWork: workId });
      return;
    }
    if (account.ranking?.includes(workId)) {
      location.hash = "#/rankings?mode=personal";
      return;
    }
    controls.forEach((item) => { item.disabled = true; });
    try {
      account = await communityRequest(accountEndpoint + "/ranking", { action: "add", work: workId });
      if (!container.isConnected) return;
      status.textContent = "已加入个人排行。";
    } catch (error) {
      if (!container.isConnected) return;
      if (error.status === 401) {
        paintMastheadReader(null);
        account = { user: null, marks: [], ranking: [] };
        openReaderDialog({ trigger: rankButton, rankWork: workId });
      } else status.textContent = error.message;
    } finally {
      if (container.isConnected) paint();
    }
  });
}
