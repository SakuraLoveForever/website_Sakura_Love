const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createHash } = require('crypto');

const root = path.resolve(__dirname, '..');
const sha256 = value => createHash('sha256').update(value).digest('hex');
const readData = () => {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'assets/editorial/site-data.js'), 'utf8'), context);
  return JSON.parse(JSON.stringify(context.window.sakuraEditorialData));
};

test('music data still exposes the quote collection consumed by the quote panel', () => {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'assets/editorial/site-data.js'), 'utf8'), context);
  expect(context.window.sakuraEditorialQuotes).toBeDefined();
  expect(context.window.sakuraEditorialQuotes['罪恶王冠']).toContain('为王的诞生献上血与泪编制的荆棘王冠');
});

test('every original character belongs to one series and Re:0 uses one four-song playlist', () => {
  const data = readData();
  const groups = data.musicGroups.map(group => group.id);
  expect(data.musicSeries).toBeDefined();
  const assigned = data.musicSeries.flatMap(series => series.groups);
  expect(groups).toHaveLength(18);
  expect(new Set(assigned).size).toBe(18);
  expect(assigned.sort()).toEqual(groups.sort());
  expect(new Set(data.musicSeries.map(series => series.id)).size).toBe(data.musicSeries.length);
  expect(data.musicSeries.find(series => series.id === 'rezero').groups).toEqual(['emilia', 'rem']);
  expect(data.musicSeries.find(series => series.groups.includes('iroha')).groups).toEqual(['iroha', 'kaguya', 'yachiyo']);
  expect(data.musicSeries.find(series => series.groups.includes('eriyi')).name).toBe('龙族');
  for (const id of ['emilia', 'rem']) {
    expect(data.musicGroups.find(group => group.id === id).playlistGroup).toBe('rezero');
  }
  const tracks = data.tracks.filter(track => track.group === 'rezero');
  expect(tracks.map(track => track.title)).toEqual(['Wishing', 'Memento', 'Stay Alive', 'STYX HELIX']);
  expect(data.tracks.filter(track => ['emilia', 'rem'].includes(track.group))).toEqual([]);
  expect(tracks.filter(track => track.url).map(track => track.url)).toEqual([
    'assets/music/rem/4.mp3', 'assets/music/emilia/1.mp3', 'assets/music/emilia/2.mp3',
  ]);
  const missing = tracks.find(track => track.title === 'Memento');
  expect(missing.url).toBeUndefined();
  expect(missing.unavailableReason).toBeTruthy();
  expect(missing.artist).toBe('nonoc');
  expect(missing.neteaseId).toBe('1475841362');
  expect(missing.source).toBe('https://nonoc.bitfan.id/contents/187872');
  for (const track of data.tracks.filter(track => track.url)) {
    expect(fs.existsSync(path.join(root, track.url)), track.url).toBe(true);
    expect(data.musicGroups.some(group => (group.playlistGroup || group.id) === track.group)).toBe(true);
  }
});

test('Re:0 artwork remains byte-identical and all seven images decode', async ({ page, baseURL }) => {
  const data = readData();
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'assets/music-artwork/rezero/sources.json'), 'utf8'));
  expect(manifest.images).toHaveLength(7);
  expect(new Set(manifest.images.map(image => image.sha256)).size).toBe(7);
  for (const [id, count] of [['emilia', 2], ['rem', 5]]) {
    const group = data.musicGroups.find(group => group.id === id);
    const images = manifest.images.filter(image => image.character === id);
    expect(group.images).toEqual(images.map(image => image.path));
    expect(images).toHaveLength(count);
    for (const image of images) {
      const file = fs.readFileSync(path.join(root, image.path));
      expect(sha256(file)).toBe(image.sha256);
      expect(file.length).toBe(image.bytes);
      expect(image.source).toBeTruthy();
      const dimensions = await page.evaluate(async url => {
        const image = new Image();
        image.src = url;
        await image.decode();
        return [image.naturalWidth, image.naturalHeight];
      }, new URL(image.path, baseURL).href);
      expect(dimensions[0]).toBeGreaterThan(0);
      expect(dimensions[1]).toBeGreaterThan(0);
    }
  }
});

