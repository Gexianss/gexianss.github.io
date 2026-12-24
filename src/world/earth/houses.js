// 地球上的三間房子：木屋工作室、瓦頂麵店、圓頂觀測所。
// 每個函式把外殼蓋在 room 裡，回傳裡面的東西該擺哪裡（rooms.js 會用）。
import * as THREE from 'three';
import { PAL, V, W, box, cyl, group, live, mesh, planks, textured } from '../kit.js';
import { books, plant } from '../props.js';

const FLOOR = 0.9; // 地板比星球表面高一點
const Y0 = FLOOR + 0.03;

const platform = (g, w, d, mat) => {
  box(g, w + 0.5, FLOOR + 0.9, d + 0.5, W.woodD, 0, FLOOR / 2 - 0.5, 0, 0.12);
  box(g, w, 0.08, d, mat, 0, FLOOR - 0.01, 0);
};

function studio(g) {
  const [w, d, back] = [7.4, 5.2, -2.6];
  platform(g, w, d, textured(planks(10, '#9b8262', '#4e3d2c')));
  // 牆：後牆開一扇大窗，左牆放書架
  box(g, 1.7, 3.2, 0.14, W.paper, -w / 2 + 0.85, Y0 + 1.6, back);
  box(g, 2.5, 3.2, 0.14, W.paper, w / 2 - 1.25, Y0 + 1.6, back);
  box(g, 3.2, 0.95, 0.14, W.paper, -0.4, Y0 + 0.47, back);
  box(g, 3.2, 0.45, 0.14, W.paper, -0.4, Y0 + 2.98, back);
  box(g, 0.14, 3.2, d, W.paper, -w / 2, Y0 + 1.6, 0);
  for (const x of [-2, -0.93, 0.13, 1.2])
    box(g, 0.05, 1.85, 0.08, W.woodD, x, Y0 + 1.85, back + 0.02);
  for (const y of [0.95, 1.85, 2.76]) box(g, 3.24, 0.05, 0.08, W.woodD, -0.4, Y0 + y, back + 0.02);
  box(g, w + 0.1, 0.14, 0.2, W.woodD, 0, Y0 + 3.26, back);
  box(g, 0.2, 0.14, d + 0.1, W.woodD, -w / 2, Y0 + 3.26, 0);
  box(g, 3.4, 0.06, 0.32, W.wood, -0.4, Y0 + 0.97, back + 0.2);
  // 書架
  for (let i = 0; i < 5; i++) {
    box(g, 0.34, 0.05, 2.5, W.wood, -w / 2 + 0.26, Y0 + 0.35 + i * 0.55, -0.9);
    if (i === 4) continue;
    const s = group(g, -w / 2 + 0.28, Y0 + 0.375 + i * 0.55, 0.3);
    s.rotation.y = Math.PI / 2;
    books(s, 0.05, 0, 0, i === 2 ? 1.3 : 2.3, 40);
  }
  for (const z of [-2.13, 0.33]) box(g, 0.34, 2.6, 0.05, W.wood, -w / 2 + 0.26, Y0 + 1.3, z);
  // 地毯、盆栽
  cyl(g, 1.35, 1.35, 0.03, W.deep, -1.35, Y0 + 0.01, 0.75, 48);
  cyl(g, 1.18, 1.18, 0.034, W.light, -1.35, Y0 + 0.012, 0.75, 48);
  cyl(g, 1.1, 1.1, 0.038, W.deep, -1.35, Y0 + 0.014, 0.75, 48);
  plant(g, 3.2, Y0, 1.1, 1.5);
  plant(g, -1.75, Y0 + 1.0, back + 0.2, 0.55);
  box(g, 0.32, 0.22, 0.24, W.light, 0.9, Y0 + 1.11, back + 0.2, 0.03);
  return {
    y0: Y0,
    shift: 0,
    cat: [-1.45, 0.85],
    board: { at: [-w / 2 + 0.1, Y0 + 1.75, 1.55], yaw: Math.PI / 2 },
    pendant: { at: [-1.75, Y0 + 3.2, 0.35], up: 0, drop: 0.72, size: 0.2 },
    walk: { at: V(0.1, 0, 2.2), look: [-0.12, -0.1], min: V(-2.9, 0, -1.2), max: V(3.2, 0, 2.3) },
    lamps: [V(-1.35, Y0 + 2.0, 0.7), V(2.3, Y0 + 1.95, -1.08)],
    power: [6.5, 2.6],
  };
}

