const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'assets', 'lyrics');
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'assets/editorial/site-data.js'), 'utf8'), ctx);
const data = ctx.window.sakuraEditorialData;
const UA = { 'User-Agent': 'sakura-love-lyrics/1.0 (+https://github.com/SakuraLoveForever/website_Sakura_Love)' };
const expectedDuration = track => Number.isFinite(track.duration) ? track.duration : track.onlineDuration;
const identity = track => track.url || 'netease:' + track.neteaseId;
const slug = track => identity(track).replace(/^assets\/music\//, 'audio-').replace(/\.mp3$/, '').replace(/[^a-zA-Z0-9-]+/g, '-');
const instrumentalMarker = text => /(?:纯音乐|純音樂)[，,\s]*(?:请欣赏|請欣賞)/.test(text);
const SYNC_TOLERANCE = 2;
const knownRecords = new Map();
if (fs.existsSync(OUT)) {
  for (const file of fs.readdirSync(OUT).filter(file => file.endsWith('.json') && file !== 'index.json')) {
    const record = JSON.parse(fs.readFileSync(path.join(OUT, file), 'utf8'));
    if (record.audio) knownRecords.set(record.audio, record);
  }
}
async function getJson(url) {
  const response = await fetch(url, { headers: UA, signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}
function lrclibEntry(item, track) {
  const duration = expectedDuration(track);
  if (!Number.isFinite(duration) || !Number.isFinite(item?.duration)) return null;
  const delta = Math.abs(item.duration - duration);
  if (delta > SYNC_TOLERANCE) return null;
  if (!item.instrumental && !item.syncedLyrics?.trim() && !item.plainLyrics?.trim()) return null;
  return {
    lyric: item.syncedLyrics || item.plainLyrics || '',
    synced: Boolean(item.syncedLyrics) && !item.instrumental && delta <= 2,
    instrumental: Boolean(item.instrumental),
    source: 'lrclib',
    sourceUrl: 'https://lrclib.net/api/get/' + item.id,
    match: { title: item.trackName, artist: item.artistName, album: item.albumName, duration: item.duration, delta },
  };
}
async function fromLrclib(track) {
  const duration = expectedDuration(track);
  if (!Number.isFinite(duration)) return null;
  // Reuse an already identified spelling/album, but ask the exact signature endpoint to verify the version.
  const previous = knownRecords.get(track.url);
  const signature = previous?.source === 'lrclib' && Math.abs(previous.match?.duration - duration) <= SYNC_TOLERANCE ? previous.match : null;
  const parameters = new URLSearchParams({
    track_name: signature?.title || track.title,
    artist_name: signature?.artist || track.artist,
    duration: String(duration),
  });
  if (signature?.album) parameters.set('album_name', signature.album);
  const item = await getJson('https://lrclib.net/api/get?' + parameters);
  return lrclibEntry(item, track);
}
// YRC's public format carries absolute millisecond starts and individual durations.
// Format reference: https://github.com/amll-dev/applemusic-like-lyrics/blob/main/packages/lyric/src/formats/yrc.ts
// This small format reader does not import the upstream player or its implementation.
function parseYrc(raw) {
  return String(raw || '').split(/\r?\n/).flatMap(line => {
    const header = line.match(/^\[(\d+),(\d+)\]/);
    if (!header) return [];
    const startTime = Number(header[1]);
    const endTime = startTime + Number(header[2]);
    const words = [...line.slice(header[0].length).matchAll(/\((\d+),(\d+),\d+\)([\s\S]*?)(?=\(\d+,\d+,\d+\)|$)/g)]
      .map(match => ({ text: match[3], startTime: Number(match[1]), endTime: Number(match[1]) + Number(match[2]) }));
    if (!words.length || !words.some(word => word.text.trim()) || endTime <= startTime ||
      words.some(word => word.startTime < startTime || word.endTime > endTime || word.endTime < word.startTime)) return [];
    return [{ startTime, endTime, words }];
  }).sort((a, b) => a.startTime - b.startTime);
}
function verifiedPrevious(previous, track) {
  const expected = expectedDuration(track);
  return previous && previous.audio === (track.url || null) &&
    (track.url || previous.neteaseId === track.neteaseId) && Number.isFinite(expected) &&
    Number.isFinite(previous.match?.duration) && Math.abs(previous.match.duration - expected) <= SYNC_TOLERANCE;
}
function retainVerifiedWords(result, previous, track) {
  if (!result?.wordLines?.length && previous?.wordLines?.length && verifiedPrevious(previous, track)) {
    return { ...result, wordLines: previous.wordLines, wordSource: previous.wordSource,
      wordSourceUrl: previous.wordSourceUrl, wordMatch: previous.wordMatch, wordFetchedAt: previous.wordFetchedAt };
  }
  return result;
}
async function fromNetease(track) {
  if (!track.neteaseId) return null;
  const metadata = await getJson('https://music.163.com/api/song/detail/?ids=' + encodeURIComponent(JSON.stringify([Number(track.neteaseId)])));
  const song = metadata.songs?.find(song => String(song.id) === String(track.neteaseId));
  const duration = Number.isFinite(song?.duration) ? song.duration / 1000 : null;
  const expected = expectedDuration(track);
  if (!Number.isFinite(duration) || !Number.isFinite(expected)) throw new Error('Track duration metadata missing');
  const delta = Math.abs(duration - expected);
  if (delta > SYNC_TOLERANCE) throw new Error('Duration mismatch: source ' + duration + 's, audio ' + expected + 's, delta ' + delta.toFixed(6) + 's');
  const body = await getJson('https://music.163.com/api/song/lyric?id=' + encodeURIComponent(track.neteaseId) + '&lv=-1&tv=-1&yv=-1');
  const lyric = body?.lrc?.lyric || '';
  const wordLines = parseYrc(body?.yrc?.lyric);
  if (!lyric.trim() && !wordLines.length) return null;
  const instrumental = Boolean(body.nolyric) || instrumentalMarker(lyric);
  return {
    lyric: instrumental ? '' : lyric,
    translation: instrumental ? '' : (wordLines.length ? body?.ytlrc?.lyric : '') || body?.tlyric?.lyric || '',
    synced: !instrumental && (wordLines.length > 0 || /\[\d{1,3}:\d{2}/.test(lyric)),
    ...(!instrumental && wordLines.length ? { wordLines, wordSource: 'netease-yrc', wordSourceUrl: 'https://music.163.com/api/song/lyric?id=' + track.neteaseId + '&lv=-1&tv=-1&yv=-1', wordMatch: { neteaseId: track.neteaseId, duration, delta }, wordFetchedAt: new Date().toISOString().slice(0, 10) } : {}),
    instrumental,
    source: 'netease',
    sourceUrl: 'https://music.163.com/song?id=' + track.neteaseId,
    match: { title: song.name, artist: (song.artists || []).map(artist => artist.name).join(', '), album: song.album?.name, duration, delta },
  };
}
async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const previousIndex = fs.existsSync(path.join(OUT, 'index.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8')) : { entries: [] };
  const entriesById = new Map(previousIndex.entries.map(entry => [entry.id, entry]));
  const wordsOnly = process.argv.includes('--words-only');
  const missing = [];
  for (const track of data.tracks || []) {
    const id = slug(track);
    let result = null;
    const reasons = [];
    const previous = track.url ? knownRecords.get(track.url) : (() => { const file = path.join(OUT, id + '.json'); return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null; })();
    let netease;
    try { netease = await fromNetease(track); } catch (error) { reasons.push('netease: ' + error.message); }
    if (!netease) reasons.push('netease: no verified lyric record');
    if (netease?.wordLines?.length) result = netease;
    for (const [name, provider] of wordsOnly ? [] : [['lrclib', fromLrclib]]) {
      if (result) break;
      try {
        result = await provider(track);
        if (!result) reasons.push(name + ': no verified lyric record');
      } catch (error) {
        reasons.push(name + ': ' + error.message);
      }
      await new Promise(resolve => setTimeout(resolve, 300));
    }
    result ||= (wordsOnly && verifiedPrevious(previous, track) ? previous : null) || netease ||
      (verifiedPrevious(previous, track) ? previous : null);
    if (result) result = retainVerifiedWords(result, previous, track);
    if (!result) {
      missing.push({ id, group: track.group, title: track.title, artist: track.artist, audio: track.url || null, neteaseId: track.neteaseId, duration: expectedDuration(track) ?? null, reason: reasons.join('; ') });
      continue;
    }
    const payload = { id, group: track.group, title: track.title, artist: track.artist || '', audio: track.url || null, neteaseId: track.neteaseId, duration: expectedDuration(track), ...result, fetchedAt: new Date().toISOString().slice(0, 10) };
    fs.writeFileSync(path.join(OUT, id + '.json'), JSON.stringify(payload, null, 2) + '\n');
    entriesById.set(id, { id, group: track.group, title: track.title, artist: track.artist || '', audio: payload.audio, neteaseId: track.neteaseId, duration: payload.duration, synced: payload.synced, instrumental: payload.instrumental, source: payload.source, sourceUrl: payload.sourceUrl, wordSynced: Boolean(payload.wordLines?.length) });
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  const entries = [...entriesById.values()];
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ updatedAt: new Date().toISOString().slice(0, 10), entries, missing }, null, 2) + '\n');
  // Preserve verified historical records and word timing when a live provider has no result.
  // Shared playlist changes must not discard a previously cached audio version.
  console.log('written ' + entries.length + ' verified records, missing ' + missing.length);
  for (const item of missing) console.log('missing ' + item.audio + ' | ' + item.title + ' | ' + item.reason);
}
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { fromLrclib, fromNetease, lrclibEntry, identity, slug, parseYrc, retainVerifiedWords };
