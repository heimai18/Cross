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
const archiveFilms = [
  ["caligari", "卡里加里博士的小屋", 1920],
  ["fantomas", "芳托马斯：死人杀人", 1913],
];

function archiveHome() {
  const letters = [...archiveText.quote].map((letter, i) =>
    `<span aria-hidden="true" style="--letter:${i}">${letter}</span>`).join("");
  const leaves = Array.from({ length: 10 }, (_, i) => {
    const [asset, title, year] = archiveFilms[i % archiveFilms.length];
    return `
      <div class="turn-leaf" style="--leaf:${i}">
        <figure class="film-inset">
          <img src="assets/${asset}-leaf-${Math.floor(i / archiveFilms.length) + 1}.webp" alt="" width="360" height="270">
          <figcaption>${title} · ${year}</figcaption>
        </figure>
        <i class="page-curl"></i>
      </div>`;
  }).join("");
  return `<section class="desk" aria-label="档案馆首页">
    <div class="study-photo" aria-hidden="true">
      <div class="table-reveal"></div>
      <div class="photo-book"></div>
    </div>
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

// 让照片中的书先对齐原图，再朝实际渲染的封面中心移动。
function alignPhotoBook(desk) {
  const photo = desk.querySelector(".study-photo").getBoundingClientRect();
  const cover = desk.querySelector(".right-paper").getBoundingClientRect();
  const x = cover.left + cover.width / 2 - (photo.left + photo.width * 0.765);
  const y = cover.top + cover.height / 2 - (photo.top + photo.height * 0.598);
  const scale = cover.height / (photo.width * 0.33);
  desk.style.setProperty("--rise-x", `${x - cover.width / 2}px`);
  desk.style.setProperty("--rise-y", `${y}px`);
  desk.style.setProperty("--rise-scale", String(scale));
}

// CSS 控制整段时间线。自动结束与主动跳过共用清理逻辑。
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
  alignPhotoBook(desk);
  desk.querySelector(".archive-nav").inert = true;
  void desk.offsetWidth;
  desk.classList.add("playing");
  const duration = getComputedStyle(desk).getPropertyValue("--opening-duration");
  openingTimer = setTimeout(finishOpening, Number.parseFloat(duration) || 12400);
}
