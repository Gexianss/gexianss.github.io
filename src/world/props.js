// 擺設：書、盆栽
import * as THREE from 'three';
import { W, box, cyl, group, mesh, pick, rnd } from './kit.js';

export const books = (p, x, y, z, w, n) => {
  let at = x;
  for (let i = 0; i < n && at < x + w; i++) {
    const t = rnd(0.045, 0.1),
      h = rnd(0.24, 0.36);
    const b = box(
      p,
      t,
      h,
      0.2,
      pick([W.main, W.light, W.paper, W.ink, W.deep, W.white]),
      at + t / 2,
      y + h / 2,
      z,
    );
    if (rnd() > 0.9) b.rotation.z = -0.14;
    at += t + 0.008;
  }
};
export const plant = (p, x, y, z, s = 1) => {
  const g = group(p, x, y, z);
  g.scale.setScalar(s);
  cyl(g, 0.2, 0.15, 0.34, W.white, 0, 0.17, 0);
  for (let i = 0; i < 9; i++) {
    const l = mesh(
      g,
      new THREE.SphereGeometry(0.2, 12, 8).scale(0.55, 0.06, 1).translate(0, 0, 0.2),
      i % 2 ? W.leaf : W.main,
      0,
      0.36 + i * 0.05,
      0,
    );
    l.rotation.set(-0.7 + i * 0.05, i * 2.4, 0, 'YXZ');
  }
  return g;
};
