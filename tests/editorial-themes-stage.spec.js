const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

test.use({ viewport: { width: 1440, height: 1000 } });

async function openSite(page, baseURL, { fallback = false, reduced = true } = {}) {
  await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await page.addInitScript(fallback => {
    localStorage.setItem('live2dEnabled', 'false');
    const getContext = HTMLCanvasElement.prototype.getContext;
    if (fallback) HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (this.id === 'sakura-object' && type === 'webgl2') return null;
      return getContext.call(this, type, ...args);
    };
    const shaderSource = WebGL2RenderingContext.prototype.shaderSource;
    WebGL2RenderingContext.prototype.shaderSource = function (shader, source) {
      if (source.includes('uniform vec3 uAngles')) window.stageVertexSource = source;
      return shaderSource.call(this, shader, source);
    };
  }, fallback);
  const origin = new URL(baseURL).origin;
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || url.pathname.startsWith('/api/')) return route.abort();
    return route.continue();
  });
  await page.goto('/');
  await expect(page.locator('#sakura-object')).toHaveAttribute('data-renderer', fallback ? 'canvas' : /^(webgl2|canvas)$/);
  await frames(page);
}

async function frames(page) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

async function dots(page) {
  return page.locator('#object-stage > svg circle').evaluateAll(nodes => nodes.map(node =>
    [Number(node.getAttribute('cx')), Number(node.getAttribute('cy'))]));
}

// Camera-space oracle, independent of the runtime's JS projection implementation.
function project(width, height, pitch, yaw) {
  const roll = -.19;
  return [[-1.27, .96, .54], [1.35, .026, .50], [-1.53, -.88, .88]].map(([x, y, z]) => {
    const yawX = x * Math.cos(yaw) - z * Math.sin(yaw);
    const yawZ = x * Math.sin(yaw) + z * Math.cos(yaw);
    const screenX = yawX * Math.cos(roll) - y * Math.sin(roll);
    const rollY = yawX * Math.sin(roll) + y * Math.cos(roll);
    const screenY = rollY * Math.cos(pitch) - yawZ * Math.sin(pitch);
    const depth = rollY * Math.sin(pitch) + yawZ * Math.cos(pitch);
    const scale = Math.min(width, height) * 2.72 / 2 / (5.7 - depth);
    return [width / 2 + screenX * scale, height / 2 - screenY * scale];
  });
}

async function drag(page, dx, dy) {
  const rect = await page.locator('#object-stage').boundingBox();
  const x = rect.x + rect.width * .55, y = rect.y + rect.height * .5;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 6 });
  await page.mouse.up();
  await frames(page);
}

function expectProjection(actual, expected) {
  for (let i = 0; i < expected.length; i++) for (let axis = 0; axis < 2; axis++) {
    expect(Math.abs(actual[i][axis] - expected[i][axis])).toBeLessThan(.7);
  }
}

test('主题仅保留三套，切换持久化且不丢失强调色', async ({ page, baseURL }) => {
  await openSite(page, baseURL);
  await expect(page.locator('#site-theme option')).toHaveText(['Sakura Editorial', 'Apple', 'Rem Dark']);
  expect(await page.locator('script[src="assets/doki/themes.js"]').count()).toBe(0);
  await page.locator('#preferences-open').click();
  await page.locator('[data-accent-choice="cyan"]').click();
  for (const preset of ['apple', 'rem', 'editorial']) {
    await page.locator('#site-theme').selectOption(preset);
    await expect(page.locator('html')).toHaveAttribute('data-site-theme', preset);
    await expect(page.locator('html')).toHaveAttribute('data-accent', 'cyan');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-site-theme', preset);
    await page.locator('#preferences-open').click();
    if (preset === 'editorial') await expect(page.locator('[data-accent-choice="cyan"]')).toBeEnabled();
    else await expect(page.locator('[data-accent-choice="cyan"]')).toBeDisabled();
  }
});

test('已退役主题清理为默认主题，保留有效主题与原迁移规则', async ({ page, baseURL }) => {
  await openSite(page, baseURL);
  for (const retired of ['fuwari', 'astropaper', 'emilia-dark', 'unknown-theme']) {
    await page.evaluate(retired => {
      localStorage.setItem('sakura-editorial-theme', retired);
      localStorage.setItem('stylePreset', 'rem');
    }, retired);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-site-theme', 'editorial');
    expect(await page.evaluate(() => localStorage.getItem('sakura-editorial-theme'))).toBe('editorial');
  }
  for (const preset of ['apple', 'rem']) {
    await page.evaluate(preset => localStorage.setItem('sakura-editorial-theme', preset), preset);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-site-theme', preset);
  }
  await page.evaluate(() => { localStorage.removeItem('sakura-editorial-theme'); localStorage.setItem('stylePreset', 'apple'); });
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-site-theme', 'editorial');
});

