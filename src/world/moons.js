// 繞著星球的三顆衛星，每顆旁邊掛一組技能文字。
// 對外：asteroid／moon／probe／relay 是可以挑的造型，makeOrbits 負責讓它們轉、讓文字跟著走。
import * as THREE from 'three';
import { PAL, V, W, group, mesh, box, cyl, ball, bake, reduced } from './kit.js';
import { clamp, ease } from './motion.js';
import { R } from './ground.js';

/* 坑坑疤疤的石頭。rough 是歪的程度：小行星很歪，月球幾乎是圓的 */
function stone({ r, seed, stretch = 1, rough = 1, color }) {
  const geo = new THREE.IcosahedronGeometry(r, 6);
  const p = geo.attributes.position;
  const v = V();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).divideScalar(r);
    let h =
      1 +
      rough * 0.1 * Math.sin(v.x * 3.1 + seed) * Math.cos(v.y * 2.7 - seed) +
      rough * 0.06 * Math.sin(v.z * 5.3 + v.x * 4 + seed * 2);
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4 + seed;
      const y = 1 - (k + 0.5) * (2 / 9);
      const c = Math.sqrt(1 - y * y);
      const d = Math.hypot(v.x - Math.cos(a) * c, v.y - y, v.z - Math.sin(a) * c);
      const size = 0.2 + ((k * 5) % 4) * 0.08;
      if (d < size) h -= (0.06 + 0.07 * rough) * (1 - (d / size) ** 2);
    }
    p.setXYZ(i, v.x * r * h * stretch, v.y * r * h * (1 - 0.1 * rough), v.z * r * h);
  }
  geo.computeVertexNormals();
  const g = group();
  mesh(g, geo, new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true }));
  return g;
}
export const asteroid = (r, seed, stretch, color) => stone({ r, seed, stretch, color });
export const moon = (r) => stone({ r, seed: 2.2, rough: 0.12, color: '#d2cec6' });

const panels = (g, reach, count) => {
  for (const x of [-1, 1]) {
    cyl(g, 0.035, 0.035, 0.5, W.steelD, x * 0.6, 0, 0, 6).rotation.z = Math.PI / 2;
    for (let i = 0; i < count; i++) box(g, 0.62, 0.05, reach, W.main, x * (1.12 + i * 0.68), 0, 0);
  }
};
const antenna = (g, r) => {
  const mat = new THREE.MeshStandardMaterial({
    color: '#f6f3ec',
    side: THREE.DoubleSide,
    roughness: 0.7,
  });
  mesh(g, new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, 0.95), mat, 0, -0.43 - r, 0);
  cyl(g, 0.02, 0.02, 0.5, W.steelD, 0, -0.75, 0, 6);
};
/* 探測器：金色的箱子、兩排太陽能板、一個天線 */
export function probe() {
  const g = group();
  box(g, 0.8, 0.95, 0.8, W.brass, 0, 0, 0, 0.05);
  box(g, 0.84, 0.3, 0.84, W.white, 0, 0.1, 0, 0.04);
  panels(g, 1.05, 3);
  antenna(g, 0.55);
  ball(g, 0.07, W.lamp, 0, 0.56, 0);
  g.rotation.set(0.5, 0, 0.35);
  bake(g);
  return g;
}
/* 太空站：一根長桁架，掛著艙體和大片太陽能板 */
export function station() {
  const g = group();
  cyl(g, 0.09, 0.09, 4.6, W.steelD, 0, 0, 0, 6).rotation.z = Math.PI / 2;
  for (const [x, l] of [
    [0, 2.1],
    [0.42, 1.3],
  ]) {
    cyl(g, 0.21, 0.21, l, W.white, x, -0.2, 0.1, 14).rotation.x = Math.PI / 2;
    ball(g, 0.21, W.metal, x, -0.2, 0.1 + l / 2);
  }
  cyl(g, 0.17, 0.17, 1.5, W.metal, 0.1, -0.2, 0.35, 12).rotation.z = Math.PI / 2;
  for (const x of [-2.1, -1.45, 1.45, 2.1])
    for (const z of [-0.78, 0.78]) box(g, 0.5, 0.03, 1.3, W.main, x, 0, z);
  ball(g, 0.06, W.lamp, 0, 0.14, 0);
  g.rotation.set(0.75, 0, 0.28);
  bake(g);
  return g;
}

const PLACES = [
  { angle: 2.5, orbit: 1.42, spin: 0.16 },
  { angle: 1.0, orbit: 1.42, spin: 0.1 },
  { angle: -0.62, orbit: 1.4, spin: -0.13 },
];
/* bodies：三個造型 */
export function makeOrbits(parent, bodies) {
  const moons = PLACES.map((place, i) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(R * place.orbit, 0.035, 4, 160),
      new THREE.MeshBasicMaterial({ color: PAL.orbit, transparent: true, depthWrite: false }),
    );
    const g = group(parent);
    g.add(bodies[i]);
    g.traverse((o) => (o.castShadow = false));
    parent.add(ring);
    return { ...place, g, ring };
  });
  const at = V();
  /* show：0 看不到，1 完全出現。labels：{ list 三個 <li> 的 <ul>, w, h, narrow }，沒給就不管文字 */
  return ({ show, time, camera, labels }) => {
    const k = ease(clamp(show));
    moons.forEach((m, i) => {
      const a = m.angle + (reduced ? 0 : Math.sin(time * 0.12 + m.angle) * 0.05);
      m.g.visible = m.ring.visible = k > 0.01;
      m.g.position.set(Math.cos(a) * R * m.orbit, Math.sin(a) * R * m.orbit, 3);
      m.g.rotation.y = time * m.spin;
      m.g.scale.setScalar(Math.max(0.001, k));
      m.ring.material.opacity = k * 0.24;
      if (!labels) return;
      const { list, w, h, narrow } = labels;
      m.g.getWorldPosition(at).project(camera);
      const x = clamp(((at.x + 1) / 2) * w, 40, w - (narrow ? 40 : 92));
      list.children[i].style.transform = `translate(${x}px,${((1 - at.y) / 2) * h}px)`;
    });
    if (labels) labels.list.style.opacity = clamp(k * 2 - 1);
  };
}
