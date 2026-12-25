// 3D 世界的共用工具：材質、造型、貼圖、補間
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, ease } from './motion.js';

export { clamp, lerp, ease };

export const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const SEED = 7;
let seed = SEED; // 固定亂數，每次打開長得一樣
export const rnd = (a = 1, b) => {
  seed = (seed * 16807) % 2147483647;
  const r = seed / 2147483647;
  return b === undefined ? r * a : a + r * (b - a);
};
export const pick = (a) => a[Math.floor(rnd(a.length))];

/* ───────── 一顆星球一套：配色、材質、亂數 ─────────
   PAL 配色（各星球的 palette.js）、T 戶外材質、W 室內材質，都是「現在換上的那一套」。
   飛行途中兩顆星球會同時出現，各用各的材質才不會互相染色 */
export const PAL = {};
export const T = {};
export const W = {};
export const BG = '#1c1b19'; // 太空的底色，每顆星球都一樣

const S = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
const outdoor = (palette) => {
  const made = { window: new THREE.MeshBasicMaterial({ color: '#ffd98f' }) };
  for (const name in palette.outdoor) made[name] = S(palette.outdoor[name], { roughness: 0.92 });
  return made;
};
const indoor = (palette) => ({
  wood: S('#8f7657'),
  woodD: S('#5d4a37'),
  paper: S('#e8e1d3'),
  white: S('#f6f3ec'),
  ink: S('#262420'),
  main: S(palette.main),
  light: S(palette.light),
  deep: S(palette.deep),
  leaf: S(palette.leaf),
  metal: S('#a9a59b', { roughness: 0.8, metalness: 0.1 }),
  brass: S('#c8a565', { roughness: 0.4, metalness: 0.4 }),
  yolk: S('#e2b25c'),
  steelD: S('#4b4a48', { roughness: 0.5 }),
  lamp: new THREE.MeshBasicMaterial({ color: '#ffdf9f' }),
  led: new THREE.MeshBasicMaterial({ color: palette.tint }),
});

const swap = (live, next) => {
  for (const key in live) delete live[key];
  Object.assign(live, next);
};
let worn = null;
const wear = (outfit) => {
  worn = outfit;
  swap(PAL, outfit.colors);
  swap(T, outfit.outdoor);
  swap(W, outfit.indoor);
};
/* 回傳 dress(fn)：換上這顆星球的那一套做完 fn，再換回原本的 */
export function makeOutfit(palette) {
  const own = {
    colors: palette,
    outdoor: outdoor(palette),
    indoor: indoor(palette),
    seed: SEED,
    dress(fn) {
      if (worn === own) return fn();
      const [before, keep] = [worn, seed];
      wear(own);
      seed = own.seed;
      try {
        return fn();
      } finally {
        own.seed = seed;
        seed = keep;
        wear(before);
      }
    },
  };
  return own.dress;
}
worn = { colors: {}, outdoor: {}, indoor: {}, dress: (fn) => fn() }; // 還沒有星球的時候

/* 兩顆星球的顏色混在一起，k 是 b 佔多少 */
const other = new THREE.Color();
export const blend = (color, a, b, k) => color.set(a).lerp(other.set(b), k);

/* 分步做的工作（generator）一口氣做完 */
export function finish(steps) {
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}

export const group = (parent, x = 0, y = 0, z = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent?.add(g);
  return g;
};
export const mesh = (parent, geo, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent?.add(m);
  return m;
};
export const box = (p, w, h, d, mat, x, y, z, r = 0) =>
  mesh(
    p,
    r
      ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1))
      : new THREE.BoxGeometry(w, h, d),
    mat,
    x,
    y,
    z,
  );
export const cyl = (p, r1, r2, h, mat, x, y, z, seg = 24) =>
  mesh(p, new THREE.CylinderGeometry(r1, r2, h, seg), mat, x, y, z);
export const ball = (p, r, mat, x, y, z, sx = 1, sy = 1, sz = 1) =>
  mesh(p, new THREE.SphereGeometry(r, 24, 16).scale(sx, sy, sz), mat, x, y, z);
