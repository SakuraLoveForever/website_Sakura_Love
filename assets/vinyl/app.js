import Fuse from "../vendor/fuse/fuse.basic.min.mjs";
import PhotoSwipe from "../vendor/photoswipe/photoswipe.esm.min.js";

"use strict";

const byId = id => document.getElementById(id);
const root = document.documentElement;
const motionMedia = matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
const prefStorageKey = "sakura-vinyl-preferences";

const reduced = () => motionMedia.matches || root.dataset.motion === "reduced";

function renderIcons(container = document) {
  window.lucide?.createIcons({ root: container });
}

function setButtonIcon(button, iconName) {
  if (!button) return;
  const old = button.querySelector("svg, [data-lucide]");
  const icon = document.createElement("i");
  icon.dataset.lucide = iconName;
  icon.setAttribute("aria-hidden", "true");
  if (old) old.replaceWith(icon);
  else button.prepend(icon);
  renderIcons(button);
}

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

let feedbackTimer = 0;
function announce(message) {
  const node = byId("feedback");
  if (!node) return;
  node.textContent = message;
  node.hidden = false;
  clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => {
    node.hidden = true;
  }, 2200);
}

// ==================== 偏好与动态氛围色板 ====================
const paletteChoices = [...document.querySelectorAll("[data-palette-choice]")];
const paletteLabels = {
  auto: "封面取色",
  sakura: "绯樱暗房",
  glacier: "冰川蓝调",
  amber: "胶片琥珀",
};
const paletteNotes = {
  auto: "自动从当前番剧角色立绘提取主色调，营造一图一色的暗房氛围。",
  sakura: "已锁定绯樱暗房色板，可随时切换回「跟随封面动态取色」。",
  glacier: "已锁定冰川蓝调色板，可随时切换回「跟随封面动态取色」。",
  amber: "已锁定胶片琥珀色板，可随时切换回「跟随封面动态取色」。",
};
const reduceControl = byId("reduce-motion");

function syncPreferences() {
  const mode = root.dataset.paletteMode || "auto";
  for (const btn of paletteChoices) {
    btn.setAttribute("aria-pressed", String(btn.dataset.paletteChoice === mode));
  }
  byId("ambient-label").textContent = paletteLabels[mode] || "封面取色";
  byId("palette-mode-note").textContent = paletteNotes[mode] || paletteNotes.auto;
  reduceControl.checked = reduced();
  reduceControl.disabled = motionMedia.matches;
  dispatchEvent(new CustomEvent("sakura:motion-change", { detail: { reduced: reduced() } }));
}

function savePreferences() {
  try {
    localStorage.setItem(prefStorageKey, JSON.stringify({
      paletteMode: root.dataset.paletteMode || "auto",
      motion: root.dataset.motion || "system",
    }));
  } catch {}
  syncPreferences();
}

function setPaletteMode(mode) {
  if (!paletteLabels[mode]) return;
  window.sakuraAmbient?.setMode(mode);
  savePreferences();
}

for (const btn of paletteChoices) {
  btn.addEventListener("click", () => setPaletteMode(btn.dataset.paletteChoice));
}

byId("ambient-swatch-btn").addEventListener("click", () => {
  const order = ["auto", "sakura", "glacier", "amber"];
  const cur = root.dataset.paletteMode || "auto";
  const next = order[(order.indexOf(cur) + 1) % order.length];
  setPaletteMode(next);
  announce(`氛围模式：${paletteLabels[next]}`);
});

reduceControl.addEventListener("change", () => {
  root.dataset.motion = reduceControl.checked ? "reduced" : "system";
  savePreferences();
});

motionMedia.addEventListener("change", syncPreferences);
syncPreferences();

// ==================== 原生弹窗统一关闭逻辑 ====================
for (const control of document.querySelectorAll("[data-close]")) {
  control.addEventListener("click", () => control.closest("dialog")?.close());
}
for (const dialog of document.querySelectorAll("dialog")) {
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) {
      dialog.close();
    }
  });
}
byId("preferences-open").addEventListener("click", () => byId("preferences-dialog").showModal());

// ==================== 滚动进度条与导航高亮 ====================
const navLinks = [...document.querySelectorAll("[data-nav]")];
let scrollFrame = 0;

function updateScroll() {
  scrollFrame = 0;
  const distance = root.scrollHeight - innerHeight;
  const progress = distance > 0 ? Math.min(1, Math.max(0, scrollY / distance)) : 0;
  byId("scroll-progress").style.setProperty("--scroll", (progress * 100).toFixed(2) + "%");

  let current = navLinks[0];
  for (const link of navLinks) {
    const target = document.querySelector(link.hash);
    if (target && target.getBoundingClientRect().top <= Math.min(innerHeight * 0.36, 240)) {
      current = link;
    }
  }
  if (progress > 0.992 && distance > 0) current = navLinks.at(-1);
  for (const link of navLinks) {
    if (link === current) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}

function scheduleScroll() {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
}

addEventListener("scroll", scheduleScroll, { passive: true });
addEventListener("resize", scheduleScroll);
updateScroll();

for (const control of document.querySelectorAll("[data-page-jump]")) {
  control.addEventListener("click", () => {
    window.scrollTo({
      top: control.dataset.pageJump === "top" ? 0 : document.documentElement.scrollHeight,
      behavior: reduced() ? "instant" : "smooth",
    });
  });
}

const legacyAnchors = {
  hero: "top",
  projects: "work",
  about: "profile",
  "music-library": "music",
  "page-bottom": "site-footer",
};
function followLegacyAnchor() {
  const mapped = legacyAnchors[location.hash.slice(1)];
  if (mapped) requestAnimationFrame(() => byId(mapped)?.scrollIntoView());
}
addEventListener("hashchange", followLegacyAnchor);
followLegacyAnchor();

// ==================== PhotoSwipe 5 高清看图灯箱 ====================
let lightboxOpen = false;

function measureImage(src) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || 1600, height: img.naturalHeight || 900 });
    img.onerror = () => resolve({ width: 1600, height: 900 });
    img.src = src;
  });
}