test('the three reused Re:0 files decode completely with matching durations', async ({ page, baseURL }) => {
  await page.goto(new URL('/assets/music/catalog.json', baseURL).href);
  const data = readData();
  const expected = new Map([
    ['Wishing', 311.249688], ['Stay Alive', 267.238458], ['STYX HELIX', 289.622494],
  ]);
  const playable = data.tracks.filter(track => track.group === 'rezero' && track.url);
  expect(playable).toHaveLength(3);
  for (const track of playable) {
    expect(track.duration).toBe(expected.get(track.title));
    const duration = await page.evaluate(async url => {
      const context = new AudioContext();
      try {
        const buffer = await (await fetch(url)).arrayBuffer();
        return (await context.decodeAudioData(buffer)).duration;
      } finally {
        await context.close();
      }
    }, new URL(track.url, baseURL).href);
    expect(Math.abs(duration - track.duration)).toBeLessThan(0.15);
  }
});

test('all seven original Re:0 audio files remain catalogued without duplicate physical entries', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'assets/music-artwork/rezero/sources.json'), 'utf8'));
  expect(manifest.retainedAudio).toHaveLength(7);
  for (const audio of manifest.retainedAudio) {
    expect(sha256(fs.readFileSync(path.join(root, audio.path)))).toBe(audio.sha256);
  }
  const catalog = JSON.parse(fs.readFileSync(path.join(root, 'assets/music/catalog.json'), 'utf8'));
  expect(new Set(catalog.tracks.map(track => `${track.role}/${track.trackNumber}`)).size).toBe(catalog.tracks.length);
  for (const audio of manifest.retainedAudio) {
    const [, role, number] = /assets\/music\/(\w+)\/(\d+)\.mp3/.exec(audio.path);
    expect(catalog.tracks.some(track => track.role === role && track.trackNumber === Number(number))).toBe(true);
  }
  expect(catalog.tracks.find(track => track.role === 'rezero').title).toBe('Memento');
});


test('赤瞳三个角色共享四首相同音源，原始重复文件仍保留', () => {
  const data = readData();
  for (const id of ['esdeath', 'mine']) expect(data.musicGroups.find(group => group.id === id).playlistGroup).toBe('akame');
  expect(data.tracks.filter(track => ['akame', 'esdeath', 'mine'].includes(track.group))).toHaveLength(4);
  for (let number = 1; number <= 4; number++) {
    const original = sha256(fs.readFileSync(path.join(root, `assets/music/akame/${number}.mp3`)));
    for (const id of ['esdeath', 'mine']) expect(sha256(fs.readFileSync(path.join(root, `assets/music/${id}/${number}.mp3`)))).toBe(original);
  }
  // The two Torikago recordings have different durations and remain distinct songs.
  expect(data.tracks.filter(track => track.group === '02' && /トリカゴ/.test(track.title))).toHaveLength(2);
});

test('每部番剧的有效歌单不重复相同音频，保留不同录音版本', () => {
  const data = readData();
  for (const series of data.musicSeries) {
    const groups = new Set(series.groups.map(id => {
      const group = data.musicGroups.find(group => group.id === id);
      return group.playlistGroup || group.id;
    }));
    const playable = data.tracks.filter(track => groups.has(track.group) && track.url);
    const hashes = playable.map(track => sha256(fs.readFileSync(path.join(root, track.url))));
    expect(new Set(hashes).size, `${series.id}: ${playable.map(track => track.url).join(', ')}`).toBe(playable.length);
  }
  expect(data.tracks).toHaveLength(31);
  const versions = data.tracks.filter(track => track.group === 'toki' && ['Euterpe', 'エウテルペ'].includes(track.title));
  expect(versions).toHaveLength(2);
  expect(new Set(versions.map(track => sha256(fs.readFileSync(path.join(root, track.url))))).size).toBe(2);
  for (const [role, shared] of [['kaguya', 'iroha'], ['yachiyo', 'iroha'], ['shinoa', 'krul']]) {
    expect(data.musicGroups.find(group => group.id === role).playlistGroup).toBe(shared);
    expect(sha256(fs.readFileSync(path.join(root, `assets/music/${role}/1.mp3`))))
      .toBe(sha256(fs.readFileSync(path.join(root, `assets/music/${shared}/1.mp3`))));
  }
});
