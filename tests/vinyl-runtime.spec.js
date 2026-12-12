const { test, expect } = require('@playwright/test');

test.use({ viewport: { width: 1440, height: 900 } });
test.beforeEach(async ({ page }) => {
  // The dedicated homepage suite verifies Live2D. Isolate runtime tests from its GPU workload.
  await page.addInitScript(() => localStorage.setItem('live2dEnabled', 'false'));
});

async function openSite(page, url = '/') {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#hero-play')).toBeEnabled();
  await expect(page.locator('#work-grid .project-card')).toHaveCount(10);
}

async function expectPaintedFeedback(feedback) {
  await expect(feedback).toBeVisible();
  await expect(feedback).toHaveAttribute('role', 'status');
  await expect(feedback).toHaveAttribute('aria-live', 'polite');
  expect(await feedback.evaluate(node => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const box = range.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return box.width > 0 && box.height > 0 && (hit === node || node.contains(hit));
  })).toBe(true);
}

test('missing site data shows an initial viewport alert and disables unavailable playback', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/assets/editorial/site-data.js', route => route.fulfill({ status: 404, contentType: 'text/javascript', body: '' }));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const alert = page.locator('#data-error');
  await expect(alert).toHaveAttribute('role', 'alert');
  await expect(alert).toContainText('刷新');
  await expect(alert).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 960, height: 800 });
  await expect(alert).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#hero-track-title')).toHaveText('音乐库载入失败');
  await expect(page.locator('#track-title')).toHaveText('音乐库载入失败');
  for (const id of ['hero-prev', 'hero-play', 'hero-next', 'track-prev', 'track-play', 'track-next']) {
    await expect(page.locator('#' + id)).toBeDisabled();
  }
  await expect(page.locator('#hero-cover-img')).toBeHidden();
  await expect(page.locator('#music-artwork-image')).toBeHidden();
  await expect(page.locator('#preferences-open svg.lucide')).toBeVisible();
  await page.locator('#ambient-swatch-btn').click();
  await expect(page.locator('#feedback')).toContainText('氛围模式');
  expect(errors).toEqual([]);
});

test('empty music data has an honest empty state while projects, profile and command search remain usable', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/assets/editorial/site-data.js', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()) + '\nwindow.sakuraEditorialData = {...window.sakuraEditorialData, tracks:[], musicGroups:[], musicSeries:[]};' });
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#data-error')).toBeHidden();
  await expect(page.locator('#hero-track-title')).toHaveText('音乐库暂无曲目');
  await expect(page.locator('#track-title')).toHaveText('音乐库暂无曲目');
  await expect(page.locator('#hero-series-pill')).toHaveText('暂无音轨');
  await expect(page.locator('#music-collection-count')).toHaveText('0 部');
  for (const id of ['hero-prev', 'hero-play', 'hero-next', 'track-prev', 'track-play', 'track-next']) {
    await expect(page.locator('#' + id)).toBeDisabled();
  }
  await expect(page.locator('#hero-cover-img')).toBeHidden();
  await expect(page.locator('#music-artwork-image')).toBeHidden();
  await expect(page.locator('#work-grid .project-card')).toHaveCount(10);
  await expect(page.locator('#awards-list [data-award-cat]')).toHaveCount(7);
  await page.keyboard.press('Control+k');
  await page.locator('#command-input').fill('MacroFlow');
  await page.keyboard.press('Enter');
  await expect(page.locator('#project-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press('Space');
  await expect(page.locator('#audio')).toHaveJSProperty('paused', true);
  expect(errors).toEqual([]);
});

test('runtime uses small native modules and loads PhotoSwipe only on keyboard image inspection', async ({ page }) => {
  const errors = [];
  const modules = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (request.resourceType() === 'script') modules.push(request.url());
  });
  await openSite(page);
  expect(modules.some(url => url.includes('/vinyl/studio.js'))).toBe(true);
  expect(modules.some(url => url.includes('/vinyl/spectrum.js'))).toBe(true);
  expect(modules.some(url => url.includes('photoswipe.esm'))).toBe(false);

  const preview = page.locator('#work-grid button.project-thumb').first();
  await preview.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.pswp')).toBeVisible();
  expect(modules.filter(url => url.includes('photoswipe.esm'))).toHaveLength(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('.pswp')).toHaveCount(0);
  await expect(preview).toBeFocused();
  expect(errors).toEqual([]);
});

