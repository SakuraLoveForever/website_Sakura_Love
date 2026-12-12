import { byId, root, motionMedia, reduced, announce } from "./dom.js";

export function initializeShell() {
  const prefStorageKey = "sakura-vinyl-preferences";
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
  return { scheduleScroll };
}