async function openLightbox(items, startIndex = 0) {
  const normalized = await Promise.all(items.map(async item => {
    const dims = await measureImage(item.src);
    return {
      src: item.src,
      width: dims.width,
      height: dims.height,
      alt: item.alt || "",
    };
  }));

  const projectDialog = byId("project-dialog");
  const restoreDialog = projectDialog?.open;
  if (restoreDialog) projectDialog.close();

  const pswp = new PhotoSwipe({
    dataSource: normalized,
    index: Math.max(0, Math.min(startIndex, normalized.length - 1)),
    bgOpacity: 0.92,
    showHideAnimationType: reduced() ? "none" : "fade",
    showAnimationDuration: reduced() ? 0 : 160,
    hideAnimationDuration: reduced() ? 0 : 140,
    wheelToZoom: true,
  });

  lightboxOpen = true;
  syncArtworkAutorotate();
  pswp.on("destroy", () => {
    lightboxOpen = false;
    syncArtworkAutorotate();
    if (restoreDialog && !projectDialog.open) projectDialog.showModal();
  });
  pswp.init();
}

// ==================== 01 作品画廊 & 详情弹窗 ====================
const categoryLabels = {
  all: "全部",
  tools: "效率工具",
  web: "Web 站点",
  browser: "浏览器脚本",
  anime: "动漫与 AI",
};
let projects = [];
let selectedCategory = "all";
const workGrid = byId("work-grid");
const workFilters = byId("work-filters");
const projectDialog = byId("project-dialog");
let dialogProject = null;
let dialogCoverIndex = 0;

const categoryOf = project => project.category || "tools";
const projectTag = project => project.tag || categoryLabels[project.category] || "作品";

function updateProjectDialogCover(index) {
  if (!dialogProject) return;
  const covers = dialogProject.covers || [];
  dialogCoverIndex = ((index % covers.length) + covers.length) % covers.length;
  const current = covers[dialogCoverIndex];
  const img = byId("project-dialog-img");
  img.src = current.url;
  img.alt = `${dialogProject.name} · ${current.label || "界面截图"}`;
  byId("project-dialog-caption").textContent = current.label
    ? `${current.label}（${dialogCoverIndex + 1} / ${covers.length}）`
    : `界面截图 ${dialogCoverIndex + 1} / ${covers.length}`;
  byId("project-dialog-count").textContent = `${dialogCoverIndex + 1} / ${covers.length}`;
  for (const btn of byId("project-dialog-thumbs").children) {
    btn.setAttribute("aria-pressed", String(Number(btn.dataset.index) === dialogCoverIndex));
  }
}

function openProjectDialog(project, startIndex = 0) {
  dialogProject = project;
  byId("project-dialog-tag").textContent = projectTag(project);
  byId("project-dialog-title").textContent = project.name;
  byId("project-dialog-desc").textContent = project.description || "";

  const link = byId("project-dialog-link");
  const url = safeLink(project.url);
  link.hidden = !url;
  if (url) link.href = url;

  const covers = project.covers || [];
  const galleryBar = byId("project-dialog-gallery");
  const thumbs = byId("project-dialog-thumbs");
  galleryBar.hidden = covers.length < 2;
  thumbs.replaceChildren(...covers.map((c, idx) => {
    const dot = make("button", String(idx + 1).padStart(2, "0"), "project-dot-btn");
    dot.dataset.index = String(idx);
    dot.setAttribute("aria-pressed", String(idx === startIndex));
    dot.title = c.label || `截图 ${idx + 1}`;
    dot.addEventListener("click", () => updateProjectDialogCover(idx));
    return dot;
  }));

  updateProjectDialogCover(startIndex);
  if (!projectDialog.open) projectDialog.showModal();
}

byId("project-dialog-prev").addEventListener("click", () => updateProjectDialogCover(dialogCoverIndex - 1));
byId("project-dialog-next").addEventListener("click", () => updateProjectDialogCover(dialogCoverIndex + 1));
byId("project-dialog-zoom").addEventListener("click", () => {
  if (!dialogProject) return;
  openLightbox(
    dialogProject.covers.map(c => ({ src: c.url, alt: `${dialogProject.name} · ${c.label || "截图"}` })),
    dialogCoverIndex
  );
});
byId("project-dialog-stage").addEventListener("click", () => {
  if (!dialogProject) return;
  openLightbox(
    dialogProject.covers.map(c => ({ src: c.url, alt: `${dialogProject.name} · ${c.label || "截图"}` })),
    dialogCoverIndex
  );
});

