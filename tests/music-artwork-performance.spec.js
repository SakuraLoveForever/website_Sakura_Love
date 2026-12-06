const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const vm = require('node:vm');
const { createHash } = require('node:crypto');
test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
const data = () => {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync('assets/editorial/site-data.js', 'utf8'), context);
  return context.window.sakuraEditorialData;
};

test('all original artwork has a smaller display derivative and unchanged original hash', () => {
  expect(fs.existsSync('assets/music-artwork/display/manifest.json')).toBe(true);
  const manifest = JSON.parse(fs.readFileSync('assets/music-artwork/display/manifest.json', 'utf8'));
  for (const group of data().musicGroups) {
    expect(group.displayImages).toHaveLength(group.images.length);
    group.images.forEach((original, index) => {
      const record = manifest.images.find(item => item.original === original);
      expect(record.display).toBe(group.displayImages[index]);
      expect(createHash('sha256').update(fs.readFileSync(original)).digest('hex')).toBe(record.originalSha256);
      expect(fs.statSync(record.display).size).toBeLessThanOrEqual(record.originalBytes);
      expect(Math.max(...record.displaySize)).toBeLessThanOrEqual(2560);
      expect(record.displaySize[0] / record.displaySize[1]).toBeCloseTo(record.originalSize[0] / record.originalSize[1], 2);
    });
  }
});

async function open(page) {
  await page.addInitScript(() => {
    localStorage.setItem('live2dEnabled', 'false');
    localStorage.setItem('sakura-editorial-music-role', 'rem');
  });
  await page.goto('/');
  await page.locator('#music-artwork-image').scrollIntoViewIfNeeded();
  await page.locator('#music-artwork-image').evaluate(image => image.decode());
}

test('role cards use thumbnails and only current role adjacent display images warm', async ({ page }) => {
  const requested = [];
  page.on('request', request => requested.push(new URL(request.url()).pathname));
  await open(page);
  const groups = data().musicGroups;
  for (const id of ['rem', 'emilia']) {
    await expect(page.locator(`[data-group="${id}"] img`)).toHaveAttribute('src', groups.find(group => group.id === id).thumbnail);
  }
  const rem = groups.find(group => group.id === 'rem');
  await expect.poll(() => requested.some(url => url.endsWith(rem.displayImages?.[1]))).toBe(true);
  await expect.poll(() => requested.some(url => url.endsWith(rem.displayImages?.[4]))).toBe(true);
  expect(requested.some(url => url.endsWith(rem.images[0]))).toBe(false);
  expect(requested.some(url => url.endsWith(groups.find(group => group.id === 'emilia').displayImages[0]))).toBe(false);
  expect(requested.some(url => url.endsWith(rem.displayImages[2]))).toBe(false);
});

test('rapid navigation preserves final image, role, lyric state and paused audio progress', async ({ page }) => {
  await open(page);
  await page.locator('#audio').evaluate(async audio => {
    if (audio.readyState < 1) await new Promise(resolve => audio.addEventListener('loadedmetadata', resolve, { once: true }));
    audio.pause(); audio.currentTime = 12;
  });
  const before = await page.locator('#audio').evaluate(audio => ({ src: audio.currentSrc, time: audio.currentTime }));
  await page.evaluate(() => {
    document.querySelector('#music-artwork-next').click();
    document.querySelector('#music-artwork-next').click();
    document.querySelector('[data-group="emilia"]').click();
    document.querySelector('#music-artwork-next').click();
    document.querySelector('[data-group="rem"]').click();
    document.querySelector('#music-artwork-prev').click();
  });
  const rem = data().musicGroups.find(group => group.id === 'rem');
  expect(rem.displayImages).toHaveLength(5);
  await expect(page.locator('#music-artwork-image')).toHaveAttribute('src', rem.displayImages[4]);
  await page.locator('#music-artwork-image').evaluate(image => image.decode());
  await expect(page.locator('#music-artwork-position')).toHaveText('5 / 5');
  await expect(page.locator('#music-artwork-label')).toContainText('雷姆');
  const after = await page.locator('#audio').evaluate(audio => ({ src: audio.currentSrc, time: audio.currentTime, paused: audio.paused }));
  expect(after.src).toBe(before.src);
  expect(after.time).toBeCloseTo(before.time, 1);
  expect(after.paused).toBe(true);
  await expect(page.locator('#track-title')).toHaveText('Wishing');
});