for (const fallback of [false, true]) {
  test(`${fallback ? 'Canvas' : 'WebGL'} 背面、正面及两侧拖动的真实投影保持屏幕俯仰轴`, async ({ page, baseURL }) => {
    await openSite(page, baseURL, { fallback });
    await expect(page.locator('#sakura-object')).toHaveAttribute('data-renderer', fallback ? 'canvas' : 'webgl2');
    const rect = await page.locator('#object-stage').boundingBox();
    for (const yaw of [Math.PI, 0, Math.PI / 2 - .025, Math.PI / 2 + .025, -Math.PI / 2]) {
      await page.locator('#object-reset').click();
      await frames(page);
      await drag(page, (.47 - yaw) / .009, 0);
      const before = await dots(page);
      await drag(page, 0, 28);
      const after = await dots(page);
      const expectedBefore = project(rect.width, rect.height, .45, yaw);
      const expectedAfter = project(rect.width, rect.height, .45 + 28 * .009, yaw);
      for (let i = 0; i < after.length; i++) {
        expect(Math.abs((after[i][1] - before[i][1]) - (expectedAfter[i][1] - expectedBefore[i][1])), `yaw=${yaw}, landmark=${i}`).toBeLessThan(.7);
      }
      expectProjection(after, expectedAfter);
      await page.locator('#object-stage').focus();
      await page.keyboard.press('ArrowUp');
      await frames(page);
      expectProjection(await dots(page), project(rect.width, rect.height, .45 + 28 * .009 - .15, yaw));
      await page.keyboard.press('ArrowRight');
      await frames(page);
      expectProjection(await dots(page), project(rect.width, rect.height, .45 + 28 * .009 - .15, yaw - .15));
    }
    if (!fallback) {
      const shader = await page.evaluate(() => window.stageVertexSource);
      expect(shader.indexOf('p.xz =')).toBeLessThan(shader.indexOf('p.xy ='));
      expect(shader.indexOf('p.xy =')).toBeLessThan(shader.indexOf('p.yz ='));
    }
  });
}

test('拖动取消、捕获丢失、失焦与复位不遗留拖动态，链接仍可点击', async ({ page, baseURL }) => {
  await openSite(page, baseURL);
  const stage = page.locator('#object-stage');
  const rect = await stage.boundingBox();
  const begin = async () => {
    await stage.evaluate(node => node.addEventListener('pointerdown', event => window.lastStagePointer = event.pointerId, { once: true }));
    await page.mouse.move(rect.x + rect.width * .55, rect.y + rect.height * .5);
    await page.mouse.down();
    await expect(stage).toHaveAttribute('data-dragging', 'true');
  };
  await begin();
  await stage.evaluate(node => node.dispatchEvent(new PointerEvent('pointercancel', { pointerId: window.lastStagePointer })));
  await expect(stage).not.toHaveAttribute('data-dragging', 'true');
  await page.mouse.up();
  await begin();
  await stage.evaluate(node => node.releasePointerCapture(window.lastStagePointer));
  await page.mouse.move(rect.x + rect.width * .56, rect.y + rect.height * .5);
  await expect(stage).not.toHaveAttribute('data-dragging', 'true');
  await page.mouse.up();
  await begin();
  await page.evaluate(() => dispatchEvent(new Event('blur')));
  await expect(stage).not.toHaveAttribute('data-dragging', 'true');
  await page.mouse.up();

  const workLink = stage.locator('[data-stage-target="work"]');
  const link = await workLink.boundingBox();
  await begin();
  await page.mouse.move(link.x + link.width / 2, link.y + link.height / 2, { steps: 6 });
  await page.mouse.up();
  expect(new URL(page.url()).hash).toBe('');
  await workLink.click();
  await expect(page).toHaveURL(/#work$/);
});

test('自动旋转可暂停恢复，减少动效停止自转，复位清除轨道偏移', async ({ page, baseURL }) => {
  await openSite(page, baseURL, { reduced: false });
  await page.locator('#object-motion').click();
  await expect(page.locator('#object-motion')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#object-reset').click();
  const rect = await page.locator('#object-stage').boundingBox();
  const initial = project(rect.width, rect.height, .45, .47);
  await expect.poll(async () => Math.max(...(await dots(page)).flatMap((point, i) => point.map((value, axis) => Math.abs(value - initial[i][axis]))))).toBeLessThan(.25);
  const paused = await dots(page);
  await page.waitForTimeout(200);
  expectProjection(await dots(page), paused);
  await page.locator('#object-motion').click();
  await expect.poll(async () => Math.abs((await dots(page))[0][0] - paused[0][0])).toBeGreaterThan(.5);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('#object-motion')).toBeDisabled();
  await frames(page);
  const reduced = await dots(page);
  await page.waitForTimeout(200);
  expectProjection(await dots(page), reduced);
  await page.locator('#object-reset').click();
  await frames(page);
  expectProjection(await dots(page), initial);
});

test('三种显示模式均实际绘制，相关启动器资源一致', async ({ page, baseURL }) => {
  await openSite(page, baseURL);
  const images = [];
  for (const mode of ['surface', 'structure', 'section']) {
    await page.locator(`[data-stage-mode="${mode}"]`).click();
    await expect(page.locator(`[data-stage-mode="${mode}"]`)).toHaveAttribute('aria-pressed', 'true');
    await frames(page);
    images.push(await page.locator('#sakura-object').screenshot());
  }
  expect(images[0].equals(images[1])).toBe(false);
  expect(images[0].equals(images[2])).toBe(false);
  for (const file of ['index.html', 'assets/editorial/theme-compat.js', 'assets/editorial/stage.js']) {
    expect(fs.readFileSync(path.resolve(file)).equals(fs.readFileSync(path.resolve('launcher/publish', file))), file).toBe(true);
  }
});