function noodleShop(g) {
  const [w, d, back] = [7, 4.8, -2.4];
  platform(g, w, d, textured(planks(8, '#6d675c', '#2b2a26')));
  box(g, w, 3.1, 0.14, W.paper, 0, Y0 + 1.55, back);
  box(g, 0.14, 3.1, d - 0.4, W.paper, -w / 2, Y0 + 1.55, -0.2);
  box(g, w, 1.05, 0.05, W.main, 0, Y0 + 0.52, back + 0.09);
  for (const x of [-w / 2, w / 2]) box(g, 0.13, 3.1, 0.13, W.woodD, x, Y0 + 1.55, d / 2 - 0.4);
  // 屋頂只蓋後半，看得到裡面
  const roof = group(g, 0, Y0 + 3.35, back + 0.95);
  roof.rotation.x = 0.3;
  box(roof, w + 0.9, 0.12, 2.5, W.deep, 0, 0, 0, 0.03);
  for (let i = 0; i < 27; i++) {
    const t = cyl(roof, 0.07, 0.07, 2.5, W.main, -w / 2 - 0.3 + i * 0.292, 0.08, 0, 8);
    t.rotation.x = Math.PI / 2;
  }
  box(g, w + 0.3, 0.14, 0.14, W.woodD, 0, Y0 + 3.05, d / 2 - 0.4);
  return {
    y0: Y0,
    shift: 0,
    sign: [2.55, Y0 + 3.72, 2.0],
    cloth: [-2.62, 0.85],
    stove: { w: 5.4, x: -0.6, pots: [-2.4, -1.3] },
    shelf: { w: 3.0, x: -1.7, z: back + 0.24, bowls: 7 },
    menu: { x: 0.35, step: 0.38, y: Y0 + 2.3, z: back + 0.1 },
    lanterns: [
      [-3.15, Y0 + 2.85, 2.35],
      [0.95, Y0 + 2.85, 2.35],
    ],
    vending: [w / 2 + 0.95, Y0 - 0.45, 0.9],
    stand: [2.55, 1.35],
    crates: 3.05,
    walk: { at: V(-0.1, 0, 2.55), look: [0.02, -0.12], min: V(-3.0, 0, 1.1), max: V(3.0, 0, 2.6) },
    lamps: [V(-1.0, Y0 + 2.2, 1.7), V(0.6, Y0 + 2.0, -0.7)],
    power: [5.5, 4.5],
  };
}

function observatory(g) {
  const R = 3.3;
  const from = Math.PI * 0.42;
  const arc = Math.PI * 1.2; // 牆和圓頂只留後半圈；角度 0 是 +z（鏡頭方向）
  const skin = (color) =>
    new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.9 });
  cyl(g, R + 0.35, R + 0.5, FLOOR + 0.9, W.woodD, 0, FLOOR / 2 - 0.5, 0, 72);
  const wall = (r, h, color) =>
    mesh(
      g,
      new THREE.CylinderGeometry(r, r, h, 64, 1, true, from, arc),
      skin(color),
      0,
      Y0 + h / 2,
      0,
    );
  wall(R, 2.5, '#e8e1d3');
  wall(R + 0.04, 0.8, PAL.main);
  const rim = mesh(g, new THREE.TorusGeometry(R, 0.08, 8, 64, arc), W.brass, 0, Y0 + 2.5, 0);
  rim.rotation.set(-Math.PI / 2, 0, from - Math.PI / 2);
  const dome = live(group(g, 0, Y0 + 2.55, 0));
  for (const k of [0, 0.56])
    mesh(
      dome,
      new THREE.SphereGeometry(R, 48, 24, from + Math.PI / 2 + arc * k, arc * 0.44, 0, Math.PI / 2),
      skin(PAL.light),
    );
  return {
    y0: Y0,
    compass: { r: R + 0.2, z: 0 },
    shelves: { from, arc, rows: 4 },
    scope: { size: 1.35, yaw: 0.95 },
    cord: 1.8,
    walk: {
      at: V(-0.2, 0, 2.75),
      look: [0.02, -0.16],
      min: V(-1.9, 0, 1.75),
      max: V(1.9, 0, 3.0),
    },
    lamps: [V(-0.2, Y0 + 3.9, 1.6), V(-1.5, Y0 + 2.3, -0.7)],
    power: [7, 3],
  };
}

export const houses = [studio, noodleShop, observatory];
