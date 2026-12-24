// 火星上的三座帳篷：工作室、麵店、觀測所。
// 每個函式把帳篷搭在 room 裡，回傳裡面的東西該擺哪裡（rooms.js 會用）。
import { V, W, box, cyl, group, rod } from '../kit.js';
import { books, plant } from '../props.js';
import { dish, oxygen, pitchTent, ribbons, solar } from './tent.js';

function studio(g) {
  const y0 = pitchTent(g, 'blocks', { rug: true });
  plant(g, 3.0, y0, 0.85, 1.35);
  // 木箱上疊幾本書
  const chest = group(g, 2.7, y0, -0.75);
  chest.rotation.y = -0.95;
  box(chest, 1.25, 0.5, 0.62, W.woodD, 0, 0.26, 0, 0.04);
  for (const x of [-0.45, 0.45]) box(chest, 0.07, 0.52, 0.64, W.brass, x, 0.26, 0);
  books(chest, -0.52, 0.51, 0.02, 0.95, 12);
  solar(g, -5.6, -0.72, 1.5, 0.5);
  oxygen(g, 4.75, -0.6, 2.0);
  return {
    y0,
    shift: -1.35, // 書桌那一組整個往中間靠
    cat: [-0.15, 0.95],
    board: { at: [-1.42, y0 + 1.42, -0.62], yaw: 0.95, legs: true },
    pendant: { at: [0.95, y0 + 4.3, 0.55], up: 0.7, drop: 1.05, size: 0.24 },
    walk: { at: V(0.1, 0, 2.7), look: [0.05, -0.05], min: V(-2.2, 0, -0.9), max: V(2.2, 0, 3.0) },
    lamps: [V(-0.4, y0 + 2.9, 1.0), V(0.95, y0 + 1.95, -1.08)],
    power: [6.5, 2.6],
    tick: ribbons(g),
  };
}

function noodleShop(g) {
  const y0 = pitchTent(g, 'waves', { deck: '#7d6249' });
  // 招牌的木樁、掛暖簾和菜單的橫桿、碗架的腳
  cyl(g, 0.07, 0.09, 3.4, W.woodD, 3.8, y0 + 1.3, 2.32, 10);
  rod(g, V(-1.95, y0 + 3.0, 2.02), V(1.95, y0 + 3.0, 2.02), 0.045, W.woodD);
  rod(g, V(0.4, y0 + 2.68, -1.65), V(2.25, y0 + 2.68, -1.65), 0.03, W.woodD);
  for (const x of [-1.5, 0.2]) rod(g, V(x, y0 + 0.95, -1.98), V(x, y0 + 2.1, -1.98), 0.03, W.woodD);
  dish(g, -5.3, -0.55, 0.9, 0.5);
  return {
    y0,
    shift: 0.5,
    sign: [3.3, y0 + 2.6, 2.4],
    cloth: [-1.76, 0.84],
    stove: { w: 4.3, x: -0.5, pots: [-2.05, -1.05] },
    shelf: { w: 2.0, x: -1.15, z: -1.98, bowls: 5 },
    menu: { x: 0.1, step: 0.35, y: y0 + 2.25, z: -1.65 },
    lanterns: [
      [-2.32, y0 + 2.96, 2.04],
      [1.32, y0 + 2.96, 2.04],
    ],
    vending: [5.0, -0.62, 1.9],
    stand: [2.35, 2.3],
    crates: 2.5,
    walk: { at: V(0, 0, 3.0), look: [0.02, -0.06], min: V(-2.4, 0, 1.2), max: V(2.4, 0, 3.4) },
    lamps: [V(-0.4, y0 + 2.6, 1.9), V(-0.2, y0 + 2.9, -0.5)],
    power: [4.6, 2.4],
    tick: ribbons(g, [W.light, W.paper, W.main]),
  };
}

function observatory(g) {
  const y0 = pitchTent(g, 'stars', { deck: '#6f5140' });
  dish(g, 5.3, -0.7, 1.3, -0.4);
  oxygen(g, -5.2, -0.62, 1.7);
  return {
    y0,
    compass: { r: 2.6, z: 0.2 },
    shelves: { from: Math.PI * 0.46, arc: Math.PI * 1.08, rows: 3 },
    scope: { size: 1.08, yaw: 0.4 },
    cord: 2.6,
    walk: { at: V(0.1, 0, 3.7), look: [0.04, -0.06], min: V(-2.2, 0, 1.95), max: V(2.4, 0, 3.8) },
    lamps: [V(-0.8, y0 + 3.2, 1.0), V(-1.1, y0 + 2.3, -0.6)],
    power: [3.6, 2.2],
    tick: ribbons(g, [W.paper, W.main, W.light]),
  };
}

export const camps = [studio, noodleShop, observatory];
