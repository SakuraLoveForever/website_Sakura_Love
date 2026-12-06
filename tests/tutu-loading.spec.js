const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const { createHash } = require('node:crypto');

test.use({ viewport: { width: 1864, height: 995 }, reducedMotion: 'reduce' });
test.setTimeout(45000);
const script = 'assets/vendor/live2d/pixi-6.5.10.min.js';
const model = 'assets/live2d/tutu/' + encodeURIComponent('草莓兔兔  试用.model3.json');
const failed = '载入失败，收起后可重试';

async function offline(page, baseURL) {
  const origin = new URL(baseURL).origin;
  await page.addInitScript(() => {
    localStorage.setItem('live2dEnabled', 'true');
    localStorage.setItem('sakura-editorial-music-role', 'rem');
  });
  const errors = [];
  page.on('console', async message => {
    if (message.type() !== 'error' || !message.text().includes('[tutu]')) return;
    const original = await message.args().at(-1).evaluate(error => ({
      isError: error instanceof Error, message: error.message, stack: error.stack,
    }));
    errors.push({ text: message.text(), original });
  });
  await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  return errors;
}
async function ready(page) {
  await expect(page.locator('#tutu-dock')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await expect(page.locator('.tutu-load-status')).toBeHidden();
  await expect.poll(() => page.locator('#tutu-dock canvas').evaluate(canvas => {
    const copy = document.createElement('canvas');
    copy.width = canvas.width; copy.height = canvas.height;
    const context = copy.getContext('2d');
    context.drawImage(canvas, 0, 0);
    const pixels = context.getImageData(0, 0, copy.width, copy.height).data;
    let opaque = 0;
    for (let index = 3; index < pixels.length; index += 4) if (pixels[index]) opaque++;
    return opaque;
  })).toBeGreaterThan(100);
}
async function retry(page) {
  await page.locator('#tutu-launch').click();
  await expect(page.locator('#tutu-dock')).toBeHidden();
  await page.locator('#tutu-launch').click();
  await ready(page);
}

test('offline render: block all external requests yet load pinned runtime and real opaque model pixels', async ({ page, baseURL }) => {
  const errors = await offline(page, baseURL);
  const scripts = [];
  page.on('request', request => { if (request.resourceType() === 'script') scripts.push(request.url()); });
  await page.goto('/');
  await ready(page);
  expect(scripts.every(url => new URL(url).origin === new URL(baseURL).origin)).toBe(true);
  expect(await page.evaluate(() => window.PIXI.VERSION)).toBe('6.5.10');
  expect(errors).toEqual([]);
  fs.mkdirSync('artifacts/tutu-local-runtime-20261206', { recursive: true });
  await page.screenshot({ path: 'artifacts/tutu-local-runtime-20261206/offline-render.png' });
});

test('script failure retains source URL and original exception, then collapse/retry recovers', async ({ page, baseURL }) => {
  const errors = await offline(page, baseURL);
  const pattern = '**/' + script;
  await page.route(pattern, route => route.abort());
  await page.goto('/');
  await expect(page.locator('.tutu-load-status')).toHaveText(failed);
  await expect.poll(() => errors.some(error => error.original.isError && error.original.message.includes(script) && error.original.stack)).toBeTruthy();
  expect(errors[0].text).toContain(model);
  await page.unroute(pattern);
  await retry(page);
});

test('model failure retains model context and original exception, then collapse/retry recovers', async ({ page, baseURL }) => {
  const errors = await offline(page, baseURL);
  const pattern = '**/*.model3.json';
  await page.route(pattern, route => route.fulfill({ status: 404, contentType: 'application/json', body: '{}' }));
  await page.goto('/');
  await expect(page.locator('.tutu-load-status')).toHaveText(failed);
  await expect.poll(() => errors.some(error => error.text.includes(model) && error.original.isError && error.original.message.includes('Network error') && error.original.stack)).toBeTruthy();
  await page.unroute(pattern);
  await retry(page);
});

test('original WebGL exception and model context remain available with unchanged generic UI', async ({ playwright, baseURL }) => {
  const browser = await playwright.chromium.launch({ headless: true, args: ['--disable-webgl'] });
  const page = await browser.newPage({ baseURL, viewport: { width: 1864, height: 995 }, reducedMotion: 'reduce' });
  try {
    const errors = await offline(page, baseURL);
    await page.goto('/');
    await expect(page.locator('.tutu-load-status')).toHaveText(failed);
    await expect.poll(() => errors.some(error => error.text.includes(model) && error.original.isError && error.original.message.includes('WebGL unsupported') && error.original.stack)).toBeTruthy();
    await expect(page.locator('#tutu-dock')).not.toHaveAttribute('data-ready', 'true');
  } finally { await browser.close(); }
});

test('pinned local runtime and MIT licenses match recorded upstream hashes', () => {
  expect(fs.existsSync('assets/vendor/live2d/SOURCES.json')).toBe(true);
  const manifest = JSON.parse(fs.readFileSync('assets/vendor/live2d/SOURCES.json', 'utf8'));
  expect(manifest.packages.map(item => item.version)).toEqual(['6.5.10', '0.4.0']);
  for (const item of manifest.packages) {
    expect(item.license).toBe('MIT');
    for (const file of item.files) {
      const body = fs.readFileSync('assets/vendor/live2d/' + file.path);
      expect(body.length).toBe(file.bytes);
      expect(createHash('sha256').update(body).digest('hex')).toBe(file.sha256);
      expect(file.url).toContain('@' + item.version + '/');
    }
    const license = item.files.find(file => file.path.endsWith('.LICENSE.txt'));
    expect(fs.readFileSync('assets/vendor/live2d/' + license.path, 'utf8')).toContain('Permission is hereby granted');
  }
});
