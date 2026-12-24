// 帳篷：木桿撐起的圓錐帆布，正面像窗簾一樣往兩邊拉開，看得到裡面。
// 三座的花紋是自己畫的幾何圖案，對應各站的內容：方塊、波紋、星點。
import * as THREE from 'three';
import {
  V,
  W,
  T,
  PAL,
  group,
  mesh,
  box,
  cyl,
  ball,
  live,
  rod,
  draw,
  textured,
  planks,
} from '../kit.js';

export const FLOOR = 0.9; // 地板比星球表面高一點
export const RADIUS = 4.3;
export const HEIGHT = 6.9;
const OPEN = 1.12; // 地面處開口的半角
const OPEN_TOP = 4.75; // 開口收到這個高度
const POLES = 12;
const gap = (y) => (y < OPEN_TOP ? OPEN * (1 - y / OPEN_TOP) ** 0.72 : 0);
const at = (angle, y, grow = 1) => {
  const r = RADIUS * (1 - y / HEIGHT) * (1 + 0.016 * Math.cos(angle * POLES)) * grow;
  return V(Math.sin(angle) * r, y, Math.cos(angle) * r);
};

/* 帆布：u 繞一圈、v 由下到上 */
function canvas(map) {
  const N = 120;
  const M = 40;
  const pos = [];
  const uv = [];
  const index = [];
  for (let j = 0; j <= M; j++) {
    const y = (j / M) * HEIGHT * 0.945;
    const open = gap(y);
    for (let i = 0; i <= N; i++) {
      const a = open + (i / N) * (Math.PI * 2 - open * 2);
      pos.push(...at(a, y).toArray());
      uv.push(a / (Math.PI * 2), y / HEIGHT);
      if (i < N && j < M) {
        const k = j * (N + 1) + i;
        index.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  // 帆布會透光，晚上看起來像一盞燈籠
  const mat = new THREE.MeshStandardMaterial({
    map,
    side: THREE.DoubleSide,
    roughness: 0.95,
    emissive: PAL.lit,
    emissiveMap: map,
    emissiveIntensity: 0.17,
  });
  return { geo, mat };
}

const INK = {
  paper: '#e9dfcb',
  sand: '#d8b07c',
  mark: '#4a2016',
  brick: '#9c4426',
  umber: '#3d1c13',
  apricot: '#e8935f',
};
/* 花紋。畫布上緣是帳篷頂端 */
const PATTERNS = {
  blocks(c, w, h) {
    c.fillStyle = INK.brick;
    c.fillRect(0, 0, w, h * 0.3);
    c.fillRect(0, h * 0.88, w, h * 0.12);
    const n = 24;
    for (let i = 0; i < n; i++) {
      const x = (i / n) * w;
      const s = w / n;
      c.fillStyle = INK.brick;
      [1, 0.62, 0.26].forEach((k, j) =>
        c.fillRect(x + (s * (1 - k)) / 2, h * (0.855 - j * 0.032), s * k, h * 0.034),
      );
      c.fillStyle = INK.mark;
      c.fillRect(x + s * 0.32, h * 0.3, s * 0.36, h * 0.028);
      c.fillRect(x, h * 0.345, w, h * 0.012);
    }
    c.fillStyle = INK.mark;
    c.fillRect(0, h * 0.925, w, h * 0.016);
  },
  waves(c, w, h) {
    c.fillStyle = INK.mark;
    c.fillRect(0, 0, w, h * 0.27);
    c.fillRect(0, h * 0.9, w, h * 0.1);
    c.lineWidth = h * 0.011;
    [0.31, 0.345, 0.38, 0.77, 0.805, 0.84, 0.875].forEach((y, k) => {
      c.strokeStyle = [INK.brick, INK.mark][k % 2];
      c.beginPath();
      for (let x = 0; x <= w; x += 8)
        c.lineTo(x, h * (y + Math.sin((x / w) * Math.PI * 48) * 0.012));
      c.stroke();
    });
    c.fillStyle = INK.paper;
    for (let i = 0; i < 48; i++) {
      c.beginPath();
      c.arc(((i + 0.5) / 48) * w, h * 0.95, h * 0.014, 0, 7);
      c.fill();
    }
  },
  stars(c, w, h) {
    c.fillStyle = INK.umber;
    c.fillRect(0, 0, w, h * 0.42);
    c.fillStyle = INK.umber;
    c.fillRect(0, h * 0.9, w, h * 0.1);
    c.fillStyle = INK.paper;
    for (let i = 0; i < 150; i++) {
      const y = 0.08 + ((i * 0.618) % 1) * 0.31;
      c.beginPath();
      c.ellipse(((i * 0.377) % 1) * w, h * y, 5 + (i % 4) * 3.4, 3 + (i % 4) * 1.7, 0, 0, 7);
      c.fill();
    }
    const n = 18;
    for (let i = 0; i < n; i++) {
      const x = (i / n) * w;
      c.fillStyle = i % 2 ? INK.apricot : INK.brick;
      c.beginPath();
      c.moveTo(x, h * 0.9);
      c.lineTo(x + w / n / 2, h * (i % 3 ? 0.8 : 0.755));
      c.lineTo(x + w / n, h * 0.9);
      c.fill();
    }
    c.fillStyle = INK.sand;
    c.fillRect(0, h * 0.42, w, h * 0.014);
  },
};

const rugMap = () =>
  draw(1024, 1024, (c, s) => {
    const [a, b] = [INK.brick, INK.umber];
    c.translate(s / 2, s / 2);
    const ring = (r, color) => {
      c.fillStyle = color;
      c.beginPath();
      c.arc(0, 0, r, 0, 7);
      c.fill();
    };
    ring(510, a);
    ring(478, INK.paper);
    ring(462, b);
    for (let i = 0; i < 24; i++) {
      c.rotate(Math.PI / 12);
      c.fillStyle = i % 2 ? INK.paper : INK.sand;
      c.beginPath();
      c.moveTo(0, 452);
      c.lineTo(46, 392);
      c.lineTo(0, 332);
      c.lineTo(-46, 392);
      c.fill();
    }
    ring(312, INK.paper);
    ring(300, a);
    ring(210, b);
    ring(196, a);
  });

/**
 * 搭一座帳篷，回傳地板高度
 * @param {'blocks'|'waves'|'stars'} pattern
 */
export function pitchTent(g, pattern, { rug = false, deck = '#8d6a4b' } = {}) {
  const y0 = FLOOR + 0.03;
  // 地基：一圈岩石台，上面鋪木板
  const ledge = new THREE.CylinderGeometry(4.72, 5.2, FLOOR + 1, 30, 3).toNonIndexed();
  const lp = ledge.attributes.position;
  for (let i = 0; i < lp.count; i++) {
    const [x, y, z] = [lp.getX(i), lp.getY(i), lp.getZ(i)];
    if (Math.hypot(x, z) < 4 || y > FLOOR / 2 + 0.45) continue;
    const a = Math.round(Math.atan2(x, z) * 100);
    const k = 1 + (Math.sin(a * 1.7 + y * 9) * 0.5 + Math.sin(a * 0.61 + y * 4)) * 0.03;
    lp.setX(i, x * k);
    lp.setZ(i, z * k);
  }
  ledge.computeVertexNormals();
  mesh(g, ledge, T.rock, 0, FLOOR / 2 - 0.56, 0);
  // 台子邊散落的石頭
  for (let i = 0; i < 17; i++) {
    const a = 0.45 + i * 0.355;
    const s = 0.3 + ((i * 37) % 11) * 0.045;
    const r = 5.0 + ((i * 13) % 7) * 0.06;
    const m = mesh(
      g,
      new THREE.DodecahedronGeometry(s, 0),
      i % 3 ? T.rock : T.rockD,
      Math.sin(a) * r,
      -0.35,
      Math.cos(a) * r,
    );
    m.rotation.set(i, i * 2.1, 0);
    m.scale.y = 0.75;
  }
  const floor = mesh(
    g,
    new THREE.CircleGeometry(4.62, 72).rotateX(-Math.PI / 2),
    textured(planks(14, deck, '#3c2417')),
    0,
    y0 - 0.02,
    0,
  );
  floor.castShadow = false;
  if (rug) {
    const m = mesh(
      g,
      new THREE.CircleGeometry(2.5, 64).rotateX(-Math.PI / 2),
      textured(rugMap()),
      0,
      y0 + 0.004,
      0.35,
    );
    m.castShadow = false;
  }
  for (const [z, y] of [
    [4.95, 0.3],
    [5.35, -0.02],
  ])
    box(g, 2.2, 0.62, 0.62, T.rock, 0, y, z - 0.25, 0.05);

  const tent = group(g, 0, y0, 0);
  const map = draw(2048, 1024, (c, w, h) => {
    c.fillStyle = INK.paper;
    c.fillRect(0, 0, w, h);
    // 帆布的拼縫
    c.fillStyle = 'rgba(90,60,40,.16)';
    for (let i = 0; i < POLES; i++) c.fillRect(((i + 0.5) / POLES) * w, 0, 3, h);
    for (let i = 1; i < 6; i++) c.fillRect(0, h * (0.2 + i * 0.13), w, 2);
    PATTERNS[pattern](c, w, h);
  });
  const cloth = canvas(map);
  mesh(tent, cloth.geo, cloth.mat);

  // 開口的捲邊
  for (const s of [-1, 1]) {
    const edge = Array.from({ length: 22 }, (_, i) => {
      const y = (i / 21) * OPEN_TOP * 0.985;
      return at(gap(y) * s, y, 1.012);
    });
    mesh(tent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge), 50, 0.1, 8), W.paper);
    // 綁起來的繩結
    const knot = at(gap(1.75) * s, 1.75, 1.03);
    ball(tent, 0.15, W.main, knot.x, knot.y, knot.z, 1, 1.25, 1);
    rod(tent, knot, knot.clone().add(V(s * 0.12, -0.62, 0.05)), 0.035, W.main, 0.05);
  }
  // 正面縫合處的木針
  for (let i = 0; i < 4; i++) {
    const p = at(0, 4.95 + i * 0.3, 1.06);
    rod(tent, p.clone().add(V(-0.2, 0, 0)), p.clone().add(V(0.2, 0, 0)), 0.018, W.woodD);
  }
  // 木桿在頂端交叉後繼續往外伸
  for (let i = 0; i < POLES; i++) {
    const a = ((i + 0.5) / POLES) * Math.PI * 2;
    const foot = V(Math.sin(a) * RADIUS * 0.968, 0, Math.cos(a) * RADIUS * 0.968);
    const top = V(Math.sin(a + 1.9) * 0.13, HEIGHT * 0.965, Math.cos(a + 1.9) * 0.13);
    const reach = 1.12 + ((i * 7) % 5) * 0.014;
    // 門口那幾根只留上半截，才不會擋住裡面
    const front = Math.min(a, Math.PI * 2 - a) < OPEN * 0.96;
    rod(
      tent,
      foot.clone().lerp(top, front ? 0.72 : 0),
      foot.clone().lerp(top, reach),
      front ? 0.048 : 0.062,
      W.wood,
      0.036,
    );
  }
  const lash = mesh(tent, new THREE.TorusGeometry(0.2, 0.05, 8, 24), W.woodD, 0, HEIGHT * 0.955, 0);
  lash.rotation.x = Math.PI / 2;
  // 頂端兩片通風的翻布
  const flap = new THREE.MeshStandardMaterial({
    color: '#dccfb6',
    roughness: 0.95,
    side: THREE.DoubleSide,
  });
  for (const s of [-1, 1]) {
    const geo = new THREE.BufferGeometry();
    const p = [
      at(0.2 * s, 5.3, 1.04),
      at(0.7 * s, 6.45, 1.1),
      V(s * 0.66, 6.5, 0.72),
      V(s * 0.52, 5.5, 1.08),
    ];
    geo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [0, 1, 2, 0, 2, 3].flatMap((k) => p[k].toArray()),
        3,
      ),
    );
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(12), 2));
    geo.computeVertexNormals();
    mesh(tent, geo, flap);
  }
  // 營釘
  for (let i = 0; i < 26; i++) {
    const a = OPEN + 0.08 + (i / 25) * (Math.PI * 2 - OPEN * 2 - 0.16);
    const p = V(Math.sin(a) * 4.44, 0, Math.cos(a) * 4.44);
    rod(
      tent,
      p.clone().multiplyScalar(1.02).setY(-0.05),
      p.clone().multiplyScalar(0.985).setY(0.2),
      0.022,
      W.woodD,
    );
  }
  return y0;
}

