const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

test.use({ reducedMotion: 'reduce' });

const evidence = path.resolve('artifacts/contact-removal-20261205');

for (const entry of ['/', '/launcher/publish/']) {
  test(`${entry} 删除联系章节及入口，保留其余内容交互`, async ({ page, baseURL }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const origin = new URL(baseURL).origin;
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin || url.pathname.startsWith('/api/')) return route.abort();
      return route.continue();
    });
    await page.goto(entry);
    await expect(page.locator('#work-list button')).toHaveCount(10);

    await expect(page.locator('#contact, [href="#contact"], .contact-section')).toHaveCount(0);
    await expect(page.getByText('04 / CONTACT', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: '保持联系', exact: true })).toHaveCount(0);
    await expect(page.locator('.hero-copy .social-round')).toHaveCount(3);
    for (const id of ['work', 'profile', 'music']) {
      await expect(page.locator(`section#${id}`)).toBeVisible();
      await expect(page.locator(`header [href="#${id}"][data-nav]`)).toHaveCount(1);
    }
    await expect(page.getByRole('table', { name: '学习经历' }).locator('tbody tr')).toHaveCount(5);
    await page.locator('#work-list').getByRole('button', { name: /FileGo/ }).click();
    await expect(page.locator('#preview-name')).toHaveText('FileGo');
    await page.locator('#music-series [data-series="akame"]').click();
    await expect(page.getByRole('group', { name: '当前番剧角色' }).getByRole('button', { name: '赤瞳', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#track-title')).toHaveText(/^Skyreach\b/);
    await page.locator('#command-open').click();
    await expect(page.locator('#command-list').getByRole('button', { name: '联系', exact: true })).toHaveCount(0);
    await page.locator('#command-input').fill('联系');
    await expect(page.locator('#command-list')).toHaveText('没有匹配的条目');
    await page.locator('#command-input').fill('打开音乐收藏');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#music$/);
    await expect(page.locator('#data-error')).toBeHidden();
    expect(await page.locator('main > section').last().getAttribute('id')).toBe('music');
    expect(await page.evaluate(() => {
      const music = document.querySelector('#music').getBoundingClientRect();
      const footer = document.querySelector('#site-footer').getBoundingClientRect();
      return Math.abs(footer.top - music.bottom);
    })).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });
}

for (const [width, height] of [[1280, 800], [1440, 900], [1920, 1080]]) {
  test(`删除联系章节后 ${width}x${height} 无横向溢出并保留音乐页脚衔接`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('#work-list button')).toHaveCount(10);
    await expect(page.locator('#contact')).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    fs.mkdirSync(evidence, { recursive: true });
    await page.screenshot({ path: path.join(evidence, `after-${width}x${height}-full.png`), fullPage: true });
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await expect(page.locator('#site-footer')).toBeInViewport();
    await page.screenshot({ path: path.join(evidence, `after-${width}x${height}-footer.png`) });
  });
}

test('联系删除涉及的发布镜像与正式文件字节一致', () => {
  for (const file of ['index.html', 'assets/editorial/app.js', 'assets/editorial/ui.css', 'assets/editorial/motion.js', 'assets/editorial/motion.css']) {
    expect(fs.readFileSync(path.resolve(file)).equals(fs.readFileSync(path.resolve('launcher/publish', file))), file).toBe(true);
  }
});
