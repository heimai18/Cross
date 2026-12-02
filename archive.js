const archiveName = "Cross";
const worksLabel = "悬疑作品";
const shelves = {
  books: { type: "书籍", label: "推理小说", title: "悬疑推理小说推荐" },
  films: { type: "电影", label: "悬疑电影", title: "悬疑推理电影推荐" },
  series: { type: "剧集", label: "悬疑剧集", title: "悬疑推理电视剧推荐" },
};

function archiveHome() {
  const featuredIds = [
    "orient-express", "the-invisible-guest", "the-message-film", "the-long-night",
  ];
  const featured = featuredIds.map((id) => workIndex.get(id));
  const categories = [
    ["悬疑小说", "从经典密室到当代心理推理，按作者与题材挑选。", "收录作品 · 持续更新", "#/shelf/books"],
    ["推理电影", "从多重证词到心理悬念，按地区与题材挑选。", "按年代与地区整理", "#/shelf/films"],
    ["悬疑剧集", "沿着一集集浮现的证据，追查旧案与人物动机。", "边看边推理", "#/shelf/series"],
    ["真实案件", "从公开记录回看案情、时间线与仍待证实的问题。", "查阅公开记录与时间线", "#/cases"],
  ];

  return `
    <div class="archive-home">
      <section class="archive-intro" aria-labelledby="archive-title">
        <video class="home-scene" muted loop playsinline preload="none" aria-hidden="true"></video>
        <div class="home-wrap archive-intro-copy">
          <p class="home-brand"><span class="brand home-wordmark">Cross</span><span class="home-eyebrow">悬疑档案馆</span></p>
          <h1 id="archive-title" tabindex="-1">四路相交，坠入<em>漩涡中心</em>。</h1>
          <p class="home-lead"><span>收录悬疑小说、推理影视、真实案件与海龟汤。</span>
            <span>各路线索在此交汇，可至<a href="#/whispers">密语室</a>拆解谜题，在<a href="#/guestbook">留言室</a>交换猜想。</span></p>
          <a class="button button-primary home-browse" href="#/works">解锁悬疑档案</a>
        </div>
        <button class="home-motion-toggle" type="button" aria-label="暂停背景视频" title="暂停背景视频" hidden></button>
      </section>
      <section class="home-wrap home-section home-works" id="home-works" aria-label="首页作品" tabindex="-1">
        <ul class="featured-grid">
          ${featured.map((work) => catalogWorkCard(work)).join("")}
        </ul>
        <a class="text-link home-all" href="#/works">查看全部作品</a>
      </section>
      <section class="home-section home-categories" aria-labelledby="home-categories">
        <div class="home-wrap">
          <h2 id="home-categories">每一条线索，都通向真相。</h2>
          <p class="home-section-intro">按你喜欢的方式进入悬疑世界。</p>
          <ul class="home-category-grid">
            ${categories.map(([title, description, label, href]) => `<li><a href="${href}">
              <h3>${title}</h3><p>${description}</p><span>${label}</span>
            </a></li>`).join("")}
          </ul>
        </div>
      </section>
      <section class="home-section home-wrap home-soup" aria-labelledby="home-soups">
        <div>
          <p class="home-eyebrow">每周一题</p>
          <h2 id="home-soups">海龟汤：只能问“是”或“不是”</h2>
          <p class="home-section-intro">题面只给一半。你可以一层层提问，把缺失的那一半拼出来。</p>
          <p class="home-section-intro">每一题都附有完整答案，但请先试着自己推理。</p>
        </div>
        <article class="home-soup-card" data-home-soup>
            <h3>浏览精选题目</h3>
            <a class="button" href="#/soups">进入海龟汤</a>
        </article>
      </section>
      <section class="home-section home-wrap home-community" aria-labelledby="home-community">
        <div class="section-heading">
          <div>
            <h2 id="home-community">读者怎么说</h2>
            <p class="home-section-intro">来自推理爱好者的几句真心话。</p>
          </div>
          <a class="text-link" href="#/guestbook">前往留言室</a>
        </div>
        <div data-home-comments><p class="home-section-intro">欢迎分享你的想法。</p></div>
      </section>
      <section class="home-section home-join" aria-labelledby="home-join">
        <div class="home-wrap">
          <h2 id="home-join">每周一条新线索，直接送到邮箱</h2>
          <p class="home-section-intro">新作品、新海龟汤，以及值得重读的旧案。</p>
          <form class="home-subscribe">
            <label for="newsletter-email" class="visually-hidden">邮箱地址</label>
            <input type="email" id="newsletter-email" name="email" placeholder="输入你的邮箱" autocomplete="email"
              maxlength="254" aria-describedby="newsletter-status" required>
            <button class="button button-primary" type="submit">订阅线索</button>
            <p id="newsletter-status" role="status"></p>
          </form>
        </div>
      </section>
    </div>`;
}