/* 桿頂的布條，會隨風飄 */
export function ribbons(g, colors = [W.main, W.light, W.paper]) {
  const list = colors.map((mat, i) => {
    const a = ((i * 4 + 0.5) / POLES) * Math.PI * 2;
    const foot = V(Math.sin(a) * RADIUS * 0.968, 0, Math.cos(a) * RADIUS * 0.968);
    const top = V(Math.sin(a + 1.9) * 0.13, HEIGHT * 0.965, Math.cos(a + 1.9) * 0.13);
    const tip = foot.lerp(top, 1.12);
    const r = live(group(g, tip.x, tip.y + FLOOR + 0.03, tip.z));
    const geo = new THREE.PlaneGeometry(0.95, 0.13, 10, 1).translate(0.475, 0, 0);
    const cloth = mat.clone();
    cloth.side = THREE.DoubleSide;
    mesh(r, geo, cloth);
    return { r, geo, i };
  });
  return (t) => {
    for (const { r, geo, i } of list) {
      const p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k);
        p.setZ(k, Math.sin(x * 5 - t * 5 + i * 2) * 0.13 * x);
      }
      p.needsUpdate = true;
      r.rotation.set(0, 0.25 + Math.sin(t * 0.6 + i) * 0.2, -0.12 + Math.sin(t * 0.9 + i) * 0.08);
    }
  };
}

