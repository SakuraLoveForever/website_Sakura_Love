import { byId, make, safeLink, renderIcons, reduced, finePointer } from "./dom.js";

export function createGallery(projects, lightbox) {
  // ==================== 01 作品画廊 & 详情弹窗 ====================
  const categoryLabels = {
    all: "全部",
    tools: "效率工具",
    web: "Web 站点",
    browser: "浏览器脚本",
    anime: "动漫与 AI",
  };
  const workGrid = byId("work-grid");
  const workFilters = byId("work-filters");
  const projectDialog = byId("project-dialog");
  let dialogProject = null;
  let dialogCoverIndex = 0;

  const categoryOf = project => project.category || "tools";
  const projectTag = project => project.tag || categoryLabels[project.category] || "作品";

  function updateProjectDialogCover(index) {
    if (!dialogProject) return;
    const covers = dialogProject.covers || [];
    dialogCoverIndex = ((index % covers.length) + covers.length) % covers.length;
    const current = covers[dialogCoverIndex];
    const img = byId("project-dialog-img");
    img.src = current.url;
    img.alt = `${dialogProject.name} · ${current.label || "界面截图"}`;
    byId("project-dialog-caption").textContent = current.label
      ? `${current.label}（${dialogCoverIndex + 1} / ${covers.length}）`
      : `界面截图 ${dialogCoverIndex + 1} / ${covers.length}`;
    byId("project-dialog-count").textContent = `${dialogCoverIndex + 1} / ${covers.length}`;
    for (const btn of byId("project-dialog-thumbs").children) {
      btn.setAttribute("aria-pressed", String(Number(btn.dataset.index) === dialogCoverIndex));
    }
  }

  function openProjectDialog(project, startIndex = 0) {
    dialogProject = project;
    byId("project-dialog-tag").textContent = projectTag(project);
    byId("project-dialog-title").textContent = project.name;
    byId("project-dialog-desc").textContent = project.description || "";

    const link = byId("project-dialog-link");
    const url = safeLink(project.url);
    link.hidden = !url;
    if (url) link.href = url;

    const covers = project.covers || [];
    const galleryBar = byId("project-dialog-gallery");
    const thumbs = byId("project-dialog-thumbs");
    galleryBar.hidden = covers.length < 2;
    thumbs.replaceChildren(...covers.map((c, idx) => {
      const dot = make("button", String(idx + 1).padStart(2, "0"), "project-dot-btn");
      dot.dataset.index = String(idx);
      dot.setAttribute("aria-pressed", String(idx === startIndex));
      dot.title = c.label || `截图 ${idx + 1}`;
      dot.addEventListener("click", () => updateProjectDialogCover(idx));
      return dot;
    }));

    updateProjectDialogCover(startIndex);
    if (!projectDialog.open) projectDialog.showModal();
  }

  byId("project-dialog-prev").addEventListener("click", () => updateProjectDialogCover(dialogCoverIndex - 1));
  byId("project-dialog-next").addEventListener("click", () => updateProjectDialogCover(dialogCoverIndex + 1));
  byId("project-dialog-zoom").addEventListener("click", () => {
    if (!dialogProject) return;
    lightbox.open(
      dialogProject.covers.map(c => ({ src: c.url, alt: `${dialogProject.name} · ${c.label || "截图"}` })),
      dialogCoverIndex
    );
  });
  byId("project-dialog-stage").addEventListener("click", () => {
    if (!dialogProject) return;
    lightbox.open(
      dialogProject.covers.map(c => ({ src: c.url, alt: `${dialogProject.name} · ${c.label || "截图"}` })),
      dialogCoverIndex
    );
  });

  let cardPointerFrame = 0;
  let pendingCardPointer = null;
  function scheduleCardGlow(card, x, y) {
    if (reduced() || !finePointer.matches) return;
    pendingCardPointer = { card, x, y };
    if (!cardPointerFrame) {
      cardPointerFrame = requestAnimationFrame(() => {
        cardPointerFrame = 0;
        if (!pendingCardPointer) return;
        const { card: target, x: cx, y: cy } = pendingCardPointer;
        pendingCardPointer = null;
        const rect = target.getBoundingClientRect();
        target.style.setProperty("--card-x", (cx - rect.left).toFixed(1) + "px");
        target.style.setProperty("--card-y", (cy - rect.top).toFixed(1) + "px");
      });
    }
  }

  function renderProjects(category) {
    for (const btn of workFilters.children) {
      btn.setAttribute("aria-pressed", String(btn.dataset.category === category));
    }
    const matches = projects.filter(p => category === "all" || categoryOf(p) === category);
    byId("work-count").textContent = `${String(matches.length).padStart(2, "0")} 件作品`;

    const cards = matches.map((project, idx) => {
      const isFeatured = idx === 0 && matches.length >= 4;
      const card = make("article", "", isFeatured ? "project-card project-card--featured" : "project-card");
      const firstCover = project.covers[0];

      let thumb;
      if (firstCover) {
        thumb = make("button", "", "project-thumb");
        thumb.setAttribute("aria-label", `${project.name} · 高清查看截图`);
        thumb.title = "点击高清放大查看截图";
        const img = document.createElement("img");
        img.src = firstCover.url;
        img.alt = `${project.name} 预览截图`;
        img.loading = idx < 3 ? "eager" : "lazy";
        img.decoding = "async";
        thumb.append(img);

        if (project.covers.length > 1) {
          const badge = make("span", `${project.covers.length} 图`, "project-shot-badge");
          thumb.append(badge);
        }

        thumb.addEventListener("click", () => {
          lightbox.open(
            project.covers.map(c => ({ src: c.url, alt: `${project.name} · ${c.label || "界面截图"}` })),
            0
          );
        });
      } else {
        thumb = make("div", "", "project-thumb project-thumb--typographic");
        let hostLabel = projectTag(project);
        try {
          if (project.url) hostLabel = new URL(project.url).hostname + new URL(project.url).pathname.replace(/\/$/, "");
        } catch {}
        thumb.append(
          make("span", `${project.id} / ${projectTag(project)}`, "typographic-kicker"),
          make("strong", project.name, "typographic-mark"),
          make("span", hostLabel, "typographic-host")
        );
      }

      const body = make("div", "", "project-body");
      const metaRow = make("div", "", "project-meta-row");
      metaRow.append(make("span", projectTag(project), "project-tag"), make("span", project.id, "mono-label"));

      const title = make("h3", project.name);
      const desc = make("p", project.description || "");

      const footer = make("div", "", "project-footer");
      if (project.covers.length) {
        const detailBtn = make("button", "", "pill-btn project-detail-btn");
        detailBtn.innerHTML = `<i data-lucide="layers" aria-hidden="true"></i><span>多图详情</span>`;
        detailBtn.addEventListener("click", () => openProjectDialog(project, 0));
        footer.append(detailBtn);
      }

      const url = safeLink(project.url);
      if (url) {
        const ext = make("a", "", "project-ext-link");
        ext.href = url;
        ext.target = "_blank";
        ext.rel = "noopener noreferrer";
        ext.innerHTML = `<span>打开项目</span><i data-lucide="arrow-up-right" aria-hidden="true"></i>`;
        footer.append(ext);
      }

      body.append(metaRow, title, desc, footer);
      card.append(thumb, body);

      card.addEventListener("pointermove", event => {
        if (event.pointerType === "mouse") scheduleCardGlow(card, event.clientX, event.clientY);
      }, { passive: true });

      return card;
    });

    workGrid.replaceChildren(...cards);
    renderIcons(workGrid);
  }

  function initializeProjects() {
    const keys = ["all", ...new Set(projects.map(categoryOf))];
    const pills = keys.map(cat => {
      const count = cat === "all" ? projects.length : projects.filter(p => categoryOf(p) === cat).length;
      const btn = make("button", "", "filter-pill");
      btn.dataset.category = cat;
      btn.setAttribute("aria-pressed", String(cat === "all"));
      btn.append(document.createTextNode((categoryLabels[cat] || cat) + " "), make("span", String(count), "filter-count"));
      btn.addEventListener("click", () => renderProjects(cat));
      return btn;
    });
    workFilters.replaceChildren(...pills);
    renderProjects("all");
  }

  // ==================== 02 经历与荣誉筛选 ====================
  const awardFilters = [...document.querySelectorAll("[data-award-filter]")];
  const awardItems = [...document.querySelectorAll("#awards-list [data-award-cat]")];

  for (const btn of awardFilters) {
    btn.addEventListener("click", () => {
      const target = btn.dataset.awardFilter;
      for (const b of awardFilters) b.setAttribute("aria-pressed", String(b === btn));
      let visibleCount = 0;
      for (const item of awardItems) {
        const show = target === "all" || item.dataset.awardCat === target;
        item.hidden = !show;
        if (show) visibleCount++;
      }
      byId("awards-count").textContent = `${String(visibleCount).padStart(2, "0")} 项获奖`;
    });
  }

  initializeProjects();

  const stage = byId("project-dialog-stage");
  stage.tabIndex = 0;
  stage.setAttribute("role", "button");
  stage.setAttribute("aria-label", "高清查看当前作品截图");
  stage.addEventListener("keydown", event => {
    if (!event.isComposing && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      stage.click();
    }
  });
  return { openProject: openProjectDialog, projectTag };
}
