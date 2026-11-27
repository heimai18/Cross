import { readFileSync } from "node:fs";

const styles = readFileSync(new URL("./report.css", import.meta.url), "utf8");
const dateFormat = new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium", timeStyle: "medium", timeZone: "Asia/Shanghai",
});
const codeLabels = { "?": "未跟踪", A: "新增", M: "修改", D: "删除", R: "重命名", C: "复制", T: "类型变更" };

function escapeHtml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function fileGroup(title, files, empty, conflicts = false) {
  return `
    <section class="file-group">
      <h3>${title} <span>${files.length}</span></h3>
      ${files.length ? `<ul class="entries">${files.map(({ path, from, code }) => `
        <li><span class="file-code">${conflicts ? "冲突 " + escapeHtml(code) : (codeLabels[code] ?? escapeHtml(code))}</span>
        <span class="file-path">${from ? escapeHtml(from) + " → " : ""}${escapeHtml(path)}</span></li>`).join("")}</ul>`
        : `<p class="muted">${empty}</p>`}
    </section>`;
}

export function renderState(state, updatedAt) {
  const stamp = `<p class="stamp">报告更新时间 <time datetime="${updatedAt}">${dateFormat.format(new Date(updatedAt))}</time></p>`;
  if (!state) {
    return `<h1>暂时无法读取 Git 状态</h1><p>请确认 Git 已安装，并且面板仍在原项目目录中运行。</p>${stamp}`;
  }
  const { branch, head, upstream, ahead, behind, stash, untracked, unstaged, staged, conflicts, commits, branches, operation } = state;
  const current = branch || "游离 HEAD";
  const workingCount = untracked.length + unstaged.length;
  const headline = conflicts.length ? `有 ${conflicts.length} 个文件存在冲突`
    : workingCount || staged.length ? "有尚未提交的改动" : "当前没有待提交的改动";
  const latest = commits[0];
  return `
    <div class="overview">
      <div><p class="branch">当前分支 <code>${escapeHtml(current)}</code></p><h1>${headline}</h1>${stamp}</div>
      <div class="sync">
        <h2>远程同步</h2>
        ${upstream ? `<p><code>${escapeHtml(upstream)}</code></p>
          <p>本地领先 ${ahead} 笔，落后 ${behind} 笔</p><small>依据上次从远程获取的记录</small>`
          : "<p>当前分支未关联远程跟踪分支</p>"}
      </div>
    </div>
    ${operation ? `<p class="notice">${operation}</p>` : ""}
    ${conflicts.length ? fileGroup("需要解决的冲突", conflicts, "", true) : ""}
    <ol class="flow" aria-label="版本管理流程">
      <li><h2>工作区</h2><strong>${workingCount}</strong><p>${untracked.length} 个未跟踪 · ${unstaged.length} 个未暂存</p></li>
      <li><h2>暂存区</h2><strong>${staged.length}</strong><p>已选入下一次提交的文件</p></li>
      <li><h2>版本记录</h2><strong>${latest ? `<code>${escapeHtml(latest.hash)}</code>` : "还没有提交"}</strong>
      <p>${latest ? escapeHtml(latest.subject) : "提交后会在这里显示版本号"}</p></li>
    </ol>
    <div class="file-details" aria-label="文件明细">
      ${fileGroup("未跟踪", untracked, "没有新文件")}
      ${fileGroup("未暂存", unstaged, "没有改动")}
      ${fileGroup("已暂存", staged, "没有待提交的文件")}
    </div>
    <div class="history">
      <section>
        <h2>最近的提交</h2>
        ${commits.length ? `<ol class="commits">${commits.map(({ hash, date, subject }) => `
          <li><div><code>${escapeHtml(hash)}</code> <span>${escapeHtml(subject || "无提交说明")}</span></div>
          <time datetime="${escapeHtml(date)}">${dateFormat.format(new Date(date))}</time></li>`).join("")}</ol>`
          : `<p class="muted">${head ? "没有读到提交记录" : "当前分支尚未提交"}</p>`}
      </section>
      <section>
        <h2>本地分支</h2>
        <ul class="branches">${branches.map(({ name, hash }) => `
          <li><code>${escapeHtml(name)}</code> <span>${name === branch ? "当前 · " : ""}${escapeHtml(hash)}</span></li>`).join("")}</ul>
        <p class="muted">暂藏（stash） ${stash} 笔</p>
      </section>
    </div>`;
}

export function reportPage({ repository, content, liveToken = "" }) {
  const liveScript = liveToken ? `<script>
    const panel = document.querySelector("main");
    const connection = document.querySelector("#connection");
    const stop = document.querySelector("#stop");
    let revision;
    let stopped = false;

    async function refresh() {
      try {
        const response = await fetch("/api/status", { cache: "no-store" });
        if (!response.ok) throw new Error("无法读取");
        const data = await response.json();
        const prior = revision;
        if (prior !== data.revision) {
          panel.innerHTML = data.content;
          revision = data.revision;
        }
        connection.textContent = data.ok
          ? (data.reportSaved ? "自动更新中" : "在线状态已更新，报告未保存")
          : "暂时无法读取 Git";
        if (prior && prior !== revision && data.ok) document.querySelector("#updated").textContent =
          "Git 状态已更新，" + new Date().toLocaleTimeString("zh-CN");
      } catch {
        connection.textContent = "面板已断开，双击启动文件重新连接";
      } finally {
        if (!stopped) setTimeout(refresh, 2000);
      }
    }
    stop.addEventListener("click", async () => {
      stop.disabled = true;
      try {
        const response = await fetch("/api/stop", { method: "POST", headers: { "X-Dashboard-Token": "${liveToken}" } });
        if (!response.ok) throw new Error("无法停止");
        stopped = true;
        connection.textContent = "自动更新已停止";
      } catch {
        stop.disabled = false;
        connection.textContent = "未能停止，请重试";
      }
    });
    refresh();
  </script>` : "";

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Git 状态 · ${escapeHtml(repository)}</title>
  <style>${styles}</style>
</head>
<body>
  <header>
    <div class="shell top-bar"><p><strong>Git 状态</strong> <span>${escapeHtml(repository)}</span></p>
      ${liveToken ? '<div class="monitor"><span id="connection">正在连接</span><button type="button" id="stop">停止自动更新</button></div>'
        : '<span>最近一次保存的报告</span>'}
    </div>
  </header>
  <main class="shell">${content}</main>
  <footer class="shell">${liveToken
    ? '面板每 2 秒检查 Git。状态变化后，项目目录里的「Git 状态报告.html」也会更新。'
    : '双击项目里的「打开 Git 状态.cmd」即可查看实时状态。'}</footer>
  <div id="updated" class="sr-only" role="status"></div>
  ${liveScript}
</body>
</html>`;
}
