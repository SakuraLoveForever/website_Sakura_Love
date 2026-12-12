import { byId, make, safeLink, renderIcons, setButtonIcon, announce } from "./dom.js";
import { createSpectrum } from "./spectrum.js";
import { createArtwork } from "./artwork.js";

export function showUnavailableMusic(title) {
  for (const id of ["hero-track-title", "track-title", "music-series-title", "music-search-status", "audio-status", "music-playlist-note"]) {
    byId(id).textContent = title;
  }
  byId("hero-series-pill").textContent = "暂无音轨";
  byId("hero-track-artist").textContent = "";
  byId("music-collection-count").textContent = "0 部";
  byId("music-track-count").textContent = "0 首";
  byId("lyrics-status").textContent = "暂无曲目";
  for (const id of ["hero-cover-img", "hero-disc-thumb", "transport-image", "music-artwork-image"]) {
    byId(id).hidden = true;
  }
  for (const id of ["music-artwork-prev", "music-artwork-next", "music-artwork-zoom"]) {
    byId(id).disabled = true;
  }
  for (const input of document.querySelectorAll("[data-artwork-autorotate]")) input.disabled = true;
}

export function createStudio(data, lightbox) {
  // ==================== 03 番剧听音室 & Hero 黑胶台 ====================
  const audio = byId("audio");
  const musicSearch = byId("music-search");
  const musicSearchClear = byId("music-search-clear");
  const playlist = byId("music-playlist");
  const seriesList = byId("music-series");
  const groupList = byId("music-groups");
  const seek = byId("track-progress");
  const playBtn = byId("track-play");
  const prevBtn = byId("track-prev");
  const nextBtn = byId("track-next");
  const heroPlayBtn = byId("hero-play");
  const heroPrevBtn = byId("hero-prev");
  const heroNextBtn = byId("hero-next");
  const heroVinylCard = byId("hero-vinyl-card");
  const playerDock = byId("player-dock");
  const modeBtn = byId("track-mode-btn");
  const modeLabel = byId("track-mode-label");
  const muteBtn = byId("track-mute");
  const volumeInput = byId("track-volume");
  const audioStatus = byId("audio-status");

  const playModes = [
    { id: "sequential", label: "顺序", icon: "list-ordered" },
    { id: "random", label: "随机", icon: "shuffle" },
    { id: "repeat", label: "单曲", icon: "repeat-1" },
  ];
  let playModeIndex = 0;
  try {
    const savedMode = localStorage.getItem("musicLibraryMode") ?? localStorage.getItem("sakura-play-mode");
    const found = playModes.findIndex(m => m.id === savedMode);
    if (found >= 0) playModeIndex = found;
  } catch {}
  const currentPlayMode = () => playModes[playModeIndex].id;

  function syncPlayModeUI() {
    const mode = playModes[playModeIndex];
    audio.loop = mode.id === "repeat";
    modeLabel.textContent = mode.label;
    modeBtn.title = `播放模式：${mode.label}（点击切换）`;
    setButtonIcon(modeBtn, mode.icon);
  }
  syncPlayModeUI();

  modeBtn.addEventListener("click", () => {
    playModeIndex = (playModeIndex + 1) % playModes.length;
    syncPlayModeUI();
    try { localStorage.setItem("musicLibraryMode", currentPlayMode()); } catch {}
    announce(`播放模式：${playModes[playModeIndex].label}播放`);
  });

  let musicSeries = [];
  let selectedSeries = null;
  let seriesEntries = [];
  const musicGroups = new Map();
  const musicGroupButtons = new Map();
  const tracks = data.tracks || [];
  const spectrum = createSpectrum(audio);
  const artwork = createArtwork(audio, lightbox, () => selectedSeries?.name || "");
  let trackIndex = 0;
  let trackVersion = 0;
  let streamRequest = null;
  let wantsPlayback = false;
  let lastPlaybackTime = 0;

  try {
    const savedVolume = localStorage.getItem("musicLibraryVolume");
    if (savedVolume !== null && Number.isFinite(Number(savedVolume))) {
      const percent = Math.round(Number(savedVolume) * 100);
      volumeInput.value = String(Math.min(Number(volumeInput.max), Math.max(0, percent)));
    }
  } catch {}
  audio.volume = Number(volumeInput.value) / 100;
  byId("track-volume-label").textContent = volumeInput.value + "%";

  for (const c of [prevBtn, playBtn, nextBtn, heroPrevBtn, heroPlayBtn, heroNextBtn]) c.disabled = true;

  function formatTime(value) {
    const seconds = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
    return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  }

  function updateTime() {
    const loaded = Number.isFinite(audio.duration) && audio.duration > 0;
    seek.disabled = !loaded;
    seek.value = loaded ? Math.round((audio.currentTime / audio.duration) * 1000) : 0;
    byId("track-elapsed").textContent = formatTime(audio.currentTime);
    byId("track-length").textContent = formatTime(audio.duration);
    seek.setAttribute("aria-valuetext", formatTime(audio.currentTime));
  }

  function startAudio() {
    if (!audio.sakuraTrack?.url) return;
    wantsPlayback = true;
    if (streamRequest?.pending) return;
    spectrum.resume();
    audioStatus.textContent = audio.sakuraOnline ? "正在播放在线版本。" : "";
    const version = trackVersion;
    audio.play().catch(error => {
      if (version === trackVersion && error.name !== "AbortError" && !streamRequest?.pending) {
        audioStatus.textContent = "音频无法播放，请试试另一首。";
      }
    });
  }

  async function recoverAudio() {
    const track = audio.sakuraTrack;
    if (streamRequest?.pending) return;
    if (location.protocol === "file:" || !track?.neteaseId || streamRequest) {
      audioStatus.textContent = "当前音频无法载入。";
      return;
    }
    const version = trackVersion;
    const time = lastPlaybackTime;
    const controller = new AbortController();
    const request = { controller, pending: true };
    streamRequest = request;
    audioStatus.textContent = "正在尝试在线版本…";
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      const response = await fetch(`api/music/track?id=${encodeURIComponent(track.neteaseId)}`, { signal: controller.signal });
      if (!response.ok) throw new Error("Music API unavailable");
      const { url } = await response.json();
      const candidate = new URL(url);
      if (candidate.protocol !== "https:" || !/(^|\.)music\.126\.net$/i.test(candidate.hostname)) {
        throw new Error("Online audio unavailable");
      }
      if (version !== trackVersion) return;
      request.pending = false;
      audio.sakuraOnline = true;
      audio.crossOrigin = "anonymous";
      audio.src = candidate.href;
      if (time > 0) {
        audio.addEventListener("loadedmetadata", () => {
          if (version === trackVersion && Number.isFinite(audio.duration)) {
            audio.currentTime = Math.min(time, audio.duration);
          }
        }, { once: true });
      }
      document.dispatchEvent(new CustomEvent("sakura:track-change", { detail: { track } }));
      audioStatus.textContent = "已切换到在线版本。";
      if (wantsPlayback) startAudio();
    } catch {
      if (version === trackVersion) audioStatus.textContent = "当前音频无法载入。";
    } finally {
      clearTimeout(timeout);
      request.pending = false;
    }
  }
  function entriesForSeries(series) {
    const playlists = new Set(series.groups.map(id => {
      const group = musicGroups.get(id);
      return group.playlistGroup || group.id;
    }));
    return tracks.flatMap((track, index) => (playlists.has(track.group) ? [{ track, index }] : []));
  }

  const matchesSearch = value => value.toLocaleLowerCase().includes(musicSearch.value.trim().toLocaleLowerCase());

  function renderPlaylist() {
    const wholeSeries = matchesSearch(selectedSeries.name) ||
      selectedSeries.groups.some(id => matchesSearch(musicGroups.get(id).name));
    const visible = seriesEntries.filter(({ track }) =>
      wholeSeries || matchesSearch(`${track.title} ${track.artist || ""}`)
    );

    const cards = visible.map(({ track, index }) => {
      const card = make("div", "", "music-track");
      const control = make("button", "", "music-track-play");
      control.disabled = !track.url;
      control.dataset.track = String(index);
      control.setAttribute("aria-pressed", String(index === trackIndex));
      const num = String(seriesEntries.findIndex(item => item.index === index) + 1).padStart(2, "0");
      const durationText = track.url ? formatTime(track.duration) : "待入库";
      control.append(
        make("span", num, "music-track-number"),
        make("strong", track.title),
        make("small", track.artist || ""),
        make("span", durationText, "music-track-duration")
      );
      control.addEventListener("click", () => {
        if (index === trackIndex) startAudio();
        else setTrack(index, true);
      });
      card.append(control);

      if (!track.url) {
        card.title = track.unavailableReason || "尚无可播放音源";
        if (track.source) {
          const link = make("a", "官方发行页 ↗", "music-official-link");
          link.href = track.source;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.setAttribute("aria-label", `${track.title} 官方发行页`);
          card.append(link);
        }
      }
      return card;
    });

    playlist.replaceChildren(...cards);
    byId("music-track-count").textContent = `${visible.length} 首`;
    byId("music-playlist-note").textContent = !visible.length
      ? "当前番剧没有匹配的歌曲"
      : selectedSeries.groups.length > 1
        ? "番剧共用歌单 · 切换角色只浏览对应画册，不打断音乐。"
        : "画册浏览与播放独立 · 点击歌曲开始播放。";
  }

  function showMusicGroup(id, { animate = true } = {}) {
    const group = musicGroups.get(id);
    if (!group || artwork.group === group) return;
    artwork.showGroup(group, { animate });
    byId("music-breadcrumb").textContent = `ANIME AUDIO / ${selectedSeries.name} / ${group.name}`;
    byId("hero-series-pill").textContent = `${selectedSeries.name} · ${group.name}`;
    for (const [key, control] of musicGroupButtons) {
      control.setAttribute("aria-pressed", String(key === id));
    }
    try { localStorage.setItem("sakura-editorial-music-role", id); } catch {}
  }

  function selectMusicSeries(series, role = series.groups[0], initialize = false) {
    const changed = selectedSeries !== series;
    selectedSeries = series;
    seriesEntries = entriesForSeries(series);

    if (changed) {
      musicGroupButtons.clear();
      groupList.dataset.single = String(series.groups.length <= 1);
      groupList.replaceChildren(...series.groups.map(id => {
        const group = musicGroups.get(id);
        const control = make("button", "", "music-group-card");
        control.dataset.group = id;
        control.setAttribute("aria-pressed", "false");
        const img = document.createElement("img");
        img.alt = "";
        img.decoding = "async";
        img.src = group.thumbnail;
        control.append(img, make("span", group.name));
        control.addEventListener("click", () => showMusicGroup(id));
        musicGroupButtons.set(id, control);
        return control;
      }));
      byId("music-series-title").textContent = series.name;
      for (const control of seriesList.children) {
        control.setAttribute("aria-pressed", String(control.dataset.series === series.id));
      }
    }

    showMusicGroup(role, { animate: !initialize });
    if (initialize || !seriesEntries.some(({ index }) => index === trackIndex)) {
      const first = seriesEntries.find(({ track }) => track.url);
      if (first) setTrack(first.index, !initialize && !audio.paused);
    }
    renderPlaylist();
  }

  function renderSeries() {
    const matches = musicSeries.filter(series =>
      matchesSearch(series.name) ||
      series.groups.some(id => matchesSearch(musicGroups.get(id).name)) ||
      entriesForSeries(series).some(({ track }) => matchesSearch(`${track.title} ${track.artist || ""}`))
    );

    seriesList.replaceChildren(...matches.map(series => {
      const control = make("button", "", "music-series-button");
      control.dataset.series = series.id;
      control.setAttribute("aria-pressed", String(selectedSeries === series));
      const chevron = document.createElement("i");
      chevron.dataset.lucide = "chevron-right";
      chevron.setAttribute("aria-hidden", "true");
      control.append(make("span", series.name), chevron);
      control.addEventListener("click", () => {
        selectMusicSeries(series, series.groups.includes(artwork.group?.id) ? artwork.group.id : series.groups[0]);
      });
      return control;
    }));

    renderIcons(seriesList);
    byId("music-search-status").textContent = matches.length ? "" : "没有匹配的番剧、角色或歌曲";
    musicSearchClear.hidden = !musicSearch.value.trim();
    if (selectedSeries) renderPlaylist();
  }

  function updateMediaSession(track, coverSrc) {
    if (!("mediaSession" in navigator) || typeof window.MediaMetadata !== "function") return;
    try {
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: track.title,
        artist: track.artist || "Sakura Audio Library",
        album: selectedSeries?.name || "Sakura Love",
        artwork: coverSrc ? [{ src: new URL(coverSrc, document.baseURI).href }] : [],
      });
    } catch {}
  }

  function setTrack(index, autoplay = false) {
    if (!tracks[index]?.url) return;
    trackVersion++;
    streamRequest?.controller.abort();
    streamRequest = null;
    wantsPlayback = autoplay;
    lastPlaybackTime = 0;
    trackIndex = index;
    const track = tracks[trackIndex];

    audioStatus.textContent = "";
    byId("track-title").textContent = track.title;
    byId("track-artist").textContent = track.artist || "";
    byId("hero-track-title").textContent = track.title;
    byId("hero-track-artist").textContent = track.artist || "Sakura Audio Library";

    const sourceRole = track.url.split("/").at(-2);
    const sourceGroup = musicGroups.get(sourceRole) || artwork.group;
    const thumbSrc = sourceGroup?.displayImages?.[0] || sourceGroup?.thumbnail || "";
    byId("transport-image").src = thumbSrc;
    byId("hero-disc-thumb").src = sourceGroup?.thumbnail || thumbSrc;

    audio.sakuraTrack = track;
    audio.sakuraOnline = false;
    audio.removeAttribute("crossorigin");
    audio.src = track.url;

    for (const control of playlist.querySelectorAll("[data-track]")) {
      control.setAttribute("aria-pressed", String(Number(control.dataset.track) === trackIndex));
    }
    updateMediaSession(track, thumbSrc);
    document.dispatchEvent(new CustomEvent("sakura:track-change", { detail: { track } }));
    updateTime();
    if (autoplay) startAudio();
  }

  function adjacentTrack(direction, autoplay) {
    const playable = seriesEntries.filter(({ track }) => track.url);
    if (!playable.length) return;
    const position = playable.findIndex(({ index }) => index === trackIndex);
    const next = (position + direction + playable.length) % playable.length;
    setTrack(playable[next].index, autoplay);
  }

  function updatePlayback() {
    const playing = !audio.paused && !audio.ended;
    playerDock.dataset.playing = String(playing);
    heroVinylCard.dataset.playing = String(playing);
    if (playing) document.body.dataset.audioStarted = "true";

    const iconName = playing ? "pause" : "play";
    const aria = playing ? "暂停" : "播放";
    playBtn.setAttribute("aria-label", aria);
    heroPlayBtn.setAttribute("aria-label", aria);
    setButtonIcon(playBtn, iconName);
    setButtonIcon(heroPlayBtn, iconName);

    if ("mediaSession" in navigator) {
      navigator.mediaSession.playbackState = playing ? "playing" : "paused";
    }
    spectrum.redraw();
    artwork.sync();
  }

  for (const event of ["loadedmetadata", "timeupdate", "durationchange", "emptied"]) {
    audio.addEventListener(event, updateTime);
  }
  audio.addEventListener("timeupdate", () => {
    if (!audio.error) lastPlaybackTime = audio.currentTime;
  });
  for (const event of ["play", "pause", "ended"]) audio.addEventListener(event, updatePlayback);
  for (const event of ["playing", "seeking", "seeked", "waiting", "emptied", "volumechange"]) {
    audio.addEventListener(event, spectrum.redraw);
  }
  audio.addEventListener("ended", () => {
    if (currentPlayMode() === "repeat") {
      audio.currentTime = 0;
      startAudio();
      return;
    }
    const others = seriesEntries.filter(({ track, index }) => track.url && index !== trackIndex);
    if (currentPlayMode() === "random" && others.length) {
      setTrack(others[Math.floor(Math.random() * others.length)].index, true);
    } else {
      adjacentTrack(1, true);
    }
  });
  audio.addEventListener("error", recoverAudio);

  function togglePlay() {
    if (streamRequest?.pending && wantsPlayback) wantsPlayback = false;
    else if (audio.paused) startAudio();
    else {
      wantsPlayback = false;
      audio.pause();
    }
  }

  playBtn.addEventListener("click", togglePlay);
  heroPlayBtn.addEventListener("click", togglePlay);
  prevBtn.addEventListener("click", () => adjacentTrack(-1, !audio.paused));
  heroPrevBtn.addEventListener("click", () => adjacentTrack(-1, !audio.paused));
  nextBtn.addEventListener("click", () => adjacentTrack(1, !audio.paused));
  heroNextBtn.addEventListener("click", () => adjacentTrack(1, !audio.paused));

  if ("mediaSession" in navigator) {
    try {
      navigator.mediaSession.setActionHandler("play", startAudio);
      navigator.mediaSession.setActionHandler("pause", () => { wantsPlayback = false; audio.pause(); });
      navigator.mediaSession.setActionHandler("previoustrack", () => adjacentTrack(-1, !audio.paused));
      navigator.mediaSession.setActionHandler("nexttrack", () => adjacentTrack(1, !audio.paused));
      navigator.mediaSession.setActionHandler("seekto", details => {
        if (Number.isFinite(details.seekTime) && Number.isFinite(audio.duration)) {
          audio.currentTime = Math.max(0, Math.min(audio.duration, details.seekTime));
        }
      });
    } catch {}
  }

  seek.addEventListener("input", () => {
    if (Number.isFinite(audio.duration)) {
      audio.currentTime = (Number(seek.value) / 1000) * audio.duration;
    }
  });

  function setMuted(muted) {
    audio.muted = muted;
    muteBtn.setAttribute("aria-pressed", String(muted));
    muteBtn.setAttribute("aria-label", muted ? "取消静音" : "静音");
    muteBtn.title = muted ? "取消静音" : "静音";
    setButtonIcon(muteBtn, muted ? "volume-x" : "volume-2");
  }
  muteBtn.addEventListener("click", () => setMuted(!audio.muted));
  volumeInput.addEventListener("input", () => {
    audio.volume = Number(volumeInput.value) / 100;
    try { localStorage.setItem("musicLibraryVolume", String(audio.volume)); } catch {}
    if (audio.muted) setMuted(false);
    byId("track-volume-label").textContent = volumeInput.value + "%";
  });


  musicSearch.addEventListener("input", renderSeries);
  musicSearchClear.addEventListener("click", () => {
    musicSearch.value = "";
    renderSeries();
    musicSearch.focus();
  });

  // 精准锚定歌单 Popover 到「歌单」按钮上方
  const playlistToggle = byId("music-playlist-toggle");
  const songsPanel = byId("music-songs-panel");

  function positionSongsPanel() {
    if (!songsPanel.matches(":popover-open")) return;
    const btnRect = playlistToggle.getBoundingClientRect();
    const panelWidth = songsPanel.offsetWidth || 420;
    const panelHeight = songsPanel.offsetHeight || 360;
    const margin = 12;
    const left = Math.max(margin, Math.min(btnRect.right - panelWidth, innerWidth - panelWidth - margin));
    const top = Math.max(margin, btnRect.top - panelHeight - 10);
    songsPanel.style.left = left + "px";
    songsPanel.style.top = top + "px";
  }

  songsPanel.addEventListener("toggle", event => {
    const open = event.newState === "open";
    playlistToggle.setAttribute("aria-expanded", String(open));
    if (open) requestAnimationFrame(positionSongsPanel);
  });
  addEventListener("resize", positionSongsPanel);
  addEventListener("scroll", positionSongsPanel, { passive: true });

  // 听音室全屏沉浸模式
  const studioShell = byId("studio-shell");
  const immersiveBtn = byId("studio-immersive-btn");
  const immersiveExitBtn = byId("studio-immersive-exit");

  function syncImmersiveState() {
    const active = document.fullscreenElement === studioShell || studioShell.classList.contains("is-immersive");
    immersiveBtn.setAttribute("aria-pressed", String(active));
  }

  async function enterImmersive() {
    if (studioShell.requestFullscreen) {
      try {
        await studioShell.requestFullscreen();
        syncImmersiveState();
        return;
      } catch {}
    }
    studioShell.classList.add("is-immersive");
    syncImmersiveState();
  }

  async function exitImmersive() {
    if (document.fullscreenElement === studioShell) {
      try { await document.exitFullscreen(); } catch {}
    }
    studioShell.classList.remove("is-immersive");
    syncImmersiveState();
  }

  immersiveBtn.addEventListener("click", () => {
    const active = document.fullscreenElement === studioShell || studioShell.classList.contains("is-immersive");
    if (active) exitImmersive();
    else enterImmersive();
  });
  immersiveExitBtn.addEventListener("click", exitImmersive);
  document.addEventListener("fullscreenchange", syncImmersiveState);

  function initializeTracks(groups, series) {
    if (!tracks.length) {
      showUnavailableMusic("音乐库暂无曲目");
      return;
    }
    for (const group of groups) musicGroups.set(group.id, group);
    musicSeries = series;
    byId("music-collection-count").textContent = `${series.length} 部`;
    for (const c of [prevBtn, playBtn, nextBtn, heroPrevBtn, heroPlayBtn, heroNextBtn]) c.disabled = false;

    let savedRole;
    try {
      savedRole = localStorage.getItem("sakura-editorial-music-role") ?? localStorage.getItem("bgCharacter");
    } catch {}
    const initialGroup = musicGroups.get(savedRole) || groups[0];
    const initialSeries = series.find(item => item.groups.includes(initialGroup.id)) || series[0];
    selectMusicSeries(initialSeries, initialGroup.id, true);
    renderSeries();
  }

  function clearSearch() {
    musicSearch.value = "";
    renderSeries();
  }

  initializeTracks(data.musicGroups || [], data.musicSeries || []);
  return {
    togglePlay, enterImmersive,
    selectSeries(series) { clearSearch(); selectMusicSeries(series); },
    playTrack(index, series) {
      clearSearch();
      if (series) selectMusicSeries(series, series.groups[0], false);
      setTrack(index, true);
    },
    handleKeyboard(event) {
      if (event.key === "Escape" && studioShell.classList.contains("is-immersive")) {
        event.preventDefault();
        exitImmersive();
        return;
      }
      const active = document.activeElement;
      if (event.code === "Space" && !active?.matches("button, a")) {
        event.preventDefault();
        togglePlay();
      } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        const direction = event.key === "ArrowLeft" ? -1 : 1;
        if (active?.closest(".studio-stage")) artwork.step(direction);
        else if (Number.isFinite(audio.duration) && !active?.matches("button, a")) {
          event.preventDefault();
          audio.currentTime = Math.min(audio.duration, Math.max(0, audio.currentTime + direction * 5));
        }
      }
    },
  };
}