function connectArchiveHome(home) {
  const video = home.querySelector(".home-scene");
  const toggle = home.querySelector(".home-motion-toggle");
  const controller = new AbortController();
  const { signal } = controller;

  function playScene() {
    if (reduceReadingMotion.matches) {
      video.pause();
      video.classList.remove("home-scene--ready");
      toggle.hidden = true;
      return;
    }
    if (!video.hasAttribute("src")) video.src = "assets/reelmark-lake.mp4";
    void video.play().catch(() => {});
  }
  function paintPlayback() {
    const label = video.paused ? "播放背景视频" : "暂停背景视频";
    toggle.setAttribute("aria-label", label);
    toggle.title = label;
    toggle.classList.toggle("is-paused", video.paused);
  }
  video.addEventListener("playing", () => {
    if (reduceReadingMotion.matches) return;
    video.classList.add("home-scene--ready");
    toggle.hidden = false;
    paintPlayback();
  }, { signal });
  video.addEventListener("pause", paintPlayback, { signal });
  toggle.addEventListener("click", () => video.paused ? playScene() : video.pause(), { signal });
  reduceReadingMotion.addEventListener("change", playScene, { signal });
  playScene();

  readingPane.querySelector(".home-back-top").addEventListener("click", () => {
    home.querySelector("#archive-title").focus({ preventScroll: true });
    const behavior = reduceReadingMotion.matches ? "instant" : "smooth";
    readingPane.scrollTo({ top: 0, behavior });
    window.scrollTo({ top: 0, behavior });
  }, { signal });
  void connectHomeSoup(home.querySelector("[data-home-soup]"));
  void connectHomeComments(home.querySelector("[data-home-comments]"));
  connectHomeNewsletter(home.querySelector(".home-subscribe"), signal);

  return () => {
    controller.abort();
    video.pause();
    video.removeAttribute("src");
    video.load();
  };
}

async function connectHomeSoup(card) {
  if (!onlineCommunity) return;
  try {
    const { featured } = await communityRequest("/api/soups");
    const puzzle = featured.find(({ number }) => number === 1);
    if (!puzzle || !card.isConnected) return;
    card.innerHTML = `<span class="work-meta">第 ${String(puzzle.number).padStart(3, "0")} 题 · ${soupLevels[puzzle.difficulty]}</span>
      <h3><a href="#/soups/${encodeURIComponent(puzzle.id)}">${escapeHtml(puzzle.title)}</a></h3>
      <p>${escapeHtml(puzzle.premise)}</p>
      <button class="button" type="button" aria-expanded="false" aria-controls="weekly-soup-answer">查看答案</button>
      <p class="home-soup-answer" id="weekly-soup-answer" hidden></p>
      <p class="margin-note" data-weekly-status role="status"></p>`;
    const button = card.querySelector("button");
    const answer = card.querySelector("#weekly-soup-answer");
    const status = card.querySelector("[data-weekly-status]");
    button.addEventListener("click", async () => {
      const show = answer.hidden;
      if (show && !answer.textContent) {
        button.disabled = true;
        status.textContent = "正在读取汤底…";
        try {
          const result = await communityRequest(`/api/soups/${encodeURIComponent(puzzle.id)}/solution`, {});
          answer.textContent = result.solution;
        } catch (error) {
          status.textContent = error.message;
          return;
        } finally {
          button.disabled = false;
        }
      }
      status.textContent = "";
      answer.hidden = !show;
      button.setAttribute("aria-expanded", String(show));
      button.textContent = show ? "收起答案" : "查看答案";
    });
  } catch {
    // Keep the collection link available when the preview cannot load.
  }
}

function connectHomeNewsletter(form, signal) {
  const email = form.elements.email;
  const button = form.querySelector("button");
  const status = form.querySelector('[role="status"]');
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!onlineCommunity) {
      status.textContent = "请通过「打开网站.cmd」启动 Cross 后登记订阅。";
      return;
    }
    if (button.disabled) return;
    button.disabled = email.readOnly = true;
    status.textContent = "正在登记…";
    try {
      const { message } = await communityRequest("/api/newsletter", { email: email.value });
      status.textContent = message;
      email.value = "";
    } catch (error) {
      status.textContent = error.message;
    } finally {
      button.disabled = email.readOnly = false;
    }
  }, { signal });
}

async function connectHomeComments(output) {
  if (!onlineCommunity) return;
  try {
    const { comments } = await communityRequest("/api/guestbook");
    if (!output.isConnected) return;
    output.innerHTML = comments.length ? `<div class="home-quotes">
      ${comments.slice(0, 3).map(({ body, name, created }) => `<figure>
        <blockquote>${escapeHtml(body)}</blockquote>
        <figcaption>${escapeHtml(name)} · <time datetime="${escapeHtml(created)}">${shortDate.format(new Date(created))}</time></figcaption>
      </figure>`).join("")}
    </div>` : '<p class="home-section-intro">还没有公开留言，欢迎分享你的想法。</p>';
  } catch {
    // The guestbook link is available separately from the preview.
  }
}
