// 修改首页文字和导航目的地时，从这里开始。
const archiveText = {
  title: "悬疑档案馆",
  quote: ["真相，", "永远藏在", "细节之下"],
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
  const quoteLines = archiveText.quote.map((line, index) =>
    `<span aria-hidden="true" style="--order:${index}">${line}</span>`).join("");
  const leaves = Array.from({ length: 10 }, (_, i) => {
    const [asset, title, year] = archiveFilms[i % archiveFilms.length];
    return `
      <div class="turn-leaf" style="--leaf:${i}">
        <div class="leaf-front">
          <figure class="film-inset">
            <img src="assets/${asset}-leaf-${Math.floor(i / archiveFilms.length) + 1}.webp" alt="" width="360" height="270">
            <figcaption>${title} · ${year}</figcaption>
          </figure>
        </div>
        <div class="leaf-back"></div>
        <div class="page-curl"></div>
      </div>`;
  }).join("");
  return `<section class="desk" aria-label="档案馆首页">
    <div class="study-photo" aria-hidden="true">
      <div class="table-reveal"></div>
      <div class="photo-book"></div>
    </div>
    <div class="book-float"><div class="archive-book">
      <div class="final-spread">
        <img class="open-book-art" src="assets/open-archive-book.webp" alt="">
        <section class="paper left-paper"><div class="inscription">
          <h1>${archiveText.title}</h1>
          <p class="archive-quote" aria-label="${archiveText.quote.join("")}">${quoteLines}</p>
          <p class="archive-tagline">${archiveText.tagline}</p>
        </div></section>
        <section class="paper right-paper"><nav aria-label="档案馆导航" class="archive-nav">
          ${archiveNavigation.map(([label, href], index) =>
            `<a href="${href}" style="--order:${index}"><span>${label}</span></a>`).join("")}
        </nav></section>
      </div>
      <div class="book-motion" aria-hidden="true">
        <div class="book-board board-left"></div>
        <div class="book-board board-right"></div>
        <div class="leaf-stack">${leaves}</div>
        <div class="hardcover">
          <div class="cover-face"><span class="cover-name">${archiveText.title}</span></div>
          <div class="cover-lining"></div>
        </div>
      </div>
    </div></div>
  </section>`;
}

// 让照片中的书先对齐原图，再朝实际渲染的封面中心移动。
function alignPhotoBook(desk) {
  const photo = desk.querySelector(".study-photo").getBoundingClientRect();
  const book = desk.querySelector(".archive-book").getBoundingClientRect();
  const x = book.left + book.width / 2 - (photo.left + photo.width * 0.765);
  const y = book.top + book.height / 2 - (photo.top + photo.height * 0.598);
  const scale = book.height / (photo.width * 0.33);
  desk.style.setProperty("--rise-x", `${x}px`);
  desk.style.setProperty("--rise-y", `${y}px`);
  desk.style.setProperty("--rise-scale", String(scale));
}

// CSS 控制整段时间线。自动结束与主动跳过共用清理逻辑。
const openingDuration = 8200;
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
  openingTimer = setTimeout(finishOpening, openingDuration);
}
