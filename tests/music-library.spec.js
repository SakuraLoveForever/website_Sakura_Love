const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
const artifacts = path.join(__dirname, '../artifacts/music-library-20261205');

async function openPlaylist(page) {
  if (!await page.locator('#music-songs-panel').isVisible()) {
    await page.getByRole('button', { name: '歌单', exact: true }).click();
    await expect(page.locator('#music-songs-panel')).toBeVisible();
  }
}

async function openLibrary(page, baseURL, savedRole) {
  await page.addInitScript(role => {
    localStorage.setItem('live2dEnabled', 'false');
    if (role) localStorage.setItem('sakura-editorial-music-role', role);
  }, savedRole);
  const origin = new URL(baseURL).origin;
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 404, body: 'Not found' });
    return route.continue();
  });
  await page.goto('/');
  await expect(page.locator('#music-collection-count')).not.toBeEmpty();
  await page.locator('#music').scrollIntoViewIfNeeded();
}

async function selectRezero(page, role = 'rem') {
  await page.locator('[data-series="rezero"]').click();
  await page.locator(`.music-group-card[data-group="${role}"]`).click();
}

test('左侧只选番剧，右侧对应角色且目录操作不自动播放', async ({ page, baseURL }) => {
  await openLibrary(page, baseURL);
  const series = page.locator('[data-series="rezero"]');
  await expect(page.locator('#music-series .music-group-card')).toHaveCount(0);
  await series.click();
  await expect(series).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.music-group-card[data-group="rem"]')).toBeVisible();
  expect(await page.locator('#audio').evaluate(audio => audio.paused)).toBe(true);
  await selectRezero(page);
  await expect(page.locator('#music-playlist .music-track')).toHaveCount(4);
  await expect(page.locator('#track-choice')).toHaveCount(0);
  await expect(page.locator('#music-playlist')).toContainText('Wishing');
  await expect(page.locator('#music-playlist')).toContainText('Memento');
  await expect(page.locator('#music-playlist')).toContainText('Stay Alive');
  await expect(page.locator('#music-playlist')).toContainText('STYX HELIX');
  await openPlaylist(page);
  await expect(page.getByRole('button', { name: /Memento/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Memento/ })).toContainText('待入库');
  await expect(page.getByRole('link', { name: 'Memento 官方发行页' })).toHaveAttribute('href', 'https://nonoc.bitfan.id/contents/187872');
});

