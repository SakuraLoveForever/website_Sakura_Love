(() => {
"use strict";
const byId = id => document.getElementById(id);
const root = document.documentElement;
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const storageKey = "sakura-editorial-preferences";
const reduced = () => motion.matches || root.dataset.motion === "reduced";
const accentButtons = [...document.querySelectorAll("[data-accent-choice]")];
const reduceControl = byId("reduce-motion");

function syncPreferences() {
  for (const control of accentButtons) {
    control.setAttribute("aria-pressed", String(control.dataset.accentChoice === root.dataset.accent));
  }
  reduceControl.checked = reduced();
  reduceControl.disabled = motion.matches;
  dispatchEvent(new CustomEvent("sakura:motion-change", { detail: { reduced: reduced() } }));
}
function savePreferences() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ accent: root.dataset.accent, motion: root.dataset.motion }));
  } catch {}
  syncPreferences();
}
for (const control of accentButtons) control.addEventListener("click", () => {
  root.dataset.accent = control.dataset.accentChoice;
  savePreferences();
});
reduceControl.addEventListener("change", () => {
  root.dataset.motion = reduceControl.checked ? "reduced" : "system";
  savePreferences();
});
motion.addEventListener("change", syncPreferences);
syncPreferences();

for (const control of document.querySelectorAll("[data-close]")) {
  control.addEventListener("click", () => control.closest("dialog").close());
}
for (const dialog of document.querySelectorAll("dialog")) dialog.addEventListener("click", event => {
  if (event.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
});
byId("preferences-open").addEventListener("click", () => byId("preferences-dialog").showModal());

const legacyAnchors = { hero: "top", projects: "work", about: "profile", "music-library": "music", "page-bottom": "site-footer" };
function followLegacyAnchor() {
  const id = legacyAnchors[location.hash.slice(1)];
  if (typeof id === "string") requestAnimationFrame(() => byId(id).scrollIntoView());
}
addEventListener("hashchange", followLegacyAnchor);
followLegacyAnchor();

function make(tag, text, className) {
  const node = document.createElement(tag);
  if (tag === "button") node.type = "button";
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function safeLink(value) {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" || url.protocol === "http:") return url.href;
  } catch {}
  return "";
}
const stateFades = new WeakMap();
function fade(node) {
  stateFades.get(node)?.cancel();
  if (reduced()) return;
  const animation = node.animate([{ opacity: .42, transform: "translateY(6px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 320, easing: "cubic-bezier(.16, 1, .3, 1)" });
  animation.id = "sakura-state";
  stateFades.set(node, animation);
}

const nav = [...document.querySelectorAll("[data-nav]")];
let scrollFrame = 0;
function updateScroll() {
  scrollFrame = 0;
  const distance = root.scrollHeight - innerHeight;
  const progress = distance > 0 ? Math.min(1, Math.max(0, scrollY / distance)) : 0;
  byId("scroll-progress").style.setProperty("--scroll", (progress * 100).toFixed(2) + "%");
  let current;
  for (const link of nav) {
    if (document.querySelector(link.hash).getBoundingClientRect().top <= Math.min(innerHeight * .37, 245)) current = link;
  }
  if (progress > .995 && distance > 0) current = nav.at(-1);
  for (const link of nav) {
    if (link === current) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}
function scheduleScroll() { if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll); }
addEventListener("scroll", scheduleScroll, { passive: true });
addEventListener("resize", scheduleScroll);
updateScroll();

const categories = { all: "全部", tools: "效率工具", web: "Web 作品", browser: "浏览器工具", anime: "动漫与 AI" };
let projects = [];
let selectedProject;
let selectedCategory = "all";
let visibleProjects = [];
const workList = byId("work-list");
const image = byId("preview-image");
const projectTag = project => project.tag || categories[project.category] || project.category || "";
const categoryOf = project => project.category || "其他";

const shot = byId("preview-shot");
const projectLink = byId("preview-detail");
const gallery = byId("preview-gallery");
const galleryCount = byId("preview-count");
let renderedProject;
let previewCovers = [];
let coverIndex = 0;

function updatePreviewMedia() {
  if (!renderedProject) return;
  const cover = previewCovers[coverIndex];
  const hasImage = cover && image.getAttribute("src") === cover.url && image.currentSrc === image.src &&
    image.complete && image.naturalWidth > 0;

  shot.hidden = !hasImage;
  gallery.hidden = previewCovers.length < 2;
  if (!gallery.hidden) galleryCount.textContent = (coverIndex + 1) + " / " + previewCovers.length;
}

function showPreviewCover(index) {
  coverIndex = index;
  const cover = previewCovers[coverIndex];
  if (cover) {
    image.alt = renderedProject.name + " " + (cover.label || "界面预览");
    if (image.getAttribute("src") !== cover.url) image.src = cover.url;
  } else image.removeAttribute("src");
  updatePreviewMedia();
}

function movePreviewCover(step) {
  if (gallery.hidden) return;
  showPreviewCover((coverIndex + step + previewCovers.length) % previewCovers.length);
}
byId("preview-prev").addEventListener("click", () => movePreviewCover(-1));
byId("preview-next").addEventListener("click", () => movePreviewCover(1));
gallery.addEventListener("keydown", event => {
  if (gallery.hidden || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  showPreviewCover(keyboardIndex(event.key, coverIndex, previewCovers.length));
});

function renderPreview(project) {
  renderedProject = project;
  previewCovers = project.covers || (project.cover ? [{ url: project.cover, source: project.coverSource, label: project.coverLabel }] : []);
  showPreviewCover(0);
  byId("preview-tag").textContent = projectTag(project);
  byId("preview-name").textContent = project.name;
  byId("preview-description").textContent = project.description || "";
  const url = safeLink(project.url);
  projectLink.hidden = !url;
  if (url) projectLink.href = url;
  else projectLink.removeAttribute("href");
}
image.addEventListener("load", updatePreviewMedia);
image.addEventListener("error", updatePreviewMedia);

let transition;
addEventListener("sakura:motion-change", () => { if (reduced()) transition?.skipTransition(); });
function selectProject(project, animate = true) {
  if (!project || selectedProject === project) return;
  selectedProject = project;
  for (const item of visibleProjects) item.control.setAttribute("aria-pressed", String(item.project === project));
  transition?.skipTransition();
  if (animate && !reduced() && document.startViewTransition) {
    transition = document.startViewTransition(() => renderPreview(selectedProject));
    // Rapid selections intentionally skip the previous visual transition; its DOM update still runs.
    transition.ready.catch(() => {});
  } else {
    renderPreview(project);
    if (animate) fade(byId("work-preview"));
  }
}
function changeCategory(value) {
  selectedCategory = value;
  for (const control of byId("work-filters").children) {
    control.setAttribute("aria-pressed", String(control.dataset.category === value));
  }
  const matches = projects.filter(project => value === "all" || categoryOf(project) === value);
  visibleProjects = matches.map(project => {
    const control = make("button", "", "project-button");
    control.setAttribute("aria-pressed", String(selectedProject === project));
    control.setAttribute("aria-controls", "work-preview");
    const arrow = make("span", "↗", "project-arrow");
    arrow.setAttribute("aria-hidden", "true");
    const copy = make("span", "", "project-row-copy");
    copy.append(make("strong", project.name), make("small", projectTag(project), "project-row-tag"));
    control.append(make("span", project.id, "micro project-number"), copy, arrow);
    control.addEventListener("click", () => selectProject(project));
    return { project, control };
  });
  workList.replaceChildren(...visibleProjects.map(item => item.control));
  byId("work-count").textContent = String(matches.length).padStart(2, "0") + " 件作品";
  if (!matches.includes(selectedProject)) selectProject(matches[0], false);
  dispatchEvent(new CustomEvent("sakura:projects-change"));
}
function initializeProjects() {
  for (const category of ["all", ...new Set(projects.map(categoryOf))]) {
    const control = make("button", categories[category] || category);
    control.dataset.category = category;
    control.addEventListener("click", () => changeCategory(category));
    byId("work-filters").append(control);
  }
  changeCategory("all");
}
function keyboardIndex(key, index, total) {
  if (key === "Home") return 0;
  if (key === "End") return total - 1;
  if (key === "ArrowDown" || key === "ArrowRight") return (index + 1) % total;
  if (key === "ArrowUp" || key === "ArrowLeft") return (index - 1 + total) % total;
  return null;
}
workList.addEventListener("keydown", event => {
  const index = visibleProjects.findIndex(item => item.control === document.activeElement);
  if (index < 0) return;
  const next = keyboardIndex(event.key, index, visibleProjects.length);
  if (next === null) return;
  event.preventDefault();
  visibleProjects[next].control.focus();
  selectProject(visibleProjects[next].project);
});

const audio = byId("audio");
const spectrum = byId("audio-spectrum");
const context = spectrum.getContext("2d");
const choice = byId("track-choice");
const playMode = byId("track-mode");
const mute = byId("track-mute");
const trackSections = new Map();
let choiceGroup;
try {
  const savedMode = localStorage.getItem("musicLibraryMode") ?? localStorage.getItem("sakura-play-mode");
  if (savedMode === "random") playMode.value = "random";
} catch {}
const seek = byId("track-progress");
const play = byId("track-play");
const previous = byId("track-prev");
const next = byId("track-next");
const audioStatus = byId("audio-status");
const volume = byId("track-volume");
const playIcon = play.querySelector("path");
const groupList = byId("music-groups");
const artwork = byId("music-artwork");
const artworkImage = byId("music-artwork-image");
const artworkPrevious = byId("music-artwork-prev");
const artworkNext = byId("music-artwork-next");
const musicGroups = new Map();
const musicGroupButtons = new Map();
let tracks = [];
let artworkGroup;
let artworkIndex = 0;
let trackIndex = 0;
let trackVersion = 0;
let streamRequest;
let wantsPlayback = false;
let lastPlaybackTime = 0;
let engine;
let motionSpectrum;
let analyser;
let levels;
const spectrumFftSize = 4096;
const spectrumBandCount = 64;
let spectrumFrame = 0;
let spectrumTime = 0;
let spectrumVisible = true;
let spectrumBands = [];
let spectrumAccent = "#a2e9eb";
let spectrumGradient;
try {
  const savedVolume = localStorage.getItem("musicLibraryVolume");
  if (savedVolume !== null && Number.isFinite(Number(savedVolume))) {
    const percent = Math.round(Number(savedVolume) * 100);
    volume.value = String(Math.min(Number(volume.max), Math.max(0, percent)));
  }
} catch {}
audio.volume = Number(volume.value) / 100;
byId("track-volume-label").textContent = volume.value + "%";
for (const control of [previous, play, next]) control.disabled = true;

function time(value) {
  const seconds = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}
function updateTime() {
  const loaded = Number.isFinite(audio.duration) && audio.duration > 0;
  seek.disabled = !loaded;
  seek.value = loaded ? Math.round(audio.currentTime / audio.duration * 1000) : 0;
  byId("track-elapsed").textContent = time(audio.currentTime);
  byId("track-length").textContent = time(audio.duration);
  seek.setAttribute("aria-valuetext", time(audio.currentTime));
}
function createSpectrumBands() {
  const binHz = engine.sampleRate / analyser.fftSize;
  const low = Math.max(42, binHz);
  const high = Math.min(16000, engine.sampleRate / 2);
  const bands = [];
  let first = Math.max(1, Math.round(low / binHz));
  for (let i = 1; i <= spectrumBandCount; i++) {
    const end = Math.min(levels.length, Math.round(low * (high / low) ** (i / spectrumBandCount) / binHz));
    if (end > first) {
      bands.push({ first, end, level: 0, peak: 0, holdUntil: 0 });
      first = end;
    }
  }
  return bands;
}
function setMotionSpectrumGradient(instance, accent) {
  instance.registerGradient("sakura", {
    colorStops: ["#f4ffff", { pos: .62, color: accent }, accent],
  });
  if (instance.gradient !== "sakura") instance.gradient = "sakura";
}
function refreshSpectrumInk() {
  const accent = getComputedStyle(root).getPropertyValue("--accent").trim() || "#a2e9eb";
  if (motionSpectrum) {
    if (accent !== spectrumAccent) setMotionSpectrumGradient(motionSpectrum, accent);
  } else if (context) {
    spectrumGradient = context.createLinearGradient(0, 0, 0, spectrum.height);
    spectrumGradient.addColorStop(0, "#f4ffff");
    spectrumGradient.addColorStop(.56, accent);
    spectrumGradient.addColorStop(1, accent);
  }
  spectrumAccent = accent;
}
function spectrumHasSignal() {
  return spectrumVisible && !document.hidden && !audio.paused && !audio.ended &&
    !audio.seeking && !audio.muted && audio.volume > 0 && audio.readyState >= audio.HAVE_FUTURE_DATA;
}
function spectrumDisplayGain() {
  // Compensate for the media element's volume in the display without changing playback.
  return -20 * Math.log10(Math.max(.025, audio.volume));
}
function drawSpectrum(now = performance.now()) {
  spectrumFrame = 0;
  if (!context) return;
  const { width, height } = spectrum;
  const elapsed = spectrumTime ? Math.max(0, Math.min(now - spectrumTime, 70)) : 16;
  spectrumTime = now;
  context.clearRect(0, 0, width, height);
  const active = Boolean(analyser && spectrumHasSignal());
  const density = Math.min(devicePixelRatio || 1, 2);
  const floor = height - 6 * density;
  if (!active) {
    for (const band of spectrumBands) band.level = band.peak = band.holdUntil = 0;
    context.fillStyle = spectrumAccent;
    context.globalAlpha = .25;
    context.fillRect(6 * density, floor, Math.max(1, width - 12 * density), density);
  } else {
    analyser.getFloatFrequencyData(levels);
    const calm = reduced();
    const release = Math.exp(-elapsed / 42);
    const displayGain = spectrumDisplayGain();
    const step = (width - 12 * density) / spectrumBands.length;
    const barWidth = Math.max(1, step * .67);
    const span = floor - 7 * density;
    for (const [index, band] of spectrumBands.entries()) {
      let db = -Infinity;
      for (let i = band.first; i < band.end; i++) db = Math.max(db, levels[i]);
      const energy = Math.pow(Math.max(0, Math.min(1, (db + displayGain + 76) / 60)), 1.46);
      band.level = calm ? energy : Math.max(energy, band.level * release);
      const x = 6 * density + index * step + (step - barWidth) / 2;
      const size = band.level * span;
      context.fillStyle = spectrumGradient || spectrumAccent;
      context.globalAlpha = .52 + band.level * .48;
      if (size > 0) context.fillRect(x, floor - size, barWidth, size);
      if (!calm) {
        if (band.level > band.peak) {
          band.peak = band.level;
          band.holdUntil = now + 95;
        } else if (now > band.holdUntil) {
          band.peak = Math.max(band.level, band.peak - elapsed / 350);
        }
        if (band.peak > .07) {
          context.fillStyle = "#f8f3ff";
          context.globalAlpha = .78 + band.peak * .22;
          context.fillRect(x, floor - band.peak * span - 4 * density, barWidth, 2.5 * density);
        }
      }
    }
  }
  context.globalAlpha = 1;
  if (active) spectrumFrame = requestAnimationFrame(drawSpectrum);
}
function redrawSpectrum() {
  cancelAnimationFrame(spectrumFrame);
  spectrumTime = 0;
  if (motionSpectrum) {
    const gain = spectrumDisplayGain();
    motionSpectrum.setSensitivity(-76 - gain, -16 - gain);
    motionSpectrum.showPeaks = !reduced();
    motionSpectrum.smoothing = reduced() ? 0 : .18;
    if (motionSpectrum.toggleAnalyzer(spectrumHasSignal())) return;
  }
  drawSpectrum();
}
function updateSpectrumTheme() {
  refreshSpectrumInk();
  redrawSpectrum();
}
new ResizeObserver(() => {
  const size = spectrum.getBoundingClientRect();
  if (motionSpectrum) {
    motionSpectrum.setCanvasSize(size.width, size.height);
    return;
  }
  const density = Math.min(devicePixelRatio || 1, 2);
  spectrum.width = Math.max(1, Math.floor(size.width * density));
  spectrum.height = Math.max(1, Math.floor(size.height * density));
  updateSpectrumTheme();
}).observe(spectrum);
new IntersectionObserver(entries => {
  spectrumVisible = entries.at(-1).isIntersecting;
  redrawSpectrum();
}).observe(spectrum);
addEventListener("sakura:motion-change", updateSpectrumTheme);
addEventListener("sakura:theme-change", updateSpectrumTheme);
document.addEventListener("visibilitychange", redrawSpectrum);

function createMotionSpectrum(source) {
  if (!context || typeof window.AudioMotionAnalyzer !== "function") return;
  const { width, height } = spectrum.getBoundingClientRect();
  let instance;
  try {
    instance = new window.AudioMotionAnalyzer({
      canvas: spectrum, audioCtx: source.context, connectSpeakers: false, start: false,
      width, height, mode: 2, fftSize: 8192,
      minFreq: 42, maxFreq: Math.min(16000, source.context.sampleRate / 2),
      showScaleX: false, showScaleY: false, showBgColor: false, overlay: true,
      barSpace: .22, peakHoldTime: 90, fadePeaks: true, peakFadeTime: 220,
    });
    setMotionSpectrumGradient(instance, spectrumAccent);
    instance.onCanvasResize = () => {
      if (!instance.isOn) drawSpectrum();
    };
    instance.connectInput(source);
    return instance;
  } catch {
    // A partial setup must not prevent the native analyzer from starting.
    try { instance?.destroy(); } catch {}
  }
}
function createAudioGraph() {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (engine || !AudioEngine || location.protocol === "file:") return;
  try {
    engine = new AudioEngine();
    const source = engine.createMediaElementSource(audio);
    source.connect(engine.destination);
    motionSpectrum = createMotionSpectrum(source);
    if (motionSpectrum) return;
    analyser = engine.createAnalyser();
    analyser.fftSize = spectrumFftSize;
    analyser.smoothingTimeConstant = 0;
    source.connect(analyser);
    levels = new Float32Array(analyser.frequencyBinCount);
    spectrumBands = createSpectrumBands();
  } catch {}
}
function startAudio() {
  if (!tracks.length) return;
  wantsPlayback = true;
  if (streamRequest?.pending) return;
  createAudioGraph();
  engine?.resume().catch(() => {});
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
    if (candidate.protocol !== "https:" || !/(^|\.)music\.126\.net$/i.test(candidate.hostname)) throw new Error("Online audio unavailable");
    if (version !== trackVersion) return;
    request.pending = false;
    audio.sakuraOnline = true;
    audio.crossOrigin = "anonymous";
    audio.src = candidate.href;
    if (time > 0) audio.addEventListener("loadedmetadata", () => {
      if (version === trackVersion && Number.isFinite(audio.duration)) audio.currentTime = Math.min(time, audio.duration);
    }, { once: true });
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
function showArtwork(index) {
  const sources = artworkGroup?.images?.length
    ? artworkGroup.images
    : artworkGroup?.thumbnail ? [artworkGroup.thumbnail] : [];
  artwork.hidden = !sources.length;
  if (!sources.length) return;

  artworkIndex = (index + sources.length) % sources.length;
  const source = sources[artworkIndex];
  artworkImage.src = source;
  artworkImage.alt = artworkGroup.name + " · 图片 " + (artworkIndex + 1);
  artwork.style.setProperty("--music-artwork-url", `url(${JSON.stringify(new URL(source, document.baseURI).href)})`);
  byId("music-artwork-label").textContent = artworkGroup.name;
  byId("music-artwork-position").textContent = (artworkIndex + 1) + " / " + sources.length;
  artworkPrevious.disabled = artworkNext.disabled = sources.length < 2;
}
function showMusicGroup(id) {
  const group = musicGroups.get(id);
  if (artworkGroup === group) return;
  artworkGroup = group;
  showArtwork(0);
  for (const [key, control] of musicGroupButtons) control.setAttribute("aria-pressed", String(key === id));

  const selected = musicGroupButtons.get(id);
  if (!selected) return;
  const row = selected.getBoundingClientRect();
  const list = groupList.getBoundingClientRect();
  if (row.top < list.top) groupList.scrollTop += row.top - list.top;
  else if (row.bottom > list.bottom) groupList.scrollTop += row.bottom - list.bottom;
}
function setTrack(index, autoplay = false) {
  if (!tracks.length) return;
  trackVersion++;
  streamRequest?.controller.abort();
  streamRequest = undefined;
  wantsPlayback = autoplay;
  lastPlaybackTime = 0;
  trackIndex = (index + tracks.length) % tracks.length;
  const track = tracks[trackIndex];
  audioStatus.textContent = "";
  byId("track-title").textContent = track.title;
  byId("track-artist").textContent = track.artist || "";
  if (choiceGroup !== track.group) {
    choiceGroup = track.group;
    choice.replaceChildren(...trackSections.get(track.group).map(({ track, index }) =>
      new Option(track.artist ? track.title + " · " + track.artist : track.title, String(index))));
  }
  choice.value = String(trackIndex);
  showMusicGroup(track.group);
  audio.sakuraTrack = track;
  audio.sakuraOnline = false;
  audio.removeAttribute("crossorigin");
  audio.src = track.url;
  byId("transport-track").textContent = track.title;
  document.dispatchEvent(new CustomEvent("sakura:track-change", { detail: { track } }));
  updateTime();
  if (autoplay) startAudio();
}
function updatePlayback() {
  const playing = !audio.paused && !audio.ended;
  audio.closest(".player").dataset.playing = String(playing);
  if (playing) document.body.dataset.audioStarted = "true";
  play.setAttribute("aria-label", playing ? "暂停" : "播放");
  playIcon.setAttribute("d", playing ? "M8 5h2v14H8zm6 0h2v14h-2z" : "m9 5 11 7-11 7z");
  redrawSpectrum();
}
for (const event of ["loadedmetadata", "timeupdate", "durationchange", "emptied"]) audio.addEventListener(event, updateTime);
audio.addEventListener("timeupdate", () => {
  if (!audio.error) lastPlaybackTime = audio.currentTime;
});
for (const event of ["play", "pause", "ended"]) audio.addEventListener(event, updatePlayback);
for (const event of ["playing", "seeking", "seeked", "waiting", "emptied", "volumechange"]) {
  audio.addEventListener(event, redrawSpectrum);
}
audio.addEventListener("ended", () => {
  if (playMode.value !== "random" || tracks.length < 2) {
    setTrack(trackIndex + 1, true);
    return;
  }
  const other = Math.floor(Math.random() * (tracks.length - 1));
  setTrack(other >= trackIndex ? other + 1 : other, true);
});
audio.addEventListener("error", recoverAudio);
play.addEventListener("click", () => {
  if (streamRequest?.pending && wantsPlayback) wantsPlayback = false;
  else if (audio.paused) startAudio();
  else { wantsPlayback = false; audio.pause(); }
});
previous.addEventListener("click", () => setTrack(trackIndex - 1, !audio.paused));
next.addEventListener("click", () => setTrack(trackIndex + 1, !audio.paused));
choice.addEventListener("change", () => setTrack(Number(choice.value), !audio.paused));
seek.addEventListener("input", () => {
  if (Number.isFinite(audio.duration)) audio.currentTime = Number(seek.value) / 1000 * audio.duration;
});
playMode.addEventListener("change", () => {
  try { localStorage.setItem("musicLibraryMode", playMode.value); } catch {}
});
function setMuted(muted) {
  audio.muted = muted;
  mute.setAttribute("aria-pressed", String(muted));
  mute.setAttribute("aria-label", muted ? "取消静音" : "静音");
  mute.title = muted ? "取消静音" : "静音";
  mute.querySelector("path").setAttribute("d", muted
    ? "M4 9h4l5-4v14l-5-4H4zm12 1 5 5m0-5-5 5"
    : "M4 9h4l5-4v14l-5-4H4zm12 0a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10");
}
mute.addEventListener("click", () => setMuted(!audio.muted));
volume.addEventListener("input", () => {
  audio.volume = Number(volume.value) / 100;
  try { localStorage.setItem("musicLibraryVolume", String(audio.volume)); } catch {}
  if (audio.muted) setMuted(false);
  byId("track-volume-label").textContent = volume.value + "%";
});
artworkPrevious.addEventListener("click", () => showArtwork(artworkIndex - 1));
artworkNext.addEventListener("click", () => showArtwork(artworkIndex + 1));

function initializeTracks(groups) {
  if (!tracks.length) return;
  for (const group of groups) musicGroups.set(group.id, group);
  for (const [index, track] of tracks.entries()) {
    if (!trackSections.has(track.group)) trackSections.set(track.group, []);
    trackSections.get(track.group).push({ index, track });
  }
  for (const [id, entries] of trackSections) {
    const group = musicGroups.get(id);
    const title = group?.name || "本地音乐";
    if (!group) continue;

    const control = make("button", "", "music-group-card");
    control.dataset.group = id;
    control.setAttribute("aria-pressed", "false");
    const thumbnail = document.createElement("img");
    thumbnail.alt = "";
    thumbnail.loading = "lazy";
    thumbnail.decoding = "async";
    const thumbnailSource = group.thumbnail || group.images?.[0];
    if (thumbnailSource) thumbnail.src = thumbnailSource;
    const text = make("span", "", "music-group-copy");
    text.append(make("strong", title), make("small", entries.length + " 首"));
    control.append(thumbnail, text, make("span", "↗", "music-group-arrow"));
    control.lastElementChild.setAttribute("aria-hidden", "true");
    control.addEventListener("click", () => {
      try { localStorage.setItem("sakura-editorial-music-role", id); } catch {}
      if (tracks[trackIndex].group !== id) setTrack(entries[0].index, !audio.paused);
    });
    groupList.append(control);
    musicGroupButtons.set(id, control);
  }
  byId("music-collection-count").textContent = tracks.length + " 首";
  for (const control of [choice, previous, play, next]) control.disabled = false;
  let savedRole;
  try { savedRole = localStorage.getItem("sakura-editorial-music-role") ?? localStorage.getItem("bgCharacter"); } catch {}
  setTrack(trackSections.get(savedRole)?.[0]?.index ?? 0);
}

let feedbackTimer;
function announce(message) {
  const status = byId("feedback");
  status.textContent = message;
  status.hidden = false;
  clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => { status.hidden = true; }, 2300);
}

const avatar = byId("site-avatar");
const logoMark = document.querySelector(".logo-sign");
const localWebsite = location.protocol === "file:" || ["127.0.0.1", "localhost", "[::1]"].includes(location.hostname);
function setAvatar(source) {
  if (!source?.startsWith("data:image/")) return;
  logoMark.classList.add("has-avatar");
  logoMark.style.setProperty("--avatar", `url(${JSON.stringify(source)})`);
}
try { setAvatar(localStorage.getItem("sidebarAvatar")); } catch {}
if (localWebsite) {
  byId("avatar-setting").hidden = false;
  avatar.addEventListener("change", () => {
    const file = avatar.files[0];
    if (!file?.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.addEventListener("load", async () => {
      const image = reader.result;
      try {
        localStorage.setItem("sidebarAvatar", image);
        setAvatar(image);
        const saved = location.protocol !== "file:" && await fetch("api/save-avatar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image }),
        }).then(response => response.ok, () => false);
        announce(saved ? "头像已保存到项目。" : "头像已保存到当前浏览器。");
      } catch {
        announce("无法保存头像，请试试较小的图片。");
      }
    }, { once: true });
    reader.readAsDataURL(file);
    avatar.value = "";
  });
}

function initializeContact(contact) {
  if (contact.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) {
    const mail = byId("contact-email");
    mail.href = "mailto:" + contact.email;
    mail.hidden = false;
    const copy = byId("contact-copy");
    copy.disabled = false;
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(contact.email);
        announce("邮箱已复制");
      } catch { announce(contact.email); }
    });
  }
  const github = safeLink(contact.github);
  if (github) {
    byId("contact-github").href = github;
    byId("contact-github").hidden = false;
  }
}

const command = byId("command-dialog");
const commandInput = byId("command-input");
const commandList = byId("command-list");
const sectionCommands = [
  { name: "返回首屏", anchor: "top" },
  { name: "浏览作品", anchor: "work" },
  { name: "查看个人经历", anchor: "profile" },
  { name: "打开音乐收藏", anchor: "music" },
  { name: "联系", anchor: "contact" },
];
let commands = [];
let commandIndex = 0;
function selectCommand(index) {
  if (!commands.length) return;
  commandIndex = (index + commands.length) % commands.length;
  for (const [i, control] of commands.entries()) control.classList.toggle("is-active", i === commandIndex);
  commands[commandIndex].scrollIntoView({ block: "nearest", behavior: "instant" });
}
function goTo(id) {
  byId(id).scrollIntoView({ block: "start" });
  history.replaceState(null, "", "#" + id);
}
function renderCommands() {
  const query = commandInput.value.trim().toLocaleLowerCase();
  const items = [...sectionCommands, ...projects.map(project => ({ name: project.name, project }))]
    .filter(item => !query || item.name.toLocaleLowerCase().includes(query) || (item.project && projectTag(item.project).toLocaleLowerCase().includes(query)));
  commands = items.map(item => {
    const control = make("button", item.name);
    control.addEventListener("click", () => {
      command.close();
      if (item.anchor) goTo(item.anchor);
      else {
        if (selectedCategory !== "all" && categoryOf(item.project) !== selectedCategory) changeCategory("all");
        selectProject(item.project, false);
        goTo("work");
      }
    });
    return control;
  });
  commandList.replaceChildren(...(commands.length ? commands : [make("p", "没有匹配的条目", "status-line")]));
  selectCommand(0);
}
function openCommands() {
  if (document.querySelector("dialog[open]")) return;
  commandInput.value = "";
  command.showModal();
  renderCommands();
  commandInput.focus();
}
byId("command-open").addEventListener("click", openCommands);
commandInput.addEventListener("input", renderCommands);
commandInput.addEventListener("keydown", event => {
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    selectCommand(commandIndex + (event.key === "ArrowDown" ? 1 : -1));
  } else if (event.key === "Enter" && commands.length) {
    event.preventDefault();
    commands[commandIndex].click();
  }
});
document.addEventListener("keydown", event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    if (command.open) command.close();
    else openCommands();
  }
});

try {
  const data = window.sakuraEditorialData;
  const catalog = Array.isArray(data.projects) ? data.projects : [];
  projects = catalog.flatMap(project => {
    const legacyCover = { url: project?.cover, source: project?.coverSource, label: project?.coverLabel };
    const configured = project?.covers ?? [legacyCover];
    const covers = (Array.isArray(configured) ? configured : [])
      .filter(cover => typeof cover?.url === "string" && cover.url.trim());
    return covers.length ? [{ ...project, covers }] : [];
  });
  byId("work-preview").hidden = !projects.length;
  tracks = data.tracks || [];
  initializeProjects();
  initializeTracks(data.musicGroups || []);
  initializeContact(data.contact || {});
  scheduleScroll();
} catch (error) {
  byId("data-error").hidden = false;
  console.error(error);
}
})();
