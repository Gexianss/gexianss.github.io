// 火星：隕石坑、峽谷、岩柱、遠方營地、胎痕路
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  V,
  T,
  W,
  PAL,
  clamp,
  lerp,
  rnd,
  group,
  mesh,
  box,
  cyl,
  bake,
  draw,
  lit,
  tr,
  fitText,
  SERIF,
} from '../kit.js';
import {
  R,
  ROOM_AT,
  TRACK_Z,
  beltAt,
  dirOf,
  hash,
  makeAir,
  makeGround,
  near,
  noise,
} from '../ground.js';
import { makeDevil } from './dust.js';

const GROUND = 0.1; // 赤道平地的高度
export const TRACK_R = Math.sqrt((R + GROUND) ** 2 - TRACK_Z ** 2);
export const TILT = Math.asin(TRACK_Z / (R + GROUND)); // 路面在球面上，往外傾這麼多

/* 太空看得到的兩個大地標：奧林帕斯山、水手號峽谷 */
const PEAK = dirOf(-2.05, 13.4);
const CANYON = { mid: dirOf(-0.6, 15.8), pole: V() };
CANYON.pole.crossVectors(CANYON.mid, dirOf(0.35, 11.6)).normalize();

/* 隕石坑：帳篷和路的附近只留小的 */
const CRATERS = [];
for (let i = 0; i < 230 && CRATERS.length < 96; i++) {
  const a = hash(i, 3, 1) * Math.PI * 2;
  const z = (hash(i, 7, 2) * 2 - 1) * 19;
  let r = 0.7 + hash(i, 1, 9) ** 3.4 * 2.9;
  if (Math.abs(z - 0.5) < 9.5) {
    r = Math.min(r, 1.35);
    if (Math.abs(z - TRACK_Z) < r + 1.7) continue;
    if (ROOM_AT.some((k) => near(a, k) * R < 6.6 + r)) continue;
  }
  const d = dirOf(a, z);
  if (CRATERS.some((c) => c.d.angleTo(d) * R < (c.r + r) * 0.85)) continue;
  if (z > 9 && r > 1 && (d.angleTo(PEAK) * R < 7 || d.angleTo(CANYON.mid) * R < 8)) continue;
  CRATERS.push({ d, r, edge: Math.cos((r * 1.6) / R) });
}
function heightAt(d) {
  const n =
    noise(d.x * 2.1 + 5, d.y * 2.1, d.z * 2.1 + 3) * 0.6 +
    noise(d.x * 5.5 + 9, d.y * 5.5, d.z * 5.5) * 0.4;
  const belt = beltAt(d);
  let h = lerp((n - 0.44) * 3.4, GROUND, belt);
  for (const c of CRATERS) {
    const dot = d.dot(c.d);
    if (dot < c.edge) continue;
    const t = (Math.acos(Math.min(1, dot)) * R) / c.r;
    if (t < 1) h -= c.r * 0.2 * (1 - t ** 4);
    h += c.r * 0.13 * Math.exp(-(((t - 1.02) / 0.2) ** 2));
  }
  const wild = 1 - belt;
  const p = (d.angleTo(PEAK) * R) / 6.2;
  if (p < 1) h += wild * (2.9 * (1 - p) ** 1.5 - (p < 0.12 ? 0.75 : 0));
  const off = Math.abs(d.dot(CANYON.pole)) * R + (noise(d.x * 9, d.y * 9, d.z * 9) - 0.5) * 0.9;
  const along = d.angleTo(CANYON.mid) * R;
  h -= wild * 1.7 * clamp(1.7 - off / 0.75) * clamp((9.5 - along) / 3);
  return h;
}

