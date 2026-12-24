import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

// 3D 世界建好後，首頁根元素會有 data-ready
const openHome = async (page, path = '/') => {
  await page.goto(path);
  await page.waitForSelector('[data-ready]');
  await page.waitForSelector('[data-curtain]', { state: 'detached' });
};
const stop = (page) =>
  page.evaluate(() => {
    const { scrollHeight } = document.documentElement;
    return (window.scrollY / (scrollHeight - window.innerHeight)) * 5;
  });

test('首頁往下捲，文字往左走、換到下一站', async ({ page }) => {
  await openHome(page);
  await expect(page.locator('h1')).toContainText('張溦珊');
  await page.mouse.move(700, 300);
  for (let i = 0; i < 9; i++) {
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(40);
  }
  await expect.poll(() => stop(page)).toBeGreaterThan(0.7);
  await expect
    .poll(() => page.evaluate(() => document.querySelector('section').style.transform))
    .toMatch(/translate3d\(-\d+/);
});

test('主題是星球：飛往地球後全站跟著換，留在原本那一站，重新整理還在', async ({ page }) => {
  const root = () => page.evaluate(() => ({ ...document.documentElement.dataset }));
  await openHome(page, '/#works');
  expect(await root()).toEqual({ theme: 'mars', tone: 'dark' });
  await expect(page.getByRole('button', { name: '坐上 Cybertruck' })).toBeVisible();

  await page.getByRole('button', { name: '飛往地球' }).click();
  await page.waitForSelector('[data-flying]');
  await page.waitForSelector('[data-ready]');
  await expect(page.getByRole('button', { name: '坐上列車' })).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(1);
  expect(await stop(page)).toBeCloseTo(3, 1);

  await page.getByRole('link', { name: '履歷', exact: true }).click();
  await expect(page.locator('h1')).toContainText('張溦珊');
  await page.reload();
  expect(await root()).toEqual({ theme: 'earth', tone: 'light' });
  await page.getByRole('button', { name: '飛往火星' }).click();
  expect(await root()).toEqual({ theme: 'mars', tone: 'dark' });
  await expect(page.locator('img[src*="planets/mars"]')).toBeVisible();
});

test('作品選單：點開列出作品，進到各自的頁面；Esc 會收起', async ({ page }) => {
  await page.goto('/resume');
  const menu = page.getByRole('button', { name: '作品' });
  const items = page.locator('#works-menu a');
  await menu.click();
  await expect(items).toHaveCount(2);
  await expect(items.first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(items.first()).toBeHidden();
  await menu.click();
  await items.filter({ hasText: 'project-handbook' }).click();
  await expect(page).toHaveURL(/\/works\/project-handbook$/);
  await expect(page.locator('h1')).toContainText('project-handbook');
  await expect(items.first()).toBeHidden();
});

test('切換語言會換網址與標題，留在原地、不重新載入 3D 世界', async ({ page }) => {
  await openHome(page, '/#works');
  await page.evaluate(() => (document.querySelector('canvas').dataset.same = 'yes'));
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(page).toHaveURL(/\/en\/#works$/);
  await expect(page).toHaveTitle(/Frontend Engineer/);
  await expect(page.locator('h1')).toContainText('Chang Wei-Shan');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('canvas[data-same]')).toHaveCount(1);
  expect(await stop(page)).toBeCloseTo(3, 1);
  // 站內連結留在英文版；下次打開中文網址會記得選過英文
  await page.getByRole('link', { name: 'Resume', exact: true }).click();
  await expect(page).toHaveURL(/\/en\/resume$/);
  await page.goto('/resume');
  await expect(page).toHaveURL(/\/en\/resume$/);
});

test('不執行 JavaScript 也讀得到每一頁', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  for (const [path, title, words] of [
    ['/', '前端工程師', '每個重複的任務'],
    ['/resume', '履歷', '杰倫智能'],
    ['/works/noodle-pos', 'Noodle POS', '熱感印表機'],
    ['/en/', 'Frontend Engineer', 'Every repetitive task'],
    ['/en/resume', 'Resume', 'Profet AI'],
  ]) {
    expect((await page.goto(path)).status()).toBe(200);
    await expect(page).toHaveTitle(new RegExp(title));
    await expect(page.locator('main')).toContainText(words);
    await expect(page.locator('h1')).toBeVisible();
  }
  await context.close();
});

test('不存在的網址帶回首頁', async ({ page }) => {
  await page.goto('/nothing-here');
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(page.locator('h1')).toContainText('張溦珊');
});

test('走進帳篷、離開帳篷', async ({ page }) => {
  await openHome(page, '/#works');
  await page.getByRole('button', { name: '走進去' }).click();
  await expect(page.getByRole('button', { name: '離開帳篷' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: '離開帳篷' })).toHaveCount(0);
});

test('沒有 WebGL 時改用平面版首頁', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
      return /webgl/.test(kind) ? null : original.call(this, kind, ...rest);
    };
  });
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('張溦珊');
  await page.waitForSelector('[data-curtain]', { state: 'detached' });
  for (let i = 0; i < 8; i++) await page.mouse.wheel(0, 400);
  await expect
    .poll(() => page.evaluate(() => document.querySelector('[class*="track"]').style.transform))
    .toMatch(/translateX\(-\d+/);
});

test('履歷頁與作品頁可達', async ({ page }) => {
  await page.goto('/resume');
  await expect(page.locator('h1')).toContainText('張溦珊');
  await page.goto('/works/noodle-pos');
  await expect(page.locator('h1')).toContainText('Noodle POS');
});

test('履歷頁可一鍵下載 PDF', async ({ page }) => {
  await page.goto('/resume');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('link', { name: /下載 PDF|Download PDF/ }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.pdf$/);
  const path = await download.path();
  const head = readFileSync(path).subarray(0, 4).toString('latin1');
  expect(head).toBe('%PDF');
});
