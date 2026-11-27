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
siteMusic.autoplay = musicEnabled;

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


// 点击画面或按 Escape 立即展开。配乐按钮可在开场中独立操作。
document.addEventListener("click", (event) => {
  if (event.target.closest("[data-music-toggle]") || !document.querySelector(".desk.playing")) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  finishOpening();
}, true);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") finishOpening();
});
document.querySelector("[data-replay-intro]").addEventListener("click", () => {
  if (document.querySelector(".desk")) playOpening();
  else {
    window.addEventListener("hashchange", playOpening, { once: true });
    location.hash = "#/";
  }
});
playOpening();
