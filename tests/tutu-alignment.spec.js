const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const artifacts = path.join(__dirname, '..', 'artifacts', 'mascot-alignment-20261205');
test.use({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' });
test.setTimeout(90000);

async function openMascot(page, { scale = 72, left = 40, top = 120 } = {}) {
  await page.addInitScript(({ scale, left, top }) => {
    localStorage.setItem('live2dEnabled', 'true');
    localStorage.setItem('live2dSize', String(scale));
    localStorage.setItem('live2dCustomPosition', 'true');
    localStorage.setItem('live2dX', String(left));
    localStorage.setItem('live2dY', String(top));
  }, { scale, left, top });
  await page.goto('/');
  await expect(page.locator('#tutu-dock')).toHaveAttribute('data-ready', 'true', { timeout: 60000 });
  await page.locator('.tutu-menu').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.tutu-settings')).toBeVisible();
}

async function geometry(page) {
  return page.locator('#tutu-dock').evaluate(dock => {
    const rect = selector => (selector ? dock.querySelector(selector) : dock).getBoundingClientRect().toJSON();
    return { dock: rect(), menu: rect('.tutu-menu'), resize: rect('.tutu-resize'), panel: rect('.tutu-settings'), header: rect('header') };
  });
}

async function expectAlignedControls(page) {
  const { menu, resize, panel, header } = await geometry(page);
  expect(menu.width).toBe(40);
  expect(menu.height).toBe(40);
  expect(resize.width).toBe(40);
  expect(resize.height).toBe(40);
  expect(resize.x).toBeCloseTo(menu.x, 1);
  expect(resize.y - menu.bottom).toBeCloseTo(8, 1);
  expect(menu.x >= panel.right || menu.right <= panel.left).toBe(true);
  expect(menu.y + menu.height / 2).toBeCloseTo(header.y + header.height / 2, 1);
  for (const rect of [menu, resize, panel]) {
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.y).toBeGreaterThanOrEqual(0);
    expect(rect.right).toBeLessThanOrEqual(1920);
    expect(rect.bottom).toBeLessThanOrEqual(1080);
  }
  for (const selector of ['.tutu-menu', '.tutu-resize']) {
    expect(await page.locator(selector).evaluate(node => {
      const r = node.getBoundingClientRect();
      return node.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    })).toBe(true);
  }
}

// Find a real opaque model pixel rather than assuming the transparent canvas is draggable.
async function modelPoint(page) {
  return page.locator('#tutu-dock canvas').evaluate(canvas => {
    const r = canvas.getBoundingClientRect();
    const copy = document.createElement('canvas');
    copy.width = Math.round(r.width); copy.height = Math.round(r.height);
    const ctx = copy.getContext('2d');
    ctx.drawImage(canvas, 0, 0, copy.width, copy.height);
    const pixels = ctx.getImageData(0, 0, copy.width, copy.height).data;
    // A silhouette-edge pixel can move when pointer tracking turns the model's head.
    // Use an opaque interior patch so approaching the drag target keeps it hittable.
    for (let y = Math.floor(copy.height * .45); y < copy.height * .8; y += 3) {
      for (let x = Math.floor(copy.width * .25); x < copy.width * .75; x += 3) {
        const target = document.elementFromPoint(r.x + x, r.y + y);
        const opaquePatch = [-8, 0, 8].every(dy => [-8, 0, 8].every(dx => pixels[((y + dy) * copy.width + x + dx) * 4 + 3] > 200));
        if (opaquePatch && target && !target.closest('a,button,input,select,textarea,label,[role="button"]')) {
          return { x: r.x + x, y: r.y + y };
        }
      }
    }
    throw new Error('No draggable opaque model pixel found');
  });
}

test('批准排版：面板层级、同列按钮、明确重置与键盘关闭', async ({ page }) => {
  await openMascot(page);
  await expectAlignedControls(page);
  const panel = page.locator('.tutu-settings');
  await expect(panel).toHaveCSS('width', '280px');
  await expect(panel).toHaveCSS('padding', '16px');
  await expect(panel.locator('header')).toHaveCSS('height', '32px');
  await expect(panel.locator('.tutu-close')).toHaveCSS('width', '32px');
  await expect(panel.locator('.tutu-close')).toHaveCSS('height', '32px');
  await expect(panel.locator('[data-size="reset"]')).toHaveText('重置 100%');
  const buttons = await panel.locator('.tutu-size-steps button').evaluateAll(nodes => nodes.map(n => ({ width: n.offsetWidth, height: n.offsetHeight })));
  expect(buttons.map(b => b.height)).toEqual([36, 36, 36]);
  expect(buttons.map(b => b.width)).toEqual([40, 150, 40]);
  await expect(panel.locator('output')).toHaveText('72%');
  await panel.locator('[data-size="10"]').click();
  await expect(panel.locator('output')).toHaveText('82%');
  await panel.locator('[data-size="-10"]').click();
  await expect(panel.locator('output')).toHaveText('72%');
  await panel.locator('[data-size="reset"]').click();
  await expect(panel.locator('input')).toHaveValue('100');
  await expect(panel.locator('output')).toHaveText('100%');
  await panel.locator('input').fill('72');
  await panel.locator('.tutu-close').click();
  await expect(panel).toBeHidden();
  await expect(page.locator('.tutu-menu')).toBeFocused();
  await page.keyboard.press('Enter');
  await panel.locator('input').focus();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(page.locator('.tutu-menu')).toBeFocused();
});

for (const side of ['left', 'right']) {
  test(`60/72/100/160% 人物靠${side}边时按钮同列且可达，面板固定`, async ({ page }) => {
    await openMascot(page, { scale: 60, left: side === 'left' ? 4 : 1900, top: 1060 });
    const initial = await geometry(page);
    for (const scale of [60, 72, 100, 160]) {
      await page.locator('#tutu-size').fill(String(scale));
      await expect(page.locator('#tutu-size')).toHaveValue(String(scale));
      await expectAlignedControls(page);
      const current = await geometry(page);
      expect(current.panel).toEqual(initial.panel);
      expect(current.menu).toEqual(initial.menu);
      expect(current.resize).toEqual(initial.resize);
    }
    await page.locator('.tutu-close').click();
    await page.keyboard.press('Enter');
    await expectAlignedControls(page);
    const reopened = await geometry(page);
    if (side === 'left') expect(reopened.menu.x).toBeGreaterThanOrEqual(reopened.dock.right);
    else expect(reopened.menu.right).toBeLessThanOrEqual(reopened.dock.left);
  });
}

test('人物左侧只够按钮但放不下面板时，工具组选择右侧', async ({ page }) => {
  await openMascot(page, { left: 100 });
  await expectAlignedControls(page);
  const { dock, menu, panel } = await geometry(page);
  expect(menu.x).toBeGreaterThanOrEqual(dock.right);
  expect(panel.x - menu.right).toBeCloseTo(8, 1);
});

test('真实人物拖动和缩放手柄保留，调节时面板与滑块不移动', async ({ page }) => {
  await openMascot(page, { scale: 100, left: 700, top: 100 });
  const before = await geometry(page);
  const sliderBefore = await page.locator('#tutu-size').boundingBox();
  const point = await modelPoint(page);
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.mouse.move(point.x + 180, point.y + 80, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => page.locator('#tutu-dock').evaluate(n => n.offsetLeft)).toBe(Math.round(before.dock.x + 180));
  expect((await geometry(page)).panel).toEqual(before.panel);
  expect(await page.evaluate(() => localStorage.getItem('live2dCustomPosition'))).toBe('true');
  const handle = await page.locator('.tutu-resize').boundingBox();
  await page.mouse.move(handle.x + 20, handle.y + 20);
  await page.mouse.down();
  await page.mouse.move(handle.x + 60, handle.y + 60, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator('#tutu-size')).toHaveValue('120');
  expect((await geometry(page)).panel).toEqual(before.panel);
  expect(await page.locator('#tutu-size').boundingBox()).toEqual(sliderBefore);
  await expectAlignedControls(page);
});

test('桌面实际渲染截图与窗口缩放边界', async ({ page }) => {
  fs.mkdirSync(artifacts, { recursive: true });
  await openMascot(page);
  for (const [width, height] of [[1280, 800], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => page.locator('.tutu-settings').evaluate(n => n.getBoundingClientRect().right <= innerWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: path.join(artifacts, `desktop-${width}x${height}.png`) });
  }
  const parts = Object.values(await geometry(page));
  const x = Math.max(0, Math.floor(Math.min(...parts.map(r => r.x))) - 16);
  const y = Math.max(0, Math.floor(Math.min(...parts.map(r => r.y))) - 16);
  const right = Math.min(1920, Math.ceil(Math.max(...parts.map(r => r.right))) + 16);
  const bottom = Math.min(1080, Math.ceil(Math.max(...parts.map(r => r.bottom))) + 16);
  await page.screenshot({ path: path.join(artifacts, 'mascot-tool-group.png'), clip: { x, y, width: right - x, height: bottom - y } });
});

test('干净存储默认左下角，刷新及调节大小后仍距左底各12px', async ({ page }) => {
  await page.goto('/');
  const dock = page.locator('#tutu-dock');
  await expect(dock).toHaveAttribute('data-ready', 'true', { timeout: 60000 });
  const expectDefaultPosition = async () => {
    const rect = await dock.boundingBox();
    expect(rect.x).toBe(12);
    expect(1080 - rect.y - rect.height).toBe(12);
    expect(await page.evaluate(() => localStorage.getItem('live2dCustomPosition'))).toBeNull();
  };
  await expectDefaultPosition();
  await page.reload();
  await expect(dock).toHaveAttribute('data-ready', 'true', { timeout: 60000 });
  await expectDefaultPosition();
  await page.locator('.tutu-menu').focus();
  await page.keyboard.press('Enter');
  await expectAlignedControls(page);
  fs.mkdirSync(artifacts, { recursive: true });
  await page.screenshot({ path: path.join(artifacts, 'default-left-bottom.png') });
  const pinned = await geometry(page);
  for (const scale of [60, 72, 100, 160]) {
    await page.locator('#tutu-size').fill(String(scale));
    await expect(page.locator('#tutu-size')).toHaveValue(String(scale));
    await expectDefaultPosition();
    await expectAlignedControls(page);
    const current = await geometry(page);
    expect(current.panel).toEqual(pinned.panel);
    expect(current.menu).toEqual(pinned.menu);
    expect(current.resize).toEqual(pinned.resize);
  }
});

test('已保存的自定义人物坐标优先于默认左下角，刷新后保留', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#tutu-dock')).toHaveAttribute('data-ready', 'true', { timeout: 60000 });
  await page.evaluate(() => {
    localStorage.setItem('live2dCustomPosition', 'true');
    localStorage.setItem('live2dX', '625');
    localStorage.setItem('live2dY', '210');
  });
  for (let reload = 0; reload < 2; reload++) {
    await page.reload();
    await expect(page.locator('#tutu-dock')).toHaveAttribute('data-ready', 'true', { timeout: 60000 });
    const rect = await page.locator('#tutu-dock').boundingBox();
    expect(rect.x).toBe(625);
    expect(rect.y).toBe(210);
    expect(await page.evaluate(() => [localStorage.getItem('live2dX'), localStorage.getItem('live2dY'), localStorage.getItem('live2dCustomPosition')]))
      .toEqual(['625', '210', 'true']);
  }
});