let cardPointerFrame = 0;
let pendingCardPointer = null;
function scheduleCardGlow(card, x, y) {
  if (reduced() || !finePointer.matches) return;
  pendingCardPointer = { card, x, y };
  if (!cardPointerFrame) {
    cardPointerFrame = requestAnimationFrame(() => {
      cardPointerFrame = 0;
      if (!pendingCardPointer) return;
      const { card: target, x: cx, y: cy } = pendingCardPointer;
      pendingCardPointer = null;
      const rect = target.getBoundingClientRect();
      target.style.setProperty("--card-x", (cx - rect.left).toFixed(1) + "px");
      target.style.setProperty("--card-y", (cy - rect.top).toFixed(1) + "px");
    });
  }
}

function renderProjects(category) {
  selectedCategory = category;
  for (const btn of workFilters.children) {
    btn.setAttribute("aria-pressed", String(btn.dataset.category === category));
  }
  const matches = projects.filter(p => category === "all" || categoryOf(p) === category);
  byId("work-count").textContent = `${String(matches.length).padStart(2, "0")} 件作品`;

  const cards = matches.map((project, idx) => {
    const isFeatured = idx === 0 && matches.length >= 4;
    const card = make("article", "", isFeatured ? "project-card project-card--featured" : "project-card");
    const firstCover = project.covers[0];

    let thumb;
    if (firstCover) {
      thumb = make("div", "", "project-thumb");
      thumb.title = "点击高清放大查看截图";
      const img = document.createElement("img");
      img.src = firstCover.url;
      img.alt = `${project.name} 预览截图`;
      img.loading = idx < 3 ? "eager" : "lazy";
      img.decoding = "async";
      thumb.append(img);

      if (project.covers.length > 1) {
        const badge = make("span", `${project.covers.length} 图`, "project-shot-badge");
        thumb.append(badge);
      }

      thumb.addEventListener("click", () => {
        openLightbox(
          project.covers.map(c => ({ src: c.url, alt: `${project.name} · ${c.label || "界面截图"}` })),
          0
        );
      });
    } else {
      thumb = make("div", "", "project-thumb project-thumb--typographic");
      let hostLabel = projectTag(project);
      try {
        if (project.url) hostLabel = new URL(project.url).hostname + new URL(project.url).pathname.replace(/\/$/, "");
      } catch {}
      thumb.append(
        make("span", `${project.id} / NO PREVIEW IN REPO`, "typographic-kicker"),
        make("strong", project.name, "typographic-mark"),
        make("span", hostLabel, "typographic-host")
      );
    }

    const body = make("div", "", "project-body");
    const metaRow = make("div", "", "project-meta-row");
    metaRow.append(make("span", projectTag(project), "project-tag"), make("span", project.id, "mono-label"));

    const title = make("h3", project.name);
    const desc = make("p", project.description || "");

    const footer = make("div", "", "project-footer");
    if (project.covers.length) {
      const detailBtn = make("button", "", "pill-btn project-detail-btn");
      detailBtn.innerHTML = `<i data-lucide="layers" aria-hidden="true"></i><span>多图详情</span>`;
      detailBtn.addEventListener("click", () => openProjectDialog(project, 0));
      footer.append(detailBtn);
    }

    const url = safeLink(project.url);
    if (url) {
      const ext = make("a", "", "project-ext-link");
      ext.href = url;
      ext.target = "_blank";
      ext.rel = "noopener noreferrer";
      ext.innerHTML = `<span>打开项目</span><i data-lucide="arrow-up-right" aria-hidden="true"></i>`;
      footer.append(ext);
    }

    body.append(metaRow, title, desc, footer);
    card.append(thumb, body);

    card.addEventListener("pointermove", event => {
      if (event.pointerType === "mouse") scheduleCardGlow(card, event.clientX, event.clientY);
    }, { passive: true });

    return card;
  });

  workGrid.replaceChildren(...cards);
  renderIcons(workGrid);
}

function initializeProjects() {
  const keys = ["all", ...new Set(projects.map(categoryOf))];
  const pills = keys.map(cat => {
    const count = cat === "all" ? projects.length : projects.filter(p => categoryOf(p) === cat).length;
    const btn = make("button", "", "filter-pill");
    btn.dataset.category = cat;
    btn.setAttribute("aria-pressed", String(cat === "all"));
    btn.append(document.createTextNode((categoryLabels[cat] || cat) + " "), make("span", String(count), "filter-count"));
    btn.addEventListener("click", () => renderProjects(cat));
    return btn;
  });
  workFilters.replaceChildren(...pills);
  renderProjects("all");
}

// ==================== 02 经历与荣誉筛选 ====================
const awardFilters = [...document.querySelectorAll("[data-award-filter]")];
const awardItems = [...document.querySelectorAll("#awards-list [data-award-cat]")];

