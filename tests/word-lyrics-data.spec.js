const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const vm = require('node:vm');

test('newly verified provider word timing covers Stay Alive and six historical duplicate records', () => {
  const ids = ['audio-emilia-1', 'audio-esdeath-1', 'audio-esdeath-2', 'audio-esdeath-3', 'audio-mine-1', 'audio-mine-2', 'audio-mine-3'];
  const index = JSON.parse(fs.readFileSync('assets/lyrics/index.json', 'utf8'));
  for (const id of ids) {
    const record = JSON.parse(fs.readFileSync(`assets/lyrics/${id}.json`, 'utf8'));
    expect(record.wordLines || []).not.toHaveLength(0);
    expect(index.entries.find(entry => entry.id === id).wordSynced).toBe(true);
    expect(record.wordSource).toBe('netease-yrc');
    expect(Math.abs(record.wordMatch.duration - record.duration)).toBeLessThanOrEqual(2);
    expect(record.wordMatch.title).toBeTruthy();
    expect(record.wordMatch.artist).toBeTruthy();
    expect(record.wordSourceSha256).toMatch(/^[a-f0-9]{64}$/);
  }
  const stay = JSON.parse(fs.readFileSync('assets/lyrics/audio-emilia-1.json', 'utf8'));
  const line = stay.wordLines.find(line => line.startTime === 15430);
  expect(line.words[0]).toEqual({ text: '未', startTime: 15430, endTime: 15660 });
  expect(line.words[6].endTime).toBe(19290);
  expect(line.words[7].startTime).toBe(19730); // Preserve the provider's pause, never evenly divide a line.
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync('assets/editorial/site-data.js', 'utf8'), context);
  const active = context.window.sakuraEditorialData.tracks.filter(track => track.url);
  expect(active).toHaveLength(30);
  expect(active.filter(track => index.entries.find(entry => entry.audio === track.url)?.wordSynced)).toHaveLength(14);
});

test('real Stay Alive word progress follows audio time and survives artwork and role navigation', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('live2dEnabled', 'false');
    localStorage.setItem('sakura-editorial-music-role', 'rem');
  });
  await page.goto('/');
  await page.getByRole('button', { name: '歌单', exact: true }).click();
  await page.getByRole('button', { name: /Stay Alive/ }).click();
  await expect(page.locator('#lyrics-status')).toHaveText('逐字歌词 · 点击跳转');
  await page.locator('#audio').evaluate(async audio => {
    audio.pause();
    if (audio.readyState < 1) await new Promise(resolve => audio.addEventListener('loadedmetadata', resolve, { once: true }));
    audio.currentTime = 15.545;
  });
  const word = page.locator('.music-lyric-line').filter({ hasText: '未完成のパズル' }).locator('.music-lyric-word').first();
  await expect.poll(() => word.evaluate(node => parseFloat(node.style.getPropertyValue('--word-fill')))).toBeCloseTo(50, 1);
  const before = await page.locator('#audio').evaluate(audio => ({ src: audio.currentSrc, time: audio.currentTime }));
  await page.locator('[data-group="emilia"]').click();
  await page.locator('#music-artwork-next').click();
  await page.locator('#music-artwork-image').evaluate(image => image.decode());
  const after = await page.locator('#audio').evaluate(audio => ({ src: audio.currentSrc, time: audio.currentTime, paused: audio.paused }));
  expect(after).toEqual({ ...before, paused: true });
  await expect.poll(() => word.evaluate(node => parseFloat(node.style.getPropertyValue('--word-fill')))).toBeCloseTo(50, 1);
});

test('word-source audit covers every current untimed audio, including tracks absent from the cache index', () => {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync('assets/editorial/site-data.js', 'utf8'), context);
  const index = JSON.parse(fs.readFileSync('assets/lyrics/index.json', 'utf8'));
  const audit = JSON.parse(fs.readFileSync('docs/music-word-lyrics-audit-20261206.json', 'utf8'));
  const active = context.window.sakuraEditorialData.tracks.filter(track => track.url);
  const missing = active.filter(track => !index.entries.some(entry => entry.audio === track.url && (entry.wordSynced || entry.instrumental)));
  expect(missing).toHaveLength(11);
  for (const track of missing) {
    const evidence = audit.entries.find(entry => entry.audio === track.url);
    expect(evidence, track.url).toBeDefined();
    expect(evidence.lyricUrls.length).toBeGreaterThan(0);
    expect(evidence.outcome).toBeTruthy();
  }
  expect(audit.currentAudioCoverage).toHaveLength(active.length);
  expect(audit.currentAudioCoverage.filter(entry => !entry.cached).map(entry => entry.audio).sort()).toEqual([
    'assets/music/02/3.mp3', 'assets/music/akame/4.mp3', 'assets/music/rem/4.mp3',
  ]);
});

test('Re:0 default Wishing keeps unmatched source timing out instead of showing a different recording', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('live2dEnabled', 'false');
    localStorage.setItem('sakura-editorial-music-role', 'rem');
  });
  await page.goto('/');
  await expect(page.locator('#track-title')).toHaveText('Wishing');
  await expect(page.locator('#lyrics-status')).toHaveText('当前版本暂无同步歌词');
  await expect(page.locator('#music-lyrics')).toBeHidden();
  await expect(page.locator('.music-lyric-word')).toHaveCount(0);
  await expect.poll(() => page.locator('#audio').evaluate(audio => audio.readyState)).toBeGreaterThanOrEqual(1);
  expect(await page.locator('#audio').evaluate(audio => audio.duration)).toBeCloseTo(311.249688, 3);
});
