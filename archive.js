// 修改首页文字和导航目的地时，从这里开始。
const archiveText = {
  title: "悬疑档案馆",
  quote: "真相，永远藏在细节之下",
  tagline: "踏入迷雾，探寻真相",
};
const archiveNavigation = [
  ["七大主流悬疑推理流派", "#/genres"],
  ["悬疑推理小说推荐", "#/shelf/books"],
  ["悬疑推理电影推荐", "#/shelf/films"],
  ["悬疑推理电视剧推荐", "#/shelf/series"],
];
const shelfTypes = { books: "书籍", films: "电影", series: "剧集" };
const archiveMotifs = ["lens", "print", "pipe", "island", "train", "blade", "cipher", "steps", "watch", "mask"];

function archiveHome() {
  const letters = [...archiveText.quote].map((letter, i) =>
    `<span aria-hidden="true" style="--letter:${i}">${letter}</span>`).join("");
  const leaves = archiveMotifs.map((motif, i) => `
    <div class="turn-leaf" style="--leaf:${i}">
      <i class="clue clue-${motif}"></i><i class="page-curl"></i>
    </div>`).join("");
  return `<section class="desk" aria-label="档案馆首页">
    <div class="book-float"><div class="archive-book">
      <section class="paper left-paper"><div class="inscription">
        <h1>${archiveText.title}</h1>
        <p class="archive-quote" aria-label="${archiveText.quote}">${letters}</p>
        <p class="archive-tagline">${archiveText.tagline}</p>
      </div></section>
      <section class="paper right-paper"><nav aria-label="档案馆导航" class="archive-nav">
        ${archiveNavigation.map(([label, href]) => `<a href="${href}">${label}</a>`).join("")}
      </nav></section>
      <div class="leaf-stack" aria-hidden="true">${leaves}</div>
      <div class="hardcover" aria-hidden="true"><span class="cover-name">${archiveText.title}</span>
        <span class="spine-name">${archiveText.title}</span></div>
    </div></div>
  </section>`;
}

// CSS 控制整段时间线。超时与主动跳过共用清理逻辑，导航不会等待动画事件。
let openingTimer;
function finishOpening() {
  clearTimeout(openingTimer);
  const desk = document.querySelector(".desk.playing");
  if (!desk) return;
  desk.classList.remove("playing");
  desk.querySelector(".archive-nav").inert = false;
}
function playOpening() {
  finishOpening();
  const desk = document.querySelector(".desk");
  if (!desk || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  desk.querySelector(".archive-nav").inert = true;
  void desk.offsetWidth;
  desk.classList.add("playing");
  openingTimer = setTimeout(finishOpening, 3000);
}