for (const btn of awardFilters) {
  btn.addEventListener("click", () => {
    const target = btn.dataset.awardFilter;
    for (const b of awardFilters) b.setAttribute("aria-pressed", String(b === btn));
    let visibleCount = 0;
    for (const item of awardItems) {
      const show = target === "all" || item.dataset.awardCat === target;
      item.hidden = !show;
      if (show) visibleCount++;
    }
    byId("awards-count").textContent = `${String(visibleCount).padStart(2, "0")} 项获奖`;
  });
}

// ==================== 03 番剧听音室 & Hero 黑胶台 ====================
const audio = byId("audio");
const spectrum = byId("audio-spectrum");
const spectrumCtx = spectrum.getContext("2d");
const musicSearch = byId("music-search");
const musicSearchClear = byId("music-search-clear");
const playlist = byId("music-playlist");
const seriesList = byId("music-series");
const groupList = byId("music-groups");
const artwork = byId("music-artwork");
const artworkImage = byId("music-artwork-image");
const heroSleeve = byId("hero-sleeve");
const heroCoverImage = byId("hero-cover-img");
const artworkAutorotateInputs = [...document.querySelectorAll("[data-artwork-autorotate]")];
const artworkPrevious = byId("music-artwork-prev");
const artworkNext = byId("music-artwork-next");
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
let tracks = [];
let artworkGroup = null;
let artworkIndex = 0;
const warmArtworkImages = new Map();
const crossfadeStates = new WeakMap();
const artworkAutorotateStorageKey = "sakura-artwork-autorotate";
const ARTWORK_AUTOROTATE_MS = 3000;
let artworkAutorotateTimer = 0;
let artworkAutorotateEnabled = true;
try {
  if (localStorage.getItem(artworkAutorotateStorageKey) === "false") artworkAutorotateEnabled = false;
} catch {}
let trackIndex = 0;
let trackVersion = 0;
let streamRequest = null;
let wantsPlayback = false;
let lastPlaybackTime = 0;

let engine = null;
let motionSpectrum = null;
let analyser = null;
let levels = null;
let spectrumFrame = 0;
let spectrumTime = 0;
let spectrumVisible = true;
let spectrumBands = [];
let spectrumAccent = "#f0a1bc";
let spectrumGradient = null;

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

// 频谱分析器（复用 audioMotion + 原生 Canvas 回退）
function createSpectrumBands() {
  const binHz = engine.sampleRate / analyser.fftSize;
  const low = Math.max(42, binHz);
  const high = Math.min(16000, engine.sampleRate / 2);
  const bands = [];
  let first = Math.max(1, Math.round(low / binHz));
  for (let i = 1; i <= 64; i++) {
    const end = Math.min(levels.length, Math.round((low * (high / low) ** (i / 64)) / binHz));
    if (end > first) {
      bands.push({ first, end, level: 0, peak: 0, holdUntil: 0 });
      first = end;
    }
  }
  return bands;
}

function setMotionSpectrumGradient(instance, accent) {
  instance.registerGradient("sakura", {
    colorStops: ["#ffffff", { pos: 0.58, color: accent }, accent],
  });
  if (instance.gradient !== "sakura") instance.gradient = "sakura";
}

function refreshSpectrumInk() {
  const accent = getComputedStyle(root).getPropertyValue("--accent").trim() || "#f0a1bc";
  if (motionSpectrum) {
    if (accent !== spectrumAccent) setMotionSpectrumGradient(motionSpectrum, accent);
  } else if (spectrumCtx) {
    spectrumGradient = spectrumCtx.createLinearGradient(0, 0, 0, spectrum.height);
    spectrumGradient.addColorStop(0, "#ffffff");
    spectrumGradient.addColorStop(0.56, accent);
    spectrumGradient.addColorStop(1, accent);
  }
  spectrumAccent = accent;
}

function spectrumHasSignal() {
  return (
    spectrumVisible &&
    !document.hidden &&
    !audio.paused &&
    !audio.ended &&
    !audio.seeking &&
    !audio.muted &&
    audio.volume > 0 &&
    audio.readyState >= audio.HAVE_FUTURE_DATA
  );
}

function spectrumDisplayGain() {
  return -20 * Math.log10(Math.max(0.025, audio.volume));
}

