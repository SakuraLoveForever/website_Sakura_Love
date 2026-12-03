(() => {
"use strict";
const audio = document.getElementById('audio');
const lyrics = document.getElementById('music-lyrics');
const status = document.getElementById('lyrics-status');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

let request;
let times = [];
let active = -1;

function syncLyrics(instant = false) {
  if (!times.length) return;
  const milliseconds = audio.currentTime * 1000;
  let low = 0;
  let high = times.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (times[middle] <= milliseconds) low = middle + 1;
    else high = middle;
  }
  const index = low - 1;
  if (index === active && !instant) return;
  lyrics.children[active]?.removeAttribute('aria-current');
  active = index;
  const line = lyrics.children[active];
  line?.setAttribute('aria-current', 'true');
  const reduced = reducedMotion.matches || document.documentElement.dataset.motion === 'reduced';
  lyrics.scrollTo({
    top: line ? line.offsetTop - (lyrics.clientHeight - line.offsetHeight) / 2 : 0,
    behavior: instant || reduced ? 'instant' : 'smooth',
  });
}

function centerLyrics() {
  if (!times.length) return;
  lyrics.style.paddingTop = `${Math.max(0, (lyrics.clientHeight - lyrics.firstElementChild.offsetHeight) / 2)}px`;
  lyrics.style.paddingBottom = `${Math.max(0, (lyrics.clientHeight - lyrics.lastElementChild.offsetHeight) / 2)}px`;
  syncLyrics(true);
}

function renderLyrics(data) {
  if (data.instrumental) {
    status.textContent = '纯音乐';
    return;
  }
  // The original provider sometimes uses a colon before fractional seconds.
  const normalize = text => String(text || '').replace(/\[(\d{2,}):(\d{2}):(\d{2,3})\]/g, '[$1:$2.$3]');
  const parsed = new window.Lyric({
    lyric: normalize(data.lyric),
    extendedLyrics: data.translation ? [normalize(data.translation)] : [],
  });
  const lines = parsed.lines.filter(line => line.text.trim());
  if (!lines.length) {
    status.textContent = '暂无同步歌词';
    return;
  }

  const offset = parsed.tags.offset || 0;
  times = lines.map(line => Math.max(0, line.time - offset));
  const buttons = lines.map((line, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'music-lyric-line';
    for (const text of [line.text, ...line.extendedLyrics.filter(text => text && text !== line.text)]) {
      const span = document.createElement('span');
      span.textContent = text;
      button.append(span);
    }
    button.addEventListener('click', () => {
      if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
      audio.currentTime = Math.min(audio.duration, times[index] / 1000);
      syncLyrics(true);
    });
    return button;
  });
  lyrics.replaceChildren(...buttons);
  lyrics.hidden = false;
  status.textContent = '点击歌词跳转';
  centerLyrics();
}

async function loadLyrics(track) {
  request?.abort();
  request = undefined;
  times = [];
  active = -1;
  lyrics.replaceChildren();
  lyrics.hidden = true;
  const sameVersion = Number.isFinite(track?.duration) && Number.isFinite(track?.onlineDuration) &&
    Math.abs(track.duration - track.onlineDuration) <= 3;
  if (!track?.neteaseId || (!audio.sakuraOnline && !sameVersion)) {
    status.textContent = '当前版本暂无同步歌词';
    return;
  }

  if (location.protocol === 'file:') {
    status.textContent = '本地播放 · 启动站点服务后可加载歌词';
    return;
  }

  const controller = new AbortController();
  request = controller;
  status.textContent = '正在加载歌词';
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(`api/music/track?id=${encodeURIComponent(track.neteaseId)}`, { signal: controller.signal });
    if (!response.ok) throw new Error('Lyric source unavailable');
    const data = await response.json();
    if (!controller.signal.aborted) renderLyrics(data);
  } catch {
    if (request === controller) status.textContent = '暂时无法获取同步歌词';
  } finally {
    clearTimeout(timeout);
  }
}

if (audio && lyrics && status) {
  lyrics.hidden = true;
  document.addEventListener('sakura:track-change', event => loadLyrics(event.detail.track));
  audio.addEventListener('timeupdate', () => syncLyrics());
  for (const event of ['seeking', 'seeked']) audio.addEventListener(event, () => syncLyrics(true));
  new ResizeObserver(centerLyrics).observe(lyrics);
  if (audio.sakuraTrack) loadLyrics(audio.sakuraTrack);
}
})();
