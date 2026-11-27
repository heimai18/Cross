const siteMusic = document.querySelector("#site-music");
const musicToggles = document.querySelectorAll("[data-music-toggle]");
const musicPreferenceKey = "mystery-guide-music";
let musicEnabled = true;

try {
  musicEnabled = localStorage.getItem(musicPreferenceKey) !== "off";
} catch {
  // Some browsers disable storage for pages opened from disk.
}

siteMusic.volume = 0.38;

function updateMusicControls() {
  const playing = musicEnabled && !siteMusic.paused && !siteMusic.error;
  for (const button of musicToggles) {
    button.disabled = Boolean(siteMusic.error);
    button.setAttribute("aria-pressed", String(playing));
    if (siteMusic.error) button.textContent = "配乐不可用";
    else if (playing) button.textContent = "音乐开";
    else button.textContent = musicEnabled ? "播放配乐" : "音乐关";
  }
}

function startMusic() {
  if (!musicEnabled || !siteMusic.paused || siteMusic.error) return;
  siteMusic.play().then(updateMusicControls, updateMusicControls);
}

function toggleMusic() {
  musicEnabled = !musicEnabled || siteMusic.paused;
  try {
    localStorage.setItem(musicPreferenceKey, musicEnabled ? "on" : "off");
  } catch {
    // Playback still works for the current page.
  }
  if (musicEnabled) startMusic();
  else siteMusic.pause();
  updateMusicControls();
}

for (const event of ["playing", "pause", "error"]) {
  siteMusic.addEventListener(event, updateMusicControls);
}

document.addEventListener("click", (event) => {
  if (event.target.closest("[data-music-toggle]")) toggleMusic();
  else startMusic();
}, { capture: true });

updateMusicControls();
startMusic();

const prologue = document.querySelector(".prologue");
const book = prologue.querySelector(".prologue-book");
const folio = prologue.querySelector(".book-folio");
const noteTitle = prologue.querySelector(".book-note-title");
const noteCredit = prologue.querySelector(".book-note-credit");
const nextPageButton = prologue.querySelector("[data-next-page]");
const filmPages = [...prologue.querySelectorAll(".film-page")];
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let currentPage = -1;
let coverTimer;
let pageTimer;
let turnTimer;

function isHome() {
  return location.hash === "" || location.hash === "#/";
}

function closePrologue() {
  if (!prologue.open) return;
  clearTimeout(coverTimer);
  clearTimeout(pageTimer);
  clearTimeout(turnTimer);
  for (const page of filmPages) page.querySelector("video").pause();
  prologue.close();
  document.body.classList.remove("prologue-active");
  document.querySelector("#main-content").focus({ preventScroll: true });
  if (isHome()) window.scrollTo(0, 0);
}

function showFilmPage(index) {
  currentPage = index;
  const page = filmPages[index];
  for (const entry of filmPages) {
    entry.hidden = entry !== page;
    if (entry.hidden) entry.querySelector("video").pause();
  }
  const video = page.querySelector("video");
  video.currentTime = 0;
  noteTitle.textContent = page.dataset.title;
  noteCredit.textContent = page.dataset.credit;
  folio.hidden = false;
  book.classList.add("has-pages");
  nextPageButton.disabled = false;
  nextPageButton.textContent = index === filmPages.length - 1 ? "进入首页" : "下一页";

  video.play().catch(() => {});
  pageTimer = setTimeout(turnPage, 5300);
}

function turnPage() {
  if (!prologue.open || currentPage < 0 || book.classList.contains("is-turning")) return;
  clearTimeout(pageTimer);
  filmPages[currentPage].querySelector("video").pause();
  book.classList.add("is-turning");
  turnTimer = setTimeout(() => {
    book.classList.remove("is-turning");
    const nextPage = currentPage + 1;
    if (nextPage === filmPages.length) closePrologue();
    else showFilmPage(nextPage);
  }, reducedMotion.matches ? 0 : 600);
}

function openPrologue() {
  if (prologue.open) return;
  currentPage = -1;
  folio.hidden = true;
  noteTitle.textContent = "";
  noteCredit.textContent = "";
  book.classList.remove("is-open", "is-turning", "has-pages");
  nextPageButton.disabled = true;
  nextPageButton.textContent = "下一页";
  for (const page of filmPages) {
    const video = page.querySelector("video");
    if (!video.hasAttribute("src")) {
      video.preload = "auto";
      video.src = video.dataset.src;
    }
  }
  document.body.classList.add("prologue-active");
  prologue.showModal();
  coverTimer = setTimeout(() => book.classList.add("is-open"), reducedMotion.matches ? 0 : 220);
  pageTimer = setTimeout(() => showFilmPage(0), reducedMotion.matches ? 0 : 1130);
}

filmPages.forEach((page, index) => {
  page.querySelector("video").addEventListener("ended", () => {
    if (currentPage === index) turnPage();
  });
});
nextPageButton.addEventListener("click", turnPage);
prologue.querySelector("[data-skip-intro]").addEventListener("click", closePrologue);
prologue.addEventListener("cancel", (event) => {
  event.preventDefault();
  closePrologue();
});
document.querySelector("[data-replay-intro]").addEventListener("click", () => {
  if (isHome()) openPrologue();
  else {
    window.addEventListener("hashchange", openPrologue, { once: true });
    location.hash = "#/";
  }
});
window.addEventListener("hashchange", () => {
  if (!isHome()) closePrologue();
});
if (isHome() && !reducedMotion.matches) openPrologue();