function drawSpectrum(now = performance.now()) {
  spectrumFrame = 0;
  if (!spectrumCtx) return;
  const { width, height } = spectrum;
  const elapsed = spectrumTime ? Math.max(0, Math.min(now - spectrumTime, 70)) : 16;
  spectrumTime = now;
  spectrumCtx.clearRect(0, 0, width, height);
  const active = Boolean(analyser && spectrumHasSignal());
  const density = Math.min(devicePixelRatio || 1, 2);
  const floor = height - 6 * density;

  if (!active) {
    for (const band of spectrumBands) band.level = band.peak = band.holdUntil = 0;
    spectrumCtx.fillStyle = spectrumAccent;
    spectrumCtx.globalAlpha = 0.25;
    spectrumCtx.fillRect(6 * density, floor, Math.max(1, width - 12 * density), density);
  } else {
    analyser.getFloatFrequencyData(levels);
    const calm = reduced();
    const release = Math.exp(-elapsed / 42);
    const displayGain = spectrumDisplayGain();
    const step = (width - 12 * density) / spectrumBands.length;
    const barWidth = Math.max(1, step * 0.67);
    const span = floor - 7 * density;
    for (const [index, band] of spectrumBands.entries()) {
      let db = -Infinity;
      for (let i = band.first; i < band.end; i++) db = Math.max(db, levels[i]);
      const energy = Math.pow(Math.max(0, Math.min(1, (db + displayGain + 76) / 60)), 1.46);
      band.level = calm ? energy : Math.max(energy, band.level * release);
      const x = 6 * density + index * step + (step - barWidth) / 2;
      const size = band.level * span;
      spectrumCtx.fillStyle = spectrumGradient || spectrumAccent;
      spectrumCtx.globalAlpha = 0.54 + band.level * 0.46;
      if (size > 0) spectrumCtx.fillRect(x, floor - size, barWidth, size);
      if (!calm) {
        if (band.level > band.peak) {
          band.peak = band.level;
          band.holdUntil = now + 95;
        } else if (now > band.holdUntil) {
          band.peak = Math.max(band.level, band.peak - elapsed / 350);
        }
        if (band.peak > 0.07) {
          spectrumCtx.fillStyle = "#ffffff";
          spectrumCtx.globalAlpha = 0.78 + band.peak * 0.22;
          spectrumCtx.fillRect(x, floor - band.peak * span - 4 * density, barWidth, 2.5 * density);
        }
      }
    }
  }
  spectrumCtx.globalAlpha = 1;
  if (active) spectrumFrame = requestAnimationFrame(drawSpectrum);
}

function redrawSpectrum() {
  cancelAnimationFrame(spectrumFrame);
  spectrumTime = 0;
  if (motionSpectrum) {
    const gain = spectrumDisplayGain();
    motionSpectrum.setSensitivity(-76 - gain, -16 - gain);
    motionSpectrum.showPeaks = !reduced();
    motionSpectrum.smoothing = reduced() ? 0 : 0.18;
    if (motionSpectrum.toggleAnalyzer(spectrumHasSignal())) return;
  }
  drawSpectrum();
}

function updateSpectrumTheme() {
  refreshSpectrumInk();
  redrawSpectrum();
  syncArtworkAutorotate();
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
  syncArtworkAutorotate();
}).observe(spectrum);

addEventListener("sakura:motion-change", updateSpectrumTheme);
addEventListener("sakura:theme-change", updateSpectrumTheme);
document.addEventListener("visibilitychange", () => {
  redrawSpectrum();
  syncArtworkAutorotate();
});

function createMotionSpectrum(source) {
  if (!spectrumCtx || typeof window.AudioMotionAnalyzer !== "function") return;
  const { width, height } = spectrum.getBoundingClientRect();
  let instance;
  try {
    instance = new window.AudioMotionAnalyzer({
      canvas: spectrum,
      audioCtx: source.context,
      connectSpeakers: false,
      start: false,
      width,
      height,
      mode: 2,
      fftSize: 8192,
      minFreq: 42,
      maxFreq: Math.min(16000, source.context.sampleRate / 2),
      showScaleX: false,
      showScaleY: false,
      showBgColor: false,
      overlay: true,
      barSpace: 0.22,
      peakHoldTime: 90,
      fadePeaks: true,
      peakFadeTime: 220,
    });
    setMotionSpectrumGradient(instance, spectrumAccent);
    instance.onCanvasResize = () => {
      if (!instance.isOn) drawSpectrum();
    };
    instance.connectInput(source);
    return instance;
  } catch {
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
    analyser.fftSize = 4096;
    analyser.smoothingTimeConstant = 0;
    source.connect(analyser);
    levels = new Float32Array(analyser.frequencyBinCount);
    spectrumBands = createSpectrumBands();
  } catch {}
}

