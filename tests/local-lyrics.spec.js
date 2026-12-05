const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
const wishing = { id: 'fixture-wishing', group: 'rezero', title: 'Wishing', audio: 'assets/music/rem/4.mp3', duration: 311.249688, match: { duration: 311.249688 } };
const stay = { id: 'fixture-stay', group: 'rezero', title: 'Stay Alive', audio: 'assets/music/emilia/1.mp3', duration: 267.238458, match: { duration: 267.238458 } };

async function openLocal(page, entries, records) {
  await page.addInitScript(() => {
    localStorage.setItem('live2dEnabled', 'false');
    localStorage.setItem('sakura-editorial-music-role', 'rem');
  });
  await page.route('**/api/music/track?*', route => route.fulfill({ status: 404, body: 'Not found' }));
  await page.route('**/assets/lyrics/index.json', route => route.fulfill({ json: { entries } }));
  await page.route('**/assets/lyrics/fixture-*.json', async route => {
    const record = records[new URL(route.request().url()).pathname.split('/').pop().replace('.json', '')];
    if (record.delay) await new Promise(resolve => setTimeout(resolve, record.delay));
    await route.fulfill({ json: record.payload });
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#music-playlist .music-track')).toHaveCount(4);
}

test('本地歌词请求乱序完成时旧曲目不覆盖当前曲目', async ({ page }) => {
  await openLocal(page, [wishing, stay], {
    'fixture-wishing': { delay: 900, payload: { ...wishing, lyric: '[00:01.00]WISHING_FIXTURE' } },
    'fixture-stay': { payload: { ...stay, lyric: '[00:01.00]STAY_FIXTURE' } },
  });
  await page.getByRole('button', { name: /Stay Alive/ }).click();
  await page.getByRole('tab', { name: '同步歌词' }).click();
  await expect(page.locator('#music-lyrics')).toHaveText('STAY_FIXTURE');
  await page.waitForTimeout(1100);
  await expect(page.locator('#music-lyrics')).toHaveText('STAY_FIXTURE');
});

test('普通歌词保留所有段落，不伪造时间轴或跳转按钮', async ({ page }) => {
  await openLocal(page, [wishing], {
    'fixture-wishing': { payload: { ...wishing, synced: false, lyric: '第一段第一行\n第一段第二行\n\n第二段内容\n\n第三段内容' } },
  });
  await page.getByRole('tab', { name: '同步歌词' }).click();
  await expect(page.locator('#music-lyrics')).toBeVisible();
  await expect(page.locator('#music-lyrics')).toContainText('第一段第二行');
  await expect(page.locator('#music-lyrics')).toContainText('第二段内容');
  await expect(page.locator('#music-lyrics')).toContainText('第三段内容');
  await expect(page.locator('#music-lyrics button')).toHaveCount(0);
  await expect(page.locator('#lyrics-status')).toContainText('无时间轴');
});

test('纯音乐缓存恢复纯音乐状态而不渲染占位歌词', async ({ page }) => {
  await openLocal(page, [wishing], {
    'fixture-wishing': { payload: { ...wishing, instrumental: true, lyric: '[00:00.00]纯音乐，请欣赏' } },
  });
  await page.getByRole('tab', { name: '同步歌词' }).click();
  await expect(page.locator('#lyrics-status')).toHaveText('纯音乐');
  await expect(page.locator('#music-lyrics')).toBeHidden();
});

test('同名不同音频版本不共享缓存，时长错配缓存也不载入', async ({ page }) => {
  const full = { id: 'fixture-full', group: '02', title: 'トリカゴ (鸟笼)', audio: 'assets/music/02/2.mp3', duration: 221.535, match: { duration: 221.52 } };
  await openLocal(page, [full, wishing], {
    'fixture-full': { payload: { ...full, lyric: '[00:01.00]WRONG_FULL_VERSION' } },
    'fixture-wishing': { payload: { ...wishing, match: { duration: 356.565624 }, lyric: '[00:01.00]WRONG_WISHING_VERSION' } },
  });
  await page.getByRole('tab', { name: '同步歌词' }).click();
  await expect(page.locator('#lyrics-status')).toHaveText('当前版本暂无同步歌词');
  await expect(page.locator('#music-lyrics')).toBeHidden();
  await page.locator('[data-series="darling"]').click();
  await page.getByRole('tab', { name: '代表歌曲' }).click();
  await page.locator('#music-playlist button').nth(2).click();
  await page.getByRole('tab', { name: '同步歌词' }).click();
  await expect(page.locator('#lyrics-status')).toHaveText('当前版本暂无同步歌词');
  await expect(page.locator('#music-lyrics')).toBeHidden();
});

test('本地缓存载入错误与缺失状态区分', async ({ page }) => {
  await openLocal(page, [wishing], {
    'fixture-wishing': { delay: 400, payload: { ...wishing, lyric: '[00:01.00]UNUSED' } },
  });
  await page.route('**/assets/lyrics/fixture-wishing.json', route => route.fulfill({ status: 500, body: 'Broken local file' }));
  await page.reload();
  await page.getByRole('tab', { name: '同步歌词' }).click();
  await expect(page.locator('#lyrics-status')).toHaveText('本地歌词载入失败，请刷新后重试');
  await expect(page.locator('#music-lyrics')).toBeHidden();
});

function generatorSandbox(candidate, requests = []) {
  const sandbox = {
    require: name => name === 'fs' ? { ...fs, mkdirSync() { throw new Error('Do not run batch in unit test'); } } : require(name),
    __dirname: path.resolve('tools'), module: {}, process: {}, console: { log() {}, error() {} }, URL, URLSearchParams, AbortSignal, setTimeout,
    fetch: async url => {
      requests.push(String(url));
      const value = typeof candidate === 'function' ? candidate(String(url)) : candidate;
      return { ok: true, status: 200, json: async () => String(url).includes('/api/search?') ? [value] : value };
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync('tools/fetch-lyrics.js', 'utf8'), sandbox);
  return sandbox;
}

for (const [title, duration, wrongDuration, artist] of [['Wishing', 311.249688, 356.565624, 'レム'], ['Memento', 304.483, 212, 'nonoc']]) {
  test(`生成器拒绝${title}同名同艺人但时长错误的记录`, async () => {
    const wrong = { id: 1, trackName: title, artistName: artist, duration: wrongDuration, syncedLyrics: '[00:01.00]WRONG' };
    const sandbox = generatorSandbox(wrong);
    sandbox.track = { title, artist, duration };
    const entry = await vm.runInContext('fromLrclib(track)', sandbox);
    expect(entry).toBeNull();
  });
}


test('真实本地缓存断开全部外网及API仍区分同步、普通、纯音乐和缺失', async ({ page, baseURL }) => {
  const origin = new URL(baseURL).origin;
  const cachedRequests = [];
  let apiRequests = 0;
  await page.addInitScript(() => {
    localStorage.setItem('live2dEnabled', 'false');
    localStorage.setItem('sakura-editorial-music-role', 'rem');
  });
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname.startsWith('/api/')) { apiRequests++; return route.abort(); }
    if (url.pathname.startsWith('/assets/lyrics/')) cachedRequests.push(url.pathname);
    return route.continue();
  });
  await page.goto('/');
  await page.getByRole('tab', { name: '同步歌词' }).click();
  await expect(page.locator('#lyrics-status')).toHaveText('当前版本暂无同步歌词');
  await expect(page.locator('#music-lyrics')).toBeHidden();
  await page.getByRole('tab', { name: '代表歌曲' }).click();
  await page.getByRole('button', { name: /Stay Alive/ }).click();
  await page.getByRole('tab', { name: '同步歌词' }).click();
  await expect(page.locator('#lyrics-status')).toHaveText('普通歌词 · 无时间轴');
  const plain = JSON.parse(fs.readFileSync('assets/lyrics/audio-emilia-1.json', 'utf8'));
  await expect(page.locator('#music-lyrics')).toHaveText(plain.lyric.trim());
  await expect(page.locator('#music-lyrics button')).toHaveCount(0);
  await page.getByRole('tab', { name: '代表歌曲' }).click();
  await page.getByRole('button', { name: /STYX HELIX/ }).click();
  await page.getByRole('tab', { name: '同步歌词' }).click();
  await expect(page.locator('#lyrics-status')).toHaveText('点击歌词跳转');
  expect(await page.locator('#music-lyrics button').count()).toBeGreaterThan(10);
  await page.locator('[data-series="yosuga"]').click();
  await page.getByRole('tab', { name: '代表歌曲' }).click();
  await page.getByRole('button', { name: /記憶/ }).click();
  await page.getByRole('tab', { name: '同步歌词' }).click();
  await expect(page.locator('#lyrics-status')).toHaveText('纯音乐');
  await expect(page.locator('#music-lyrics')).toBeHidden();
  expect(apiRequests).toBe(0);
  expect(cachedRequests).toContain('/assets/lyrics/audio-emilia-1.json');
  expect(cachedRequests).toContain('/assets/lyrics/audio-emilia-2.json');
  expect(cachedRequests).toContain('/assets/lyrics/audio-sora-2.json');
});

