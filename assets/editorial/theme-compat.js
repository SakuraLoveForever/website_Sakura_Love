(() => {
  const root = document.documentElement;
  const select = document.getElementById("site-theme");
  if (!select) return;

  const defaultPreset = "editorial";
  const storageKey = "sakura-editorial-theme";
  const accentControls = document.querySelector(".accent-list")?.closest("fieldset");
  const presets = new Map([
    [defaultPreset, { label: "Sakura Editorial" }],
    ["apple", { label: "Apple", canvas: "#1d1d1f", surface: "#252529", text: "#f5f5f7", accent: "#8ac4ff" }],
    ["rem", { label: "Rem Dark", canvas: "#0d1622", surface: "#172335", text: "#e9f3fc", accent: "#8fd0f4" }],
  ]);
  const properties = ["bg", "paper", "surface", "ink", "muted", "line", "line-soft", "accent", "accent-rgb"];

  const channels = color => color.match(/[a-f\d]{2}/gi).map(pair => parseInt(pair, 16));
  function blend(start, end, weight) {
    const target = channels(end);
    const mixed = channels(start).map((value, index) => Math.round(value + (target[index] - value) * weight));
    return "#" + mixed.map(value => value.toString(16).padStart(2, "0")).join("");
  }

  function paletteFor(theme) {
    const bg = theme.canvas;
    const paper = theme.surface;
    const surface = blend(bg, paper, .58);
    const ink = blend(theme.text, "#f0edf5", .45);
    const accent = blend(theme.accent, "#f0edf5", .14);
    return [
      bg, paper, surface, ink, blend(ink, bg, .32),
      blend(bg, accent, .21), blend(bg, accent, .125), accent, channels(accent).join(", "),
    ];
  }

  function apply(preset) {
    root.dataset.siteTheme = preset;
    select.value = preset;
    if (accentControls) accentControls.disabled = preset !== defaultPreset;

    const palette = preset === defaultPreset ? null : paletteFor(presets.get(preset));
    for (const [index, property] of properties.entries()) {
      if (palette) root.style.setProperty("--" + property, palette[index]);
      else root.style.removeProperty("--" + property);
    }
    window.dispatchEvent(new CustomEvent("sakura:theme-change", { detail: { preset } }));
  }

  for (const [key, theme] of presets) select.add(new Option(theme.label, key));

  let saved;
  try {
    saved = localStorage.getItem(storageKey);
    if (saved === null) {
      const previous = localStorage.getItem("stylePreset");
      // The previous site also stored Apple for visitors who had never picked a theme.
      saved = previous === "apple" ? defaultPreset : previous;
    }
  } catch {}
  apply(presets.has(saved) ? saved : defaultPreset);
  try { localStorage.setItem(storageKey, select.value); } catch {}

  select.addEventListener("change", () => {
    if (!presets.has(select.value)) return;
    apply(select.value);
    try { localStorage.setItem(storageKey, select.value); } catch {}
  });
})();