test('共用歌单切换角色和画册保持真实播放进度，暂停状态也保持', async ({ page, baseURL }) => {
  await openLibrary(page, baseURL, 'rem');
  await expect(page.locator('[data-series="rezero"]')).toHaveAttribute('aria-pressed', 'true');
  await openPlaylist(page);
  await page.getByRole('button', { name: /Wishing/, exact: false }).click();
  const audio = page.locator('#audio');
  await expect.poll(() => audio.evaluate(audio => audio.currentTime)).toBeGreaterThan(.3);
  await audio.evaluate(audio => { audio.currentTime = 12; });
  const source = await audio.evaluate(audio => audio.currentSrc);
  await page.locator('.music-group-card[data-group="emilia"]').click();
  await expect(page.locator('#music-artwork-label')).toContainText('爱蜜莉雅');
  await expect(page.locator('#music-artwork-position')).toHaveText('1 / 2');
  expect(await audio.evaluate(audio => audio.currentSrc)).toBe(source);
  expect(await audio.evaluate(audio => audio.paused)).toBe(false);
  expect(await audio.evaluate(audio => audio.currentTime)).toBeGreaterThanOrEqual(12);
  await page.locator('#music-artwork-next').click();
  await expect(page.locator('#music-artwork-position')).toHaveText('2 / 2');
  await page.locator('#track-play').click();
  const pausedTime = await audio.evaluate(audio => audio.currentTime);
  await page.locator('.music-group-card[data-group="rem"]').click();
  await expect(page.locator('#music-artwork-position')).toHaveText('1 / 5');
  expect(await audio.evaluate(audio => audio.paused)).toBe(true);
  expect(await audio.evaluate(audio => audio.currentTime)).toBeCloseTo(pausedTime, 1);
  await expect(page.locator('#track-title')).toHaveText('Wishing');
  await expect(page.locator('#transport-image')).toHaveAttribute('src', /rezero\/rem\//);
});

test('赤瞳番剧共享四首原曲，角色切换和续播不串其它番剧', async ({ page, baseURL }) => {
  await openLibrary(page, baseURL);
  await page.locator('[data-series="akame"]').click();
  await expect(page.locator('#music-playlist .music-track')).toHaveCount(4);
  await expect(page.locator('#music-groups .music-group-card')).toHaveCount(3);
  await expect(page.locator('#music-artwork-prev')).toBeDisabled();
  await expect(page.locator('#music-artwork-next')).toBeDisabled();
  await openPlaylist(page);
  await page.locator('#music-playlist button').first().click();
  const audio = page.locator('#audio');
  await expect.poll(() => audio.evaluate(audio => audio.currentTime)).toBeGreaterThan(.2);
  await audio.evaluate(audio => { audio.currentTime = 8; });
  const source = await audio.evaluate(audio => audio.currentSrc);
  for (const role of ['esdeath', 'mine', 'akame']) {
    await page.locator(`.music-group-card[data-group="${role}"]`).click();
    expect(await audio.evaluate(audio => audio.currentSrc)).toBe(source);
    expect(await audio.evaluate(audio => audio.currentTime)).toBeGreaterThanOrEqual(8);
    expect(await audio.evaluate(audio => audio.paused)).toBe(false);
  }
  await openPlaylist(page);
  await page.locator('#music-playlist button').last().click();
  await page.locator('#track-next').click();
  await expect(page.locator('#track-title')).toHaveText('Skyreach');
  await page.locator('#track-mode').selectOption('random');
  for (let i = 0; i < 4; i++) {
    await audio.evaluate(audio => audio.dispatchEvent(new Event('ended')));
    expect(await audio.evaluate(audio => audio.sakuraTrack.group)).toBe('akame');
  }
  await page.locator('[data-series="rezero"]').click();
  await expect(page.locator('#track-title')).toHaveText('Wishing');
  await expect.poll(() => audio.evaluate(audio => !audio.paused)).toBe(true);
  await page.locator('#track-play').click();
  await page.locator('[data-series="akame"]').click();
  await expect(page.locator('#track-title')).toHaveText('Skyreach');
  expect(await audio.evaluate(audio => audio.paused)).toBe(true);
});

test('搜索番剧角色歌曲，空搜索结果不切歌', async ({ page, baseURL }) => {
  await openLibrary(page, baseURL);
  const search = page.getByRole('searchbox', { name: '搜索番剧、角色或歌曲' });
  for (const term of ['Re:', '雷姆', 'Wishing']) {
    await search.fill(term);
    await expect(page.locator('[data-series="rezero"]')).toBeVisible();
    await expect(page.locator('#music-series [data-series]')).toHaveCount(1);
  }
  await search.fill('not-a-real-song-12345');
  await expect(page.locator('#music-search-status')).toHaveText('没有匹配的番剧、角色或歌曲');
  expect(await page.locator('#audio').evaluate(audio => audio.paused)).toBe(true);
  await search.fill('');
  await expect(page.locator('#music-series [data-series]')).toHaveCount(12);
});

test('歌词与频谱常驻可读，循环和随机限于当前歌单', async ({ page, baseURL }) => {
  await openLibrary(page, baseURL, 'rem');
  await expect(page.locator('.music-tabs')).toHaveCount(0);
  for (const id of ['music-lyrics-panel', 'music-spectrum-panel']) {
    await expect(page.locator('#' + id)).toBeVisible();
  }
  await expect(page.locator('#lyrics-status')).not.toBeEmpty();
  await page.locator('#track-mode').selectOption('repeat');
  await expect(page.locator('#audio')).toHaveJSProperty('loop', true);
  await openPlaylist(page);
  await page.getByRole('button', { name: /Wishing/ }).click();
  await expect.poll(() => page.locator('#audio').evaluate(audio => audio.currentTime)).toBeGreaterThan(.2);
  await page.locator('#audio').evaluate(audio => { audio.currentTime = audio.duration - .15; });
  await expect.poll(() => page.locator('#audio').evaluate(audio => audio.currentTime)).toBeLessThan(2);
  await expect(page.locator('#track-title')).toHaveText('Wishing');
  expect(await page.locator('#audio').evaluate(audio => audio.paused)).toBe(false);
  await page.locator('#track-mode').selectOption('random');
  await expect(page.locator('#audio')).toHaveJSProperty('loop', false);
  await page.locator('#audio').evaluate(audio => audio.dispatchEvent(new Event('ended')));
  await expect.poll(() => page.locator('#audio').evaluate(audio => audio.sakuraTrack?.group)).toBe('rezero');
  await expect(page.locator('#track-title')).not.toHaveText('Memento');
  await page.locator('#track-mode').selectOption('repeat');
  await page.reload();
  await expect(page.locator('#track-mode')).toHaveValue('repeat');
});

test('常驻歌词保留真实解析、时间同步和点击跳转，失败状态可读', async ({ page, baseURL }) => {
  await openLibrary(page, baseURL);
  await page.route('**/assets/lyrics/index.json', route => route.fulfill({ json: { entries: [] } }));
  // The API fixture represents a version aligned to this local file, not the shorter live-provider recording.
  await page.route('**/assets/editorial/site-data.js', route => route.fulfill({
    contentType: 'application/javascript',
    body: fs.readFileSync(path.join(__dirname, '../assets/editorial/site-data.js'), 'utf8') + '\nwindow.sakuraEditorialData.tracks[0].onlineDuration = 261.215;',
  }));
  await page.reload();
  await expect(page.locator('#lyrics-status')).toHaveText('暂时无法获取同步歌词');
  await page.route('**/api/music/track?*', route => route.fulfill({
    json: {
      lyric: '[00:01.00]第一句\n[00:04.00]第二句\n[00:07.00]第三句\n[00:10.00]第四句\n[00:13.00]第五句\n[00:16.00]第六句',
      translation: '[00:01.00]First line\n[00:04.00]Second line',
    },
  }));
  await page.reload();
  await expect(page.locator('#music-lyrics button')).toHaveCount(6);
  const audio = page.locator('#audio');
  await expect.poll(() => audio.evaluate(audio => audio.readyState)).toBeGreaterThanOrEqual(1);
  await audio.evaluate(audio => { audio.currentTime = 5; });
  await expect(page.locator('#music-lyrics [aria-current="true"]')).toHaveText('第二句Second line');
  // Make the real click target visible before measuring whether the lyric handler scrolls the page.
  await page.locator('#music-lyrics button').first().scrollIntoViewIfNeeded();
  const scroll = await page.evaluate(() => window.scrollY);
  await page.locator('#music-lyrics button').first().click();
  expect(await audio.evaluate(audio => audio.currentTime)).toBeCloseTo(1, 1);
  expect(Math.abs(await page.evaluate(() => window.scrollY) - scroll)).toBeLessThan(3);
});

test('快速切歌保持最终曲目一致，真实错误可见且音量仍限制35%', async ({ page, baseURL }) => {
  await openLibrary(page, baseURL, 'rem');
  await openPlaylist(page);
  await page.getByRole('button', { name: /Wishing/ }).click();
  await openPlaylist(page);
  await page.getByRole('button', { name: /Stay Alive/ }).click();
  await openPlaylist(page);
  await page.getByRole('button', { name: /STYX HELIX/ }).click();
  await expect(page.locator('#track-title')).toHaveText('STYX HELIX');
  await expect(page.getByRole('button', { name: /STYX HELIX/ })).toBeFocused();
  await expect.poll(() => page.locator('#audio').evaluate(audio => audio.currentTime)).toBeGreaterThan(.2);
  await page.getByRole('slider', { name: '音量' }).fill('35');
  expect(await page.locator('#audio').evaluate(audio => audio.volume)).toBe(.35);
  await page.route('**/assets/music/**', route => route.fulfill({ status: 404, body: 'Not found' }));
  await openPlaylist(page);
  await page.getByRole('button', { name: /Wishing/ }).click();
  await expect(page.locator('#audio-status')).toContainText(/无法/);
});

for (const [width, height] of [[1280, 800], [1440, 900], [1920, 1080]]) {
  test(`三主题音乐工作区 ${width}×${height} 无溢出，保留原图比例`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height });
    await openLibrary(page, baseURL, 'rem');
    fs.mkdirSync(artifacts, { recursive: true });
    for (const theme of ['editorial', 'apple', 'rem']) {
      await page.evaluate(theme => {
        const select = document.getElementById('site-theme');
        select.value = theme;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }, theme);
      await expect(page.locator('html')).toHaveAttribute('data-site-theme', theme);
      const image = page.locator('#music-artwork-image');
      await expect.poll(() => image.evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
      await expect(image).toHaveCSS('object-fit', 'contain');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(await page.locator('.music-library').evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await page.screenshot({ path: path.join(artifacts, `${theme}-${width}x${height}.png`), fullPage: true });
    }
  });
}
