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
let archiveOpened = false;
let openingTimer;

function archiveHome() {
  const letters = [...archiveText.quote].map((letter, i) =>
    `<span aria-hidden="true" style="--letter:${i}">${letter}</span>`).join("");
  return `<section class="desk${archiveOpened ? " is-open" : ""}" aria-label="档案馆首页">
    <div class="study-photo">
      <div class="table-reveal" aria-hidden="true"></div>
      <div class="photo-book-travel" aria-hidden="true">
        <div class="photo-book"><span class="photo-cover-title">${archiveText.title}</span></div>
      </div>
      <button type="button" class="book-cover-trigger" data-open-book
        aria-label="打开《${archiveText.title}》" aria-controls="archive-spread"${archiveOpened ? " hidden" : ""}></button>
    </div>
    <div class="book-float" id="archive-spread"${archiveOpened ? "" : " inert"}><div class="archive-book">
      <section class="paper left-paper"><div class="inscription">
        <h1 tabindex="-1">${archiveText.title}</h1>
        <p class="archive-quote" aria-label="${archiveText.quote}">${letters}</p>
        <p class="archive-tagline">${archiveText.tagline}</p>
      </div></section>
      <section class="paper right-paper"><nav aria-label="档案馆导航" class="archive-nav">
        ${archiveNavigation.map(([label, href]) => `<a href="${href}" data-reading-light>${label}</a>`).join("")}
      </nav></section>
      <div class="hardcover" aria-hidden="true"><span class="cover-name">${archiveText.title}</span>
        <span class="spine-name">${archiveText.title}</span></div>
    </div></div>
  </section>`;
}

// 抬起时固定近侧书边。移向正前方时，把这条边对准立起封皮的底部。
function alignPhotoBook(desk) {
  const photo = desk.querySelector(".study-photo").getBoundingClientRect();
  const book = desk.querySelector(".archive-book").getBoundingClientRect();
  const cover = desk.querySelector(".right-paper").getBoundingClientRect();
  const photoStyle = getComputedStyle(desk);
  const pivotX = Number.parseFloat(photoStyle.getPropertyValue("--book-pivot-x")) / 100;
  const pivotY = Number.parseFloat(photoStyle.getPropertyValue("--book-pivot-y")) / 100;
  const x = book.left + book.width / 2 - (photo.left + photo.width * pivotX);
  const y = cover.bottom - (photo.top + photo.height * pivotY);
  desk.style.setProperty("--travel-x", `${x}px`);
  desk.style.setProperty("--travel-y", `${y}px`);
  desk.style.setProperty("--travel-scale-x", String(cover.width / (photo.width * 0.23)));
  desk.style.setProperty("--travel-scale-y", String(cover.height / (photo.height * 0.36)));
}

// 展开状态在当前标签页的站内导航之间保留。
function finishOpening(desk) {
  clearTimeout(openingTimer);
  if (!desk?.isConnected || !desk.classList.contains("playing")) return;
  archiveOpened = true;
  desk.classList.remove("playing");
  desk.classList.add("is-open");
  desk.querySelector(".book-float").inert = false;
  desk.querySelector("h1").focus({ preventScroll: true });
}
function openArchiveBook(trigger) {
  const desk = trigger.closest(".desk");
  if (trigger.hidden || desk.classList.contains("playing")) return;
  alignPhotoBook(desk);
  trigger.hidden = true;
  desk.classList.add("playing");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    finishOpening(desk);
    return;
  }
  clearTimeout(openingTimer);
  const duration = getComputedStyle(desk).getPropertyValue("--opening-duration");
  openingTimer = setTimeout(() => finishOpening(desk), Number.parseFloat(duration) || 2650);
  return true;
}

function closeArchiveBook(desk) {
  archiveOpened = false;
  desk.classList.remove("is-open");
  desk.querySelector(".book-float").inert = true;
  const trigger = desk.querySelector("[data-open-book]");
  trigger.hidden = false;
  trigger.focus({ preventScroll: true });
}
