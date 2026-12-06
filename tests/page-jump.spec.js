const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] }, reducedMotion: 'no-preference' });
const top = page => page.getByRole('button', { name: '返回顶部', exact: true });
const bottom = page => page.getByRole('button', { name: '前往底部', exact: true });
const output = path.join(__dirname, '../artifacts/page-jump-20261206');

async function open(page, reduced = false) {
  await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await page.addInitScript(() => {
    localStorage.setItem('live2dEnabled', 'false');
    localStorage.setItem('sakura-editorial-music-role', 'rem');
    const scroll = window.scrollTo.bind(window);
    window.pageJumpScrollCalls = [];
    window.scrollTo = (...args) => { window.pageJumpScrollCalls.push(args[0]); return scroll(...args); };
  });
  await page.goto('/');
  await expect(page.locator('#track-title')).toHaveText('Wishing');
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(() => page.locator('#audio').evaluate(audio => audio.readyState)).toBeGreaterThanOrEqual(1);
}
async function atTop(page) {
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
}
async function atBottom(page) {
  await expect.poll(() => page.evaluate(() => Math.abs(document.documentElement.scrollHeight - innerHeight - scrollY))).toBeLessThanOrEqual(1);
}
async function audioState(page) {
  return page.locator('#audio').evaluate(audio => ({ source: audio.currentSrc, time: audio.currentTime, paused: audio.paused }));
}
async function geometry(page) {
  const result = await page.evaluate(() => {
    const bounds = element => { const r = element.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom }; };
    const nav = bounds(document.querySelector('.page-jump'));
    const controls = [...document.querySelectorAll('#preview-transport button,#preview-transport input,#preview-transport select,#track-volume-label')]
      .map(bounds).filter(r => r.width && r.height);
    return {
      nav, buttons: [...document.querySelectorAll('.page-jump button')].map(bounds), clientWidth: document.documentElement.clientWidth,
      innerWidth, innerHeight, overflow: document.documentElement.scrollWidth > innerWidth,
      overlaps: controls.filter(r => r.x < nav.right && r.right > nav.x && r.y < nav.bottom && r.bottom > nav.y),
    };
  });
  expect(result.clientWidth).toBeLessThan(result.innerWidth); // Native scrollbar is part of this acceptance case.
  expect(result.buttons).toHaveLength(2);
  for (const button of result.buttons) { expect(button.width).toBe(40); expect(button.height).toBe(38); }
  expect(result.buttons[1].y - result.buttons[0].bottom).toBe(4);
  expect(result.clientWidth - result.nav.right).toBe(8);
  expect(result.innerHeight - result.nav.bottom).toBe(6);
  expect(result.overlaps).toEqual([]);
  expect(result.overflow).toBe(false);
}

for (const [width, height] of [[1280, 800], [1440, 900], [1864, 995], [1920, 1080]]) {
  test(`fixed geometry ${width}x${height}, real endpoints, inactive/paused/playing transport stays independent`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, true);
    await expect(top(page)).toBeVisible();
    await expect(bottom(page)).toBeVisible();
    expect(await page.locator('body').getAttribute('data-audio-started')).toBeNull();
    const hash = await page.evaluate(() => location.hash);
    const inactive = await audioState(page);
    await bottom(page).click(); await atBottom(page); await geometry(page);
    await top(page).click(); await atTop(page);
    expect(await audioState(page)).toEqual(inactive);

    await page.locator('#audio').evaluate(audio => audio.play());
    await expect.poll(() => page.locator('#audio').evaluate(audio => audio.currentTime)).toBeGreaterThan(.15);
    await expect(page.locator('body')).toHaveAttribute('data-audio-started', 'true');
    await geometry(page);
    const playing = await audioState(page);
    await bottom(page).click(); await atBottom(page);
    await top(page).click(); await atTop(page);
    const afterPlaying = await audioState(page);
    expect(afterPlaying.source).toBe(playing.source);
    expect(afterPlaying.paused).toBe(false);
    expect(afterPlaying.time).toBeGreaterThanOrEqual(playing.time);
    expect(afterPlaying.time - playing.time).toBeLessThan(5);

    await page.locator('#audio').evaluate(audio => { audio.pause(); audio.currentTime = 12; });
    await expect.poll(() => page.locator('#audio').evaluate(audio => audio.seeking)).toBe(false);
    const paused = await audioState(page);
    await bottom(page).click(); await atBottom(page); await geometry(page);
    await top(page).click(); await atTop(page); await geometry(page);
    expect(await audioState(page)).toEqual(paused);
    expect(await page.evaluate(() => location.hash)).toBe(hash);
    fs.mkdirSync(output, { recursive: true });
    await page.evaluate(() => { const theme = document.getElementById('site-theme'); theme.value = 'apple'; theme.dispatchEvent(new Event('change', { bubbles: true })); });
    await page.screenshot({ path: path.join(output, `desktop-${width}x${height}.png`) });
  });
}

