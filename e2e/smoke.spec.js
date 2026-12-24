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

test('首頁固定深色、沒有主題切換；其他頁可以切換', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('theme', 'light'));
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
  const toggle = page.getByRole('button', { name: /深色|淺色/ });
  await openHome(page);
  expect(await theme()).toBe('dark');
  await expect(toggle).toHaveCount(0);
  await page.getByRole('link', { name: '履歷', exact: true }).click();
  await expect(toggle).toBeVisible();
  expect(await theme()).toBe('light');
  await toggle.click();
  expect(await theme()).toBe('dark');
});

test('語言切換生效', async ({ page }) => {
  await openHome(page);
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(page.locator('h1')).toContainText('Chang Wei-Shan');
});

test('走進房間、離開房間', async ({ page }) => {
  await openHome(page, '/#works');
  await page.getByRole('button', { name: '走進去' }).click();
  await expect(page.getByRole('button', { name: '離開房間' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: '離開房間' })).toHaveCount(0);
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
