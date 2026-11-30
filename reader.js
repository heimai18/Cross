const markLabels = { want: "想看", seen: "已看" };
const accountEndpoint = "/api/account";
const mastheadGuest = document.querySelector("[data-guest-links]");
const mastheadReader = document.querySelector("[data-reader-links]");
const mastheadReaderName = mastheadReader.querySelector("[data-masthead-reader]");
const mastheadLogout = mastheadReader.querySelector("[data-masthead-logout]");
const mastheadFeedback = document.querySelector("[data-masthead-feedback]");
let accountRead;
let signingOut;

function readReaderAccount() {
  if (!accountRead) accountRead = communityRequest(accountEndpoint).finally(() => { accountRead = undefined; });
  return accountRead;
}

function paintMastheadReader(user) {
  mastheadGuest.hidden = Boolean(user);
  mastheadReader.hidden = !user;
  mastheadReaderName.textContent = user?.username ?? "";
  mastheadReaderName.title = mastheadReaderName.textContent;
}

function signOutReader() {
  if (signingOut) return signingOut;
  signingOut = communityRequest(accountEndpoint + "/logout", {}).then((account) => {
    const focusMasthead = document.activeElement === mastheadLogout;
    paintMastheadReader(account.user);
    if (main.querySelector(".reader-page")) {
      if (location.hash === readerLink("login")) render(true);
      else location.replace(readerLink("login"));
      return;
    }
    const marks = main.querySelector("[data-work-marks]");
    if (marks) void connectWorkMarks(marks, workIndex.get(marks.dataset.workMarks), account);
    if (main.querySelector(".soup-page, .guestbook-page")) render(false);
    if (focusMasthead) mastheadGuest.querySelector(".masthead-login").focus({ preventScroll: true });
  }).finally(() => { signingOut = undefined; });
  return signingOut;
}

function connectMastheadAccount() {
  if (!onlineCommunity) return;
  void readReaderAccount().then(({ user }) => paintMastheadReader(user)).catch(() => {});
  mastheadLogout.addEventListener("click", async () => {
    mastheadFeedback.textContent = "";
    mastheadLogout.disabled = true;
    try {
      await signOutReader();
    } catch {
      mastheadFeedback.textContent = "暂时无法退出登录，请稍后再试。";
    } finally {
      mastheadLogout.disabled = false;
    }
  });
}

function pendingMark(params) {
  const work = params.get("work");
  const status = params.get("mark");
  return workIndex.has(work) && Object.hasOwn(markLabels, status) ? { work, status } : null;
}

function readerLink(screen, mark) {
  return "#/archive/" + screen + (mark ? "?" + new URLSearchParams({ work: mark.work, mark: mark.status }) : "");
}

function readerPage() {
  return `<section class="chapter reader-page">
    <h1>个人档案</h1>
    <div data-reader-content><p class="page-intro" role="status">正在读取档案…</p></div>
  </section>`;
}

function connectReaderForm(content, screen, mark, next) {
  const register = screen === "register";
  const title = register ? "创建账号" : "登录";
  const message = mark
    ? `登录后将《${workIndex.get(mark.work).title}》标为「${markLabels[mark.status]}」。`
    : next === "guestbook"
      ? "登录后即可在留言区发表留言。"
      : "登录后即可在不同设备上查看自己的想看和已看记录。";
  const switchScreen = readerLink(register ? "login" : "register", mark) + (next ? "?" + new URLSearchParams({ next }) : "");
  content.innerHTML = `<p class="page-intro">${message}</p>
    <form class="reader-form" aria-label="${title}">
      <h2>${title}</h2>
      <label>用户名<input name="username" autocomplete="username" spellcheck="false" autocapitalize="none"
        maxlength="24" minlength="3" pattern="[A-Za-z0-9_]{3,24}" required></label>
      ${register ? '<p class="margin-note">使用 3 至 24 位字母、数字或下划线。</p>' : ""}
      <label>密码<input type="password" name="password" autocomplete="${register ? "new-password" : "current-password"}"
        maxlength="128" minlength="8" required></label>
      ${register ? '<p class="margin-note">使用 8 至 128 个字符。</p>' : ""}
      <div class="reader-actions">
        <button class="button button-primary" type="submit">${title}</button>
        <a class="text-link" href="${switchScreen}">${register ? "已有账号，去登录" : "创建账号"}</a>
      </div>
      <p class="margin-note" role="status"></p>
    </form>`;

  const form = content.querySelector("form");
  const submit = form.querySelector("button");
  const feedback = form.querySelector("[role=status]");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    const values = new FormData(form);
    const body = { username: values.get("username"), password: values.get("password") };
    if (mark) body.mark = mark;
    submit.disabled = true;
    feedback.textContent = register ? "正在创建账号…" : "正在登录…";
    try {
      const account = await communityRequest(accountEndpoint + (register ? "/register" : "/login"), body);
      paintMastheadReader(account.user);
      if (!content.isConnected) return;
      const destination = mark ? `#/works/${mark.work}` : next ? `#/${next}` : "#/archive";
      if (location.hash === destination) render(true);
      else location.replace(destination);
    } catch (error) {
      feedback.textContent = error.message;
      submit.disabled = false;
    }
  });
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
        return connectReaderForm(content, "login", null);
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

async function connectReaderPage(page, screen, params) {
  const content = page.querySelector("[data-reader-content]");
  if (!onlineCommunity) {
    content.textContent = "请通过「打开网站.cmd」启动 Cross，再登录使用个人档案。";
    return;
  }
  try {
    const account = await readReaderAccount();
    if (!page.isConnected) return;
    if (account.user) connectReaderArchive(content, account);
    else {
      const mark = pendingMark(params);
      const next = params.get("next");
      const validNext = next === "guestbook" || /^soups\/[a-z0-9-]+$/.test(next ?? "");
      connectReaderForm(content, screen, mark, !mark && validNext ? next : undefined);
    }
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
    </div>
    <p class="margin-note" role="status"></p>`;
  const status = container.querySelector("[role=status]");
  const buttons = [...container.querySelectorAll("[data-mark]")];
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
        location.hash = readerLink("login", intended);
        return;
      }
      const next = current === intended.status ? null : intended.status;
      buttons.forEach((item) => { item.disabled = true; });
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
          location.hash = readerLink("login", next ? intended : null);
          return;
        }
        status.textContent = error.message;
        paint();
        button.focus();
      }
    });
  }
}
