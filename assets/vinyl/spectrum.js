import { byId, root, reduced } from "./dom.js";

export function createSpectrum(audio) {
  const spectrum = byId("audio-spectrum");
  const spectrumCtx = spectrum.getContext("2d");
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
  document.addEventListener("visibilitychange", () => {
    redrawSpectrum();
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

  function resume() {
    createAudioGraph();
    engine?.resume().catch(() => {});
  }
  return { resume, redraw: redrawSpectrum };
}