function startAudio() {
  if (!audio.sakuraTrack?.url) return;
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

// 画册显示与动态氛围取色联动
function artworkSources() {
  return artworkGroup?.displayImages?.length
    ? artworkGroup.displayImages
    : artworkGroup?.thumbnail
      ? [artworkGroup.thumbnail]
      : [];
}

function warmArtworkNeighbors() {
  const sources = artworkSources();
  const neighbors = new Set(
    sources.length > 1
      ? [sources[(artworkIndex + 1) % sources.length], sources[(artworkIndex + sources.length - 1) % sources.length]]
      : []
  );
  for (const source of warmArtworkImages.keys()) {
    if (!neighbors.has(source)) warmArtworkImages.delete(source);
  }
  for (const source of neighbors) {
    if (warmArtworkImages.has(source)) continue;
    const img = new Image();
    img.src = source;
    warmArtworkImages.set(source, img);
    img.decode().catch(() => warmArtworkImages.delete(source));
  }
}
artworkImage.addEventListener("load", warmArtworkNeighbors);

function syncArtworkAutorotateInputs() {
  for (const input of artworkAutorotateInputs) {
    input.checked = artworkAutorotateEnabled;
  }
}

function canAutorotateArtwork() {
  return (
    artworkAutorotateEnabled &&
    !audio.paused &&
    !audio.ended &&
    !document.hidden &&
    !lightboxOpen &&
    artworkSources().length >= 2
  );
}

function syncArtworkAutorotate() {
  clearTimeout(artworkAutorotateTimer);
  artworkAutorotateTimer = 0;
  if (!canAutorotateArtwork()) return;
  artworkAutorotateTimer = setTimeout(() => {
    artworkAutorotateTimer = 0;
    if (!canAutorotateArtwork()) return;
    showArtwork(artworkIndex + 1, { animate: true });
  }, ARTWORK_AUTOROTATE_MS);
}

function setArtworkAutorotate(enabled, { announceChange = false } = {}) {
  artworkAutorotateEnabled = Boolean(enabled);
  syncArtworkAutorotateInputs();
  try {
    localStorage.setItem(artworkAutorotateStorageKey, String(artworkAutorotateEnabled));
  } catch {}
  syncArtworkAutorotate();
  if (announceChange) {
    announce(artworkAutorotateEnabled ? "已开启：播放时每 3 秒自动渐变切换角色图片" : "已关闭自动切换角色图片");
  }
}

syncArtworkAutorotateInputs();
for (const input of artworkAutorotateInputs) {
  input.addEventListener("change", () => setArtworkAutorotate(input.checked, { announceChange: true }));
}

async function crossfadeStageImage(container, img, nextSrc, altText, { animate = true, backdropVar } = {}) {
  if (!container || !img || !nextSrc) return;
  let state = crossfadeStates.get(container);
  if (!state) {
    state = { token: 0, activeAnimations: [] };
    crossfadeStates.set(container, state);
  }
  const token = ++state.token;
  for (const anim of state.activeAnimations) anim.cancel();
  state.activeAnimations = [];
  for (const layer of container.querySelectorAll(".artwork-crossfade-layer")) layer.remove();

  const previousSrc = img.dataset.currentSrc || "";
  img.dataset.currentSrc = nextSrc;
  img.alt = altText;
  if (backdropVar) {
    const fullUrl = new URL(nextSrc, document.baseURI).href;
    container.style.setProperty(backdropVar, `url(${JSON.stringify(fullUrl)})`);
  }

  if (!animate || reduced() || !previousSrc || previousSrc === nextSrc || typeof img.animate !== "function") {
    img.style.opacity = "";
    img.src = nextSrc;
    delete container.dataset.transitioning;
    return;
  }

  const ghost = document.createElement("img");
  ghost.className = "artwork-crossfade-layer";
  ghost.alt = "";
  ghost.setAttribute("aria-hidden", "true");
  ghost.decoding = "async";
  ghost.src = previousSrc;
  container.insertBefore(ghost, img);

  img.style.opacity = "0";
  img.src = nextSrc;

  if (!(img.complete && img.naturalWidth)) {
    await img.decode().catch(() => {});
  }
  if (state.token !== token) return;
  if (reduced()) {
    ghost.remove();
    img.style.opacity = "";
    delete container.dataset.transitioning;
    return;
  }

  container.dataset.transitioning = "true";
  const timing = { duration: 680, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "forwards" };
  const outAnim = ghost.animate(
    [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(1.018)" }],
    timing
  );
  const inAnim = img.animate(
    [{ opacity: 0, transform: "scale(1.012)" }, { opacity: 1, transform: "scale(1)" }],
    timing
  );
  state.activeAnimations = [outAnim, inAnim];

  try {
    await inAnim.finished;
  } catch {
    return;
  }
  if (state.token !== token) return;
  img.style.opacity = "";
  outAnim.cancel();
  inAnim.cancel();
  ghost.remove();
  delete container.dataset.transitioning;
  state.activeAnimations = [];
}

function showArtwork(index, { animate = true } = {}) {
  const sources = artworkSources();
  artwork.hidden = !sources.length;
  if (!sources.length) {
    syncArtworkAutorotate();
    return;
  }

  artworkIndex = (index + sources.length) % sources.length;
  const source = sources[artworkIndex];
  const altText = `${artworkGroup.name} · 图片 ${artworkIndex + 1}`;
  crossfadeStageImage(artwork, artworkImage, source, altText, {
    animate,
    backdropVar: "--music-artwork-url",
  });

  // 同步更新首屏黑胶封面与全站氛围主色
  crossfadeStageImage(heroSleeve, heroCoverImage, source, `${artworkGroup.name} · 当前角色画册`, {
    animate,
    backdropVar: "--hero-cover-url",
  });
  window.sakuraAmbient?.updateFromArtwork(source);

  byId("music-artwork-label").textContent = `${artworkGroup.name} · 角色画册`;
  byId("music-artwork-position").textContent = `${artworkIndex + 1} / ${sources.length}`;
  const single = sources.length < 2;
  artworkPrevious.hidden = artworkNext.hidden = single;
  byId("music-artwork-position").hidden = single;

  if (artworkImage.complete && artworkImage.naturalWidth) warmArtworkNeighbors();
  syncArtworkAutorotate();
}

function zoomCurrentArtwork() {
  const sources = artworkSources();
  if (!sources.length) return;
  openLightbox(
    sources.map((src, idx) => ({
      src,
      alt: `${selectedSeries?.name || ""} / ${artworkGroup?.name || ""} · ${idx + 1}`,
    })),
    artworkIndex
  );
}
artworkImage.addEventListener("click", zoomCurrentArtwork);
byId("music-artwork-zoom").addEventListener("click", zoomCurrentArtwork);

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
  if (!group || artworkGroup === group) return;
  artworkGroup = group;
  showArtwork(0, { animate });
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
      selectMusicSeries(series, series.groups.includes(artworkGroup?.id) ? artworkGroup.id : series.groups[0]);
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
  const sourceGroup = musicGroups.get(sourceRole) || artworkGroup;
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
  redrawSpectrum();
  syncArtworkAutorotate();
}

for (const event of ["loadedmetadata", "timeupdate", "durationchange", "emptied"]) {
  audio.addEventListener(event, updateTime);
}
audio.addEventListener("timeupdate", () => {
  if (!audio.error) lastPlaybackTime = audio.currentTime;
});
for (const event of ["play", "pause", "ended"]) audio.addEventListener(event, updatePlayback);
for (const event of ["playing", "seeking", "seeked", "waiting", "emptied", "volumechange"]) {
  audio.addEventListener(event, redrawSpectrum);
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

artworkPrevious.addEventListener("click", () => showArtwork(artworkIndex - 1, { animate: true }));
artworkNext.addEventListener("click", () => showArtwork(artworkIndex + 1, { animate: true }));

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
  if (!tracks.length) return;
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

// ==================== 全站 Ctrl+K Fuse.js 命令面板 ====================
const commandDialog = byId("command-dialog");
const commandInput = byId("command-input");
const commandList = byId("command-list");
let commandEntries = [];
let renderedButtons = [];
let commandIndex = 0;
let fuse = null;

function buildCommandIndex() {
  const goTo = id => {
    byId(id)?.scrollIntoView({ block: "start" });
    history.replaceState(null, "", "#" + id);
  };

  const navItems = [
    { group: "页面章节", name: "概览 · 首屏与黑胶唱片台", subtitle: "Hero", keywords: "top overview home", run: () => goTo("top") },
    { group: "页面章节", name: "作品画廊", subtitle: "10 件作品", keywords: "work projects", run: () => goTo("work") },
    { group: "页面章节", name: "经历与荣誉", subtitle: "XMU · FZU · ICPC", keywords: "profile education awards", run: () => goTo("profile") },
    { group: "页面章节", name: "番剧听音室", subtitle: "12 部番剧 · 实时频谱", keywords: "music anime studio", run: () => goTo("music") },
  ];

  const actionItems = [
    { group: "快捷指令", name: "播放 / 暂停当前音乐", subtitle: "Space", keywords: "play pause music", run: () => togglePlay() },
    { group: "快捷指令", name: "切换氛围取色（动态 / 绯樱 / 冰川 / 琥珀）", subtitle: "主题色", keywords: "theme color ambient", run: () => byId("ambient-swatch-btn").click() },
    { group: "快捷指令", name: "召唤 / 收起草莓兔兔", subtitle: "Live2D", keywords: "tutu mascot live2d", run: () => byId("tutu-launch").click() },
    { group: "快捷指令", name: "切换听音室沉浸模式", subtitle: "全屏", keywords: "immersive fullscreen", run: () => { goTo("music"); enterImmersive(); } },
    { group: "快捷指令", name: "打开显示与暗房设置", subtitle: "设置", keywords: "preferences settings", run: () => byId("preferences-dialog").showModal() },
  ];

  const projectItems = projects.map(project => ({
    group: "精选作品",
    name: project.name,
    subtitle: projectTag(project),
    keywords: `${project.description || ""} ${project.category || ""}`,
    run: () => {
      goTo("work");
      if (project.covers.length) openProjectDialog(project, 0);
      else if (safeLink(project.url)) window.open(safeLink(project.url), "_blank", "noopener,noreferrer");
    },
  }));

  const seriesItems = musicSeries.map(series => ({
    group: "番剧收藏",
    name: series.name,
    subtitle: series.groups.map(id => musicGroups.get(id)?.name).filter(Boolean).join(" / "),
    keywords: "anime series",
    run: () => {
      goTo("music");
      selectMusicSeries(series, series.groups[0]);
    },
  }));

  const trackItems = tracks
    .map((track, idx) => ({ track, idx }))
    .filter(({ track }) => Boolean(track.url))
    .map(({ track, idx }) => {
      const parentSeries = musicSeries.find(s =>
        s.groups.some(gId => (musicGroups.get(gId)?.playlistGroup || gId) === track.group)
      );
      return {
        group: "曲目直达",
        name: track.title,
        subtitle: `${track.artist || ""}${parentSeries ? " · " + parentSeries.name : ""}`,
        keywords: `${track.artist || ""} ${parentSeries?.name || ""}`,
        run: () => {
          goTo("music");
          if (parentSeries) selectMusicSeries(parentSeries, parentSeries.groups[0], false);
          setTrack(idx, true);
        },
      };
    });

  commandEntries = [...navItems, ...actionItems, ...projectItems, ...seriesItems, ...trackItems];
  fuse = new Fuse(commandEntries, {
    keys: ["name", "subtitle", "keywords"],
    threshold: 0.36,
    ignoreLocation: true,
  });
}

function selectCommand(index) {
  if (!renderedButtons.length) return;
  commandIndex = (index + renderedButtons.length) % renderedButtons.length;
  for (const [i, btn] of renderedButtons.entries()) {
    btn.classList.toggle("is-active", i === commandIndex);
  }
  renderedButtons[commandIndex].scrollIntoView({ block: "nearest", behavior: "instant" });
}

function renderCommands() {
  const q = commandInput.value.trim();
  const matched = q
    ? fuse.search(q).slice(0, 24).map(r => r.item)
    : commandEntries.slice(0, 18);

  const nodes = [];
  renderedButtons = [];
  let lastGroup = "";

  for (const item of matched) {
    if (item.group !== lastGroup) {
      lastGroup = item.group;
      nodes.push(make("div", lastGroup, "command-group-label"));
    }
    const btn = make("button", "", "command-item");
    btn.append(make("span", item.name), make("span", item.subtitle, "command-item-meta"));
    btn.addEventListener("click", () => {
      commandDialog.close();
      item.run();
    });
    nodes.push(btn);
    renderedButtons.push(btn);
  }

  if (!nodes.length) nodes.push(make("p", "没有找到匹配的内容", "status-line"));
  commandList.replaceChildren(...nodes);
  selectCommand(0);
}

function openCommands() {
  if (document.querySelector("dialog[open]")) return;
  commandInput.value = "";
  commandDialog.showModal();
  renderCommands();
  commandInput.focus();
}

byId("command-open").addEventListener("click", openCommands);
commandInput.addEventListener("input", renderCommands);
commandInput.addEventListener("keydown", event => {
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    selectCommand(commandIndex + (event.key === "ArrowDown" ? 1 : -1));
  } else if (event.key === "Enter" && renderedButtons.length) {
    event.preventDefault();
    renderedButtons[commandIndex].click();
  }
});

// ==================== 全局键盘快捷键 ====================
document.addEventListener("keydown", event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    if (commandDialog.open) commandDialog.close();
    else openCommands();
    return;
  }

  if (event.key === "Escape" && studioShell.classList.contains("is-immersive")) {
    exitImmersive();
    return;
  }

  if (document.querySelector("dialog[open], .pswp--open")) return;
  const active = document.activeElement;
  if (active && (active.matches("input, textarea, select") || active.isContentEditable)) return;

  if (event.code === "Space" && !active?.matches("button, a")) {
    event.preventDefault();
    togglePlay();
  } else if (event.key === "ArrowLeft" && !active?.matches("input[type='range']")) {
    if (active?.closest(".studio-stage")) showArtwork(artworkIndex - 1, { animate: true });
    else if (Number.isFinite(audio.duration)) audio.currentTime = Math.max(0, audio.currentTime - 5);
  } else if (event.key === "ArrowRight" && !active?.matches("input[type='range']")) {
    if (active?.closest(".studio-stage")) showArtwork(artworkIndex + 1, { animate: true });
    else if (Number.isFinite(audio.duration)) audio.currentTime = Math.min(audio.duration, audio.currentTime + 5);
  }
});

