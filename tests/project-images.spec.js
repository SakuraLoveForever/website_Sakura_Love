const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'assets/editorial/site-data.js'), 'utf8'), context);
const projects = context.window.sakuraEditorialData.projects;
const expectedCounts = [6, 1, 2, 1, 3, 2, 1, 1, 5, 2];
const evidence = path.join(root, 'artifacts/project-images-20261205');

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

async function captureWork(page, filename) {
  await page.locator('#work').evaluate(node => scrollTo({ top: node.offsetTop - 120, behavior: 'instant' }));
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.screenshot({ path: path.join(evidence, filename), animations: 'disabled' });
}

test('作品图片覆盖最新 README 界面，并与发布副本字节一致', () => {
  expect(Array.from(projects, project => project.covers.length)).toEqual(expectedCounts);
  const relativePaths = ['assets/editorial/site-data.js', 'assets/projects/editorial/README.md',
    ...projects.flatMap(project => project.covers.map(cover => cover.url))];
  for (const relativePath of relativePaths) {
    expect(fs.readFileSync(path.join(root, 'launcher/publish', relativePath))
      .equals(fs.readFileSync(path.join(root, relativePath))), relativePath).toBe(true);
  }
});

for (const prefix of ['/', '/launcher/publish/']) {
  test(`${prefix} 全部作品图片解码、项目切换与分页往返`, async ({ page, baseURL }) => {
    // This checks 24 images across 10 projects and records 12 desktop screenshots.
    test.setTimeout(60000);
    const origin = new URL(baseURL).origin;
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 404, body: 'Not found' });
      return route.continue();
    });
    await page.goto(prefix);
    const image = page.locator('#preview-image');
    await expect(page.locator('#work-list button')).toHaveCount(10);

    for (const [projectIndex, project] of projects.entries()) {
      await page.locator('#work-list button').nth(projectIndex).click();
      await expect(page.locator('#preview-name')).toHaveText(project.name);
      await expect(page.locator('#preview-detail')).toHaveAttribute('href', project.url);
      for (const [index, cover] of project.covers.entries()) {
        await expect(image).toHaveAttribute('src', cover.url);
        await expect(image).toBeVisible();
        await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
        await expect(image).toHaveCSS('object-fit', 'contain');
        if (project.covers.length > 1) {
          await expect(page.locator('#preview-count')).toHaveText(`${index + 1} / ${project.covers.length}`);
          await page.locator('#preview-next').click();
        } else await expect(page.locator('#preview-gallery')).toBeHidden();
      }
      await expect(image).toHaveAttribute('src', project.covers[0].url);
      if (project.covers.length > 1) {
        await page.locator('#preview-prev').click();
        await expect(image).toHaveAttribute('src', project.covers.at(-1).url);
        await expect(page.locator('#preview-count')).toHaveText(`${project.covers.length} / ${project.covers.length}`);
        await page.locator('#preview-next').click();
      }
      if (prefix === '/') {
        fs.mkdirSync(evidence, { recursive: true });
        await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
        // Viewport capture avoids resizing Chromium's compositor for a section taller than the viewport.
        await captureWork(page, `project-${project.id}-1440.png`);
      }
    }

    if (prefix === '/') {
      await page.locator('#work-list button').first().click();
      for (const [width, height] of [[1280, 800], [1920, 1080]]) {
        await page.setViewportSize({ width, height });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await captureWork(page, `project-01-${width}.png`);
      }
    }
  });
}
