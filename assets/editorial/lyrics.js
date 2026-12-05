(() => {
"use strict";
const audio = document.getElementById('audio');
const lyrics = document.getElementById('music-lyrics');
const status = document.getElementById('lyrics-status');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

let request;
let times = [];
let active = -1;
let localIndex;
let scrollResetPending = false;

// Lyrics shipped with the repository load first so playback never depends on a live provider.
function loadIndex() {
  localIndex ??= fetch('assets/lyrics/index.json', { cache: 'no-cache' })
    .then(response => {
      if (!response.ok) throw new Error('Local lyric index missing');
      return response.json();
    })
    .then(data => new Map((data.entries || []).map(entry => [entry.audio || 'netease:' + entry.neteaseId, entry])));
  return localIndex;
}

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
  if (!lyrics.firstElementChild) return;
  if (!times.length) {
    if (scrollResetPending && lyrics.clientHeight) {
      lyrics.scrollTo({ top: 0, behavior: 'instant' });
      scrollResetPending = false;
    }
    return;
  }
  scrollResetPending = false;
  lyrics.style.paddingTop = `${Math.max(0, (lyrics.clientHeight - lyrics.firstElementChild.offsetHeight) / 2)}px`;
  lyrics.style.paddingBottom = `${Math.max(0, (lyrics.clientHeight - lyrics.lastElementChild.offsetHeight) / 2)}px`;
  syncLyrics(true);
}

function renderLyrics(data) {
  if (data.instrumental) {
    status.textContent = '纯音乐';
    return true;
  }
  const raw = String(data.lyric || '').trim();
  if (!raw) {
    status.textContent = '当前版本暂无同步歌词';
    return false;
  }
  if (data.synced === false || !/\[\d{1,3}:\d{2}/.test(raw)) {
    const text = document.createElement('p');
    text.className = 'music-plain-lyrics';
    text.style.whiteSpace = 'pre-wrap';
    text.textContent = raw;
    lyrics.replaceChildren(text);
    lyrics.hidden = false;
    status.textContent = '普通歌词 · 无时间轴';
    centerLyrics();
    return true;
  }
  // The original provider sometimes uses a colon before fractional seconds.
  const normalize = text => String(text || '').replace(/\[(\d{2,}):(\d{2}):(\d{2,3})\]/g, '[$1:$2.$3]');
  const parsed = new window.Lyric({
    lyric: normalize(raw),
    extendedLyrics: data.translation ? [normalize(data.translation)] : [],
  });
  const lines = parsed.lines.filter(line => line.text.trim());
  if (!lines.length) {
    status.textContent = '暂无同步歌词';
    return false;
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
  return true;
}

function reset() {
  times = [];
  active = -1;
  lyrics.replaceChildren();
  lyrics.style.paddingTop = lyrics.style.paddingBottom = '';
  // A hidden tab cannot scroll; the existing ResizeObserver applies this when plain lyrics become visible.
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
  status.textContent = '正在加载歌词';
  let entry;
  let localError = false;
  try {
    entry = (await loadIndex()).get(track.url || 'netease:' + track.neteaseId);
  } catch {
    localError = true;
  }
  if (!current()) return;
  if (entry) {
    try {
      const response = await fetch('assets/lyrics/' + encodeURIComponent(entry.id) + '.json', { signal: controller.signal });
      if (!response.ok) throw new Error('Local lyrics missing');
      const data = await response.json();
      if (!current()) return;
      const expectedDuration = audio.sakuraOnline ? track.onlineDuration : track.duration;
      const sameAudio = data.audio === (track.url || null) && (track.url || data.neteaseId === track.neteaseId);
      // Accepted records are always within two seconds of this exact audio; nothing weaker is shown.
      const tolerance = 2;
      const sameVersion = Number.isFinite(expectedDuration) && Number.isFinite(data.match?.duration) &&
        Math.abs(data.match.duration - expectedDuration) <= tolerance;
      if (sameAudio && sameVersion && renderLyrics(data)) return;
    } catch {
      if (!current()) return;
      localError = true;
    }
  }

  const sameVersion = Number.isFinite(track.duration) && Number.isFinite(track.onlineDuration) &&
    Math.abs(track.duration - track.onlineDuration) <= 2;
  if (!track.neteaseId || (!audio.sakuraOnline && !sameVersion)) {
    status.textContent = localError ? '本地歌词载入失败，请刷新后重试' : '当前版本暂无同步歌词';
    return;
  }
  if (location.protocol === 'file:') {
    status.textContent = '本地播放 · 启动站点服务后可加载歌词';
    return;
  }
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(`api/music/track?id=${encodeURIComponent(track.neteaseId)}`, { signal: controller.signal });
    if (!response.ok) throw new Error('Lyric source unavailable');
    const data = await response.json();
    if (current()) renderLyrics(data);
  } catch {
    if (request === controller) status.textContent = '暂时无法获取同步歌词';
  } finally {
    clearTimeout(timeout);
  }
}

if (audio && lyrics && status) {
  reset();
  document.addEventListener('sakura:track-change', event => loadLyrics(event.detail.track));
  audio.addEventListener('timeupdate', () => syncLyrics());
  for (const event of ['seeking', 'seeked']) audio.addEventListener(event, () => syncLyrics(true));
  new ResizeObserver(centerLyrics).observe(lyrics);
  if (audio.sakuraTrack) loadLyrics(audio.sakuraTrack);
}
})();