test('生成缓存每条对应唯一音频身份、硬时长阈值和可追溯来源，无孤立旧记录', () => {
  const index = JSON.parse(fs.readFileSync('assets/lyrics/index.json', 'utf8'));
  const ids = index.entries.map(entry => entry.id);
  expect(new Set(ids).size).toBe(ids.length);
  const identities = index.entries.map(entry => entry.audio || 'netease:' + entry.neteaseId);
  expect(new Set(identities).size).toBe(identities.length);
  for (const entry of index.entries) {
    const record = JSON.parse(fs.readFileSync('assets/lyrics/' + entry.id + '.json', 'utf8'));
    expect(record.audio).toBe(entry.audio);
    expect(Number.isFinite(record.duration)).toBe(true);
    expect(Number.isFinite(record.match.duration)).toBe(true);
    expect(Math.abs(record.match.duration - record.duration)).toBeLessThanOrEqual(2);
    expect(record.match.delta).toBeCloseTo(Math.abs(record.match.duration - record.duration), 6);
    expect(record.sourceUrl).toMatch(/^https:\/\/(lrclib\.net\/api\/get\/|music\.163\.com\/song\?id=)/);
    if (record.instrumental) expect(record.synced).toBe(false);
  }
  expect(index.entries.find(entry => entry.audio === 'assets/music/02/2.mp3')?.id).not.toBe(index.entries.find(entry => entry.audio === 'assets/music/02/3.mp3')?.id);
  expect(index.missing.every(entry => entry.reason)).toBe(true);
  const memento = JSON.parse(fs.readFileSync('assets/lyrics/netease-1475841362.json', 'utf8'));
  expect(memento.audio).toBeNull();
  expect(memento.match.duration).toBeGreaterThan(302);
  expect(memento.match.duration).toBeLessThan(307);
  expect(fs.readdirSync('assets/lyrics').filter(name => name.endsWith('.json') && name !== 'index.json').sort()).toEqual(ids.map(id => id + '.json').sort());
});


