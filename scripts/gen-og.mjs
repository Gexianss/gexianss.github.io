// 分享連結時的預覽圖（1200×630），中英文各一張：public/og/<語言>.jpg
// 名字、職稱或星球長相改了才需要重跑：npm run og
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { LANGS, SITE } from '../src/site/pages.js';

const planet = (name) =>
  `data:image/webp;base64,${readFileSync(`public/planets/${name}.webp`).toString('base64')}`;
const page = (d, lang) => `<!doctype html><html lang="${LANGS[lang]}"><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@600&family=Noto+Sans+TC:wght@400;500&display=block" rel="stylesheet">
<style>
body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;background:#1c1b19;color:#edeae3;font:400 27px/1.6 'Noto Sans TC'}
.mars{position:absolute;width:900px;right:-250px;bottom:-330px}
.earth{position:absolute;width:132px;right:330px;top:22px}
div{position:absolute;left:76px;top:150px;width:660px}
h1{margin:0 0 14px;font:600 ${lang === 'zh' ? 116 : 82}px/1.15 'Noto Serif TC';letter-spacing:.04em;white-space:nowrap}
b{display:block;font-weight:500;font-size:34px;color:#ffc79f}
p{margin:18px 0 0;color:rgba(237,234,227,.75)}
</style><img class="mars" src="${planet('mars')}"><img class="earth" src="${planet('earth')}">
<div><h1>${d.resume.title}</h1><b>${d.meta.role}</b><p>${SITE.replace('https://', '')}</p></div></html>`;

mkdirSync('public/og', { recursive: true });
const browser = await chromium.launch();
try {
  for (const lang of Object.keys(LANGS)) {
    const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await tab.setContent(page(JSON.parse(readFileSync(`src/i18n/${lang}.json`, 'utf8')), lang));
    await tab.evaluate(() => document.fonts.ready);
    await tab.waitForTimeout(300);
    const file = await tab.screenshot({ type: 'jpeg', quality: 86 });
    writeFileSync(`public/og/${lang}.jpg`, file);
    console.log(`public/og/${lang}.jpg ${Math.round(file.length / 1024)} KB`);
  }
} finally {
  await browser.close();
}