// ==================== 本地自定义头像 ====================
const avatarInput = byId("site-avatar");
const logoMark = document.querySelector(".logo-sign");
const isLocal = location.protocol === "file:" || ["127.0.0.1", "localhost", "[::1]"].includes(location.hostname);

function setAvatar(source) {
  if (!source?.startsWith("data:image/")) return;
  logoMark.classList.add("has-avatar");
  logoMark.style.setProperty("--avatar", `url(${JSON.stringify(source)})`);
}
try { setAvatar(localStorage.getItem("sidebarAvatar")); } catch {}

if (isLocal && avatarInput) {
  byId("avatar-setting").hidden = false;
  avatarInput.addEventListener("change", () => {
    const file = avatarInput.files[0];
    if (!file?.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.addEventListener("load", async () => {
      const dataUrl = reader.result;
      try {
        localStorage.setItem("sidebarAvatar", dataUrl);
        setAvatar(dataUrl);
        const saved = location.protocol !== "file:" && await fetch("api/save-avatar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image: dataUrl }),
        }).then(r => r.ok, () => false);
        announce(saved ? "头像已保存到项目。" : "头像已保存到当前浏览器。");
      } catch {
        announce("无法保存头像，请试试较小的图片。");
      }
    }, { once: true });
    reader.readAsDataURL(file);
    avatarInput.value = "";
  });
}

// ==================== 数据初始化 ====================
try {
  const data = window.sakuraEditorialData;
  const catalog = Array.isArray(data?.projects) ? data.projects : [];
  projects = catalog.map(project => {
    const fallback = { url: project?.cover, source: project?.coverSource, label: project?.coverLabel };
    const configured = project?.covers ?? [fallback];
    const covers = (Array.isArray(configured) ? configured : []).filter(c => typeof c?.url === "string" && c.url.trim());
    return { ...project, covers };
  });
  tracks = data?.tracks || [];
  initializeProjects();
  initializeTracks(data?.musicGroups || [], data?.musicSeries || []);
  buildCommandIndex();
  renderIcons(document);
  scheduleScroll();
} catch (error) {
  byId("data-error").hidden = false;
  console.error(error);
}
