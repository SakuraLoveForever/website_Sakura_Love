const { test, expect } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");

const shotsDir = path.resolve(__dirname, "../artifacts/midnight-vinyl-review");
fs.mkdirSync(shotsDir, { recursive: true });

test.describe("Midnight Vinyl Gallery 全站验收", () => {
  test("4 个桌面视口零横向溢出且无控制台报错", async ({ page }) => {
    const errors = [];
    page.on("pageerror", err => errors.push(err.message));
    page.on("console", msg => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    for (const vp of [
      { width: 960, height: 800, shot: "halfscreen-960x800.png" },
      { width: 1280, height: 800, shot: "desktop-1280x800.png" },
      { width: 1440, height: 900, shot: "hero-1440.png" },
      { width: 1920, height: 1080 },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/", { waitUntil: "networkidle" });
      await expect(page.locator("#sakura-object")).toHaveCount(0);
      await expect(page.locator("#hero-vinyl-card")).toBeVisible();
      await expect(page.locator("#work-grid .project-card")).toHaveCount(10);

      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(overflow.scrollWidth, `视口 ${vp.width}x${vp.height} 横向溢出`).toBeLessThanOrEqual(overflow.clientWidth);

      // 图 1（Hero 黑胶唱片台）封面与唱片盘绝不重叠
      const vinylBoxes = await page.evaluate(() => ({
        sleeve: document.getElementById("hero-sleeve").getBoundingClientRect(),
        disc: document.querySelector(".vinyl-disc-stage").getBoundingClientRect(),
      }));
      expect(vinylBoxes.sleeve.right, `视口 ${vp.width} 封面与黑胶重叠`).toBeLessThanOrEqual(vinylBoxes.disc.left + 1);

      if (vp.shot) {
        if (vp.width <= 1280) {
          await page.evaluate(() => document.getElementById("music").scrollIntoView({ block: "start", behavior: "instant" }));
          await page.waitForTimeout(350);
        }
        await page.screenshot({ path: path.join(shotsDir, vp.shot) });
      }
    }

    expect(errors, `控制台错误: ${errors.join("; ")}`).toEqual([]);
  });

  test("作品画廊筛选、详情弹窗与 PhotoSwipe 5 灯箱", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    await page.evaluate(() => document.getElementById("work").scrollIntoView({ block: "start", behavior: "instant" }));
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(shotsDir, "work-1440.png") });

    // 分类筛选
    await page.locator('#work-filters button[data-category="browser"]').click();
    await expect(page.locator("#work-grid .project-card")).toHaveCount(1);
    await page.locator('#work-filters button[data-category="all"]').click();
    await expect(page.locator("#work-grid .project-card")).toHaveCount(10);

    // 确认 MacroFlowStudio 简介介绍生死狙击后台能力，且所有有图项目均成功加载、无图项目优雅降级
    await expect(page.locator("#work-grid .project-card--featured")).toContainText("生死狙击");
    await expect(page.locator("#work-grid .project-thumb--typographic")).toHaveCount(1);
    const brokenImages = await page.evaluate(() =>
      [...document.querySelectorAll("#work-grid img")].filter(img => !img.complete || img.naturalWidth === 0).map(img => img.src)
    );
    expect(brokenImages).toEqual([]);

    // 打开第一个作品多图详情弹窗（8 张最新截图）
    await page.locator("#work-grid .project-detail-btn").first().click();
    await expect(page.locator("#project-dialog")).toBeVisible();
    await expect(page.locator("#project-dialog-thumbs button")).toHaveCount(8);
    await page.screenshot({ path: path.join(shotsDir, "work-dialog-1440.png") });

    // 切换截图并触发 PhotoSwipe 灯箱
    await page.locator("#project-dialog-next").click();
    await expect(page.locator("#project-dialog-count")).toHaveText("2 / 8");
    await page.locator("#project-dialog-zoom").click();
    await expect(page.locator(".pswp")).toBeVisible();
    await expect(async () => {
      await page.keyboard.press("Escape");
      await expect(page.locator(".pswp")).toHaveCount(0, { timeout: 600 });
    }).toPass({ timeout: 5000 });
    await expect(page.locator("#project-dialog")).toBeVisible();
    await page.locator("#project-dialog [data-close]").click();
    await expect(page.locator("#project-dialog")).toBeHidden();
  });

  test("经历与荣誉筛选且正文可自由选中复制", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    await page.evaluate(() => document.getElementById("profile").scrollIntoView({ block: "start", behavior: "instant" }));
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(shotsDir, "profile-1440.png") });

    const userSelect = await page.locator(".award-text").first().evaluate(el => getComputedStyle(el).userSelect);
    expect(userSelect).not.toBe("none");

    await page.locator('[data-award-filter="math"]').click();
    await expect(page.locator("#awards-list li:visible")).toHaveCount(1);
    await page.locator('[data-award-filter="all"]').click();
    await expect(page.locator("#awards-list li:visible")).toHaveCount(7);
  });

  test("听音室动态封面取色、Hero 黑胶联动、歌单 Popover、逐字歌词与沉浸模式", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    // 等待初始封面取色完成
    await page.waitForTimeout(400);
    const initialAccent = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue("--accent").trim()
    );
    expect(initialAccent).toBeTruthy();

    await page.evaluate(() => document.getElementById("music").scrollIntoView({ block: "start", behavior: "instant" }));
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(shotsDir, "studio-1440.png") });

    // 切换到《斩·赤红之瞳！》，确认主题色动态变化
    await page.locator(".music-series-button", { hasText: "斩·赤红之瞳！" }).click();
    await page.waitForTimeout(450);
    const redAccent = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue("--accent").trim()
    );
    expect(redAccent).not.toBe(initialAccent);

    // 确认逐字歌词存在
    await expect(page.locator("#music-lyrics .music-lyric-word").first()).toBeVisible();

    // 切同番剧角色不打断当前曲目
    const trackBefore = await page.locator("#track-title").textContent();
    await page.locator("#music-groups .music-group-card", { hasText: "艾斯德斯" }).click();
    await expect(page.locator("#track-title")).toHaveText(trackBefore);

    // 切换回赤瞳截图（红调高亮非常明显）
    await page.locator("#music-groups .music-group-card", { hasText: "赤瞳" }).click();
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(shotsDir, "studio-red-theme-1440.png") });

    // 打开歌单 Popover，验证紧贴按钮上方且不出视口
    await page.locator("#music-playlist-toggle").click();
    await expect(page.locator("#music-songs-panel")).toBeVisible();
    const popoverMetrics = await page.evaluate(() => {
      const btn = document.getElementById("music-playlist-toggle").getBoundingClientRect();
      const panel = document.getElementById("music-songs-panel").getBoundingClientRect();
      return { btn, panel, vw: innerWidth, vh: innerHeight };
    });
    expect(popoverMetrics.panel.right).toBeLessThanOrEqual(popoverMetrics.vw);
    expect(popoverMetrics.panel.bottom).toBeLessThanOrEqual(popoverMetrics.btn.top + 4);
    await page.keyboard.press("Escape");

    // 播放音频驱动 Hero 黑胶与悬浮 Dock
    await page.locator("#track-play").click();
    await expect(page.locator("body")).toHaveAttribute("data-audio-started", "true");
    await expect(page.locator("#hero-vinyl-card")).toHaveAttribute("data-playing", "true");
    await page.locator("#track-play").click();

    // 验证测试曲目歌词均已补齐且 index.json 无缺失项
    const idxData = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../assets/lyrics/index.json"), "utf8"));
    expect(idxData.missing).toEqual([]);

    // 验证原本缺失歌词的「ライアーマスク」以及新增经典曲目「Memento」「WILL」均能真实渲染歌词
    await page.locator("#music-playlist-toggle").click();
    await page.locator("#music-playlist .music-track-play", { hasText: "ライアーマスク" }).click();
    await expect(page.locator("#music-lyrics .music-lyric-line").first()).toBeVisible();
    await page.keyboard.press("Escape");

    await page.locator(".music-series-button", { hasText: "Re:从零开始的异世界生活" }).click();
    await page.locator("#music-playlist-toggle").click();
    await page.locator("#music-playlist .music-track-play", { hasText: "Wishing" }).click();
    await expect(page.locator("#music-lyrics .music-plain-lyrics")).toBeVisible();
    await page.locator("#music-playlist .music-track-play", { hasText: "Memento" }).click();
    await expect(page.locator("#music-lyrics .music-lyric-line").first()).toBeVisible();
    await page.keyboard.press("Escape");

    // 测试沉浸模式切换
    await page.locator("#studio-immersive-btn").click();
    await expect(page.locator("#studio-immersive-btn")).toHaveAttribute("aria-pressed", "true");
    await page.locator("#studio-immersive-exit").click();
    await expect(page.locator("#studio-immersive-btn")).toHaveAttribute("aria-pressed", "false");
  });

  test("Ctrl+K 全站 Fuse.js 模糊命令面板与草莓兔兔开关", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    await page.keyboard.press("Control+k");
    await expect(page.locator("#command-dialog")).toBeVisible();
    await page.locator("#command-input").fill("Skyreach");
    await expect(page.locator("#command-list .command-item").first()).toContainText("Skyreach");
    await page.keyboard.press("Enter");
    await expect(page.locator("#command-dialog")).toBeHidden();
    await expect(page.locator("#track-title")).toHaveText("Skyreach");

    // 草莓兔兔开关（默认在 HTTP 环境下已开启，点击收起再点击展开）
    await expect(page.locator("#tutu-dock")).toBeVisible();
    await page.locator("#tutu-launch").click();
    await expect(page.locator("#tutu-dock")).toBeHidden();
    await page.locator("#tutu-launch").click();
    await expect(page.locator("#tutu-dock")).toBeVisible();
  });

  test("同一背景位置连续点击稳定切换语录（含靠近视口右下角夹紧区域）", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    // 先在空白背景中部连续点击 3 次同一坐标
    const points = [
      { x: 640, y: 760 },
      { x: 1320, y: 820 },
    ];
    for (const pt of points) {
      let prev = "";
      for (let i = 0; i < 3; i++) {
        await page.mouse.click(pt.x, pt.y);
        const pop = page.locator(".sakura-quote-pop");
        await expect(pop).toBeVisible();
        const text = await page.locator(".sakura-quote-text").textContent();
        expect(text && text.trim().length).toBeGreaterThan(0);
        if (i > 0) expect(text).not.toBe(prev);
        prev = text;
      }
    }
  });

  test("默认开启播放时每 3 秒自动渐变切换角色图片并双向同步开关", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    const studioToggle = page.locator("#music-artwork-autorotate");
    const heroToggle = page.locator("#hero-artwork-autorotate");
    await expect(studioToggle).toBeVisible();
    await expect(heroToggle).toBeVisible();
    await expect(studioToggle).toBeChecked();
    await expect(heroToggle).toBeChecked();

    await page.locator(".music-series-button", { hasText: "Re:从零开始的异世界生活" }).click();
    await page.locator("#music-groups .music-group-card", { hasText: "爱蜜莉雅" }).click();
    await expect(page.locator("#music-artwork-position")).toHaveText("1 / 3");

    // 暂停状态下等待超过 3s 不会自动切图
    await page.waitForTimeout(3300);
    await expect(page.locator("#music-artwork-position")).toHaveText("1 / 3");

    // 手动切图触发渐变过渡层并在完成后清理
    await page.locator("#music-artwork-next").click();
    await expect(page.locator("#music-artwork-position")).toHaveText("2 / 3");
    await expect(page.locator("#music-artwork")).toHaveAttribute("data-transitioning", "true");
    await expect(page.locator("#music-artwork .artwork-crossfade-layer")).toHaveCount(0, { timeout: 2000 });
    await expect(page.locator("#hero-sleeve .artwork-crossfade-layer")).toHaveCount(0, { timeout: 2000 });

    // 开始播放音乐后 1.5s 内尚未切换，~3s 后自动渐变切换到下一张并同步 Hero 封面
    const beforeHeroSrc = await page.locator("#hero-cover-img").getAttribute("src");
    await page.locator("#track-play").click();
    await expect(page.locator("#hero-vinyl-card")).toHaveAttribute("data-playing", "true");

    await page.waitForTimeout(1500);
    await expect(page.locator("#music-artwork-position")).toHaveText("2 / 3");

    await expect(page.locator("#music-artwork-position")).toHaveText("3 / 3", { timeout: 2600 });
    const afterHeroSrc = await page.locator("#hero-cover-img").getAttribute("src");
    expect(afterHeroSrc).not.toBe(beforeHeroSrc);
    await expect(page.locator("#music-artwork .artwork-crossfade-layer")).toHaveCount(0, { timeout: 2000 });

    // 取消勾选听音室开关后，Hero 开关同步取消且播放中不再自动切图
    await studioToggle.uncheck();
    await expect(heroToggle).not.toBeChecked();
    await page.waitForTimeout(3400);
    await expect(page.locator("#music-artwork-position")).toHaveText("3 / 3");

    // 重新勾选 Hero 开关同步恢复，但暂停音乐后不再自动切图
    await heroToggle.check();
    await expect(studioToggle).toBeChecked();
    await page.locator("#track-play").click();
    await expect(page.locator("#hero-vinyl-card")).toHaveAttribute("data-playing", "false");
    await page.waitForTimeout(3400);
    await expect(page.locator("#music-artwork-position")).toHaveText("3 / 3");
  });
});
