// Compare unchanged originals and display derivatives under identical browser network shaping.
// Run: node tools/benchmark-music-artwork.cjs http://127.0.0.1:8089
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const base = process.argv[2] || 'http://127.0.0.1:8089';
const records = require('../assets/music-artwork/display/manifest.json').images;
const samples = ['assets/backgrounds/02/1.jpg', 'assets/backgrounds/eriyi/1.jpg',
  'assets/backgrounds/esdeath/3.jpg', 'assets/music-artwork/rezero/rem/2.png'];
const output = path.join(root, 'artifacts/music-artwork-20261206');

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const result = { network: { latencyMs: 40, bytesPerSecond: 2 * 1024 * 1024 },
    note: 'Fresh context per cold sample; decode plus two RAF is a scheduling proxy, not physical screen measurement.', cold: [], warm: [] };
  for (const original of samples) {
    const record = records.find(record => record.original === original);
    const row = { original, display: record.display, originalBytes: record.originalBytes, displayBytes: record.displayBytes, samples: [] };
    for (let repeat = 0; repeat < 3; repeat++) {
      const values = {};
      for (const variant of ['original', 'display']) {
        const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const page = await context.newPage();
        await page.route('**/performance-probe', route => route.fulfill({ contentType: 'text/html', body: '<img id="probe" style="width:776px;height:770px;object-fit:contain">' }));
        await page.goto(base + '/performance-probe');
        const session = await context.newCDPSession(page);
        await session.send('Network.enable');
        await session.send('Network.setCacheDisabled', { cacheDisabled: true });
        await session.send('Network.emulateNetworkConditions', { offline: false, latency: 40,
          downloadThroughput: result.network.bytesPerSecond, uploadThroughput: result.network.bytesPerSecond });
        values[variant] = await page.evaluate(async source => {
          const image = document.getElementById('probe');
          const start = performance.now();
          image.src = source;
          await image.decode();
          const decoded = performance.now();
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          return { decodeMs: decoded - start, twoRafMs: performance.now() - start };
        }, new URL(record[variant], base).href);
        await context.close();
      }
      row.samples.push(values);
    }
    row.originalMeanMs = row.samples.reduce((sum, sample) => sum + sample.original.twoRafMs, 0) / 3;
    row.displayMeanMs = row.samples.reduce((sum, sample) => sum + sample.display.twoRafMs, 0) / 3;
    row.improvementPercent = (1 - row.displayMeanMs / row.originalMeanMs) * 100;
    result.cold.push(row);
    console.log(JSON.stringify(row));
    fs.writeFileSync(path.join(output, 'benchmark.json'), JSON.stringify(result, null, 2));
  }
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(() => {
    localStorage.setItem('live2dEnabled', 'false');
    localStorage.setItem('sakura-editorial-music-role', 'rem');
  });
  const page = await context.newPage();
  await page.goto(base);
  await page.locator('#music-artwork-image').scrollIntoViewIfNeeded();
  await page.locator('#music-artwork-image').evaluate(image => image.decode());
  await page.waitForTimeout(500); // Allow native neighbor decode initiated by the image load event to complete.
  for (let repeat = 0; repeat < 10; repeat++) {
    result.warm.push(await page.evaluate(async repeat => {
      const start = performance.now();
      document.querySelector(repeat % 2 ? '#music-artwork-prev' : '#music-artwork-next').click();
      await document.getElementById('music-artwork-image').decode();
      const decodeMs = performance.now() - start;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return { decodeMs, twoRafMs: performance.now() - start };
    }, repeat));
  }
  fs.writeFileSync(path.join(output, 'benchmark.json'), JSON.stringify(result, null, 2));
  await context.close();
  await browser.close();
  console.log('Warm maximum two RAF:', Math.max(...result.warm.map(row => row.twoRafMs)));
})().catch(error => { console.error(error); process.exitCode = 1; });
