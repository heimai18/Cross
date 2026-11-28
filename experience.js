const siteMusic = document.querySelector("#site-music");
const pageTurnSound = document.querySelector("#page-turn-sound");
const chapterTurnSound = document.querySelector("#chapter-turn-sound");
const musicToggles = document.querySelectorAll("[data-music-toggle]");
const musicPreferenceKey = "mystery-guide-music";
let musicEnabled = true;

try {
  musicEnabled = localStorage.getItem(musicPreferenceKey) !== "off";
} catch {
  // Some browsers disable storage for pages opened from disk.
}

siteMusic.volume = 0.38;
siteMusic.autoplay = musicEnabled;
pageTurnSound.volume = 0.78;
chapterTurnSound.volume = 0.75;

function playPaperSound(sound) {
  sound.currentTime = 0;
  sound.play().catch(() => {});
}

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
  siteMusic.autoplay = musicEnabled;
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
window.addEventListener("pageshow", startMusic);


document.addEventListener("click", (event) => {
  const trigger = event.target.closest("[data-open-book]");
  if (!trigger || !openArchiveBook(trigger)) return;
  // 音轨前 1.8 秒静音。由点击一次启动，纸声与 CSS 封皮翻开对齐。
  playPaperSound(pageTurnSound);
});
document.addEventListener("archive:turn-page", () => playPaperSound(chapterTurnSound));
document.addEventListener("keydown", (event) => {
  const desk = document.querySelector(".desk.playing");
  if (event.key !== "Escape" || !desk) return;
  pageTurnSound.pause();
  finishOpening(desk);
});
window.addEventListener("hashchange", () => pageTurnSound.pause());
document.querySelector("[data-close-book]").addEventListener("click", () => {
  const desk = document.querySelector(".desk.is-open");
  if (desk) closeArchiveBook(desk);
});
