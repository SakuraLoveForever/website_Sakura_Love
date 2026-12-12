import Fuse from "../vendor/fuse/fuse.basic.min.mjs";
import { byId, make, safeLink } from "./dom.js";

export function createCommands(data, gallery, studio) {
  // ==================== 全站 Ctrl+K Fuse.js 命令面板 ====================
  const commandDialog = byId("command-dialog");
  const commandInput = byId("command-input");
  const commandList = byId("command-list");
  const status = byId("command-status");
  let commandEntries = [];
  let renderedButtons = [];
  let commandIndex = 0;
  let fuse = null;

  function buildCommandIndex() {
    const projects = data.projects;
    const tracks = data.tracks || [];
    const musicSeries = data.musicSeries || [];
    const musicGroups = new Map((data.musicGroups || []).map(group => [group.id, group]));
    const goTo = id => {
      byId(id)?.scrollIntoView({ block: "start" });
      history.replaceState(null, "", "#" + id);
    };

    const navItems = [
      { group: "页面章节", name: "概览 · 首屏与黑胶唱片台", subtitle: "Hero", keywords: "top overview home", run: () => goTo("top") },
      { group: "页面章节", name: "作品画廊", subtitle: `${projects.length} 件作品`, keywords: "work projects", run: () => goTo("work") },
      { group: "页面章节", name: "经历与荣誉", subtitle: "XMU · FZU · ICPC", keywords: "profile education awards", run: () => goTo("profile") },
      { group: "页面章节", name: "番剧听音室", subtitle: `${musicSeries.length} 部番剧 · 实时频谱`, keywords: "music anime studio", run: () => goTo("music") },
    ];

    const actionItems = [
      { group: "快捷指令", name: "播放 / 暂停当前音乐", subtitle: "Space", keywords: "play pause music", run: () => studio.togglePlay() },
      { group: "快捷指令", name: "切换氛围取色（动态 / 绯樱 / 冰川 / 琥珀）", subtitle: "主题色", keywords: "theme color ambient", run: () => byId("ambient-swatch-btn").click() },
      { group: "快捷指令", name: "召唤 / 收起草莓兔兔", subtitle: "Live2D", keywords: "tutu mascot live2d", run: () => byId("tutu-launch").click() },
      { group: "快捷指令", name: "切换听音室沉浸模式", subtitle: "全屏", keywords: "immersive fullscreen", run: () => { goTo("music"); studio.enterImmersive(); } },
      { group: "快捷指令", name: "打开显示与暗房设置", subtitle: "设置", keywords: "preferences settings", run: () => byId("preferences-dialog").showModal() },
    ];

    const projectItems = projects.map(project => ({
      group: "精选作品",
      name: project.name,
      subtitle: gallery.projectTag(project),
      keywords: `${project.description || ""} ${project.category || ""}`,
      run: () => {
        goTo("work");
        if (project.covers.length) gallery.openProject(project, 0);
        else if (safeLink(project.url)) window.open(safeLink(project.url), "_blank", "noopener,noreferrer");
      },
    }));

    const seriesItems = musicSeries.map(series => ({
      group: "番剧收藏",
      name: series.name,
      subtitle: series.groups.map(id => musicGroups.get(id)?.name).filter(Boolean).join(" / "),
      keywords: "anime series",
      run: () => {
        goTo("music");
        studio.selectSeries(series);
      },
    }));

    const trackItems = tracks
      .map((track, idx) => ({ track, idx }))
      .filter(({ track }) => Boolean(track.url))
      .map(({ track, idx }) => {
        const parentSeries = musicSeries.find(s =>
          s.groups.some(gId => (musicGroups.get(gId)?.playlistGroup || gId) === track.group)
        );
        return {
          group: "曲目直达",
          name: track.title,
          subtitle: `${track.artist || ""}${parentSeries ? " · " + parentSeries.name : ""}`,
          keywords: `${track.artist || ""} ${parentSeries?.name || ""}`,
          run: () => {
            goTo("music");
            studio.playTrack(idx, parentSeries);
          },
        };
      });

    commandEntries = [...navItems, ...actionItems, ...projectItems, ...seriesItems, ...trackItems];
    fuse = new Fuse(commandEntries, {
      keys: ["name", "subtitle", "keywords"],
      threshold: 0.36,
      ignoreLocation: true,
    });
  }

  function selectCommand(index) {
    if (!renderedButtons.length) {
      commandInput.removeAttribute("aria-activedescendant");
      return;
    }
    commandIndex = (index + renderedButtons.length) % renderedButtons.length;
    for (const [i, btn] of renderedButtons.entries()) {
      btn.classList.toggle("is-active", i === commandIndex);
      btn.setAttribute("aria-selected", String(i === commandIndex));
    }
    commandInput.setAttribute("aria-activedescendant", renderedButtons[commandIndex].id);
    renderedButtons[commandIndex].scrollIntoView({ block: "nearest", behavior: "instant" });
  }

  function renderCommands() {
    const q = commandInput.value.trim();
    const matched = q
      ? fuse.search(q).slice(0, 24).map(r => r.item)
      : commandEntries.slice(0, 18);

    const nodes = [];
    renderedButtons = [];
    let lastGroup = "";

    for (const item of matched) {
      if (item.group !== lastGroup) {
        lastGroup = item.group;
        const label = make("div", lastGroup, "command-group-label");
        label.setAttribute("role", "presentation");
        nodes.push(label);
      }
      const btn = make("button", "", "command-item");
      btn.id = `command-result-${renderedButtons.length}`;
      btn.setAttribute("role", "option");
      btn.tabIndex = -1;
      btn.append(make("span", item.name), make("span", item.subtitle, "command-item-meta"));
      const index = renderedButtons.length;
      btn.addEventListener("pointerenter", () => selectCommand(index));
      btn.addEventListener("mousedown", event => event.preventDefault());
      btn.addEventListener("click", () => {
        commandDialog.close();
        item.run();
      });
      nodes.push(btn);
      renderedButtons.push(btn);
    }

    if (!nodes.length) {
      const empty = make("div", "没有找到匹配的内容", "status-line");
      empty.setAttribute("role", "option");
      empty.setAttribute("aria-disabled", "true");
      empty.setAttribute("aria-selected", "false");
      nodes.push(empty);
    }
    commandList.replaceChildren(...nodes);
    status.textContent = matched.length ? `${matched.length} 项结果，使用上下方向键选择，Enter 打开。` : "没有找到匹配的内容，请尝试其他关键词。";
    selectCommand(0);
  }

  function openCommands() {
    if (document.querySelector("dialog[open]")) return;
    commandInput.value = "";
    commandDialog.showModal();
    commandInput.setAttribute("aria-expanded", "true");
    renderCommands();
    commandInput.focus();
  }

  byId("command-open").addEventListener("click", openCommands);
  commandInput.addEventListener("input", renderCommands);
  commandInput.addEventListener("keydown", event => {
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === "Escape") {
      event.preventDefault();
      commandDialog.close();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      selectCommand(commandIndex + (event.key === "ArrowDown" ? 1 : -1));
    } else if (event.key === "Enter" && renderedButtons.length) {
      event.preventDefault();
      renderedButtons[commandIndex].click();
    }
  });
  commandDialog.addEventListener("close", () => {
    commandInput.setAttribute("aria-expanded", "false");
    commandInput.removeAttribute("aria-activedescendant");
  });

  buildCommandIndex();
  return { open: openCommands, dialog: commandDialog };
}
