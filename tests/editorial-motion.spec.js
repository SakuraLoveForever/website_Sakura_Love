const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });

async function openSite(page, baseURL, entry = '/') {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const origin = new URL(baseURL).origin;
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || url.pathname.startsWith('/api/')) return route.abort();
    return route.continue();
  });
  await page.goto(entry);
  await expect(page.locator('#work-list button')).toHaveCount(10);
  return errors;
}

test('章节只揭幕一次，分类有短促错峰且键盘聚焦立即可见', async ({ page, baseURL }) => {
  const errors = await openSite(page, baseURL);
  const heading = page.locator('#profile .section-heading');
  await expect(heading).toHaveAttribute('data-motion-reveal', 'pending');
  await heading.scrollIntoViewIfNeeded();
  await expect(heading).toHaveAttribute('data-motion-reveal', 'complete');
  await expect.poll(() => heading.evaluate(node => node.getAnimations().length)).toBe(0);
  expect(await page.locator('#work-filters button').nth(1).evaluate(control => {
    control.click();
    const animation = document.querySelector('#work-list button').getAnimations().find(a => a.id === 'sakura-stagger');
    animation?.pause();
    return !!animation;
  })).toBe(true);
  await page.locator('#work-list button').first().focus();
  expect(await page.locator('#work-list button').first().evaluate(node => node.getAnimations().length)).toBe(0);
  await expect(page.locator('#work-list button').first()).toHaveCSS('opacity', '1');
  await page.locator('#top').scrollIntoViewIfNeeded();
  await heading.scrollIntoViewIfNeeded();
  expect(await heading.evaluate(node => node.getAnimations().length)).toBe(0);
  expect(errors).toEqual([]);
});

test('预览高光景深和主按钮磁吸不移动命中区域，移出和失焦复位', async ({ page, baseURL }) => {
  await openSite(page, baseURL);
  const cta = page.locator('.hero-link');
  await page.locator('.hero-copy').evaluate(node => Promise.all(node.getAnimations().map(a => a.finished)));
  const before = await cta.boundingBox();
  await page.mouse.move(before.x + before.width - 4, before.y + 4);
  await expect.poll(() => cta.evaluate(node => node.style.getPropertyValue('--magnet-x'))).not.toBe('');
  expect(await cta.boundingBox()).toEqual(before);
  expect(Math.abs(parseFloat(await cta.evaluate(node => node.style.getPropertyValue('--magnet-x'))))).toBeLessThanOrEqual(5);
  const preview = page.locator('#preview-visual');
  await preview.scrollIntoViewIfNeeded();
  const box = await preview.boundingBox();
  await page.mouse.move(box.x + box.width * .85, box.y + box.height * .2);
  await expect(preview).toHaveAttribute('data-pointer-active', 'true');
  expect(Math.abs(parseFloat(await preview.evaluate(node => node.style.getPropertyValue('--tilt-y'))))).toBeLessThanOrEqual(3);
  await page.mouse.move(5, 75);
  await expect(preview).not.toHaveAttribute('data-pointer-active', 'true');
  expect(await preview.evaluate(node => node.style.getPropertyValue('--tilt-y'))).toBe('');
  await preview.dispatchEvent('pointermove', { pointerType: 'mouse', clientX: box.x + 50, clientY: box.y + 30 });
  await expect(preview).toHaveAttribute('data-pointer-active', 'true');
  await page.evaluate(() => dispatchEvent(new Event('blur')));
  await expect(preview).not.toHaveAttribute('data-pointer-active', 'true');
});

