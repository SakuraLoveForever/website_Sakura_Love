const { test, expect } = require('@playwright/test');

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
test.beforeEach(async ({ page }) => {
  // Live2D has dedicated acceptance coverage. Keep these UX checks independent of its GPU workload.
  await page.addInitScript(() => localStorage.setItem('live2dEnabled', 'false'));
});

async function openSite(page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#work-grid .project-card')).toHaveCount(10);
  await expect(page.locator('#hero-track-title')).not.toHaveText('正在读取曲目');
}

test('skip link puts keyboard focus in main and continues to the first main action', async ({ page }) => {
  await openSite(page);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: '跳到主内容' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: '浏览作品画廊' })).toBeFocused();
});

test('four desktop sizes retain the current layout and expose initial studio transport controls', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await openSite(page);
  for (const [width, height] of [[960, 800], [1280, 800], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    const hero = await page.evaluate(() => {
      const sleeve = document.getElementById('hero-sleeve').getBoundingClientRect();
      const disc = document.querySelector('.vinyl-disc-stage').getBoundingClientRect();
      return {
        width: document.documentElement.scrollWidth,
        available: document.documentElement.clientWidth,
        sleeveRight: sleeve.right,
        discLeft: disc.left,
        title: document.getElementById('hero-title').textContent,
        titleBreaks: document.querySelectorAll('#hero-title br').length,
      };
    });
    expect(hero.width, `horizontal overflow at ${width}`).toBeLessThanOrEqual(hero.available);
    expect(hero.sleeveRight, `sleeve overlaps disc at ${width}`).toBeLessThanOrEqual(hero.discLeft);
    expect(hero.title).toBe('Sakura Love.');
    expect(hero.titleBreaks).toBe(0);
    await page.evaluate(() => document.getElementById('music').scrollIntoView({ block: 'start', behavior: 'instant' }));
    const transport = await page.locator('#player-dock').boundingBox();
    expect(transport).not.toBeNull();
    expect(transport.y).toBeGreaterThanOrEqual(0);
    expect(transport.y + transport.height, `initial transport clipped at ${width}`).toBeLessThanOrEqual(height);
    for (const selector of ['#track-play', '#track-progress', '#music-playlist-toggle']) {
      const available = await page.locator(selector).evaluate(element => {
        const rect = element.getBoundingClientRect();
        return element.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
      });
      expect(available, `${selector} cannot be reached at ${width}`).toBe(true);
    }
    expect(await page.locator('#music-artwork-image').evaluate(image => getComputedStyle(image).objectFit)).toBe('contain');
  }
  expect(errors).toEqual([]);
});

test('cover sampling produces valid visible backgrounds in all palettes and real audio links both transports', async ({ page }) => {
  await openSite(page);
  const readPalette = () => page.evaluate(() => ({
    mode: document.documentElement.dataset.paletteMode,
    accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
    background: getComputedStyle(document.querySelector('.ambient-backdrop')).backgroundImage,
    card: getComputedStyle(document.getElementById('hero-vinyl-card')).backgroundImage,
    isolation: getComputedStyle(document.body).isolation,
  }));
  for (const mode of ['sakura', 'glacier', 'amber', 'auto']) {
    await page.locator('#preferences-open').click();
    await page.locator(`[data-palette-choice="${mode}"]`).click();
    await expect(page.locator(`[data-palette-choice="${mode}"]`)).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    const palette = await readPalette();
    expect(palette.mode).toBe(mode);
    expect(palette.background).toContain('radial-gradient');
    expect(palette.card).toContain('radial-gradient');
    expect(palette.isolation).toBe('isolate');
  }
  await expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--accent'))).not.toBe('');
  const before = (await readPalette()).accent;
  await page.locator('.music-series-button', { hasText: '斩·赤红之瞳！' }).click();
  await expect.poll(async () => (await readPalette()).accent).not.toBe(before);
  await page.locator('#hero-play').click();
  await expect(page.locator('#hero-vinyl-card')).toHaveAttribute('data-playing', 'true');
  await expect(page.locator('#player-dock')).toHaveAttribute('data-playing', 'true');
  await expect.poll(() => page.locator('#audio').evaluate(audio => audio.currentTime)).toBeGreaterThan(0);
  await expect(page.locator('#track-progress')).toBeEnabled();
  await expect(page.locator('audio')).toHaveCount(1);
  await page.locator('#track-play').click();
  await expect(page.locator('#hero-vinyl-card')).toHaveAttribute('data-playing', 'false');
  await expect(page.locator('#player-dock')).toHaveAttribute('data-playing', 'false');
});

