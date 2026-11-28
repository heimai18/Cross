const onlineCommunity = /^https?:$/.test(location.protocol);

async function communityRequest(path, body) {
  const response = await fetch(path, body === undefined ? undefined : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "请求失败，请稍后再试。");
  return result;
}

function rankingGroups() {
  return genres.map((genre) => ({ name: genre.name, items: works.filter((work) => work.genre === genre.id) }));
}

function rankingPanel(groups) {
  return `<aside class="ranking-panel" aria-label="作品排行榜">
    <h2>作品排行榜</h2>
    <div class="ranking-switch" aria-label="榜单类别">
      <button type="button" data-ranking="editor" aria-pressed="true">个人推荐</button>
      <button type="button" data-ranking="public" aria-pressed="false">大众排行</button>
    </div>
    ${groups.map((group, index) => `<details class="ranking-group"${index === 0 ? " open" : ""}>
      <summary>${group.name}</summary><div class="ranking-results"></div>
    </details>`).join("")}
  </aside>`;
}

function connectRankings(panel, groups) {
  const outputs = [...panel.querySelectorAll(".ranking-results")];
  const buttons = [...panel.querySelectorAll("[data-ranking]")];
  let mode = "editor";
  let scores;
  let errorMessage = "";
  function paint() {
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.ranking === mode)));
    groups.forEach(({ items }, index) => {
      const panelScores = mode === "public";
      if (panelScores && !scores) {
        outputs[index].textContent = errorMessage || "正在读取评分…";
        return;
      }
      const entries = panelScores ? items.filter((work) => scores.has(work.id)).sort((a, b) => {
        const first = scores.get(a.id);
        const second = scores.get(b.id);
        return second.average - first.average || second.count - first.count || a.title.localeCompare(b.title, "zh-CN");
      }) : items;
      outputs[index].innerHTML = entries.length ? `<ol>${entries.slice(0, 8).map((work) => {
        const rating = scores?.get(work.id);
        return `<li><a href="#/works/${work.id}">${work.title}</a>
          ${panelScores ? `<small>${rating.average.toFixed(1)} 星 · ${rating.count} 人评分</small>` : ""}</li>`;
      }).join("")}</ol>` : '<p class="margin-note">这一榜单还没有评分。</p>';
    });
  }
  async function refresh() {
    if (!onlineCommunity) {
      errorMessage = "通过「打开网站.cmd」启动后可查看大众排行。";
      paint();
      return;
    }
    try {
      const data = await communityRequest("/api/community");
      scores = new Map(data.scores.map((entry) => [entry.work, entry]));
      errorMessage = "";
    } catch {
      errorMessage = "大众排行暂时无法加载。";
    }
    if (panel.isConnected) paint();
  }
  buttons.forEach((button) => button.addEventListener("click", () => {
    mode = button.dataset.ranking;
    paint();
    if (mode === "public") void refresh();
  }));
  paint();
  return refresh;
}

function discussionMarkup() {
  return `<section class="detail-section discussion">
    <h2>给这部作品评分</h2>
    <p data-score-summary>正在读取读者评分…</p>
    <fieldset class="star-field" disabled>
      <legend>你的评分</legend>
      <div class="star-options">${[1, 2, 3, 4, 5].map((score) =>
        `<button type="button" data-score="${score}" aria-label="${score} 星" aria-pressed="false">★</button>`).join("")}</div>
    </fieldset>
    <p class="margin-note" data-rating-status role="status"></p>
    <section class="comments">
      <h2>读者讨论</h2>
      <form class="comment-form">
        <label>昵称（选填）<input name="name" maxlength="24" placeholder="匿名读者" autocomplete="nickname"></label>
        <label>评论<textarea name="body" rows="4" maxlength="800" required placeholder="分享你对这部作品的看法"></textarea></label>
        <button class="button button-primary" type="submit" disabled>发表评论</button>
      </form>
      <p class="margin-note" role="status" data-comment-status></p>
      <ol class="comment-list"></ol>
    </section>
  </section>`;
}

async function connectDiscussion(section, work, refreshRankings) {
  const endpoint = `/api/works/${work.id}`;
  const summary = section.querySelector("[data-score-summary]");
  const stars = section.querySelector(".star-field");
  const ratingStatus = section.querySelector("[data-rating-status]");
  const commentStatus = section.querySelector("[data-comment-status]");
  const form = section.querySelector("form");
  const submit = form.querySelector("button");
  const list = section.querySelector(".comment-list");
  const starButtons = [...stars.querySelectorAll("[data-score]")];
  function display(data) {
    summary.textContent = data.count ? `${data.average.toFixed(1)} / 5 星 · ${data.count} 位读者评分` : "这部作品还没有评分。";
    for (const button of starButtons) {
      const score = Number(button.dataset.score);
      button.classList.toggle("star-filled", score <= (data.myScore || 0));
      button.setAttribute("aria-pressed", String(score === data.myScore));
    }
    ratingStatus.textContent = data.myScore ? `你给了 ${data.myScore} 星，可以重新选择。` : "";
    list.replaceChildren();
    for (const comment of data.comments) {
      const item = document.createElement("li");
      const header = document.createElement("header");
      const name = document.createElement("strong");
      const date = document.createElement("time");
      const text = document.createElement("p");
      name.textContent = comment.name;
      date.dateTime = comment.created;
      date.textContent = new Date(comment.created).toLocaleString("zh-CN", { dateStyle: "medium", timeStyle: "short" });
      text.textContent = comment.body;
      header.append(name, date);
      item.append(header, text);
      list.append(item);
    }
    if (!data.comments.length) {
      const empty = document.createElement("li");
      empty.textContent = "目前还没有留言。";
      list.append(empty);
    }
  }
  if (!onlineCommunity) {
    summary.textContent = "通过「打开网站.cmd」启动后即可评分和留言。";
    return;
  }
  try {
    const data = await communityRequest(endpoint);
    if (!section.isConnected) return;
    display(data);
  } catch {
    summary.textContent = "评分和留言暂时无法加载，请刷新重试。";
    return;
  }
  stars.disabled = false;
  submit.disabled = false;
  let saving = false;
  async function send(action, payload, status) {
    if (saving) return false;
    saving = true;
    stars.disabled = submit.disabled = true;
    try {
      const data = await communityRequest(`${endpoint}/${action}`, payload);
      if (section.isConnected) display(data);
      return true;
    } catch (error) {
      status.textContent = error.message;
      return false;
    } finally {
      stars.disabled = submit.disabled = saving = false;
    }
  }
  stars.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-score]");
    if (button && await send("rating", { score: Number(button.dataset.score) }, ratingStatus)) void refreshRankings?.();
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    if (await send("comments", { name: data.get("name"), body: data.get("body") }, commentStatus)) {
      form.elements.body.value = "";
      commentStatus.textContent = "评论已发表。";
    }
  });
}