for (const reducedMotion of ['reduce', 'no-preference']) {
  test(`正文鼠标关闭设置并移走焦点后立即恢复淡化（${reducedMotion}）`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    const dock = page.locator('#tutu-dock');
    await expect(dock).toHaveAttribute('data-ready', 'true', { timeout: 60000 });
    await page.mouse.move(1900, 200);
    await page.evaluate(() => scrollTo({ top: 1000, behavior: 'instant' }));
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(1000);
    await expect(dock).toHaveAttribute('data-dim', 'true');
    await expect(dock).toHaveCSS('opacity', '0.32');

    const point = await modelPoint(page);
    await page.mouse.click(point.x, point.y, { button: 'right' });
    await page.mouse.move(1900, 200);
    const panel = page.locator('.tutu-settings');
    await expect(panel).toBeVisible();
    await expect(dock).toHaveCSS('opacity', '1');
    await panel.locator('.tutu-close').click();
    await expect(panel).toBeHidden();
    await expect(page.locator('.tutu-menu')).toBeFocused();
    await expect(dock).toHaveCSS('opacity', '1');

    // This gutter click removes control focus without scrolling or crossing the character.
    await page.mouse.click(1900, 200);
    await page.mouse.move(1890, 200);
    expect(await dock.evaluate(node => node.contains(document.activeElement))).toBe(false);
    await expect(dock).toHaveAttribute('data-dim', 'true');
    await expect(dock).toHaveCSS('opacity', '0.32');
    expect(await page.evaluate(() => scrollY)).toBe(1000);
    expect(errors).toEqual([]);
    fs.mkdirSync(path.join(__dirname, '..', 'artifacts', 'dim-state-rework-20261205'), { recursive: true });
    await page.screenshot({ path: path.join(__dirname, '..', 'artifacts', 'dim-state-rework-20261205', `closed-away-${reducedMotion}.png`) });
  });
}
