(() => {
"use strict";
const root = document.documentElement;
const systemMotion = matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
const reduced = () => systemMotion.matches || root.dataset.motion === "reduced";
const ease = "cubic-bezier(.16, 1, .3, 1)";
const animations = new Map();

function animate(node, keyframes, options, id) {
  animations.get(node)?.cancel();
  if (reduced() || document.hidden) return;
  const animation = node.animate(keyframes, { easing: ease, ...options });
  animation.id = id;
  animations.set(node, animation);
  const cleanup = () => { if (animations.get(node) === animation) animations.delete(node); };
  animation.addEventListener("finish", cleanup, { once: true });
  animation.addEventListener("cancel", cleanup, { once: true });
}

const reveals = [...document.querySelectorAll(
  ".section > .section-heading, .work-toolbar, .work-layout, .dossier-chapter, .music-group-panel, .music-library-main, .music-lyrics-panel, .contact-section > div, .site-footer"
)];
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const node = entry.target;
    node.dataset.motionReveal = "complete";
    observer.unobserve(node);
    if (!node.contains(document.activeElement)) {
      // Only noninteractive headings move. Focusing a control can cancel its ancestor reveal
      // between pointerdown and pointerup, so content blocks must keep their hitboxes fixed.
      const keyframes = node.matches(".section-heading")
        ? [{ opacity: 0, transform: "translateY(22px)" }, { opacity: 1, transform: "none" }]
        : [{ opacity: 0 }, { opacity: 1 }];
      animate(node, keyframes, { duration: 580 }, "sakura-reveal");
    }
  }
}, { threshold: .08 });
for (const node of reveals) {
  node.dataset.motionReveal = reduced() ? "complete" : "pending";
  if (!reduced()) observer.observe(node);
}

document.addEventListener("focusin", event => {
  for (const node of reveals) {
    if (!node.contains(event.target)) continue;
    observer.unobserve(node);
    node.dataset.motionReveal = "complete";
    animations.get(node)?.cancel();
  }
  animations.get(event.target)?.cancel();
});

addEventListener("sakura:projects-change", () => {
  const list = document.getElementById("work-list");
  // Removed category rows must not retain animations or references until completion.
  for (const [node, animation] of animations) if (!node.isConnected) animation.cancel();
  for (const [index, node] of [...list.children].entries()) {
    animate(node, [{ opacity: 0 }, { opacity: 1 }],
      { duration: 360, delay: Math.min(index * 32, 224), fill: "backwards" }, "sakura-stagger");
  }
});

const preview = document.getElementById("preview-visual");
const cta = document.querySelector(".hero-link");
let pointerFrame = 0;
let pendingPointer;

function resetPointers() {
  cancelAnimationFrame(pointerFrame);
  pointerFrame = 0;
  pendingPointer = null;
  preview.removeAttribute("data-pointer-active");
  for (const property of ["--light-x", "--light-y", "--tilt-x", "--tilt-y"]) preview.style.removeProperty(property);
  for (const property of ["--magnet-x", "--magnet-y"]) cta.style.removeProperty(property);
}

function updatePointer() {
  pointerFrame = 0;
  const { node, x, y } = pendingPointer;
  pendingPointer = null;
  const box = node.getBoundingClientRect();
  const nx = Math.max(-1, Math.min(1, (x - box.left) / box.width * 2 - 1));
  const ny = Math.max(-1, Math.min(1, (y - box.top) / box.height * 2 - 1));
  if (node === preview) {
    node.dataset.pointerActive = "true";
    node.style.setProperty("--light-x", ((nx + 1) * 50).toFixed(2) + "%");
    node.style.setProperty("--light-y", ((ny + 1) * 50).toFixed(2) + "%");
    node.style.setProperty("--tilt-x", (-ny * 2.4).toFixed(2) + "deg");
    node.style.setProperty("--tilt-y", (nx * 2.4).toFixed(2) + "deg");
  } else {
    node.style.setProperty("--magnet-x", (nx * 4).toFixed(2) + "px");
    node.style.setProperty("--magnet-y", (ny * 3).toFixed(2) + "px");
  }
}

for (const node of [preview, cta]) {
  node.addEventListener("pointermove", event => {
    if (reduced() || !finePointer.matches || event.pointerType !== "mouse" || document.hidden) return;
    pendingPointer = { node, x: event.clientX, y: event.clientY };
    if (!pointerFrame) pointerFrame = requestAnimationFrame(updatePointer);
  }, { passive: true });
  node.addEventListener("pointerleave", resetPointers);
  node.addEventListener("pointercancel", resetPointers);
}
finePointer.addEventListener("change", resetPointers);
addEventListener("blur", resetPointers);

function stopMotion() {
  resetPointers();
  for (const animation of animations.values()) animation.cancel();
  animations.clear();
  // State-change fades belong to app.js, but share this motion preference lifecycle.
  for (const animation of document.getAnimations()) if (animation.id.startsWith("sakura-")) animation.cancel();
  for (const node of reveals) {
    observer.unobserve(node);
    node.dataset.motionReveal = "complete";
  }
}
addEventListener("sakura:motion-change", () => { if (reduced()) stopMotion(); });
systemMotion.addEventListener("change", () => { if (reduced()) stopMotion(); });
document.addEventListener("visibilitychange", () => { if (document.hidden) stopMotion(); });
if (reduced()) stopMotion();
})();
