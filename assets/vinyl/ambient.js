(() => {
"use strict";

const root = document.documentElement;
const cache = new Map();
const fac = typeof window.FastAverageColor === "function" ? new window.FastAverageColor() : null;
let lastImageSource = "";
let requestSerial = 0;

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > .5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h /= 6;
  }
  return [h * 360, s * 100, l * 100];
}

function hslToRgb(h, s, l) {
  const hn = ((h % 360) + 360) % 360 / 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;
  if (sn === 0) {
    const v = Math.round(ln * 255);
    return [v, v, v];
  }
  const q = ln < .5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  const hue2rgb = t => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };
  return [
    Math.round(hue2rgb(hn + 1 / 3) * 255),
    Math.round(hue2rgb(hn) * 255),
    Math.round(hue2rgb(hn - 1 / 3) * 255),
  ];
}

function toHex(rgb) {
  return "#" + rgb.map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0")).join("");
}

function normalizeDarkroomPalette([r, g, b]) {
  const [h, s] = rgbToHsl(r, g, b);
  // 保持暗房高对比与细腻质感：若原图偏灰则略微注入柔紫樱色倾向
  const safeS = s < 14 ? 42 : Math.max(48, Math.min(78, s * 1.08));
  const safeH = s < 10 ? 336 : h;
  const accentRgb = hslToRgb(safeH, safeS, 73);
  const deepRgb = hslToRgb(safeH, Math.min(56, Math.max(34, safeS * .72)), 16);
  return {
    accent: toHex(accentRgb),
    accentRgb: accentRgb.join(", "),
    deep: toHex(deepRgb),
    deepRgb: deepRgb.join(", "),
  };
}

function clearCustomProperties() {
  for (const prop of ["--accent", "--accent-rgb", "--accent-deep", "--accent-deep-rgb"]) {
    root.style.removeProperty(prop);
  }
}

function applyPalette(palette) {
  if (!palette) {
    clearCustomProperties();
  } else {
    root.style.setProperty("--accent", palette.accent);
    root.style.setProperty("--accent-rgb", palette.accentRgb);
    root.style.setProperty("--accent-deep", palette.deep);
    root.style.setProperty("--accent-deep-rgb", palette.deepRgb);
  }
  window.dispatchEvent(new CustomEvent("sakura:theme-change", {
    detail: { mode: root.dataset.paletteMode || "auto", palette },
  }));
}

async function sampleImage(src) {
  if (!fac || !src) return null;
  if (cache.has(src)) return cache.get(src);

  const img = new Image();
  img.crossOrigin = "anonymous";
  img.decoding = "async";
  const loaded = new Promise((resolve, reject) => {
    img.addEventListener("load", resolve, { once: true });
    img.addEventListener("error", reject, { once: true });
  });
  img.src = src;
  try {
    await loaded;
    const result = fac.getColor(img, { algorithm: "dominant", step: 4 });
    const palette = normalizeDarkroomPalette(result.value);
    cache.set(src, palette);
    return palette;
  } catch {
    return null;
  }
}

async function updateFromArtwork(src) {
  if (src) lastImageSource = src;
  const mode = root.dataset.paletteMode || "auto";
  if (mode !== "auto") {
    clearCustomProperties();
    window.dispatchEvent(new CustomEvent("sakura:theme-change", { detail: { mode } }));
    return;
  }
  const target = lastImageSource;
  if (!target) return;
  const serial = ++requestSerial;
  const palette = await sampleImage(target);
  if (serial !== requestSerial || (root.dataset.paletteMode || "auto") !== "auto") return;
  if (palette) applyPalette(palette);
}

function setMode(mode) {
  root.dataset.paletteMode = mode;
  if (mode === "auto") {
    updateFromArtwork(lastImageSource);
  } else {
    applyPalette(null);
  }
}

window.sakuraAmbient = {
  updateFromArtwork,
  setMode,
  getMode: () => root.dataset.paletteMode || "auto",
};
})();