test('nested image inspection restores the detail dialog and original focused control', async ({ page }) => {
  await openSite(page);
  await page.locator('#work-grid .project-detail-btn').first().click();
  await expect(page.locator('#project-dialog')).toBeVisible();
  const stage = page.locator('#project-dialog-stage');
  await stage.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.pswp')).toBeVisible();
  await page.keyboard.press('Control+k');
  await expect(page.locator('#command-dialog')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.locator('.pswp')).toHaveCount(0);
  await expect(page.locator('#project-dialog')).toBeVisible();
  await expect(stage).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#project-dialog')).toBeHidden();
});

test('lightbox dependency errors stay local and preserve the detail dialog', async ({ page }) => {
  await page.route('**/photoswipe.esm.min.js', route => route.abort());
  await openSite(page);
  await page.locator('#work-grid .project-detail-btn').first().click();
  await page.locator('#project-dialog-zoom').click();
  const feedback = page.locator('#project-dialog [data-scoped-feedback]');
  await expect(feedback).toContainText('高清图片暂时无法打开');
  await expectPaintedFeedback(feedback);
  await expect(page.locator('#project-dialog')).toBeVisible();
  await expect(page.locator('.pswp')).toHaveCount(0);
  await expect(page.locator('#project-dialog-zoom')).not.toHaveAttribute('aria-busy', 'true');
  await page.keyboard.press('Escape');
  await expect(feedback).toHaveCount(0);
  await expect(page.locator('#feedback')).toBeHidden();
  await page.locator('#ambient-swatch-btn').click();
  await expect(page.locator('#feedback')).toContainText('氛围模式');
  await expectPaintedFeedback(page.locator('#feedback'));
  expect(await page.locator('#feedback').evaluate(node => node.parentElement === document.body)).toBe(true);
  await page.locator('#hero-play').click();
  await expect(page.locator('#hero-vinyl-card')).toHaveAttribute('data-playing', 'true');
});

test('lightbox errors are painted and announced inside native fullscreen without moving the page toast', async ({ page }) => {
  await page.route('**/photoswipe.esm.min.js', route => route.abort());
  await openSite(page);
  await page.locator('#studio-immersive-btn').click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.id)).toBe('studio-shell');
  await page.locator('#music-artwork-zoom').click();
  const feedback = page.locator('#studio-shell [data-scoped-feedback]');
  await expect(feedback).toContainText('高清图片暂时无法打开');
  await expectPaintedFeedback(feedback);
  expect(await page.locator('#feedback').evaluate(node => node.parentElement === document.body)).toBe(true);
  await page.locator('#studio-immersive-exit').click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement)).toBe(null);
  await expect(feedback).toHaveCount(0);
});

test('successful lightbox in native fullscreen stays in its top layer and restores the zoom control', async ({ page }) => {
  await openSite(page);
  await page.locator('#studio-immersive-btn').click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.id)).toBe('studio-shell');
  await page.locator('#music-artwork-zoom').click();
  await expect(page.locator('#studio-shell > .pswp')).toBeVisible();
  const close = page.locator('.pswp__button--close');
  expect(await close.evaluate(button => {
    const box = button.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return hit === button || button.contains(hit);
  })).toBe(true);
  await close.click();
  await expect(page.locator('.pswp')).toHaveCount(0);
  await expect(page.locator('#music-artwork-zoom')).toBeFocused();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.id)).toBe('studio-shell');
  await page.locator('#studio-immersive-exit').click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement)).toBe(null);
});

