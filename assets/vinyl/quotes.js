(() => {
"use strict";

const quotes = Object.entries(window.sakuraEditorialQuotes ?? {}).flatMap(([category, items]) =>
  items.map(text => ({ category, text })));

const excluded = [
  "a", "button", "input", "select", "textarea", "label", "summary", "dialog",
  "[contenteditable]", '[tabindex]:not([tabindex="-1"])',
  '[role="button"]', '[role="tab"]', '[role="link"]', '[role="slider"]',
  "img", "canvas", "#tutu-dock", ".project-card", ".hero-vinyl-card", ".studio-shell",
  ".player-dock", ".edu-card", ".award-card",
].join(",");

const motion = matchMedia("(prefers-reduced-motion: reduce)");
const popup = document.createElement("aside");
popup.className = "sakura-quote-pop";
popup.setAttribute("role", "status");
popup.setAttribute("aria-atomic", "true");

const chip = document.createElement("span");
chip.className = "sakura-quote-category";
const text = document.createElement("p");
text.className = "sakura-quote-text";
popup.append(chip, text);

let pointerStart;
let timeout;
let revision = 0;

function reduceMotion() {
  return motion.matches || document.documentElement.dataset.motion === "reduced";
}

function nextQuote() {
  const otherQuotes = quotes.filter(quote => quote.text !== text.textContent);
  const candidates = otherQuotes.length ? otherQuotes : quotes;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function cancelDismissal() {
  clearTimeout(timeout);
  for (const animation of popup.getAnimations()) animation.cancel();
  return ++revision;
}

function showQuote(event) {
  const start = pointerStart;
  pointerStart = null;
  if (event.button !== 0 || event.detail === 0 || event.defaultPrevented) return;
  if (!(event.target instanceof Element) || event.target.closest(excluded)) return;
  if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 4) return;
  if (!document.dispatchEvent(new Event("sakura:background-click", { cancelable: true })) || !quotes.length) return;

  const quote = nextQuote();
  const currentRevision = cancelDismissal();
  if (!popup.isConnected) document.body.append(popup);
  chip.textContent = quote.category;
  text.textContent = quote.text;

  const margin = 12;
  const width = document.documentElement.clientWidth;
  const height = document.documentElement.clientHeight;
  const left = Math.min(Math.max(margin, event.clientX + 14), Math.max(margin, width - popup.offsetWidth - margin));
  const top = Math.min(Math.max(margin, event.clientY + 16), Math.max(margin, height - popup.offsetHeight - margin));
  popup.style.left = left + "px";
  popup.style.top = top + "px";

  if (!reduceMotion()) {
    popup.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "translateY(0)" }], {
      duration: 180,
      easing: "cubic-bezier(.16, 1, .3, 1)",
    });
  }

  timeout = setTimeout(() => {
    if (reduceMotion()) {
      if (currentRevision === revision) popup.remove();
      return;
    }
    const fade = popup.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 600,
      easing: "ease-out",
      fill: "forwards",
    });
    fade.onfinish = () => {
      if (currentRevision !== revision) return;
      popup.remove();
      fade.cancel();
    };
  }, 2200);
}

document.addEventListener("pointerdown", event => {
  if (event.button === 0) pointerStart = { x: event.clientX, y: event.clientY };
}, { capture: true, passive: true });

document.addEventListener("click", showQuote);
window.addEventListener("resize", () => {
  cancelDismissal();
  popup.remove();
});
})();
