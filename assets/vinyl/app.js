import { byId, renderIcons } from "./dom.js";
import { initializeShell } from "./shell.js";
import { createLightbox } from "./lightbox.js";
import { createGallery } from "./gallery.js";
import { createStudio, showUnavailableMusic } from "./studio.js";
import { createCommands } from "./commands.js";

const shell = initializeShell();
renderIcons(document);

try {
  const data = window.sakuraEditorialData;
  if (!Array.isArray(data?.projects)) throw new Error("Site data unavailable");
  const projects = data.projects.map(project => {
    const fallback = { url: project?.cover, source: project?.coverSource, label: project?.coverLabel };
    const configured = project?.covers ?? [fallback];
    const covers = (Array.isArray(configured) ? configured : []).filter(c => typeof c?.url === "string" && c.url.trim());
    return { ...project, covers };
  });
  const content = { ...data, projects };
  const lightbox = createLightbox();
  const gallery = createGallery(projects, lightbox);
  const studio = createStudio(content, lightbox);
  const commands = createCommands(content, gallery, studio);

  document.addEventListener("keydown", event => {
    if (event.isComposing || event.keyCode === 229 || event.defaultPrevented) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (commands.dialog.open) commands.dialog.close();
      else if (!lightbox.isOpen && !document.querySelector("dialog[open], :popover-open")) commands.open();
      return;
    }
    if (lightbox.isOpen || document.querySelector("dialog[open], :popover-open")) return;
    const active = document.activeElement;
    if (active?.matches("input, textarea, select, [role='textbox'], [role='combobox']") || active?.isContentEditable) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    studio.handleKeyboard(event);
  });

  const counts = {
    projects: projects.length,
    awards: document.querySelectorAll("#awards-list [data-award-cat]").length,
    series: data.musicSeries?.length || 0,
    tracks: (data.tracks || []).filter(track => track.url).length,
    characters: data.musicGroups?.length || 0,
  };
  for (const element of document.querySelectorAll("[data-site-count]")) {
    if (element.dataset.siteCount in counts) element.textContent = String(counts[element.dataset.siteCount]).padStart(2, "0");
  }
  shell.scheduleScroll();
} catch (error) {
  const message = byId("data-error");
  byId("hero-title").after(message);
  message.classList.remove("container");
  message.hidden = false;
  showUnavailableMusic("音乐库载入失败");
  byId("command-open").disabled = true;
  console.error(error);
}