for (const reducedMotion of ['no-preference', 'reduce']) {
  test(`single close click works on a normal page with ${reducedMotion} motion`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await openSite(page);
    const preview = page.locator('#work-grid button.project-thumb').first();
    await preview.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('body > .pswp')).toBeVisible();
    await page.locator('.pswp__button--close').click();
    await expect(page.locator('.pswp')).toHaveCount(0);
    await expect(preview).toBeFocused();
  });
}

test('closing a loading project cancels the old lightbox before another project opens', async ({ page }) => {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route('**/photoswipe.esm.min.js', async route => {
    await gate;
    await route.continue();
  });
  await openSite(page);
  await page.locator('#work-grid .project-detail-btn').first().click();
  await page.locator('#project-dialog-zoom').click();
  await expect(page.locator('#project-dialog-zoom')).toHaveAttribute('aria-busy', 'true');
  await page.locator('#project-dialog [data-close]').click();
  await expect(page.locator('#project-dialog')).toBeHidden();
  await expect(page.locator('#project-dialog-zoom')).not.toHaveAttribute('aria-busy', 'true');
  await page.locator('#work-grid .project-detail-btn').nth(1).click();
  const title = await page.locator('#project-dialog-title').textContent();
  const close = page.locator('#project-dialog [data-close]');
  await expect(close).toBeFocused();
  const response = page.waitForResponse('**/photoswipe.esm.min.js');
  release();
  await response;
  await page.waitForTimeout(300);
  await expect(page.locator('.pswp')).toHaveCount(0);
  await expect(page.locator('#project-dialog-title')).toHaveText(title);
  await expect(close).toBeFocused();
});

test('Escape cancels a pending image inspection without opening a delayed overlay', async ({ page }) => {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route('**/photoswipe.esm.min.js', async route => {
    await gate;
    await route.continue();
  });
  await openSite(page);
  const preview = page.locator('#work-grid button.project-thumb').first();
  await preview.focus();
  await page.keyboard.press('Enter');
  await expect(preview).toHaveAttribute('aria-busy', 'true');
  await page.keyboard.press('Escape');
  await expect(preview).not.toHaveAttribute('aria-busy', 'true');
  const response = page.waitForResponse('**/photoswipe.esm.min.js');
  release();
  await response;
  // Let the canceled import settle; it must never re-open the overlay.
  await page.waitForTimeout(300);
  await expect(page.locator('.pswp')).toHaveCount(0);
  await expect(preview).toBeFocused();
});

