// 我的車：一台多邊形不鏽鋼皮卡。尺寸照實車的公尺數建模，再整台縮小放進微縮世界。
// 車頭朝 +x，車頂朝 +y，駕駛座在 -z（左駕）。
// 對外是「交通工具」介面，跟地球的列車一樣：update／seat／look／inside（見 createWorld.js）
import * as THREE from 'three';
import {
  PAL,
  V,
  W,
  group,
  mesh,
  box,
  cyl,
  live,
  bake,
  draw,
  lit,
  plane,
  softDot,
  tr,
  fitText,
  SANS,
  SERIF,
  clamp,
  reduced,
  rod,
} from '../kit.js';
import { TRACK_Z, flyAlong } from '../ground.js';
import { TILT, TRACK_R } from './planet.js';
import { makeDust } from './dust.js';

const SCALE = 0.8;
const WHEEL = 0.45;

/* 給金屬反射用的天色：地平線亮、天頂和地面暗 */
function desertEnv(renderer) {
  const map = draw(16, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    for (const [at, color] of [
      [0, 0],
      [0.3, 1],
      [0.45, 2],
      [0.52, 3],
      [0.6, 4],
      [1, 5],
    ])
      g.addColorStop(at, PAL.env[color]);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  map.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromEquirectangular(map).texture;
  pm.dispose();
  return env;
}

/* 一片一片的平面，不共用頂點，折線才會銳利 */
function panels(parent, mat, polys) {
  const p = [];
  for (const poly of polys)
    for (let i = 1; i < poly.length - 1; i++) p.push(...poly[0], ...poly[i], ...poly[i + 1]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2));
  geo.computeVertexNormals();
  return mesh(parent, geo, mat);
}
const both = (polys) => [...polys, ...polys.map((q) => q.map(([x, y, z]) => [x, y, -z]))];

