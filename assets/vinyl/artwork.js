import { byId, reduced, announce } from "./dom.js";

export function createArtwork(audio, lightbox, getSeriesName) {
  const artwork = byId("music-artwork");
  const artworkImage = byId("music-artwork-image");
  const heroSleeve = byId("hero-sleeve");
  const heroCoverImage = byId("hero-cover-img");
  const artworkAutorotateInputs = [...document.querySelectorAll("[data-artwork-autorotate]")];
  const artworkPrevious = byId("music-artwork-prev");
  const artworkNext = byId("music-artwork-next");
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
      !lightbox.isOpen &&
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
    lightbox.open(
      sources.map((src, idx) => ({
        src,
        alt: `${getSeriesName()} / ${artworkGroup?.name || ""} · ${idx + 1}`,
      })),
      artworkIndex
    );
  }
  artworkImage.addEventListener("click", zoomCurrentArtwork);
  byId("music-artwork-zoom").addEventListener("click", zoomCurrentArtwork);

  artworkPrevious.addEventListener("click", () => showArtwork(artworkIndex - 1, { animate: true }));
  artworkNext.addEventListener("click", () => showArtwork(artworkIndex + 1, { animate: true }));
  document.addEventListener("visibilitychange", syncArtworkAutorotate);
  addEventListener("sakura:motion-change", syncArtworkAutorotate);
  lightbox.onChange = syncArtworkAutorotate;
  return {
    get group() { return artworkGroup; },
    showGroup(group, options) { artworkGroup = group; showArtwork(0, options); },
    step(direction) { showArtwork(artworkIndex + direction, { animate: true }); },
    sync: syncArtworkAutorotate,
  };
}
