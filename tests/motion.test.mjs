import { test } from 'node:test';
import assert from 'node:assert/strict';
import { along, damp, pageAt } from '../src/world/motion.js';

const stops = [0, 5, 5.5, 9, 4, 1];

test('鏡頭曲線準確穿過每一站', () => {
  stops.forEach((v, i) => assert.ok(Math.abs(along(stops, i) - v) < 1e-9, `第 ${i} 站`));
});

test('一直往前捲時，站與站之間不會倒退，站上也不會停死', () => {
  const rising = [-2.3, -1.25, 0, 1.25, 2.5, 3.6]; // 星球轉動的角度
  let prev = along(rising, 0);
  for (let s = 0.01; s <= 5; s += 0.01) {
    const now = along(rising, s);
    assert.ok(now - prev > 0.001, `s=${s.toFixed(2)} 幾乎沒動`);
    prev = now;
  }
});

test('停手後畫面 0.5 秒內停下，而且不會衝過頭', () => {
  let [pos, vel] = [0, 0];
  let settled = 0;
  for (let t = 0; t < 1; t += 1 / 60) {
    [pos, vel] = damp(pos, 1, vel, 0.13, 1 / 60);
    assert.ok(pos <= 1 + 1e-6, '衝過頭');
    if (!settled && Math.abs(1 - pos) < 0.004) settled = t;
  }
  assert.ok(settled > 0 && settled < 0.5, `花了 ${settled} 秒`);
});

test('文字區塊在每一站都對齊', () => {
  for (let i = 0; i <= 5; i++) assert.ok(Math.abs(pageAt(i, 5) - i) < 1e-9);
});
