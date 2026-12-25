import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

// 加新星球時要補的地方分散在好幾個檔案，這裡確認沒有漏（清單見 AGENTS.md）
const read = (path) => readFileSync(path, 'utf8');
const registry = read('src/world/planets.js').match(/export const planets = \{([^}]*)\}/)[1];
const planets = registry
  .split(',')
  .map((name) => name.trim())
  .filter(Boolean);

test('登記了至少兩顆星球，而且都可以在主題裡切換', () => {
  assert.ok(planets.length >= 2);
  const themes = read('src/hooks/useTheme.jsx').match(/PLANETS = \{([^}]*)\}/)[1];
  assert.deepEqual([...themes.matchAll(/(\w+):/g)].map((m) => m[1]).sort(), [...planets].sort());
});

for (const name of planets) {
  test(`${name}：主色與切換按鈕的圖示都有`, () => {
    assert.match(read('src/styles/tokens.css'), new RegExp(`\\[data-theme='${name}'\\]`));
    assert.match(
      read('src/components/layout/FixedUI.module.css'),
      new RegExp(`data-planet='${name}'`),
    );
  });

  test(`${name}：內頁背景的照片已經拍好（npm run planets）`, () => {
    assert.ok(existsSync(`public/planets/${name}.webp`));
  });

  test(`${name}：中英文文案齊全`, () => {
    for (const lang of ['zh', 'en']) {
      const dict = JSON.parse(read(`src/i18n/${lang}.json`));
      assert.ok(dict.nav.planets[name], `${lang} 缺 nav.planets.${name}`);
      assert.ok(dict.scene.twin[name], `${lang} 缺 scene.twin.${name}`);
      assert.deepEqual(
        Object.keys(dict.home[name] ?? {}).sort(),
        Object.keys(dict.home[planets[0]]).sort(),
        `${lang} 的 home.${name} 跟其他星球不一致`,
      );
    }
  });
}

test('共用的 3D 程式不判斷自己在哪顆星球', () => {
  for (const file of [
    'createWorld',
    'globe',
    'flight',
    'rooms',
    'visitor',
    'stage',
    'sky',
    'journey',
    'ground',
    'moons',
  ])
    assert.doesNotMatch(read(`src/world/${file}.js`), /=== '(earth|mars)'/, `${file}.js`);
});
