const { test, expect } = require('@playwright/test');

const releasesUrl = 'https://github.com/SakuraLoveForever/MacroFlowStudio-Releases';
const pagesPrefix = '/website_Sakura_Love/';

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

async function serveWithoutOnlineMusic(page, baseURL, prefix = '/') {
  const origin = new URL(baseURL).origin;
  const escapedPaths = [];
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();

    const insideSite = url.pathname.startsWith(prefix);
    const pathname = insideSite ? '/' + url.pathname.slice(prefix.length) : url.pathname;
    if (pathname.startsWith('/api/')) return route.fulfill({ status: 404, body: 'Not found' });
    if (!insideSite) {
      if (url.pathname !== '/favicon.ico') escapedPaths.push(url.pathname);
      return route.fulfill({ status: 404, body: 'Not found' });
    }
    if (prefix === '/') return route.continue();

    // Map the browser's GitHub Pages URL to the local server's actual static file.
    url.pathname = pathname;
    return route.continue({ url: url.href });
  });
  return escapedPaths;
}

async function expectLoadedImage(image) {
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
}

test('正式主页显示已审核的作品、经历和音乐目录', async ({ page, baseURL }) => {
  await serveWithoutOnlineMusic(page, baseURL);
  await page.goto('/');

  await expect(page.locator('html')).toHaveAttribute('data-accent', 'violet');
  for (const section of ['work', 'profile', 'music']) {
    await expect(page.locator('#object-stage [data-stage-target="' + section + '"]'))
      .toHaveAttribute('href', '#' + section);
    await expect(page.locator('section#' + section)).toBeVisible();
  }
  await page.locator('#object-modes [data-stage-mode="structure"]').click();
  await expect(page.locator('#object-modes [data-stage-mode="structure"]')).toHaveAttribute('aria-pressed', 'true');

  await expect(page.locator('#work-list button')).toHaveCount(10);
  await expect(page.locator('#preview-name')).toHaveText('MacroFlowStudio');
  await expect(page.locator('#preview-detail')).toHaveAttribute('href', releasesUrl);
  await expect(page.locator('#preview-image')).toHaveCSS('object-fit', 'contain');
  const images = new Set();
  const image = page.locator('#preview-image');
  for (let position = 1; position <= 6; position++) {
    await expect(page.locator('#preview-count')).toHaveText(position + ' / 6');
    await expectLoadedImage(image);
    images.add(await image.getAttribute('src'));
    if (position < 6) await page.locator('#preview-next').click();
  }
  expect(images.size).toBe(6);

  await expect(page.getByRole('table', { name: '学习经历' }).locator('tbody tr')).toHaveCount(5);
  await expect(page.getByRole('table', { name: '获奖经历' }).locator('tbody tr')).toHaveCount(7);

  const series = page.getByRole('group', { name: '音乐收藏番剧' });
  await expect(series.getByRole('button')).toHaveCount(12);
  await expect(page.locator('#track-title')).toHaveText(/^Beautiful World\b/);
  const roles = new Set();
  for (const button of await series.getByRole('button').all()) {
    await button.click();
    for (const id of await page.locator('#music-groups [data-group]').evaluateAll(nodes => nodes.map(node => node.dataset.group))) roles.add(id);
  }
  expect(roles.size).toBe(18);
  await series.locator('[data-series="akame"]').click();
  const akame = page.getByRole('group', { name: '当前番剧角色' }).getByRole('button', { name: '赤瞳', exact: true });
  await expect(akame).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#track-title')).toHaveText(/^Skyreach\b/);
  await expect(page.locator('#music-playlist .music-track')).toHaveCount(12);
  await expect(page.getByRole('slider', { name: '音量' })).toHaveValue('8');
  expect(await page.locator('#audio').evaluate(audio => audio.volume)).toBeCloseTo(.08);
});

test('首页标题禁止鼠标选中，快捷搜索仍可选中并编辑文字', async ({ page, baseURL }) => {
  await serveWithoutOnlineMusic(page, baseURL);
  await page.goto('/');

  await page.locator('#hero-title').dblclick({ position: { x: 47, y: 58 } });
  expect(await page.evaluate(() => getSelection().toString())).toBe('');

  await page.locator('#command-open').click();
  const search = page.locator('#command-input');
  await search.fill('Sakura Love');
  await search.press('Control+a');
  await expect(search).toHaveJSProperty('selectionStart', 0);
  await expect(search).toHaveJSProperty('selectionEnd', 'Sakura Love'.length);
  await search.press('Backspace');
  await expect(search).toHaveValue('');
});

test('音量恢复时限制到 35%，低音量可保存', async ({ page, baseURL }) => {
  await serveWithoutOnlineMusic(page, baseURL);
  await page.addInitScript(() => {
    if (!localStorage.getItem('musicLibraryVolume')) localStorage.setItem('musicLibraryVolume', '0.85');
  });
  await page.goto('/');

  const slider = page.getByRole('slider', { name: '音量' });
  const volume = () => page.locator('#audio').evaluate(audio => audio.volume);
  await expect(slider).toHaveValue('35');
  expect(await volume()).toBeCloseTo(.35);
  await expect(page.locator('#track-volume-label')).toHaveText('35%');

  await slider.fill('5');
  await page.reload();
  await expect(slider).toHaveValue('5');
  expect(await volume()).toBeCloseTo(.05);
});

test('GitHub Pages 子目录中的作品图和本地音乐可以独立载入', async ({ page, baseURL }) => {
  const escapedPaths = await serveWithoutOnlineMusic(page, baseURL, pagesPrefix);
  await page.goto(pagesPrefix);

  const image = page.locator('#preview-image');
  await expectLoadedImage(image);
  const firstImage = await image.evaluate(node => node.currentSrc);
  expect(new URL(firstImage).pathname).toMatch(/^\/website_Sakura_Love\/assets\//);
  await expect(page.getByRole('link', { name: '打开项目' })).toHaveAttribute('href', releasesUrl);
  await page.locator('#preview-next').click();
  await expectLoadedImage(image);
  expect(await image.evaluate(node => node.currentSrc)).not.toBe(firstImage);

  await page.locator('#work-list').getByRole('button', { name: /FileGo/ }).click();
  await expect(page.locator('#preview-name')).toHaveText('FileGo');
  await expectLoadedImage(image);
  expect(new URL(await image.evaluate(node => node.currentSrc)).pathname)
    .toMatch(/^\/website_Sakura_Love\/assets\/projects\/.*filego/i);

  await page.getByRole('button', { name: '播放', exact: true }).click();
  const audio = page.locator('#audio');
  await expect.poll(() => audio.evaluate(node => node.currentTime)).toBeGreaterThan(.2);
  expect(new URL(await audio.evaluate(node => node.currentSrc)).pathname)
    .toMatch(/^\/website_Sakura_Love\/assets\/music\//);
  await page.getByRole('button', { name: '暂停', exact: true }).click();
  await expect.poll(() => audio.evaluate(node => node.paused)).toBe(true);
  expect(escapedPaths).toEqual([]);
});