test('normal motion uses real smooth scroll and latest rapid click wins without hash changes', async ({ page }) => {
  await open(page);
  await page.evaluate(() => history.replaceState(null, '', '#profile'));
  await bottom(page).click(); await atBottom(page);
  expect(await page.evaluate(() => window.pageJumpScrollCalls.at(-1).behavior)).toBe('smooth');
  await top(page).click(); await atTop(page);
  await bottom(page).click();
  await page.waitForTimeout(60);
  await top(page).click();
  await page.waitForTimeout(60);
  await bottom(page).click(); await atBottom(page);
  await top(page).click(); await atTop(page);
  expect(await page.evaluate(() => location.hash)).toBe('#profile');
});

test('native keyboard Enter and Space activate buttons with visible focus', async ({ page }) => {
  await open(page, true);
  await top(page).focus();
  await page.keyboard.press('Tab');
  await expect(bottom(page)).toBeFocused();
  await expect(bottom(page)).toHaveCSS('outline-width', '2px');
  await page.keyboard.press('Enter'); await atBottom(page);
  await page.keyboard.press('Shift+Tab');
  await expect(top(page)).toBeFocused();
  await page.keyboard.press('Space'); await atTop(page);
  await expect(top(page)).toHaveAttribute('title', '返回顶部');
  await expect(bottom(page)).toHaveAttribute('title', '前往底部');
  await expect(page.locator('.page-jump svg[aria-hidden="true"]')).toHaveCount(2);
});

for (const source of ['system', 'page']) {
  test(`${source} reduced motion uses instant navigation and no button transition`, async ({ page }) => {
    await open(page, source === 'system');
    if (source === 'page') {
      await page.locator('#preferences-open').click();
      await page.locator('#reduce-motion').check();
      await page.locator('#preferences-dialog [data-close]').click();
    }
    await bottom(page).click(); await atBottom(page);
    expect(await page.evaluate(() => window.pageJumpScrollCalls.at(-1).behavior)).toBe('instant');
    await expect(bottom(page)).toHaveCSS('transition-duration', '0s');
    await top(page).click(); await atTop(page);
  });
}

test('three existing themes retain approved geometry and themed hover/focus feedback', async ({ page }) => {
  await open(page);
  for (const theme of ['editorial', 'apple', 'rem']) {
    await page.evaluate(theme => { const select = document.getElementById('site-theme'); select.value = theme; select.dispatchEvent(new Event('change', { bubbles: true })); }, theme);
    await expect(page.locator('html')).toHaveAttribute('data-site-theme', theme);
    await page.mouse.move(500, 120);
    const colors = await page.evaluate(() => {
      const probe = document.createElement('span');
      document.body.append(probe);
      probe.style.color = 'var(--muted)'; const muted = getComputedStyle(probe).color;
      probe.style.color = 'var(--accent)'; const accent = getComputedStyle(probe).color;
      probe.remove(); return { muted, accent };
    });
    await expect(top(page)).toHaveCSS('color', colors.muted);
    await top(page).hover();
    await expect(top(page)).toHaveCSS('color', colors.accent);
    await expect(top(page)).toHaveCSS('border-top-color', colors.accent);
    fs.mkdirSync(output, { recursive: true });
    const { width, height } = page.viewportSize();
    await page.screenshot({ path: path.join(output, `${theme}-hover.png`), clip: { x: width - 140, y: height - 120, width: 140, height: 120 } });
    await top(page).focus(); await page.keyboard.press('Tab');
    await expect(bottom(page)).toHaveCSS('outline-width', '2px');
    await expect(bottom(page)).toHaveCSS('outline-color', colors.accent);
    await geometry(page);
    await page.screenshot({ path: path.join(output, `${theme}-focus.png`), clip: { x: width - 140, y: height - 120, width: 140, height: 120 } });
  }
});
