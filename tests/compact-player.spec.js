const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

async function open(page) {
  await page.addInitScript(() => localStorage.setItem('live2dEnabled', 'false'));
  await page.goto('/');
  await expect(page.locator('#music-collection-count')).not.toBeEmpty();
  await page.locator('[data-series="akame"]').click();
}

async function selectTheme(page, theme) {
  await page.evaluate(theme => {
    const select = document.querySelector('#site-theme');
    select.value = theme;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }, theme);
}

test('歌单歌词频谱默认同时显示，歌曲使用紧凑行', async ({ page }) => {
  await open(page);
  await expect(page.locator('.music-tabs')).toHaveCount(0);
  for (const id of ['music-songs-panel', 'music-lyrics-panel', 'music-spectrum-panel']) {
    await expect(page.locator('#' + id)).toBeVisible();
  }
  await expect(page.locator('#music-playlist .music-track')).toHaveCount(4);
  await expect(page.locator('#music-groups .music-group-card')).toHaveCount(3);
  const heights = await page.locator('.music-track-play').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().height));
  expect(heights.every(height => height >= 44 && height <= 48)).toBe(true);
});

test('共享歌单的续播顺序只有四首且切角色不重置音频', async ({ page }) => {
  await open(page);
  await page.locator('#music-playlist button').first().click();
  const audio = page.locator('#audio');
  await expect.poll(() => audio.evaluate(audio => audio.currentTime)).toBeGreaterThan(.2);
  await audio.evaluate(audio => { audio.currentTime = 15; });
  const source = await audio.evaluate(audio => audio.currentSrc);
  for (const role of ['esdeath', 'mine', 'akame']) {
    await page.locator(`[data-group="${role}"]`).click();
    expect(await audio.evaluate(audio => audio.currentSrc)).toBe(source);
    expect(await audio.evaluate(audio => audio.currentTime)).toBeGreaterThanOrEqual(15);
  }
  const sources = [];
  for (let i = 0; i < 4; i++) {
    sources.push(await audio.evaluate(audio => audio.sakuraTrack.url));
    await page.locator('#track-next').click();
  }
  expect(new Set(sources).size).toBe(4);
  expect(await audio.evaluate(audio => audio.sakuraTrack.url)).toBe(sources[0]);
  expect(sources.every(source => source.includes('/akame/'))).toBe(true);
});

for (const theme of ['editorial', 'apple', 'rem']) {
  test(`${theme} 播放按钮hover和焦点保持填色与图标对比`, async ({ page }) => {
    await open(page);
    await selectTheme(page, theme);
    const play = page.locator('#track-play');
    for (const state of ['hover', 'focus']) {
      if (state === 'hover') await play.hover();
      else {
        await page.mouse.move(1400, 100);
        await play.focus();
      }
      // Wait for the old hover transition too; an immediate read masks the transparent-background defect.
      await page.waitForTimeout(350);
      const colors = await play.evaluate(button => {
        const style = getComputedStyle(button);
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const context = canvas.getContext('2d');
        const luminance = color => {
          context.clearRect(0, 0, 1, 1);
          context.fillStyle = color;
          context.fillRect(0, 0, 1, 1);
          const channels = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map(value => {
            const channel = value / 255;
            return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
          });
          return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
        };
        const foreground = luminance(style.color);
        const background = luminance(style.backgroundColor);
        return {
          background: style.backgroundColor,
          foreground: style.color,
          contrast: (Math.max(foreground, background) + .05) / (Math.min(foreground, background) + .05),
        };
      });
      expect(colors.background).not.toBe('rgba(0, 0, 0, 0)');
      expect(colors.background).not.toBe(colors.foreground);
      expect(colors.contrast).toBeGreaterThanOrEqual(3);
    }
  });
}

for (const [width, height] of [[1280, 800], [1440, 900], [1920, 1080]]) {
  test(`紧凑工作区三主题 ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    for (const theme of ['editorial', 'apple', 'rem']) {
      await selectTheme(page, theme);
      await expect(page.locator('#music-artwork-image')).toHaveCSS('object-fit', 'contain');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const result = await page.locator('.music-detail').evaluate(node => ({
        height: node.getBoundingClientRect().height,
        overflow: node.scrollWidth > node.clientWidth,
      }));
      expect(result.height).toBeLessThanOrEqual(285);
      expect(result.overflow).toBe(false);
      await page.locator('#music-artwork-image').evaluate(image => scrollBy({ top: image.getBoundingClientRect().top - 90, behavior: 'instant' }));
      fs.mkdirSync(path.resolve('artifacts/compact-player-20261205'), { recursive: true });
      await page.screenshot({ path: path.resolve(`artifacts/compact-player-20261205/${theme}-${width}x${height}.png`) });
    }
  });
}

for (const [series, roles, source] of [
  ['cosmic-kaguya', ['iroha', 'kaguya', 'yachiyo'], 'iroha'],
  ['seraph', ['krul', 'shinoa'], 'krul'],
]) {
  test(`${series} 相同音源仅一首，所有角色仍可切换并保留暂停进度`, async ({ page }) => {
    await open(page);
    await page.locator(`[data-series="${series}"]`).click();
    await expect(page.locator('#music-playlist .music-track')).toHaveCount(1);
    await expect(page.locator('#music-groups .music-group-card')).toHaveCount(roles.length);
    const audio = page.locator('#audio');
    await expect.poll(() => audio.evaluate(audio => audio.readyState)).toBeGreaterThanOrEqual(1);
    await audio.evaluate(audio => { audio.currentTime = 15; });
    for (const role of roles) {
      await page.locator(`[data-group="${role}"]`).click();
      expect(await audio.evaluate(audio => audio.sakuraTrack.url)).toBe(`assets/music/${source}/1.mp3`);
      expect(await audio.evaluate(audio => audio.paused)).toBe(true);
      expect(await audio.evaluate(audio => audio.currentTime)).toBeCloseTo(15, 1);
    }
    await page.locator('#track-next').click();
    expect(await audio.evaluate(audio => audio.sakuraTrack.url)).toBe(`assets/music/${source}/1.mp3`);
    expect(await audio.evaluate(audio => audio.paused)).toBe(true);
  });
}
