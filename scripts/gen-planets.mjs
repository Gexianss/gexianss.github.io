// 從 src/world/ 的 3D 模型拍照：public/planets/<星球>.webp（內頁背景）、<星球>-ride.webp（換星球的轉場）。
// 改了星球或交通工具的長相才需要重跑：npm run planets
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(e));
  await page.goto(`${server.resolvedUrls.local[0]}resume`);
  await page.waitForSelector('h1');
  mkdirSync('public/planets', { recursive: true });
  const names = await page.evaluate(async () =>
    Object.keys((await import('/src/world/planets.js')).planets),
  );
  for (const name of names)
    for (const [kind, file] of [
      ['planet', name],
      ['ride', `${name}-ride`],
    ]) {
      const url = await page.evaluate(
        async (args) => {
          const { portrait } = await import('/src/world/portrait.js');
          const { default: i18n } = await import('/src/i18n/index.js');
          return portrait(...args, i18n.t.bind(i18n));
        },
        [name, kind],
      );
      const data = Buffer.from(url.split(',')[1], 'base64');
      writeFileSync(`public/planets/${file}.webp`, data);
      console.log(`public/planets/${file}.webp ${Math.round(data.length / 1024)} KB`);
    }
} finally {
  await browser.close();
  await server.close();
}