test('页面减少动效立即取消新增动画和指针反馈，持久化后仍静止', async ({ page, baseURL }) => {
  await openSite(page, baseURL);
  expect(await page.locator('#work-filters button').nth(1).evaluate(control => {
    control.click();
    const animation = document.querySelector('#work-list button').getAnimations().find(a => a.id === 'sakura-stagger');
    animation?.pause();
    return !!animation;
  })).toBe(true);
  await page.locator('#preferences-open').click();
  await page.locator('#reduce-motion').check();
  expect(await page.evaluate(() => document.getAnimations().filter(a => a.id.startsWith('sakura-')).length)).toBe(0);
  await expect(page.locator('[data-motion-reveal="pending"]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  expect(await page.evaluate(() => document.getAnimations().filter(a => a.id.startsWith('sakura-')).length)).toBe(0);
  await page.locator('#work-filters button').nth(1).click();
  expect(await page.evaluate(() => document.getAnimations().filter(a => a.id.startsWith('sakura-')).length)).toBe(0);
});

test('系统减少动效在揭幕中切换即时取消，恢复后已读内容不重播', async ({ page, baseURL }) => {
  await openSite(page, baseURL);
  await page.locator('#music .section-heading').evaluate(node => node.scrollIntoView({ behavior: 'instant' }));
  await expect.poll(() => page.locator('#music .section-heading').evaluate(node => {
    const animation = node.getAnimations().find(a => a.id === 'sakura-reveal');
    animation?.pause();
    return !!animation;
  })).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter(a => a.id.startsWith('sakura-')).length)).toBe(0);
  await expect(page.locator('[data-motion-reveal="pending"]')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.locator('#top').scrollIntoViewIfNeeded();
  await page.locator('#music .section-heading').scrollIntoViewIfNeeded();
  expect(await page.locator('#music .section-heading').evaluate(node => node.getAnimations().length)).toBe(0);
});

test('快速项目与分类切换最终图文链接一致，搜索键盘关闭正常', async ({ page, baseURL }) => {
  const errors = await openSite(page, baseURL);
  await page.locator('#work-list').evaluate(node => {
    const buttons = [...node.children];
    buttons[2].click(); buttons[5].click(); buttons[1].click();
  });
  const selected = page.locator('#work-list button[aria-pressed="true"] strong');
  await expect(page.locator('#preview-name')).toHaveText(await selected.textContent());
  await page.locator('#work-filters').evaluate(node => {
    const buttons = [...node.children]; buttons[1].click(); buttons.at(-1).click(); buttons[0].click();
  });
  await expect(page.locator('#work-list button')).toHaveCount(10);
  await page.locator('#work-list button').first().focus();
  await page.keyboard.press('End');
  await expect(page.locator('#work-list button').last()).toBeFocused();
  await expect(page.locator('#preview-name')).toHaveText(await page.locator('#work-list button').last().locator('strong').textContent());
  await expect(page.locator('#preview-detail')).toHaveAttribute('href', /^https:\/\//);
  await page.keyboard.press('Control+k');
  await expect(page.locator('#command-dialog')).toBeVisible();
  await expect(page.locator('#command-input')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#command-dialog')).not.toBeVisible();
  expect(errors).toEqual([]);
});

test('触摸指针不启用跟随效果', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true });
  const page = await context.newPage();
  await openSite(page, baseURL);
  const preview = page.locator('#preview-visual');
  await preview.dispatchEvent('pointermove', { pointerType: 'touch', clientX: 100, clientY: 100 });
  await expect(preview).not.toHaveAttribute('data-pointer-active', 'true');
  expect(await preview.evaluate(node => node.style.getPropertyValue('--tilt-y'))).toBe('');
  await context.close();
});

test('揭幕和分类错峰中原生按压保持命中区域，减少动效后仍可点击', async ({ page, baseURL }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openSite(page, baseURL);
  expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(false);
  await page.locator('#work').evaluate(node => node.scrollIntoView({ behavior: 'instant' }));
  await page.waitForFunction(() => {
    const animation = document.querySelector('.work-layout').getAnimations().find(a => a.id === 'sakura-reveal');
    if (!animation) return false;
    animation.pause();
    animation.currentTime = 80;
    return true;
  });
  const galleryNext = page.locator('#preview-next');
  const box = await galleryNext.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 2);
  await page.mouse.down();
  const pressedBox = await galleryNext.boundingBox();
  expect(pressedBox.y).toBeCloseTo(box.y, 2);
  await page.mouse.up();
  await expect(page.locator('#preview-count')).toHaveText('2 / 5');

  await page.locator('#work-filters button').first().evaluate(control => {
    control.click();
    for (const node of document.querySelectorAll('#work-list button')) {
      const animation = node.getAnimations().find(a => a.id === 'sakura-stagger');
      animation.pause(); animation.currentTime = 80;
    }
  });
  const row = page.locator('#work-list button').nth(1);
  const rowBox = await row.boundingBox();
  await page.mouse.move(rowBox.x + rowBox.width / 2, rowBox.y + rowBox.height - 2);
  await page.mouse.down();
  expect((await row.boundingBox()).y).toBeCloseTo(rowBox.y, 2);
  await page.mouse.up();
  await expect(row).toHaveAttribute('aria-pressed', 'true');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
  await page.locator('#work-list button').first().click();
  await galleryNext.click();
  await expect(page.locator('#preview-count')).toHaveText('2 / 5');
  expect(await page.evaluate(() => document.getAnimations().filter(a => a.id.startsWith('sakura-')).length)).toBe(0);
});

test('桌面尺寸与配色无新增溢出，启动器资源字节一致', async ({ page, baseURL }) => {
  await openSite(page, baseURL);
  for (const [width, height] of [[1280, 800], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    await page.locator('#preferences-open').click();
    for (const theme of ['editorial', 'apple', 'rem']) {
      await page.locator('#site-theme').selectOption(theme);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
    await page.keyboard.press('Escape');
  }
  for (const file of ['index.html', 'assets/editorial/app.js', 'assets/editorial/editorial.css', 'assets/editorial/motion.js', 'assets/editorial/motion.css']) {
    expect(fs.readFileSync(path.resolve(file)).equals(fs.readFileSync(path.resolve('launcher/publish', file))), file).toBe(true);
  }
  await page.goto('/launcher/publish/');
  await expect(page.locator('#profile .section-heading')).toHaveAttribute('data-motion-reveal', 'pending');
  await expect(page.locator('#work-list button')).toHaveCount(10);
});

test('动效脚本缺失时静态章节仍可读', async ({ page, baseURL }) => {
  await openSite(page, baseURL);
  await page.route('**/assets/editorial/motion.js', route => route.abort());
  await page.reload();
  await expect(page.locator('[data-motion-reveal]')).toHaveCount(0);
  for (const id of ['work', 'profile', 'music', 'contact']) {
    await expect(page.locator('#' + id)).toHaveCSS('opacity', '1');
  }
});