test('command search keeps active descendant, empty state and IME input truthful', async ({ page }) => {
  await openSite(page);
  await page.locator('#command-open').click();
  const input = page.locator('#command-input');
  await expect(input).toHaveAttribute('role', 'combobox');
  await expect(input).toHaveAttribute('aria-expanded', 'true');
  const first = await input.getAttribute('aria-activedescendant');
  await expect(page.locator('#' + first)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowDown');
  const second = await input.getAttribute('aria-activedescendant');
  expect(second).not.toBe(first);
  await expect(page.locator('#' + second)).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#' + first)).toHaveAttribute('aria-selected', 'false');

  await input.fill('Skyreach');
  await input.dispatchEvent('keydown', { key: 'Enter', code: 'Enter', isComposing: true });
  await expect(page.locator('#command-dialog')).toBeVisible();
  await input.fill('zzzz_no_such_work_98765');
  await expect(page.locator('#command-list [role="option"]:not([aria-disabled="true"])')).toHaveCount(0);
  await expect(page.locator('#command-list [role="option"][aria-disabled="true"]')).toContainText('没有找到');
  await expect(input).not.toHaveAttribute('aria-activedescendant');
  await expect(page.locator('#command-status')).toContainText('没有找到');
  await page.keyboard.press('Enter');
  await expect(page.locator('#command-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(input).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#command-open')).toBeFocused();
});

test('music empty search can recover and command track navigation clears the old filter', async ({ page }) => {
  await openSite(page);
  const source = await page.locator('#audio').getAttribute('src');
  const search = page.locator('#music-search');
  await search.fill('zzzz_no_such_anime_98765');
  await expect(page.locator('#music-series .music-series-button')).toHaveCount(0);
  await expect(page.locator('#music-search-status')).toContainText('没有匹配');
  await page.locator('#music-search-clear').click();
  await expect(search).toBeFocused();
  await expect(page.locator('#music-series .music-series-button')).toHaveCount(12);
  await expect(page.locator('#audio')).toHaveAttribute('src', source);

  await search.fill('zzzz_no_such_anime_98765');
  await page.keyboard.press('Control+k');
  await page.locator('#command-input').fill('Skyreach');
  await page.keyboard.press('Enter');
  await expect(page.locator('#track-title')).toHaveText('Skyreach');
  await expect(search).toHaveValue('');
  await expect(page.locator('#music-series .music-series-button')).toHaveCount(12);
  await page.locator('#music-playlist-toggle').click();
  await expect(page.locator('#music-playlist .music-track-play', { hasText: 'Skyreach' })).toBeVisible();
});

test('hero and studio reuse one audio source; role browsing never restarts playback', async ({ page }) => {
  await page.addInitScript(() => {
    window.sourceCreations = 0;
    const original = AudioContext.prototype.createMediaElementSource;
    AudioContext.prototype.createMediaElementSource = function (...args) {
      window.sourceCreations++;
      return original.apply(this, args);
    };
  });
  await openSite(page);
  await page.locator('.music-series-button', { hasText: '斩·赤红之瞳！' }).click();
  await expect.poll(() => page.locator('#audio').evaluate(audio => audio.readyState), { timeout: 15000 }).toBeGreaterThanOrEqual(2);
  await page.locator('#hero-play').click();
  await expect(page.locator('#hero-vinyl-card')).toHaveAttribute('data-playing', 'true');
  await expect.poll(() => page.locator('#audio').evaluate(audio => audio.currentTime), { timeout: 10000 }).toBeGreaterThan(0.3);
  const before = await page.locator('#audio').evaluate(audio => ({ src: audio.src, time: audio.currentTime }));
  await page.locator('#music-groups .music-group-card', { hasText: '艾斯德斯' }).click();
  const after = await page.locator('#audio').evaluate(audio => ({ src: audio.src, time: audio.currentTime, paused: audio.paused }));
  expect(after.src).toBe(before.src);
  expect(after.time).toBeGreaterThanOrEqual(before.time);
  expect(after.paused).toBe(false);
  await page.locator('#track-play').click();
  await expect(page.locator('#hero-vinyl-card')).toHaveAttribute('data-playing', 'false');
  expect(await page.evaluate(() => window.sourceCreations)).toBe(1);
  await expect(page.locator('audio')).toHaveCount(1);
});

test('relative module and image imports work under a static hosting subdirectory', async ({ page, baseURL }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const prefix = '/website_Sakura_Love/';
  await page.route('**' + prefix + '**', async route => {
    const url = new URL(route.request().url());
    const target = new URL(url.pathname.slice(prefix.length) + url.search, baseURL + '/');
    const response = await route.fetch({ url: target.href });
    await route.fulfill({ response });
  });
  await openSite(page, prefix);
  await page.locator('#work-grid button.project-thumb').first().click();
  await expect(page.locator('.pswp')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#music-artwork-image')).toHaveJSProperty('complete', true);
  expect(await page.locator('#music-artwork-image').evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('generated launcher static mirror serves the same modular runtime', async ({ page }) => {
  await openSite(page, '/launcher/publish/');
  await page.keyboard.press('Control+k');
  await page.locator('#command-input').fill('Skyreach');
  await expect(page.locator('#command-list .command-item').first()).toContainText('Skyreach');
  await page.keyboard.press('Escape');
  await page.locator('#work-grid button.project-thumb').first().click();
  await expect(page.locator('.pswp')).toBeVisible();
});
