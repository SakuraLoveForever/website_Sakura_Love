const { test, expect } = require('@playwright/test');

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

const frequencies = [82.41, 87.31, 110, 116.54, 440, 0];
const segmentSeconds = 1.5;
const moduleName = '/assets/vendor/audiomotion-analyzer-4.5.4/audioMotion-analyzer.js';

function toneSequence() {
  const sampleRate = 48000;
  const segmentSamples = sampleRate * segmentSeconds;
  const dataSize = frequencies.length * segmentSamples * 2;
  const wav = Buffer.alloc(44 + dataSize);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + dataSize, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(dataSize, 40);
  for (const [segment, frequency] of frequencies.entries()) {
    for (let i = 0; i < segmentSamples; i++) {
      const sample = Math.round(10000 * Math.sin(2 * Math.PI * frequency * i / sampleRate));
      wav.writeInt16LE(sample, 44 + (segment * segmentSamples + i) * 2);
    }
  }
  return wav;
}

async function openPlayer(page, baseURL, entry, failLibrary) {
  const tones = toneSequence();
  await page.addInitScript(() => {
    localStorage.setItem('live2dEnabled', 'false');
    window.speakerConnections = [];
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (destination, ...ports) {
      if (destination instanceof AudioDestinationNode) {
        window.speakerConnections.push(this.constructor.name);
      }
      return connect.call(this, destination, ...ports);
    };
  });
  const origin = new URL(baseURL).origin;
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname.endsWith(moduleName) && failLibrary === 'missing') {
      return route.fulfill({ status: 404, body: 'Unavailable' });
    }
    if (url.pathname.endsWith(moduleName) && failLibrary === 'constructor') {
      return route.fulfill({
        contentType: 'text/javascript',
        body: 'window.AudioMotionAnalyzer = class { constructor() { throw new Error("Unavailable"); } };',
      });
    }
    if (url.pathname.endsWith(moduleName) && failLibrary === 'setup') {
      return route.fulfill({
        contentType: 'text/javascript',
        body: `window.AudioMotionAnalyzer = class {
          registerGradient() { throw new Error("Unsupported canvas"); }
          destroy() { throw new Error("Partial initialization"); }
        };`,
      });
    }
    if (route.request().resourceType() === 'media') {
      const range = /^bytes=(\d+)-(\d*)$/.exec(route.request().headers().range ?? '');
      if (range) {
        const start = Number(range[1]);
        const end = range[2] ? Math.min(tones.length - 1, Number(range[2])) : tones.length - 1;
        return route.fulfill({
          status: 206,
          contentType: 'audio/wav',
          headers: { 'content-range': `bytes ${start}-${end}/${tones.length}`, 'accept-ranges': 'bytes' },
          body: tones.subarray(start, end + 1),
        });
      }
      return route.fulfill({ contentType: 'audio/wav', body: tones });
    }
    return route.continue();
  });
  await page.goto(entry, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#music-spectrum-panel')).toBeVisible();
  const canvas = page.locator('#audio-spectrum');
  const audio = page.locator('#audio');
  await canvas.scrollIntoViewIfNeeded();
  await page.locator('#track-play').click();
  await expect.poll(() => audio.evaluate(el => el.currentTime)).toBeGreaterThan(.1);
  expect(await audio.evaluate(el => el.volume)).toBe(.08);
  expect(await page.evaluate(() => window.speakerConnections)).toEqual(['MediaElementAudioSourceNode']);

  function readPeak(time) {
    return canvas.evaluate(async (el, time) => {
      if (time !== undefined) {
        const audio = document.getElementById('audio');
        audio.currentTime = time;
        await new Promise((resolve, reject) => {
          const deadline = performance.now() + 8000;
          function waitForSignal(now) {
            if (!audio.seeking && audio.currentTime >= time + .4) {
              if (audio.currentTime >= time + 1) reject(new Error('Left the tone segment'));
              else resolve();
            } else if (now >= deadline) reject(new Error('Timed out waiting for a full FFT window'));
            else requestAnimationFrame(waitForSignal);
          }
          requestAnimationFrame(waitForSignal);
        });
      }
      const { width, height } = el;
      const pixels = el.getContext('2d').getImageData(0, 0, width, height).data;
      const heights = new Uint16Array(width);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          if (pixels[(y * width + x) * 4 + 3] > 144) heights[x]++;
        }
      }
      const highest = Math.max(...heights);
      if (highest < height * .2) return null;
      // Weight the tallest bars so a one-pixel tie in their rounded heights does not move the readout.
      let weightedPosition = 0;
      let totalWeight = 0;
      for (const [x, barHeight] of heights.entries()) {
        const weight = (barHeight / highest) ** 8;
        weightedPosition += x * weight;
        totalWeight += weight;
      }
      return weightedPosition / totalWeight / width;
    }, time);
  }

  function strongestBar(segment) {
    return readPeak(segment * segmentSeconds + .2);
  }

  return { readPeak, strongestBar };
}

for (const [label, entry] of [['网站', '/'], ['启动器网页资源', '/launcher/publish/index.html']]) {
  test(`${label}的 4.5.4 频谱分辨等幅度的相邻低音`, async ({ page, baseURL }) => {
    const { readPeak, strongestBar } = await openPlayer(page, baseURL, entry);
    expect(await page.evaluate(() => window.AudioMotionAnalyzer?.version)).toBe('4.5.4');

    const low = await strongestBar(0);
    const adjacent = await strongestBar(1);
    expect(low).not.toBeNull();
    expect(adjacent).not.toBeNull();
    expect(adjacent - low).toBeGreaterThan(.005);
    const middle = await strongestBar(2);
    const next = await strongestBar(3);
    const high = await strongestBar(4);
    expect(middle).not.toBeNull();
    expect(next).not.toBeNull();
    expect(high).not.toBeNull();
    expect(next - middle).toBeGreaterThan(.005);
    expect(high - next).toBeGreaterThan(.14);
    if (entry !== '/') return;
    expect(await strongestBar(5)).toBeNull();

    expect(await strongestBar(0)).not.toBeNull();
    await page.locator('#track-mute').click();
    await expect.poll(readPeak).toBeNull();
    await page.locator('#track-mute').click();
    await expect.poll(readPeak).not.toBeNull();
    await page.locator('#track-play').click();
    await expect.poll(readPeak).toBeNull();
  });
}

for (const [label, reason] of [['库缺失', 'missing'], ['库构造失败', 'constructor'], ['库清理失败', 'setup']]) {
  test(`${label}时保留原频谱和单路音频输出`, async ({ page, baseURL }) => {
    const { strongestBar } = await openPlayer(page, baseURL, '/launcher/publish/index.html', reason);
    const low = await strongestBar(2);
    const adjacent = await strongestBar(3);
    const high = await strongestBar(4);
    expect(low).not.toBeNull();
    expect(adjacent).not.toBeNull();
    expect(high).not.toBeNull();
    expect(adjacent - low).toBeGreaterThan(.009);
    expect(high - adjacent).toBeGreaterThan(.14);
    expect(await strongestBar(5)).toBeNull();
  });
}