/* 帳篷外的火星裝備：太陽能板、氧氣瓶、天線 */
export function solar(g, x, y, z, yaw = 0) {
  const s = group(g, x, y, z);
  s.rotation.y = yaw;
  cyl(s, 0.05, 0.07, 1.2, W.steelD, 0, 0.6, 0, 10);
  const p = group(s, 0, 1.2, 0);
  p.rotation.x = 0.75;
  box(p, 2.3, 0.05, 1.3, W.steelD, 0, 0, 0);
  for (let i = 0; i < 6; i++)
    for (let k = 0; k < 3; k++)
      box(
        p,
        0.34,
        0.02,
        0.38,
        k % 2 === i % 2 ? W.main : W.deep,
        -0.925 + i * 0.37,
        0.035,
        -0.42 + k * 0.42,
      );
}
export function oxygen(g, x, y, z) {
  const s = group(g, x, y, z);
  [
    [0, 0, W.white],
    [0.42, 0.1, W.white],
    [0.2, 0.42, W.light],
  ].forEach(([dx, dz, mat]) => {
    cyl(s, 0.18, 0.18, 0.85, mat, dx, 0.45, dz, 18);
    ball(s, 0.18, mat, dx, 0.88, dz);
    cyl(s, 0.05, 0.05, 0.14, W.steelD, dx, 1.08, dz, 8);
    cyl(s, 0.185, 0.185, 0.1, W.yolk, dx, 0.66, dz, 18);
  });
}
export function dish(g, x, y, z, yaw = 0) {
  const s = group(g, x, y, z);
  s.rotation.y = yaw;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    rod(s, V(Math.sin(a) * 0.55, 0, Math.cos(a) * 0.55), V(0, 1.5, 0), 0.03, W.steelD);
  }
  const d = group(s, 0, 1.6, 0);
  d.rotation.x = 0.9;
  const pts = Array.from(
    { length: 9 },
    (_, i) => new THREE.Vector2(i * 0.1, (i * 0.1) ** 2 * 0.55),
  );
  const mat = W.white.clone();
  mat.side = THREE.DoubleSide;
  mesh(d, new THREE.LatheGeometry(pts, 28), mat);
  rod(d, V(0, 0, 0), V(0, 0.6, 0), 0.02, W.steelD);
  ball(d, 0.06, W.led, 0, 0.62, 0).castShadow = false;
}
