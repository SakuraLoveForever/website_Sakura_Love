(() => {
"use strict";
const launch = document.getElementById('tutu-launch');
if (launch) setupTutu(launch);

function setupTutu(button) {
  const style = document.createElement('style');
  style.textContent = [
    '.tutu-dock{position:fixed;z-index:80;left:12px;bottom:12px;right:auto;width:calc(min(280px,48vw)*var(--tutu-scale,1));height:calc(min(560px,82vh)*var(--tutu-scale,1));pointer-events:none;user-select:none;color:#eeeef3}',
    '.tutu-dock[hidden],.tutu-dock [hidden]{display:none}.tutu-dock canvas{display:block;width:100%!important;height:100%!important;pointer-events:none}',
    // Past the hero the mascot floats over dense text, so she recedes until the pointer reaches her.
    '.tutu-dock{transition:opacity .28s ease}.tutu-dock[data-dim="true"]{opacity:.32}.tutu-dock[data-dim="true"]:focus-within{opacity:1}',
    '.tutu-chrome{position:absolute;display:grid;place-items:center;min-width:40px;width:40px;height:40px;padding:0;border:1px solid var(--line,#383842);border-radius:50%;background:#15181eee;color:inherit;opacity:0;pointer-events:none;transition:opacity .18s ease;backdrop-filter:blur(10px)}',
    '.tutu-dock[data-controls] .tutu-chrome,.tutu-chrome:focus-visible{opacity:1;pointer-events:auto}.tutu-chrome:hover,.tutu-chrome[aria-expanded=true]{color:var(--accent,#b7bbff);border-color:currentColor}',
    '.tutu-menu,.tutu-resize{left:var(--tutu-controls-left,-48px);top:var(--tutu-controls-top,45%)}.tutu-menu{font-size:20px}.tutu-resize{top:calc(var(--tutu-controls-top,45%) + 48px);cursor:nwse-resize;touch-action:none}.tutu-resize svg{width:18px;height:18px}',
    '.tutu-settings{position:fixed;pointer-events:auto;width:min(280px,calc(100vw - 24px));padding:16px;background:#171b21;border:1px solid var(--line,#383842);border-radius:12px;box-shadow:0 16px 48px #0006;z-index:1}',
    '.tutu-settings header,.tutu-settings label{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:13px}.tutu-settings header{height:32px}.tutu-settings p{font-size:13px;margin:4px 0 20px;color:var(--muted,#a2a2ae)}.tutu-settings input{display:block;width:100%;margin:12px 0 16px;accent-color:var(--accent,#b7bbff)}',
    '.tutu-settings button{min-height:32px;padding:2px 9px;border:1px solid var(--line,#383842);border-radius:8px;background:none;color:inherit;cursor:pointer}.tutu-settings .tutu-close{width:32px;height:32px;padding:0}.tutu-settings button:hover{border-color:var(--accent,#b7bbff)}.tutu-size-steps{display:grid;grid-template-columns:40px 1fr 40px;gap:8px}.tutu-size-steps button{height:36px}',
    '.tutu-speech,.tutu-load-status{position:absolute;left:50%;top:var(--tutu-head,24px);max-width:220px;width:max-content;padding:8px 12px;background:#141721ee;border:1px solid #ffffff26;border-radius:14px 14px 14px 4px;transform:translate(-50%,-100%);font-size:13px;line-height:1.45;margin:0;pointer-events:none}',
    '.tutu-load-status{top:64%;border-radius:8px;transform:translateX(-50%)}.tutu-dock :focus-visible{outline:2px solid var(--accent,#b7bbff);outline-offset:3px}',
  ].join('\n');
  document.head.append(style);

  const dock = document.createElement('aside');
  dock.id = 'tutu-dock';
  dock.className = 'tutu-dock';
  dock.setAttribute('aria-label', '草莓兔兔');
  dock.hidden = true;
  dock.innerHTML = [
    '<canvas width="280" height="560" aria-hidden="true"></canvas>',
    '<button class="tutu-chrome tutu-menu" type="button" aria-label="看板娘设置" aria-expanded="false" aria-controls="tutu-settings" hidden>⋮</button>',
    '<button class="tutu-chrome tutu-resize" type="button" aria-label="拖动调整看板娘大小" title="拖动调整大小" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21H3v-6M15 3h6v6M3 21l7.5-7.5M21 3l-7.5 7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>',
    '<section id="tutu-settings" class="tutu-settings" aria-label="看板娘设置" hidden><header><strong>看板娘设置</strong><button type="button" class="tutu-close" aria-label="关闭看板娘设置">×</button></header>',
    '<p>草莓兔兔</p><label for="tutu-size">看板娘大小 <output for="tutu-size">60%</output></label>',
    '<input id="tutu-size" type="range" min="60" max="160" value="60" aria-label="看板娘大小">',
    '<div class="tutu-size-steps"><button type="button" data-size="-10" aria-label="缩小看板娘">−</button><button type="button" data-size="reset">重置 100%</button><button type="button" data-size="10" aria-label="放大看板娘">＋</button></div></section>',
    '<p class="tutu-speech" aria-hidden="true" hidden></p>',
    '<p class="tutu-load-status" role="status" hidden></p>',
  ].join('');
  document.body.append(dock);
  const canvas = dock.querySelector('canvas');
  const menu = dock.querySelector('.tutu-menu');
  const resize = dock.querySelector('.tutu-resize');
  const panel = dock.querySelector('.tutu-settings');
  const close = dock.querySelector('.tutu-close');
  const size = dock.querySelector('input');
  const sizeOutput = dock.querySelector('output');
  const status = dock.querySelector('[role="status"]');
  const speech = dock.querySelector('.tutu-speech');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const files = [
    'live2d-widget-v3-main/Core/live2dcubismcore.min.js',
    'assets/vendor/live2d/pixi-6.5.10.min.js',
    'assets/vendor/live2d/cubism4-0.4.0.min.js',
  ];
  const modelPath = 'assets/live2d/tutu/' + encodeURIComponent('草莓兔兔  试用.model3.json');
  const messages = ['嗨～快来逗我玩吧！', '今天也要元气满满。', '别戳啦，我在认真看家。', '欢迎来到 Sakura_Love 的小窝。'];
  const hitPixel = new Uint8Array(4);
  const visibilityKey = 'live2dEnabled';
  const pageControls = [
    'a[href]', 'button', 'input', 'select', 'textarea', 'label', 'summary', 'audio[controls]', 'video[controls]',
    '[contenteditable]:not([contenteditable="false"])', '[tabindex]:not([tabindex="-1"], #object-stage)',
    ...['button', 'link', 'checkbox', 'radio', 'switch', 'tab', 'textbox', 'searchbox', 'combobox', 'listbox',
      'option', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'slider', 'spinbutton', 'treeitem']
      .map(role => '[role~="' + role + '"]'),
  ].join(',');
  let loading, app, model, natural, drag, resizing;
  let x = 0, y = 0, updateFrame = 0, speechTimer = 0, messageIndex = 0, suppressClick = false;
  let fittedWidth = 0, fittedHeight = 0;

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function importScript(src) {
    if (document.querySelector('script[data-tutu-ready="' + src + '"]')) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = () => {
        script.dataset.tutuReady = src;
        resolve();
      };
      script.onerror = () => {
        script.remove();
        reject(new Error('Unable to load Live2D script: ' + src));
      };
      document.head.append(script);
    });
  }

  function updatePaused() {
    if (!model || dock.hidden || app.ticker.started || updateFrame) return;
    updateFrame = requestAnimationFrame(() => {
      updateFrame = 0;
      if (dock.hidden || app.ticker.started) return;
      model.internalModel.update(0, model.elapsedTime);
      app.renderer.render(app.stage);
    });
  }

  function positionChrome() {
    const rect = dock.getBoundingClientRect();
    if (panel.hidden) dock.toggleAttribute('data-controls-right', rect.left < 60 && rect.right + 60 <= innerWidth);
    const right = dock.hasAttribute('data-controls-right');
    const panelRect = panel.getBoundingClientRect();
    const left = panel.hidden ? (right ? rect.right + 8 : rect.left - 48) : (right ? panelRect.left - 48 : panelRect.right + 8);
    const top = panel.hidden ? clamp(rect.top + rect.height * .45, 4, innerHeight - 92) : panel.querySelector('header').getBoundingClientRect().top - 4;
    dock.style.setProperty('--tutu-controls-left', (left - rect.left) + 'px');
    dock.style.setProperty('--tutu-controls-top', (top - rect.top) + 'px');
  }

  function positionPanel(left, top) {
    const right = dock.hasAttribute('data-controls-right');
    const minLeft = right ? 56 : 8;
    panel.style.left = clamp(left, minLeft, Math.max(minLeft, innerWidth - panel.offsetWidth - (right ? 8 : 56))) + 'px';
    panel.style.top = clamp(top, 8, Math.max(8, innerHeight - panel.offsetHeight - 8)) + 'px';
    positionChrome();
  }

  function fit() {
    if (!model || dock.hidden) return;
    const width = dock.clientWidth, height = dock.clientHeight;
    if (!width || !height) return;
    if (width !== fittedWidth || height !== fittedHeight) {
      app.renderer.resize(width, height);
      fittedWidth = width;
      fittedHeight = height;
    }
    const scale = Math.min(width / natural.width, height / natural.height) * .92;
    model.scale.set(scale);
    model.position.set(width / 2, height * .98);
    dock.style.setProperty('--tutu-head', Math.max(28, height * .98 - natural.height * scale) + 'px');
    positionChrome();
    updatePaused();
  }

  function syncMotion() {
    if (!app || !model) return;
    const live = !dock.hidden && !document.hidden && !media.matches && document.documentElement.dataset.motion !== 'reduced';
    if (live) {
      model.autoUpdate = true;
      app.start();
    } else {
      model.autoUpdate = false;
      app.stop();
      updatePaused();
    }
  }

  async function mount() {
    for (const src of files) await importScript(src);
    const PIXI = window.PIXI;
    const loaded = await PIXI.live2d.Live2DModel.from(modelPath, { autoInteract: false });
    app = new PIXI.Application({
      view: canvas,
      autoStart: false,
      autoDensity: true,
      transparent: true,
      antialias: true,
      preserveDrawingBuffer: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
    });
    model = loaded;
    natural = { width: loaded.width, height: loaded.height };
    loaded.anchor.set(.5, 1);
    const core = loaded.internalModel.coreModel;
    const apply = core.update.bind(core);
    const axes = [['ParamEyeBallX', 1, 0], ['ParamEyeBallY', 1, 1], ['ParamAngleX', 17, 0], ['ParamAngleY', 15, 1]];
    const params = axes.map(([name, gain, axis]) => [core.getParameterIndex(name), gain, axis]).filter(([index]) => index >= 0);
    const watermark = core.getParameterIndex('Param261');
    core.update = (...args) => {
      for (const [index, gain, axis] of params) core.setParameterValueByIndex(index, (axis ? y : x) * gain);
      if (watermark >= 0) core.setParameterValueByIndex(watermark, 1);
      return apply(...args);
    };
    app.stage.addChild(loaded);
    setSize(size.value);
    syncMotion();
    menu.hidden = resize.hidden = false;
    status.hidden = true;
    dock.dataset.ready = 'true';
  }

  function open() {
    dock.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    button.setAttribute('aria-pressed', 'true');
    if (dock.style.left) {
      const rect = dock.getBoundingClientRect();
      position(rect.left, rect.top);
    }
    if (model) {
      fit();
      syncMotion();
      return;
    }
    status.hidden = false;
    if (location.protocol === 'file:') {
      status.textContent = '启动站点服务后可加载草莓兔兔';
      return;
    }
    status.textContent = '正在载入草莓兔兔…';
    loading ??= mount().catch(error => {
      console.error('[tutu] Load failed (' + modelPath + ')', error);
      status.textContent = '载入失败，收起后可重试';
    }).finally(() => { loading = null; });
  }

  function hide() {
    togglePanel(false);
    dock.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-pressed', 'false');
    drag = null;
    resizing = null;
    syncChrome();
    speech.hidden = true;
    clearTimeout(speechTimer);
    syncMotion();
  }

  function syncChrome() {
    dock.toggleAttribute('data-controls', !panel.hidden || Boolean(resizing));
    syncDim();
  }

  function togglePanel(openPanel) {
    const opening = openPanel && panel.hidden;
    panel.hidden = !openPanel;
    menu.setAttribute('aria-expanded', String(openPanel));
    syncChrome();
    if (opening) {
      // Anchor once so resizing the model cannot move the slider under the pointer.
      const rect = dock.getBoundingClientRect();
      const control = menu.getBoundingClientRect();
      dock.toggleAttribute('data-controls-right', rect.left < panel.offsetWidth + 56 && rect.right + panel.offsetWidth + 56 <= innerWidth);
      const left = dock.hasAttribute('data-controls-right') ? rect.right + 56 : rect.left - panel.offsetWidth - 56;
      positionPanel(left, control.top - 13);
    }
    if (!openPanel) positionChrome();
  }

  function setSize(value, persist = false) {
    const baseWidth = Math.min(280, innerWidth * .48);
    const baseHeight = Math.min(560, innerHeight * .82);
    const maxSize = Math.max(60, Math.floor(Math.min(160, (innerWidth - 24) / baseWidth * 100, (innerHeight - 24) / baseHeight * 100)));
    size.max = String(maxSize);
    size.value = String(clamp(Math.round(Number(value)), 60, maxSize));
    if (persist) {
      try { localStorage.setItem('live2dSize', size.value); } catch {}
    }
    sizeOutput.value = size.value + '%';
    dock.style.setProperty('--tutu-scale', Number(size.value) / 100);
    if (!dock.hidden && dock.style.left) {
      const rect = dock.getBoundingClientRect();
      position(rect.left, rect.top);
    }
    fit();
  }

  button.setAttribute('aria-controls', dock.id);
  button.setAttribute('aria-expanded', 'false');
  button.addEventListener('click', () => {
    const show = dock.hidden;
    try { localStorage.setItem(visibilityKey, String(show)); } catch {}
    if (show) open();
    else hide();
  });
  menu.addEventListener('click', () => togglePanel(panel.hidden));
  close.addEventListener('click', () => {
    togglePanel(false);
    menu.focus();
  });
  dock.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) {
      togglePanel(false);
      menu.focus();
    }
  });
  document.addEventListener('sakura:background-click', event => {
    if (panel.hidden) return;
    event.preventDefault();
    togglePanel(false);
  });
  size.addEventListener('input', () => setSize(size.value, true));
  for (const step of panel.querySelectorAll('[data-size]')) {
    step.addEventListener('click', () => setSize(step.dataset.size === 'reset' ? 100 : Number(size.value) + Number(step.dataset.size), true));
  }
  // The dock is pointer-events:none (dragging and speech use document-level hit tests), so CSS :hover
  // cannot wake her up. Track the pointer instead and keep her solid while it is over the character.
  let dimFrame = 0;
  let pointerNear = false;
  function syncDim() {
    dimFrame = 0;
    const scrolled = !dock.hidden && scrollY > innerHeight * .6;
    dock.dataset.dim = String(scrolled && !pointerNear && !drag && !resizing && panel.hidden);
  }
  addEventListener('scroll', () => { if (!dimFrame) dimFrame = requestAnimationFrame(syncDim); }, { passive: true });
  addEventListener('pointermove', event => {
    if (dock.hidden) return;
    const rect = dock.getBoundingClientRect();
    const near = event.clientX >= rect.left && event.clientX <= rect.right &&
      event.clientY >= rect.top && event.clientY <= rect.bottom;
    if (near === pointerNear) return;
    pointerNear = near;
    syncDim();
  }, { passive: true });
  new ResizeObserver(fit).observe(dock);
  media.addEventListener('change', syncMotion);
  window.addEventListener('sakura:motion-change', syncMotion);
  document.addEventListener('visibilitychange', syncMotion);
  window.addEventListener('resize', () => {
    setSize(size.value);
    if (!panel.hidden) {
      const rect = panel.getBoundingClientRect();
      positionPanel(rect.left, rect.top);
    }
  });

  function position(left, top) {
    dock.style.left = clamp(left, 4, Math.max(4, innerWidth - dock.offsetWidth - 4)) + 'px';
    dock.style.top = clamp(top, 4, Math.max(4, innerHeight - dock.offsetHeight - 4)) + 'px';
    dock.style.right = 'auto';
    dock.style.bottom = 'auto';
    positionChrome();
  }

  function isPageControl(target) {
    return target instanceof Element && target.closest(pageControls) !== null;
  }

  function inside(event, rect) {
    return event.clientX >= rect.left && event.clientX < rect.right &&
      event.clientY >= rect.top && event.clientY < rect.bottom;
  }

  function hit(event) {
    if (!model || dock.hidden) return false;
    const rect = canvas.getBoundingClientRect();
    if (!inside(event, rect)) return false;
    const gl = app.renderer.gl;
    if (!gl || gl.isContextLost() || !gl.drawingBufferWidth || !gl.drawingBufferHeight) return false;
    const pixelX = Math.floor((event.clientX - rect.left) / rect.width * gl.drawingBufferWidth);
    const pixelY = gl.drawingBufferHeight - 1 - Math.floor((event.clientY - rect.top) / rect.height * gl.drawingBufferHeight);
    gl.readPixels(pixelX, pixelY, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, hitPixel);
    return hitPixel[3] > 24;
  }

  function showSpeech() {
    speech.textContent = messages[messageIndex++ % messages.length];
    speech.hidden = false;
    clearTimeout(speechTimer);
    speechTimer = setTimeout(() => { speech.hidden = true; }, 2600);
  }

  resize.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    event.preventDefault();
    resizing = { id: event.pointerId, start: Number(size.value), x: event.clientX, y: event.clientY };
    resize.setPointerCapture(event.pointerId);
    syncChrome();
  });
  resize.addEventListener('pointermove', event => {
    if (resizing?.id !== event.pointerId) return;
    setSize(resizing.start + ((event.clientX - resizing.x) + (event.clientY - resizing.y)) * .25);
  });
  resize.addEventListener('lostpointercapture', () => {
    if (resizing) setSize(size.value, true);
    resizing = null;
    syncChrome();
  });
  resize.addEventListener('click', event => {
    if (event.detail === 0) {
      togglePanel(true);
      size.focus();
    }
  });

  document.addEventListener('pointerdown', event => {
    suppressClick = false;
    if (event.button !== 0 || dock.contains(event.target) || isPageControl(event.target) || !hit(event)) return;
    // The mascot can overlap the 3D stage. Give its visible pixels the drag before the stage captures it.
    event.stopPropagation();
    const rect = dock.getBoundingClientRect();
    drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, x: event.clientX - rect.left, y: event.clientY - rect.top, moved: false };
    syncDim();
  }, true);
  document.addEventListener('pointerup', finishDrag);
  document.addEventListener('pointercancel', finishDrag);
  dock.addEventListener('lostpointercapture', finishDrag);

  function finishDrag(event) {
    if (drag?.id !== event.pointerId) return;
    suppressClick = drag.moved;
    if (drag.moved) {
      try {
        localStorage.setItem('live2dX', String(dock.offsetLeft));
        localStorage.setItem('live2dY', String(dock.offsetTop));
        localStorage.setItem('live2dCustomPosition', 'true');
      } catch {}
    }
    drag = null;
    syncDim();
  }

  document.addEventListener('click', event => {
    if (event.detail === 0) return;
    // A completed mascot drag suppresses its click, but ordinary page controls take priority.
    if (!suppressClick && (dock.contains(event.target) || isPageControl(event.target))) return;
    if (!suppressClick && !hit(event)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!suppressClick) {
      togglePanel(panel.hidden);
      showSpeech();
    }
    suppressClick = false;
  }, true);

  document.addEventListener('contextmenu', event => {
    if (dock.contains(event.target) || isPageControl(event.target) || !hit(event)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    togglePanel(true);
  }, true);

  window.addEventListener('pointermove', event => {
    if (!model || dock.hidden) return;
    if (drag?.id === event.pointerId && (drag.moved || Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 4)) {
      if (!drag.moved) {
        drag.moved = true;
        dock.setPointerCapture(event.pointerId);
      }
      position(event.clientX - drag.x, event.clientY - drag.y);
      return;
    }
    if (dock.contains(event.target) || event.target.closest('input,button')) return;
    const rect = canvas.getBoundingClientRect();
    const center = rect.left + rect.width / 2;
    const offset = event.clientX - center;
    x = clamp(offset / Math.max(1, offset < 0 ? center : innerWidth - center), -1, 1);
    y = clamp(1 - 2 * event.clientY / innerHeight, -1, 1);
    updatePaused();
  }, { passive: true });

  let enabled = location.protocol !== 'file:';
  try {
    const savedVisibility = localStorage.getItem(visibilityKey);
    if (savedVisibility !== null) enabled = savedVisibility !== 'false';
    const savedSize = localStorage.getItem('live2dSize');
    if (savedSize && Number.isFinite(Number(savedSize))) setSize(savedSize);
    const savedX = localStorage.getItem('live2dX');
    const savedY = localStorage.getItem('live2dY');
    if (localStorage.getItem('live2dCustomPosition') === 'true' && savedX && savedY &&
        Number.isFinite(Number(savedX)) && Number.isFinite(Number(savedY))) {
      dock.style.left = `${Number(savedX)}px`;
      dock.style.top = `${Number(savedY)}px`;
      dock.style.right = 'auto';
      dock.style.bottom = 'auto';
    }
  } catch {}
  if (enabled) open();
}
})();
