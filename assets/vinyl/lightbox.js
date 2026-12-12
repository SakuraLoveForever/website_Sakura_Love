import { byId, reduced, announce } from "./dom.js";

// Load the existing local PhotoSwipe only when a visitor asks to inspect an image.
export function createLightbox() {
  let pending = false;
  let current = null;
  let opening = false;
  let closeRequested = false;
  let request = 0;
  let cancelLoading = null;
  const lightbox = {
    get isOpen() { return pending || Boolean(current); },
    onChange() {},
    async open(items, startIndex = 0) {
      if (lightbox.isOpen || !items.length) return;
      const version = ++request;
      const source = document.activeElement;
      const projectDialog = byId("project-dialog");
      const restoreDialog = projectDialog.open;
      const cancelPending = () => {
        if (version !== request || !pending || current) return;
        request++;
        pending = false;
        source?.removeAttribute("aria-busy");
        projectDialog.removeEventListener("close", cancelPending);
        if (cancelLoading === cancelPending) cancelLoading = null;
        lightbox.onChange();
      };
      pending = true;
      cancelLoading = cancelPending;
      if (restoreDialog) projectDialog.addEventListener("close", cancelPending);
      source?.setAttribute("aria-busy", "true");
      lightbox.onChange();
      let pswp;
      try {
        const [{ default: PhotoSwipe }, normalized] = await Promise.all([
          import("../vendor/photoswipe/photoswipe.esm.min.js"),
          Promise.all(items.map(async item => {
            const dimensions = await measureImage(item.src);
            return { src: item.src, alt: item.alt || "", ...dimensions };
          })),
        ]);
        // Escape or closing the source dialog cancels a still-loading request.
        if (version !== request || (restoreDialog && !projectDialog.open)) return;
        projectDialog.removeEventListener("close", cancelPending);
        if (restoreDialog) projectDialog.close();
        pswp = new PhotoSwipe({
          appendToEl: document.fullscreenElement || document.body,
          dataSource: normalized,
          index: Math.max(0, Math.min(startIndex, normalized.length - 1)),
          bgOpacity: 0.92,
          showHideAnimationType: reduced() ? "none" : "fade",
          showAnimationDuration: reduced() ? 0 : 160,
          hideAnimationDuration: reduced() ? 0 : 140,
          wheelToZoom: true,
          returnFocus: false,
        });
        current = pswp;
        opening = true;
        closeRequested = false;
        // PhotoSwipe ignores close() until its opening animation finishes.
        pswp.on("openingAnimationEnd", () => {
          opening = false;
          if (closeRequested) pswp.close();
        });
        pswp.on("destroy", () => {
          current = null;
          opening = false;
          closeRequested = false;
          // The destroy event fires before PhotoSwipe removes its focus trap.
          requestAnimationFrame(() => {
            if (restoreDialog && !projectDialog.open) projectDialog.showModal();
            if (source?.isConnected) source.focus({ preventScroll: true });
          });
          lightbox.onChange();
        });
        pswp.init();
        pswp.element.addEventListener("click", event => {
          if (opening && event.target.closest(".pswp__button--close")) {
            event.preventDefault();
            event.stopPropagation();
            closeRequested = true;
          }
        }, true);
      } catch {
        if (version !== request) return;
        pswp?.destroy();
        current = null;
        if (restoreDialog && !projectDialog.open) projectDialog.showModal();
        source?.focus({ preventScroll: true });
        announce("高清图片暂时无法打开，请稍后重试。");
      } finally {
        projectDialog.removeEventListener("close", cancelPending);
        if (version === request) {
          pending = false;
          source?.removeAttribute("aria-busy");
          cancelLoading = null;
        }
        lightbox.onChange();
      }
    },
  };

  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || (!pending && !current)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (current) {
      if (opening) closeRequested = true;
      else current.close();
      return;
    }
    cancelLoading?.();
  }, true);
  return lightbox;
}

function measureImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => reject(new Error("Image unavailable"));
    image.src = src;
  });
}
