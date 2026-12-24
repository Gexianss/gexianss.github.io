import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LANGS, PAGES, SITE, address, metaOf, parse } from '../src/site/pages.js';
import { render } from '../scripts/prerender.mjs';

const read = (path) => readFileSync(path, 'utf8');
const dicts = {
  zh: JSON.parse(read('src/i18n/zh.json')),
  en: JSON.parse(read('src/i18n/en.json')),
};
const every = Object.keys(LANGS).flatMap((lang) => PAGES.map((page) => [page, lang]));
const template = read('index.html');

test('網址與語言可以互相換算', () => {
  for (const [page, lang] of every) assert.deepEqual(parse(address(page, lang)), { page, lang });
  assert.deepEqual(parse('/en'), { page: '/', lang: 'en' });
  assert.deepEqual(parse('/resume/'), { page: '/resume', lang: 'zh' });
  assert.deepEqual(parse('/english'), { page: '/english', lang: 'zh' });
});

test('每一頁的標題與描述都不重複，長度適合搜尋結果', () => {
  const metas = every.map(([page, lang]) => metaOf(page, lang, dicts[lang]));
  assert.equal(new Set(metas.map((m) => m.title)).size, metas.length);
  assert.equal(new Set(metas.map((m) => m.description)).size, metas.length);
  for (const { title, description } of metas) {
    assert.ok(title.length <= 72, title);
    assert.ok(description.length >= 50 && description.length <= 180, description);
  }
});

test('首頁與履歷的標題有想被搜尋到的關鍵字', () => {
  for (const page of ['/', '/resume']) {
    const { title } = metaOf(page, 'zh', dicts.zh);
    for (const word of ['張溦珊', 'AI 產品工程師', '前端工程師']) assert.ok(title.includes(word));
    assert.match(metaOf(page, 'en', dicts.en).title, /Frontend Engineer/);
  }
});

test('靜態頁：不執行 JavaScript 也有內文、標題、語言與互相對應的連結', () => {
  for (const [page, lang] of every) {
    const html = render(template, page, lang);
    const meta = metaOf(page, lang, dicts[lang]);
    const body = html.slice(html.indexOf('<body'));
    assert.ok(html.includes(`<html lang="${LANGS[lang]}"`));
    assert.equal(html.match(/<title>/g).length, 1);
    assert.equal(html.match(/<h1>/g).length, 1);
    assert.ok(html.includes(`<link rel="canonical" href="${meta.url}" />`));
    for (const code of [...Object.values(LANGS), 'x-default'])
      assert.ok(html.includes(`hreflang="${code}"`), `${page} ${lang} 缺 ${code}`);
    assert.ok(body.replace(/<[^>]+>/g, '').replace(/\s+/g, '').length > 150, `${page} 內文太少`);
    for (const other of PAGES) assert.ok(body.includes(`href="${address(other, lang)}"`));
    assert.doesNotMatch(body, /undefined|\[object/);
    const schema = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
    assert.equal(JSON.parse(schema)['@context'], 'https://schema.org');
  }
  assert.ok(
    render(template, '/resume', 'zh').includes(dicts.zh.resume.jobs[0].points[0].slice(0, 12)),
  );
});

test('sitemap 的產生腳本用同一份頁面清單', () => {
  assert.match(read('scripts/gen-resume.mjs'), /site\/pages\.js/);
  assert.equal(SITE, 'https://gexianss.github.io');
});