/* 兩點之間拉一根棍子 */
export function rod(parent, a, b, r, mat, r2 = r, seg = 8) {
  const d = b.clone().sub(a);
  const m = mesh(parent, new THREE.CylinderGeometry(r2, r, d.length(), seg), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  return m;
}
export const live = (o) => {
  o.userData.live = true;
  return o;
}; // 會動的東西，不合併

/* 把不會動的零件依材質併成一塊，幾百個零件剩十幾次繪製 */
export function bake(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(),
    bins = new Map(),
    gone = [];
  (function walk(o) {
    if (o.userData.live) return;
    if (o.isMesh && !Array.isArray(o.material)) {
      const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(
        new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld),
      );
      for (const k of Object.keys(g.attributes))
        if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      const key = o.material.uuid + (o.castShadow ? 1 : 0);
      if (!bins.has(key)) bins.set(key, { mat: o.material, cast: o.castShadow, list: [] });
      bins.get(key).list.push(g);
      gone.push(o);
    }
    o.children.forEach(walk);
  })(root);
  gone.forEach((o) => {
    [...o.children].forEach((c) => o.parent.attach(c));
    o.removeFromParent();
  });
  for (const { mat, cast, list } of bins.values())
    mesh(root, mergeGeometries(list), mat).castShadow = cast;
}

/* 畫在貼圖上的文字來自 i18n 字典的 scene.*；換語言時整批重畫 */
let translate = (key) => key;
export const setTranslator = (fn) => {
  translate = fn;
};
export const tr = (key) => translate(`scene.${key}`);

const redraws = new Set();
export const redrawAll = () => redraws.forEach((t) => t.redraw());
/* 英文比較長，放不下就縮小字級 */
export function fitText(g, text, x, y, max, size, font, weight = 600) {
  let s = size;
  do {
    g.font = `${weight} ${s}px ${font}`;
    s -= 2;
  } while (g.measureText(text).width > max && s > 12);
  g.fillText(text, x, y);
}
export function draw(w, h, fn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d'),
    t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const { dress } = worn; // 之後重畫也要用這顆星球的顏色
  t.redraw = () => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.clearRect(0, 0, w, h);
    dress(() => fn(g, w, h));
    t.needsUpdate = true;
  };
  t.redraw();
  redraws.add(t);
  return t;
}
export const SERIF = '"Noto Serif TC",serif',
  SANS = '"Noto Sans TC",sans-serif',
  MONO = 'ui-monospace,Menlo,Consolas,monospace';
export const textured = (map, o) => new THREE.MeshStandardMaterial({ map, roughness: 0.9, ...o });
export const lit = (map, color = '#ffffff') => new THREE.MeshBasicMaterial({ map, color });
export const plane = (p, w, h, mat, x, y, z) => {
  const m = mesh(p, new THREE.PlaneGeometry(w, h), mat, x, y, z);
  m.castShadow = false;
  return m;
};
export const planks = (n, base, line) => {
  const t = draw(512, 512, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      g.globalAlpha = 0.05 + ((i * 7) % 5) * 0.03;
      g.fillStyle = line;
      g.fillRect(0, (i * h) / n, w, h / n);
      g.globalAlpha = 0.5;
      g.fillRect(0, (i * h) / n, w, 2);
      g.fillRect((i * 197) % w, (i * h) / n, 2, h / n);
    }
  });
  return t;
};
export const softDot = draw(64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  for (const [at, a] of [
    [0.12, 0.72],
    [0.28, 0.36],
    [0.48, 0.13],
    [0.72, 0.03],
  ])
    r.addColorStop(at, `rgba(255,255,255,${a})`);
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
});

const tweens = new Set();
export const tween = (dur, fn) =>
  new Promise((done) => tweens.add({ t: 0, dur: reduced ? 0.01 : dur, fn, done }));
export const wait = (s) => tween(s, () => {});
export const runTweens = (dt) => {
  for (const w of tweens) {
    w.t += dt;
    const k = clamp(w.t / w.dur);
    w.fn(k);
    if (k === 1) {
      tweens.delete(w);
      w.done();
    }
  }
};

/* 重新建立世界之前歸零，不留上一次的補間和貼圖 */
export function resetKit() {
  seed = SEED;
  tweens.clear();
  redraws.clear();
}

/* 會彎的紙頁：k=0 平放右邊，k=1 翻到左邊 */
export function sheet(parent, w, h, front, back) {
  const N = 14,
    geo = new THREE.PlaneGeometry(w, h, N, 1).translate(w / 2, h / 2, 0),
    g = live(group(parent)),
    pos = geo.attributes.position;
  mesh(g, geo, front);
  back.side = THREE.BackSide;
  mesh(g, geo, back);
  g.set = (k) => {
    let x = 0,
      z = 0;
    const a = k * Math.PI;
    for (let i = 0; i <= N; i++) {
      for (const j of [i, i + N + 1]) {
        pos.setX(j, x);
        pos.setZ(j, z);
      }
      const th = a + Math.sin(a) * (0.5 - i / N) * 1.7;
      x += (Math.cos(th) * w) / N;
      z += (Math.sin(th) * w) / N;
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  };
  g.set(0);
  return g;
}
export const flipped = (t) => {
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.x = -1;
  return t;
};