/* 深色玄武岩與淺色塵土是一大片一大片的，跟高低無關 */
function painter() {
  const [dark, rust, ochre, pale] = ['basalt', 'rust', 'ochre', 'dust'].map(
    (k) => new THREE.Color(PAL[k]),
  );
  return (o, d, h) => {
    const patch = noise(d.x * 2.7 + 1, d.y * 2.7 + 8, d.z * 2.7);
    const fine = noise(d.x * 9, d.y * 9 + 4, d.z * 9);
    o.copy(rust).lerp(ochre, clamp(fine * 1.5 - 0.35));
    o.lerp(dark, clamp((0.5 - patch) * 7) * 0.8);
    o.lerp(pale, clamp((patch - 0.55) * 5) * 0.6 + clamp(h * 0.4 - 0.1) * 0.55);
    o.lerp(dark, clamp(-h * 0.75 - 0.12) * 0.75);
  };
}

export function* makePlanet(scene) {
  for (const k in PAL.outdoor) T[k].flatShading = true;
  T.tent.side = T.band.side = THREE.DoubleSide;
  const {
    g,
    spot,
    pen: o,
    many,
  } = yield* makeGround(scene, { heightAt, paint: painter(), detail: 64 });
  const dir = V();
  const free = (a, z, pad = 0) =>
    !ROOM_AT.some((r) => near(a, r) * R < 6.4 + pad && z > -7 - pad && z < 5.4) &&
    Math.abs(z - TRACK_Z) > 1.55 + pad;

  /* 岩柱與方山：水平岩層，像紀念碑谷 */
  const strata = draw(64, 512, (c, w, h) => {
    let y = 0;
    for (let i = 0; y < h; i++) {
      const t = 10 + hash(i, 4, 4) * 34;
      c.fillStyle = PAL.strata[Math.floor(hash(i, 2, 7) * 5)];
      c.fillRect(0, y, w, t);
      y += t;
    }
  });
  const rock = new THREE.MeshStandardMaterial({ map: strata, flatShading: true, roughness: 1 });
  const butte = (points, seg) =>
    new THREE.LatheGeometry(
      points.map((p) => new THREE.Vector2(...p)),
      seg,
    );
  /* 把轉出來的圓柱敲得不規則 */
  const chip = (geo2, seed) => {
    const p = geo2.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const a = Math.round((Math.atan2(x, z) + Math.PI) * 5) % 31;
      const k = 0.8 + hash(a, Math.round(y * 1.3), seed) * 0.4;
      p.setXYZ(i, x * k, y + (hash(a, seed, 3) - 0.5) * 0.16 * Math.min(1, y), z * k);
    }
    geo2.computeVertexNormals();
    return geo2;
  };
  const shapes = [
    butte(
      [
        [1.5, -0.3],
        [1.18, 0.3],
        [0.98, 0.52],
        [0.9, 1.5],
        [0.8, 1.56],
        [0.78, 1.9],
        [0, 1.94],
      ],
      9,
    ),
    butte(
      [
        [1.3, -0.3],
        [0.86, 0.36],
        [0.62, 0.62],
        [0.52, 1.5],
        [0.42, 2.2],
        [0.3, 2.7],
        [0, 2.78],
      ],
      8,
    ),
    butte(
      [
        [2.1, -0.3],
        [1.72, 0.24],
        [1.5, 0.36],
        [1.42, 0.92],
        [0, 0.98],
      ],
      11,
    ),
  ].map((s, i) => chip(s, i + 2));
  const cliffs = [[], [], []];
  const all = [];
  for (let i = 0; i < 1500 && all.length < 84; i++) {
    const a = rnd(Math.PI * 2);
    const z = rnd() > 0.12 ? rnd(-13.5, -6.2) : rnd(8.6, 15.5);
    const s = z > 0 ? rnd(0.35, 0.7) : rnd(0.8, 1.75);
    if (!free(a, z, 1.2 * s)) continue;
    // 帳篷正後方留白，木桿的剪影才清楚
    if (z < 0 && ROOM_AT.some((r) => near(a, r) < 0.17)) continue;
    if (dirOf(a, z, dir).angleTo(CANYON.mid) * R < 9.5 || dir.angleTo(PEAK) * R < 6) continue;
    if (all.some((b) => near(a, b.a) * R < 1.5 * (s + b.s) && Math.abs(z - b.z) < 1.5 * (s + b.s)))
      continue;
    const b = { a, z, s, y: rnd(6), k: rnd(0.8, 1.3) };
    all.push(b);
    cliffs[Math.floor(rnd(3))].push(b);
  }
  cliffs.forEach((list, i) =>
    many(
      shapes[i],
      rock,
      list.map((b) => () => {
        spot(o, b.a, b.z, -0.15, b.y);
        o.scale.set(b.s, b.s * b.k, b.s);
      }),
    ),
  );
  const clear = (a, z, pad) =>
    !all.some((b) => near(a, b.a) * R < b.s * 1.5 + pad && Math.abs(z - b.z) < b.s * 1.5 + pad);

  /* 碎石 */
  const stones = [];
  for (let i = 0; i < 3600; i++) {
    const a = rnd(Math.PI * 2);
    const z = i % 3 ? rnd(-7, 9.5) : rnd(-18, 18);
    if (!free(a, z)) continue;
    const clump = noise(Math.sin(a) * 12, Math.cos(a) * 12, z * 0.6);
    if (clump < 0.42) continue;
    stones.push({ a, z, s: 0.25 + rnd() ** 5 * 1.7, y: rnd(6), k: rnd(0.55, 0.95) });
  }
  [T.rock, T.rockD].forEach((mat, i) =>
    many(
      new THREE.DodecahedronGeometry(0.3, 0),
      mat,
      stones
        .filter((_, n) => n % 2 === i)
        .map((t) => () => {
          spot(o, t.a, t.z, 0.05 * t.s, t.y);
          o.rotateX(t.y);
          o.scale.set(t.s, t.s * t.k, t.s * 1.15);
        }),
    ),
  );

  /* 遠方的小營地 */
  const camps = [];
  for (let i = 0; i < 2600 && camps.length < 44; i++) {
    const a = rnd(Math.PI * 2);
    const z = rnd() > 0.35 ? rnd(-9.5, -5.6) : rnd(-4, 2.6);
    if (!free(a, z, 0.6) || !clear(a, z, 0.9)) continue;
    if (camps.some((c) => near(c.a, a) * R < 2 && Math.abs(c.z - z) < 1.9)) continue;
    if (noise(Math.sin(a) * 5, Math.cos(a) * 5, 3) < 0.36) continue;
    camps.push({ a, z, s: rnd(0.8, 1.2), y: rnd(-0.6, 0.6) });
  }
  const camp = (geo2, mat, cast) =>
    many(
      geo2,
      mat,
      camps.map((c) => () => {
        spot(o, c.a, c.z, -0.03, c.y);
        o.scale.setScalar(c.s);
      }),
      cast,
    );
  camp(new THREE.ConeGeometry(0.8, 1.7, 12, 1, true).translate(0, 0.85, 0), T.tent);
  camp(new THREE.CylinderGeometry(0.6, 0.71, 0.24, 12, 1, true).translate(0, 0.33, 0), T.band);
  camp(new THREE.ConeGeometry(0.3, 0.62, 12, 1, true).translate(0, 1.42, 0), T.band);
  camp(
    mergeGeometries(
      Array.from({ length: 6 }, (_, i) =>
        new THREE.CylinderGeometry(0.018, 0.022, 0.62, 5)
          .translate(0, 0.2, 0)
          .rotateX(0.42)
          .rotateY((i / 6) * Math.PI * 2)
          .translate(0, 1.62, 0),
      ),
    ),
    W.woodD,
  );
  camp(
    new THREE.ShapeGeometry(
      new THREE.Shape([
        new THREE.Vector2(-0.2, 0),
        new THREE.Vector2(0.2, 0),
        new THREE.Vector2(0, 0.85),
      ]),
    )
      .rotateX(-0.44)
      .translate(0, 0.03, 0.8),
    T.window,
    false,
  );

  /* 車子來回壓出來的路：順著球面鋪一條帶子，胎痕畫在貼圖上 */
  const half = 1.32;
  const bed = Array.from({ length: 9 }, (_, i) => {
    const z = -half + (i / 8) * half * 2;
    return new THREE.Vector2(Math.sqrt((R + GROUND + 0.025) ** 2 - (TRACK_Z + z) ** 2), z);
  });
  const tread = draw(256, 512, (c, w, h) => {
    const fade = c.createLinearGradient(0, 0, 0, h);
    for (const [at, k] of [
      [0, 0],
      [0.12, 0.55],
      [0.5, 0.42],
      [0.88, 0.55],
      [1, 0],
    ])
      fade.addColorStop(at, `rgba(${PAL.road},${k})`);
    c.fillStyle = fade;
    c.fillRect(0, 0, w, h);
    for (const y of [0.225, 0.775]) {
      c.fillStyle = `rgba(${PAL.rut},.42)`;
      c.fillRect(0, (y - 0.062) * h, w, 0.124 * h);
      c.fillStyle = `rgba(${PAL.rut},.6)`;
      for (let k = 0; k < 8; k++) {
        const x = (k / 8) * w;
        for (const s of [-1, 1]) {
          c.beginPath();
          c.moveTo(x, y * h);
          c.lineTo(x + 14, y * h);
          c.lineTo(x + 32, (y + s * 0.056) * h);
          c.lineTo(x + 18, (y + s * 0.056) * h);
          c.fill();
        }
      }
    }
  });
  tread.wrapS = THREE.RepeatWrapping;
  tread.repeat.x = 110;
  const road = mesh(
    g,
    new THREE.LatheGeometry(bed, 300).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({
      map: tread,
      transparent: true,
      depthWrite: false,
      roughness: 1,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
    0,
    0,
    TRACK_Z,
  );
  road.castShadow = false;
  road.scale.z = -1;

  /* 路邊的小燈樁 */
  const posts = Array.from({ length: 62 }, (_, i) => ({
    a: ((i >> 1) / 31) * Math.PI * 2 + 0.06,
    z: TRACK_Z + (i % 2 ? 1.75 : -1.62),
  })).filter((p) => p.z > TRACK_Z || !ROOM_AT.some((r) => near(p.a, r) < 0.08));
  const post = (lift) => (p) => () => spot(o, p.a, p.z, lift);
  many(new THREE.CylinderGeometry(0.035, 0.05, 0.6, 6), W.steelD, posts.map(post(0.26)));
  many(new THREE.SphereGeometry(0.075, 10, 8), T.window, posts.map(post(0.6)), false);

  /* 站牌：木板釘在兩根木樁上 */
  const extra = group(g);
  ROOM_AT.forEach((roomAt, i) => {
    const s = group(extra);
    spot(s, roomAt - 0.27, 2.75, -0.05, 0.12);
    for (const x of [-0.72, 0.72])
      cyl(s, 0.06, 0.075, 1.75, W.woodD, x, 0.85, 0, 7).rotation.z = x * 0.05;
    const plank = group(s, 0, 1.2, 0.08);
    plank.rotation.z = -0.03;
    box(plank, 1.95, 0.66, 0.07, W.wood, 0, 0, 0, 0.03);
    mesh(
      plank,
      new THREE.PlaneGeometry(1.86, 0.58),
      lit(
        draw(640, 200, (c, w, h) => {
          c.fillStyle = '#a9835a';
          c.fillRect(0, 0, w, h);
          c.fillStyle = 'rgba(70,38,20,.3)';
          for (let k = 0; k < 7; k++) c.fillRect(0, 14 + k * 29 + ((k * 37) % 11), w, 2);
          c.fillStyle = '#2a1a12';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          fitText(c, tr('signs')[i], w / 2, h / 2 + 6, w - 60, 104, SERIF);
        }),
        '#c9c0b8',
      ),
      0,
      0,
      0.04,
    ).castShadow = false;
  });
  bake(extra);

  /* 塵捲風，放在兩站之間的地平線上 */
  const devils = [
    [0.64, -7.2, 5.4],
    [1.9, -6.4, 4.6],
    [-0.75, -7.6, 6],
  ].map(([a, z, h]) => spot(makeDevil(g, h), a, z, 0, 0, true));

  return {
    g,
    spot,
    air: makeAir(scene, 1.12),
    tick: (t) => devils.forEach((x, i) => x.tick(t + i * 4)),
  };
}