/* 側面兩條主線：腰線（最寬的折線）與車頂線，都是 [x, y, 半寬] */
const BELT = [
  [2.8, 0.98, 0.9],
  [1.62, 1.03, 0.99],
  [0.28, 1.1, 1.0],
  [-2.8, 1.24, 0.96],
];
const RIDGE = [
  [2.72, 1.04, 0.84],
  [1.62, 1.27, 0.79],
  [0.28, 1.79, 0.62],
  [-2.74, 1.31, 0.87],
];
const on = (line, x) => {
  let i = 0;
  while (i < 2 && x < line[i + 1][0]) i++;
  const [a, b] = [line[i], line[i + 1]];
  const k = (x - a[0]) / (b[0] - a[0]);
  return [x, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
};
/* 上半側面的一點：t=0 在腰線，t=1 在車頂線；out 是往外浮多少 */
const face = (x, t, out = 0) => {
  const a = on(BELT, x);
  const b = on(RIDGE, x);
  return [x, a[1] + (b[1] - a[1]) * t + out * 0.4, a[2] + (b[2] - a[2]) * t + out];
};
/* 下半側面的一點：t=0 在腰線，t=1 在底邊 */
const low = (x, t, out = 0) => {
  const a = on(BELT, x);
  return [x, a[1] + (0.54 - a[1]) * t, a[2] - 0.05 * t + out];
};

/* ground 是火星本身：車輪揚起的沙塵要留在地上 */
export function makeTruck(scene, renderer, ground) {
  const g = group(scene);
  g.rotation.order = 'ZYX';
  const seat = group(g);
  seat.scale.setScalar(SCALE);
  const envMap = desertEnv(renderer);
  const side = THREE.DoubleSide;
  const steel = new THREE.MeshStandardMaterial({
    color: '#c9ccd2',
    metalness: 0.78,
    roughness: 0.56,
    envMap,
    envMapIntensity: 1.1,
    side,
  });
  const glass = new THREE.MeshStandardMaterial({
    color: '#0d1016',
    metalness: 0.6,
    roughness: 0.12,
    envMap,
    envMapIntensity: 0.9,
    side,
  });
  const black = new THREE.MeshStandardMaterial({ color: '#17171a', roughness: 0.85, side });
  const seam = new THREE.MeshStandardMaterial({ color: '#55585f', roughness: 0.7, side });
  const white = new THREE.MeshBasicMaterial({ color: '#fff6e6' });
  const red = new THREE.MeshBasicMaterial({ color: '#ff4a34' });

  const frame = group(seat); // 任何視角都看得到：引擎蓋、底盤、輪子
  const body = group(seat); // 從外面看的車殼
  const cabin = group(seat); // 坐進去才出現的內裝
  const mirror = ([x, y, z]) => [x, y, -z];
  const across = (a, b) => [a, b, mirror(b), mirror(a)];

  /* 車殼 */
  panels(frame, steel, [across(RIDGE[0], RIDGE[1])]);
  panels(
    body,
    steel,
    both([
      [low(2.8, 0), low(1.62, 0), low(1.62, 1), [2.72, 0.54, 0.84]],
      [low(1.62, 0), low(0.28, 0), low(0.28, 1), low(1.62, 1)],
      [low(0.28, 0), low(-2.8, 0), [-2.68, 0.54, 0.9], low(0.28, 1)],
      [face(2.8, 0), RIDGE[0], face(1.62, 1), face(1.62, 0)],
      [face(1.62, 0), face(1.62, 1), face(0.28, 1), face(0.28, 0)],
      [face(0.28, 0), face(0.28, 1), RIDGE[3], BELT[3]],
    ]).concat([
      across(on(RIDGE, -0.95), RIDGE[3]), // 後斗的捲門
      across(RIDGE[3], BELT[3]),
      across(BELT[3], [-2.8, 0.72, 0.93]),
    ]),
  );
  panels(body, glass, [across(RIDGE[1], RIDGE[2]), across(RIDGE[2], on(RIDGE, -0.95))]);
  panels(
    body,
    glass,
    both([
      [face(1.34, 0.12, 0.008), face(0.28, 0.9, 0.008), face(0.28, 0.12, 0.008)],
      [
        face(0.28, 0.12, 0.008),
        face(0.28, 0.9, 0.008),
        face(-0.98, 0.88, 0.008),
        face(-1.5, 0.12, 0.008),
      ],
    ]),
  );
  // 門縫、B 柱、捲門的橫紋
  const strip = (x, t0, t1, w, f) => [
    f(x - w, t0, 0.012),
    f(x + w, t0, 0.012),
    f(x + w, t1, 0.012),
    f(x - w, t1, 0.012),
  ];
  panels(
    body,
    seam,
    both([
      strip(1.2, 0, 0.9, 0.009, low),
      strip(-0.12, 0, 0.9, 0.009, low),
      strip(-1.32, 0, 0.5, 0.009, low),
      strip(-0.12, 0.05, 0.92, 0.03, face),
    ]),
  );
  for (let i = 0; i < 9; i++) {
    const [x, y, z] = on(RIDGE, -1.1 - i * 0.18);
    box(body, 0.014, 0.012, z * 1.9, seam, x, y + 0.002, 0).castShadow = false;
  }
  // 頭燈、尾燈各是一整條細線
  const nose = [
    [2.8, 0.98, 0.9],
    [2.84, 0.82, 0.88],
    [2.7, 0.52, 0.84],
  ];
  panels(body, black, [
    across(nose[0], nose[1]),
    across(nose[1], nose[2]),
    across(RIDGE[0], BELT[0]),
  ]);
  box(body, 0.03, 0.035, 1.72, white, 2.8, 1.02, 0).castShadow = false;
  for (const z of [-0.68, 0.68])
    box(body, 0.03, 0.06, 0.24, white, 2.835, 0.83, z).castShadow = false;
  panels(body, black, [across([-2.8, 0.72, 0.93], [-2.66, 0.52, 0.86])]);
  box(body, 0.03, 0.05, 1.8, red, -2.8, 1.2, 0).castShadow = false;

  /* 底盤、輪拱、輪子 */
  box(frame, 5.0, 0.2, 1.6, black, 0, 0.5, 0);
  const axle = [1.82, -1.82];
  const arch = [
    [-0.7, 0.5],
    [-0.62, 0.86],
    [-0.34, 1.02],
    [0.34, 1.02],
    [0.62, 0.86],
    [0.7, 0.5],
  ];
  for (const x of axle) {
    panels(body, black, both([arch.map(([dx, y]) => [x + dx, y, 1.012])]));
    panels(
      body,
      black,
      both(
        arch.slice(1).map(([dx, y], i) => {
          const [px, py] = arch[i];
          return [
            [x + px, py, 0.9],
            [x + dx, y, 0.9],
            [x + dx, y, 1.012],
            [x + px, py, 1.012],
          ];
        }),
      ),
    );
  }
  const wheels = axle.flatMap((x) =>
    [-0.9, 0.9].map((z) => {
      const w = live(group(frame, x, WHEEL, z));
      const tyre = cyl(w, WHEEL, WHEEL, 0.3, black, 0, 0, 0, 24);
      tyre.rotation.x = Math.PI / 2;
      const cover = cyl(w, 0.31, 0.31, 0.32, seam, 0, 0, 0, 7);
      cover.rotation.x = Math.PI / 2;
      const hub = cyl(w, 0.1, 0.1, 0.335, black, 0, 0, 0, 7);
      hub.rotation.x = Math.PI / 2;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const lug = box(w, 0.07, 0.035, 0.31, black, Math.cos(a) * WHEEL, Math.sin(a) * WHEEL, 0);
        lug.rotation.z = a + Math.PI / 2;
      }
      return w;
    }),
  );
  wheels.forEach((w) => bake(w));

  /* 內裝：一整片儀表台、方形方向盤、中間一塊大螢幕 */
  const trim = new THREE.MeshStandardMaterial({ color: '#2a2a2d', roughness: 0.8, side });
  const pale = new THREE.MeshStandardMaterial({ color: '#b9b2a6', roughness: 0.9, side });
  panels(cabin, pale, [
    across([1.6, 1.12, 0.93], [0.98, 1.06, 0.93]),
    across([0.98, 1.06, 0.93], [0.94, 0.94, 0.93]),
  ]);
  panels(cabin, trim, [across([0.94, 0.94, 0.93], [1.1, 0.5, 0.9])]);
  box(cabin, 0.02, 0.02, 1.8, W.lamp, 0.955, 0.985, 0).castShadow = false;
  for (const s of [-1, 1]) {
    const p = (x, y, z) => V(x, y, z * s);
    rod(cabin, p(1.66, 1.2, 0.86), p(0.28, 1.76, 0.62), 0.045, trim);
    rod(cabin, p(0.28, 1.76, 0.62), p(-1.5, 1.5, 0.72), 0.045, trim);
    rod(cabin, p(-0.42, 1.0, 0.95), p(-0.34, 1.68, 0.66), 0.055, trim);
    panels(cabin, trim, [
      [
        [1.66, 1.03, 0.97 * s],
        [-1.5, 1.05, 0.97 * s],
        [-1.5, 1.05, 0.86 * s],
        [1.66, 1.03, 0.88 * s],
      ],
    ]);
    panels(cabin, pale, [
      [
        [1.66, 1.03, 0.88 * s],
        [-1.5, 1.05, 0.86 * s],
        [-1.5, 0.5, 0.86 * s],
        [1.66, 0.5, 0.86 * s],
      ],
    ]);
  }
  rod(cabin, V(0.28, 1.77, -0.64), V(0.28, 1.77, 0.64), 0.04, trim);
  const yoke = new THREE.CatmullRomCurve3(
    [
      [-0.17, 0.1],
      [-0.1, 0.135],
      [0.1, 0.135],
      [0.17, 0.1],
      [0.185, 0],
      [0.17, -0.09],
      [0.1, -0.125],
      [-0.1, -0.125],
      [-0.17, -0.09],
      [-0.185, 0],
    ].map(([z, y]) => V(0, y, z)),
    true,
  );
  const wheel = live(group(cabin, 0.7, 1.06, -0.4));
  wheel.rotation.z = -0.3;
  mesh(wheel, new THREE.TubeGeometry(yoke, 60, 0.018, 8, true), black);
  box(wheel, 0.03, 0.045, 0.34, black, 0.01, 0, 0);
  box(wheel, 0.05, 0.1, 0.12, trim, 0.01, 0, 0, 0.02);
  rod(cabin, V(0.68, 1.09, -0.42), V(1.02, 0.98, -0.42), 0.03, trim);
  // 螢幕：這條路線和目前開到哪裡
  let at = 0;
  const screen = draw(640, 380, (c, w, h) => {
    c.fillStyle = '#17120f';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = PAL.dust;
    c.lineWidth = 5;
    const X = (k) => 90 + k * 230;
    const Y = (k) => 220 - Math.sin(k * 2.1 + 0.4) * 34;
    c.setLineDash([14, 10]);
    c.beginPath();
    for (let k = -0.4; k <= 2.4; k += 0.1) c.lineTo(X(k), Y(k));
    c.stroke();
    c.setLineDash([]);
    c.textAlign = 'center';
    tr('signs').forEach((name, i) => {
      const [x, y] = [X(i), Y(i)];
      const here = Math.round(at) === i;
      c.fillStyle = here ? '#ffdf9f' : PAL.star;
      c.beginPath();
      c.moveTo(x, y - 62);
      c.lineTo(x + 28, y - 14);
      c.lineTo(x - 28, y - 14);
      c.fill();
      c.fillStyle = '#edeae3';
      fitText(c, name, x, y + 60, 190, 30, SERIF);
    });
    const k = Math.min(2.4, Math.max(-0.4, at));
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(X(k), Y(k), 12, 0, 7);
    c.fill();
    c.fillStyle = PAL.dust;
    c.font = `500 26px ${SANS}`;
    c.fillText(tr('map'), w / 2, 56);
  });
  const slab = group(cabin, 0.86, 1.2, 0.08);
  slab.rotation.set(0, -Math.PI / 2 - 0.3, 0);
  box(slab, 0.56, 0.35, 0.025, black, 0, 0, 0, 0.012);
  plane(slab, 0.53, 0.315, lit(screen, '#e0e0e0'), 0, 0, 0.0135);
  bake(cabin);
  cabin.traverse((o) => {
    o.castShadow = o.receiveShadow = false;
  });

  const glow = live(
    new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softDot,
        color: '#ffe9c4',
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
      }),
    ),
  );
  glow.position.set(2.95, 0.98, 0);
  glow.scale.set(1.5, 0.9, 1);
  body.add(glow);
  bake(body);
  bake(frame);
  cabin.visible = false;

  const raise = makeDust(ground, TRACK_R, TRACK_Z);
  const eyeAt = V(-0.16, 1.4, -0.4); // 駕駛的眼睛
  /* 目前在第幾座帳篷附近，更新車上的地圖 */
  const chart = (k) => {
    if (Math.abs(k - at) < 0.03) return;
    at = k;
    screen.redraw();
  };
  let turned = 0;
  return {
    /* 畫面動，車就跟著開；fly 是離開火星後在航線上的位置 */
    update({ dt, rest, fly, curve, show, spin, stop }) {
      const speed = dt ? (spin - turned) / dt : 0;
      turned = spin;
      g.visible = show;
      if (fly > 0.0005) flyAlong(g, curve, fly, TILT * (1 - clamp(fly * 12)));
      else {
        const bump = reduced ? 0 : Math.sin(spin * 90) * 0.012 * clamp(Math.abs(speed) * 3);
        const r = TRACK_R + 0.03 + bump;
        g.position.set(Math.sin(rest) * r, Math.cos(rest) * r, TRACK_Z);
        g.rotation.set(TILT, 0, -rest + bump * 0.6);
      }
      const rolled = spin * TRACK_R;
      for (const w of wheels) w.rotation.z = -rolled / (WHEEL * SCALE);
      wheel.rotation.x = Math.sin(rolled * 0.35) * 0.16;
      chart(stop);
      raise(dt, rest + spin - (1.9 * SCALE) / TRACK_R, speed, show && !reduced && fly < 0.02);
    },
    /* 駕駛的眼睛在哪裡、面向哪邊 */
    seat(eye, facing) {
      g.updateMatrixWorld(true);
      seat.localToWorld(eye.copy(eyeAt));
      g.getWorldQuaternion(facing);
    },
    look: (narrow) => [narrow ? -1.42 : -1.2, -0.1],
    inside(yes) {
      cabin.visible = yes;
      body.visible = !yes;
    },
  };
}
