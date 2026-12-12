export const byId = id => document.getElementById(id);
export const root = document.documentElement;
export const motionMedia = matchMedia("(prefers-reduced-motion: reduce)");
export const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
export const reduced = () => motionMedia.matches || root.dataset.motion === "reduced";

export function renderIcons(container = document) {
  window.lucide?.createIcons({ root: container });
}

export function setButtonIcon(button, iconName) {
  if (!button) return;
  const old = button.querySelector("svg, [data-lucide]");
  const icon = document.createElement("i");
  icon.dataset.lucide = iconName;
  icon.setAttribute("aria-hidden", "true");
  if (old) old.replaceWith(icon);
  else button.prepend(icon);
  renderIcons(button);
}

export function make(tag, text, className) {
  const node = document.createElement(tag);
  if (tag === "button") node.type = "button";
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function safeLink(value) {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" || url.protocol === "http:") return url.href;
  } catch {}
  return "";
}

let clearFeedback = () => {};
export function announce(message) {
  clearFeedback();
  const host = document.activeElement?.closest("dialog:modal") ||
    [...document.querySelectorAll("dialog:modal")].at(-1) || document.fullscreenElement;
  const node = host ? make("div", "", "feedback") : byId("feedback");
  if (!node) return;
  node.setAttribute("role", "status");
  node.setAttribute("aria-live", "polite");
  node.setAttribute("aria-atomic", "true");
  // Create one temporary status in its owning top layer; never move the page toast.
  if (host) {
    node.dataset.scopedFeedback = "";
    host.append(node);
  }
  node.hidden = false;
  // Expose an empty live region before changing its contents for screen readers.
  const update = setTimeout(() => { node.textContent = message; }, 0);
  const timer = setTimeout(clear, 2200);
  function clear() {
    clearTimeout(update);
    clearTimeout(timer);
    if (host) node.remove();
    else { node.hidden = true; node.textContent = ""; }
    host?.removeEventListener("close", clear);
    document.removeEventListener("fullscreenchange", leaveFullscreen);
  }
  function leaveFullscreen() {
    if (host !== document.fullscreenElement) clear();
  }
  host?.addEventListener("close", clear, { once: true });
  if (host === document.fullscreenElement && host) document.addEventListener("fullscreenchange", leaveFullscreen);
  clearFeedback = clear;
}