test('生成器用精确签名和真实参考时长接受匹配版本，不以缺失音源作0秒', async () => {
  const requests = [];
  const sandbox = generatorSandbox({ id: 7, trackName: 'Memento', artistName: 'nonoc', duration: 304, syncedLyrics: '[00:01.00]VALID_FIXTURE' }, requests);
  sandbox.track = { title: 'Memento', artist: 'nonoc', duration: null, onlineDuration: 304.483 };
  const entry = await vm.runInContext('fromLrclib(track)', sandbox);
  expect(entry).not.toBeNull();
  expect(entry.match.duration).toBe(304);
  expect(entry.match.delta).toBeCloseTo(.483, 6);
  const request = new URL(requests[0]);
  expect(request.pathname).toBe('/api/get');
  expect(request.searchParams.get('duration')).toBe('304.483');
  expect(request.searchParams.get('track_name')).toBe('Memento');
});

test('网易云歌词先核实来源元数据，时长错配时不取歌词也不伪造delta0', async () => {
  const requests = [];
  const sandbox = generatorSandbox({ songs: [{ id: 29758107, duration: 291271, name: 'Liar Mask' }] }, requests);
  sandbox.track = { title: 'ライアーマスク', artist: '真山りか', neteaseId: '29758107', duration: 293.695 };
  const error = await vm.runInContext('fromNetease(track)', sandbox).then(() => null, error => error.message);
  expect(error).toMatch(/Duration mismatch.*291.271.*293.695/);
  expect(requests).toHaveLength(1);
  expect(requests[0]).toContain('/api/song/detail/');
});


test('真实同步词滚动到后段后切普通歌词，从首段显示且清除同步居中留白', async ({ page, baseURL }) => {
  await page.addInitScript(() => {
    localStorage.setItem('live2dEnabled', 'false');
    localStorage.setItem('sakura-editorial-music-role', 'rem');
  });
  const origin = new URL(baseURL).origin;
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    return url.origin === origin && !url.pathname.startsWith('/api/') ? route.continue() : route.abort();
  });
  await page.goto('/');
  await page.getByRole('button', { name: /STYX HELIX/ }).click();
  await page.getByRole('tab', { name: '同步歌词' }).click();
  await expect(page.locator('#lyrics-status')).toHaveText('点击歌词跳转');
  await expect.poll(() => page.locator('#audio').evaluate(audio => audio.readyState)).toBeGreaterThanOrEqual(1);
  await page.locator('#audio').evaluate(audio => { audio.currentTime = 220; });
  await expect.poll(() => page.locator('#music-lyrics').evaluate(node => node.scrollTop)).toBeGreaterThan(100);
  await page.getByRole('tab', { name: '代表歌曲' }).click();
  await page.getByRole('button', { name: /Stay Alive/ }).click();
  await page.getByRole('tab', { name: '同步歌词' }).click();
  await expect(page.locator('#lyrics-status')).toHaveText('普通歌词 · 无时间轴');
  await expect.poll(() => page.locator('#music-lyrics').evaluate(node => node.scrollTop)).toBe(0);
  await expect(page.locator('#music-lyrics')).toHaveCSS('padding-top', '0px');
  await expect(page.locator('#music-lyrics')).toHaveCSS('padding-bottom', '0px');
  expect(await page.locator('#music-lyrics').evaluate(node => Math.abs(node.firstElementChild.getBoundingClientRect().top - node.getBoundingClientRect().top))).toBeLessThan(3);
  await expect(page.locator('#music-lyrics button')).toHaveCount(0);
  await page.locator('#music-lyrics').evaluate(node => { node.scrollTop = 120; });
  await page.getByRole('tab', { name: '代表歌曲' }).click();
  await page.getByRole('tab', { name: '同步歌词' }).click();
  await expect.poll(() => page.locator('#music-lyrics').evaluate(node => node.scrollTop)).toBe(120);
});
