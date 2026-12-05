const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
const wishing = { id: 'fixture-wishing', audio: 'assets/music/rem/4.mp3', duration: 311.249688, match: { duration: 311.249688 } };
const stay = { id: 'fixture-stay', audio: 'assets/music/emilia/1.mp3', duration: 267.238458, match: { duration: 267.238458 } };
const wordLines = [
  { startTime: 1000, endTime: 6000, words: [{ text: '短', startTime: 1000, endTime: 2000 }, { text: '長い', startTime: 3000, endTime: 6000 }] },
  { startTime: 7000, endTime: 8000, words: [{ text: '次', startTime: 7000, endTime: 8000 }] },
];
async function openPlaylist(page) {
  if (!await page.locator('#music-songs-panel').isVisible()) {
    await page.getByRole('button', { name: '歌单', exact: true }).click();
    await expect(page.locator('#music-songs-panel')).toBeVisible();
  }
}

async function openWords(page, options = {}) {
  await page.addInitScript(() => {
    const frame = window.requestAnimationFrame.bind(window);
    window.wordFrameCount = 0;
    window.requestAnimationFrame = callback => frame(time => { if (callback.name === 'updateLyricFrame') window.wordFrameCount++; callback(time); });
    localStorage.setItem('live2dEnabled', 'false'); localStorage.setItem('sakura-editorial-music-role', 'rem'); });
  await page.route('**/assets/lyrics/index.json', route => route.fulfill({ json: { entries: [wishing, stay] } }));
  await page.route('**/assets/lyrics/fixture-*.json', async route => {
    const current = route.request().url().includes('fixture-wishing');
    if (current && options.delay) await new Promise(resolve => setTimeout(resolve, options.delay));
    const record = current ? wishing : stay;
    await route.fulfill({ json: { ...record, lyric: current ? '[00:01.00]短長い\n[00:07.00]次' : '[00:01.00]NEW_LINE', ...(current && !options.lineOnly ? { wordLines } : {}) } });
  });
  await page.goto('/');
  await expect(page.locator('#music-playlist .music-track')).toHaveCount(4);
  await page.locator('#music-lyrics-panel').scrollIntoViewIfNeeded();
  await expect.poll(() => page.locator('#audio').evaluate(audio => audio.readyState)).toBeGreaterThanOrEqual(1);
}
const fill = (page, index) => page.locator('.music-lyric-word').nth(index).evaluate(node => parseFloat(node.style.getPropertyValue('--word-fill')));
async function seek(page, seconds) {
  await page.locator('#audio').evaluate((audio, value) => { audio.pause(); audio.currentTime = value; }, seconds);
  await expect.poll(() => page.locator('#audio').evaluate(audio => audio.seeking)).toBe(false);
}
test('逐字按独立非均匀时间与停顿推进，向前后拖动立即重算', async ({ page }) => {
  await openWords(page);
  await expect(page.locator('#lyrics-status')).toHaveText('逐字歌词 · 点击跳转');
  await expect(page.locator('.music-lyric-word')).toHaveCount(3);
  await seek(page, 1.5); await expect.poll(() => fill(page, 0)).toBeCloseTo(50, 1); expect(await fill(page, 1)).toBe(0);
  await seek(page, 2.5); expect(await fill(page, 0)).toBe(100); expect(await fill(page, 1)).toBe(0);
  await seek(page, 4.5); await expect.poll(() => fill(page, 1)).toBeCloseTo(50, 1);
  await seek(page, 7.5); expect(await fill(page, 0)).toBe(100); await expect.poll(() => fill(page, 2)).toBeCloseTo(50, 1);
  await seek(page, .5); expect(await fill(page, 0)).toBe(0); expect(await fill(page, 1)).toBe(0); expect(await fill(page, 2)).toBe(0);
});
test('真实播放帧内连续填色，暂停冻结，恢复继续且点击歌词跳转', async ({ page }) => {
  await openWords(page); await expect(page.locator('.music-lyric-word')).toHaveCount(3);
  await seek(page, 3.3); await page.locator('#audio').evaluate(audio => audio.play());
  await expect.poll(() => fill(page, 1)).toBeGreaterThan(15);
  await page.locator('#audio').evaluate(audio => audio.pause());
  const paused = await fill(page, 1); await page.waitForTimeout(350); expect(await fill(page, 1)).toBeCloseTo(paused, 3);
  await page.locator('#audio').evaluate(audio => audio.play()); await expect.poll(() => fill(page, 1)).toBeGreaterThan(paused + 5);
  await page.locator('#audio').evaluate(audio => audio.pause());
  await page.locator('.music-lyric-line').last().click();
  await expect.poll(() => page.locator('#audio').evaluate(audio => audio.currentTime)).toBeCloseTo(7, 1);
});
test('逐字旧请求延迟不覆盖新歌，切曲清除词状态', async ({ page }) => {
  await openWords(page, { delay: 900 });
  await openPlaylist(page);
  await page.getByRole('button', { name: /Stay Alive/ }).click();
  await expect(page.locator('#music-lyrics')).toHaveText('NEW_LINE');
  await page.waitForTimeout(1100); await expect(page.locator('#music-lyrics')).toHaveText('NEW_LINE');
  await expect(page.locator('.music-lyric-word')).toHaveCount(0);
  await expect(page.locator('#lyrics-status')).toHaveText('逐行歌词 · 点击跳转');
});
test('只有LRC时间轴明确标逐行，不伪造逐字节点', async ({ page }) => {
  await openWords(page, { lineOnly: true });
  await expect(page.locator('#lyrics-status')).toHaveText('逐行歌词 · 点击跳转');
  await expect(page.locator('.music-lyric-word')).toHaveCount(0);
});
test('YRC解析保留真实词绝对时间、非均匀时长与文本空格', () => {
  const { parseYrc } = require('../tools/fetch-lyrics.js');
  expect(parseYrc('[1000,6000](1000,500,0)One (2500,2000,0)two')).toEqual([{ startTime: 1000, endTime: 7000, words: [{ text: 'One ', startTime: 1000, endTime: 1500 }, { text: 'two', startTime: 2500, endTime: 4500 }] }]);
});
test('刷新词源暂缺时保留同音频已验证逐字缓存，不把不同版本混入', () => {
  const { retainVerifiedWords } = require('../tools/fetch-lyrics.js');
  const prior = { ...wishing, wordLines, wordSourceUrl: 'https://music.163.com/song?id=1' };
  const line = { lyric: '[00:01.00]短長い', match: { duration: wishing.duration } };
  expect(retainVerifiedWords(line, prior, { url: wishing.audio, duration: wishing.duration }).wordLines).toEqual(wordLines);
  expect(retainVerifiedWords(line, prior, { url: wishing.audio, duration: 356 }).wordLines).toBeUndefined();
});

test('离屏和暂停停止逐字动画帧，返回可见区域按音频时钟恢复', async ({ page }) => {
  await openWords(page);
  await expect(page.locator('.music-lyric-word')).toHaveCount(3);
  await seek(page, 3.1);
  await page.locator('#audio').evaluate(audio => audio.play());
  await expect.poll(() => page.evaluate(() => window.wordFrameCount)).toBeGreaterThan(3);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(150);
  const outside = await page.evaluate(() => window.wordFrameCount);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.wordFrameCount)).toBe(outside);
  await page.locator('#music-lyrics-panel').scrollIntoViewIfNeeded();
  await expect.poll(() => page.evaluate(() => window.wordFrameCount)).toBeGreaterThan(outside);
  await page.locator('#audio').evaluate(audio => audio.pause());
  const paused = await page.evaluate(() => window.wordFrameCount);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.wordFrameCount)).toBe(paused);
});
