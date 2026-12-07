(() => {
"use strict";

const audio = document.getElementById("audio");
const lyrics = document.getElementById("music-lyrics");
const status = document.getElementById("lyrics-status");
const resyncBtn = document.getElementById("lyrics-resync");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

let request;
let times = [];
let active = -1;
let localIndex;
let scrollResetPending = false;
let wordRows = [];
let lyricFrame = 0;
let lyricVisible = false;
let manualHoldUntil = 0;
let manualHoldTimer = 0;

function isReduced() {
  return reducedMotion.matches || document.documentElement.dataset.motion === "reduced";
}

function clearManualHold() {
  manualHoldUntil = 0;
  clearTimeout(manualHoldTimer);
  if (resyncBtn) resyncBtn.hidden = true;
}

function markManualScroll() {
  if (!times.length) return;
  manualHoldUntil = performance.now() + 3500;
  if (resyncBtn) resyncBtn.hidden = false;
  clearTimeout(manualHoldTimer);
  manualHoldTimer = setTimeout(() => {
    manualHoldUntil = 0;
    if (resyncBtn) resyncBtn.hidden = true;
  }, 3550);
}

function syncWords(milliseconds) {
  for (const row of wordRows) {
    for (const word of row) {
      const span = word.endTime - word.startTime;
      const progress = milliseconds < word.startTime
        ? 0
        : milliseconds >= word.endTime || span <= 0
          ? 100
          : ((milliseconds - word.startTime) / span) * 100;
      const fill = progress.toFixed(3) + "%";
      if (word.fill !== fill) {
        word.node.style.setProperty("--word-fill", fill);
        word.fill = fill;
      }
    }
  }
}

function updateLyricFrame() {
  cancelAnimationFrame(lyricFrame);
  lyricFrame = 0;
  syncLyrics();
  if (
    wordRows.length &&
    lyricVisible &&
    !document.hidden &&
    !audio.paused &&
    !audio.ended &&
    !audio.seeking &&
    audio.readyState >= audio.HAVE_FUTURE_DATA
  ) {
    lyricFrame = requestAnimationFrame(updateLyricFrame);
  }
}

function loadIndex() {
  localIndex ??= fetch("assets/lyrics/index.json", { cache: "no-cache" })
    .then(response => {
      if (!response.ok) throw new Error("Local lyric index missing");
      return response.json();
    })
    .then(data => new Map((data.entries || []).map(entry => [entry.audio || "netease:" + entry.neteaseId, entry])));
  return localIndex;
}

function syncLyrics(instant = false, forceScroll = false) {
  if (!times.length) return;
  const milliseconds = audio.currentTime * 1000;
  syncWords(milliseconds);

  const beforeStart = audio.currentTime <= 0.05 && audio.paused;
  let low = 0;
  let high = times.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (times[middle] <= milliseconds) low = middle + 1;
    else high = middle;
  }
  const index = beforeStart ? 0 : Math.max(0, low - 1);
  if (index === active && !instant && !forceScroll) return;

  lyrics.children[active]?.removeAttribute("aria-current");
  active = index;
  const line = lyrics.children[active];
  line?.setAttribute("aria-current", "true");

  if (!forceScroll && performance.now() < manualHoldUntil) return;
  if (beforeStart) {
    lyrics.scrollTo({ top: 0, behavior: "instant" });
    return;
  }

  lyrics.scrollTo({
    top: line ? Math.max(0, line.offsetTop - (lyrics.clientHeight - line.offsetHeight) / 2) : 0,
    behavior: instant || isReduced() ? "instant" : "smooth",
  });
}

function centerLyrics() {
  if (!lyrics.firstElementChild) return;
  if (!times.length) {
    if (scrollResetPending && lyrics.clientHeight) {
      lyrics.scrollTo({ top: 0, behavior: "instant" });
      scrollResetPending = false;
    }
    return;
  }
  scrollResetPending = false;
  syncLyrics(true);
}

function renderLyrics(data) {
  if (data.instrumental) {
    status.textContent = "纯音乐";
    return true;
  }
  const raw = String(data.lyric || "").trim();
  const wordLines = data.wordLines || [];
  if (!raw && !wordLines.length) {
    status.textContent = "当前版本暂无同步歌词";
    return false;
  }
  if (!wordLines.length && (data.synced === false || !/\[\d{1,3}:\d{2}/.test(raw))) {
    const text = document.createElement("p");
    text.className = "music-plain-lyrics";
    text.textContent = raw;
    lyrics.replaceChildren(text);
    lyrics.hidden = false;
    status.textContent = "普通歌词 · 无时间轴";
    centerLyrics();
    return true;
  }

  const normalize = text => String(text || "").replace(/\[(\d{2,}):(\d{2}):(\d{2,3})\]/g, "[$1:$2.$3]");
  const parsed = new window.Lyric({
    lyric: normalize(raw),
    extendedLyrics: data.translation ? [normalize(data.translation)] : [],
  });
  const translated = data.translation ? new window.Lyric({ lyric: normalize(data.translation) }).lines : [];
  const lines = wordLines.length
    ? wordLines.map(line => ({
        time: line.startTime,
        text: line.words.map(word => word.text).join(""),
        extendedLyrics: translated.filter(item => Math.abs(item.time - line.startTime) <= 20).map(item => item.text),
        words: line.words,
      }))
    : parsed.lines.filter(line => line.text.trim());

  if (!lines.length) {
    status.textContent = "暂无同步歌词";
    return false;
  }

  const offset = wordLines.length ? 0 : parsed.tags.offset || 0;
  times = lines.map(line => Math.max(0, line.time - offset));
  const buttons = lines.map((line, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "music-lyric-line";
    const text = document.createElement("span");
    text.className = "music-lyric-text";
    if (line.words) {
      const row = line.words.map(word => {
        const node = document.createElement("span");
        node.className = "music-lyric-word";
        node.textContent = word.text;
        node.style.setProperty("--word-fill", "0%");
        text.append(node);
        return { ...word, node, fill: "0%" };
      });
      wordRows.push(row);
    } else {
      text.textContent = line.text;
    }
    button.append(text);
    for (const trans of line.extendedLyrics.filter(t => t && t !== line.text)) {
      const span = document.createElement("span");
      span.className = "music-lyric-translation";
      span.textContent = trans;
      button.append(span);
    }
    button.addEventListener("click", () => {
      if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
      clearManualHold();
      audio.currentTime = Math.min(audio.duration, times[index] / 1000);
      syncLyrics(true, true);
    });
    return button;
  });

  lyrics.replaceChildren(...buttons);
  lyrics.hidden = false;
  status.textContent = wordLines.length ? "逐字歌词 · 点击跳转" : "逐行歌词 · 点击跳转";
  centerLyrics();
  updateLyricFrame();
  return true;
}

function reset() {
  cancelAnimationFrame(lyricFrame);
  lyricFrame = 0;
  wordRows = [];
  times = [];
  active = -1;
  clearManualHold();
  lyrics.replaceChildren();
  scrollResetPending = true;
  lyrics.hidden = true;
}

async function loadLyrics(track) {
  request?.abort();
  const controller = new AbortController();
  request = controller;
  const current = () => request === controller && !controller.signal.aborted;
  reset();
  if (!track) return;
  status.textContent = "正在加载歌词";

  let entry;
  let localError = false;
  try {
    entry = (await loadIndex()).get(track.url || "netease:" + track.neteaseId);
  } catch {
    localError = true;
  }
  if (!current()) return;

  if (entry) {
    try {
      const response = await fetch("assets/lyrics/" + encodeURIComponent(entry.id) + ".json", { signal: controller.signal });
      if (!response.ok) throw new Error("Local lyrics missing");
      const data = await response.json();
      if (!current()) return;
      const expectedDuration = audio.sakuraOnline ? track.onlineDuration : track.duration;
      const sameAudio = data.audio === (track.url || null) && (track.url || data.neteaseId === track.neteaseId);
      const sameVersion = Number.isFinite(expectedDuration) && Number.isFinite(data.match?.duration) &&
        Math.abs(data.match.duration - expectedDuration) <= 2;
      if (sameAudio && sameVersion && renderLyrics(data)) return;
    } catch {
      if (!current()) return;
      localError = true;
    }
  }

  const sameVersion = Number.isFinite(track.duration) && Number.isFinite(track.onlineDuration) &&
    Math.abs(track.duration - track.onlineDuration) <= 2;
  if (!track.neteaseId || (!audio.sakuraOnline && !sameVersion)) {
    status.textContent = localError ? "本地歌词载入失败，请刷新后重试" : "当前版本暂无同步歌词";
    return;
  }
  if (location.protocol === "file:") {
    status.textContent = "本地播放 · 启动站点服务后可加载歌词";
    return;
  }
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(`api/music/track?id=${encodeURIComponent(track.neteaseId)}`, { signal: controller.signal });
    if (!response.ok) throw new Error("Lyric source unavailable");
    const data = await response.json();
    if (current()) renderLyrics(data);
  } catch {
    if (request === controller) status.textContent = "暂时无法获取同步歌词";
  } finally {
    clearTimeout(timeout);
  }
}

if (audio && lyrics && status) {
  reset();
  document.addEventListener("sakura:track-change", event => loadLyrics(event.detail.track));
  audio.addEventListener("timeupdate", () => syncLyrics());
  for (const event of ["seeking", "seeked"]) {
    audio.addEventListener(event, () => {
      syncLyrics(true);
      updateLyricFrame();
    });
  }
  for (const event of ["play", "pause", "ended", "waiting", "playing"]) {
    audio.addEventListener(event, updateLyricFrame);
  }
  document.addEventListener("visibilitychange", updateLyricFrame);
  lyrics.addEventListener("wheel", markManualScroll, { passive: true });
  lyrics.addEventListener("pointerdown", markManualScroll, { passive: true });
  resyncBtn?.addEventListener("click", () => {
    clearManualHold();
    syncLyrics(false, true);
  });
  new IntersectionObserver(entries => {
    lyricVisible = entries.at(-1).isIntersecting;
    updateLyricFrame();
  }).observe(lyrics);
  new ResizeObserver(centerLyrics).observe(lyrics);
  if (audio.sakuraTrack) loadLyrics(audio.sakuraTrack);
}
})();