test('semantic labels, actual counts, search statuses and visible keyboard preview focus stay coherent', async ({ page }) => {
  await openSite(page);
  await expect(page.locator('#hero-track-title')).toHaveJSProperty('tagName', 'H2');
  await expect(page.getByRole('group', { name: '即时黑胶唱片台' })).toBeVisible();
  await expect(page.getByRole('group', { name: '站点内容概览' })).toHaveCount(1);
  await expect(page.getByRole('group', { name: '作品展示网格' })).toHaveCount(1);
  await expect(page.locator('#music-search')).toHaveAccessibleName('搜索番剧、角色或歌曲');
  const actual = await page.evaluate(() => ({
    projects: window.sakuraEditorialData.projects.length,
    awards: document.querySelectorAll('#awards-list [data-award-cat]').length,
    series: window.sakuraEditorialData.musicSeries.length,
    tracks: window.sakuraEditorialData.tracks.filter(track => track.url).length,
  }));
  for (const [key, count] of Object.entries(actual)) {
    await expect(page.locator(`[data-site-count="${key}"]`)).toHaveText(String(count).padStart(2, '0'));
  }
  await page.keyboard.press('Tab');
  const preview = page.locator('#work-grid button.project-thumb').first();
  await preview.focus();
  const focus = await preview.evaluate(element => {
    const style = getComputedStyle(element);
    return { visible: element.matches(':focus-visible'), width: style.outlineWidth, offset: style.outlineOffset, style: style.outlineStyle, padding: style.padding };
  });
  expect(focus.visible).toBe(true);
  expect(focus.width).toBe('2px');
  expect(focus.offset).toBe('-4px');
  expect(focus.style).toBe('solid');
  expect(focus.padding).toBe('0px');
  await page.keyboard.press('Control+k');
  await expect(page.locator('#command-input')).toHaveAttribute('role', 'combobox');
  await expect(page.locator('#command-list')).toHaveAttribute('role', 'listbox');
  await expect(page.locator('#command-status')).toHaveAttribute('role', 'status');
  await page.locator('#command-input').fill('qqqzzxunmatched999');
  await expect(page.locator('#command-status')).toContainText('没有');
  await expect(page.locator('#command-list [role="option"]:not([aria-disabled="true"])')).toHaveCount(0);
  await expect(page.locator('#command-list [role="option"]')).toHaveCount(1);
  await expect(page.locator('#command-list [role="option"]')).toHaveAttribute('aria-disabled', 'true');
  await expect.poll(() => page.locator('#command-input').getAttribute('aria-activedescendant')).toBeNull();
  const beforeEmptyEnter = {
    url: page.url(),
    title: await page.locator('#track-title').textContent(),
    paused: await page.locator('#audio').evaluate(audio => audio.paused),
  };
  await page.keyboard.press('Enter');
  await expect(page.locator('#command-dialog')).toBeVisible();
  expect(page.url()).toBe(beforeEmptyEnter.url);
  await expect(page.locator('#track-title')).toHaveText(beforeEmptyEnter.title);
  expect(await page.locator('#audio').evaluate(audio => audio.paused)).toBe(beforeEmptyEnter.paused);
  await page.keyboard.press('Escape');
  await page.locator('#music-search').fill('qqqzzxunmatched999');
  await expect(page.locator('#music-search-status')).toContainText('没有匹配');
  await page.locator('#music-search-clear').click();
  await expect(page.locator('#music-series .music-series-button')).toHaveCount(actual.series);
});

test('manual and system reduced-motion stop decorative rotation while preserving playback controls', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openSite(page);
  await expect(page.locator('.vinyl-disc')).toHaveCSS('animation-name', 'vinyl-spin');
  await page.locator('#preferences-open').click();
  await page.locator('#reduce-motion').check();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await expect(page.locator('.vinyl-disc')).toHaveCSS('animation-name', 'none');
  await page.keyboard.press('Escape');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('#work-grid .project-card')).toHaveCount(10);
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await page.locator('#preferences-open').click();
  await page.locator('#reduce-motion').uncheck();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'system');
  await page.keyboard.press('Escape');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.vinyl-disc')).toHaveCSS('animation-name', 'none');
  await page.locator('#preferences-open').click();
  await expect(page.locator('#reduce-motion')).toBeChecked();
  await expect(page.locator('#reduce-motion')).toBeDisabled();
  await page.keyboard.press('Escape');
  await page.locator('#hero-play').click();
  await expect(page.locator('#hero-vinyl-card')).toHaveAttribute('data-playing', 'true');
  await expect(page.locator('.vinyl-disc')).toHaveCSS('animation-name', 'none');
  await page.locator('#track-play').click();
});
