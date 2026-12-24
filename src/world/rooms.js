// 三個微縮房間。單位約等於公尺；x 向右、y 向上、z 朝鏡頭。
// 每個房間回傳：g、hots（可以點的東西）、walk（走進去的起點與範圍）、lamps（燈的位置）、update
import * as THREE from 'three';
import {
  V,
  W,
  SERIF,
  SANS,
  MONO,
  lerp,
  ease,
  rnd,
  pick,
  group,
  mesh,
  box,
  cyl,
  ball,
  live,
  bake,
  draw,
  textured,
  lit,
  plane,
  planks,
  softDot,
  tween,
  wait,
  sheet,
  flipped,
  tr,
  fitText,
} from './kit.js';

const FLOOR = 0.9; // 房間地板比星球表面高一點
const base = (parent, w, d, mat) => {
  const g = group(parent);
  box(g, w + 0.5, FLOOR + 0.9, d + 0.5, W.woodD, 0, FLOOR / 2 - 0.5, 0, 0.12);
  box(g, w, 0.08, d, mat, 0, FLOOR - 0.01, 0);
  return g;
};
const hotspot = (list, parent, w, h, d, x, y, z, label, act) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d));
  m.visible = false;
  m.position.set(x, y, z);
  live(m);
  parent.add(m);
  list.push({ m, label, act });
  return m;
};
const books = (p, x, y, z, w, n) => {
  let at = x;
  for (let i = 0; i < n && at < x + w; i++) {
    const t = rnd(0.045, 0.1),
      h = rnd(0.24, 0.36);
    const b = box(
      p,
      t,
      h,
      0.2,
      pick([W.indigo, W.sky, W.paper, W.ink, W.night, W.white]),
      at + t / 2,
      y + h / 2,
      z,
    );
    if (rnd() > 0.9) b.rotation.z = -0.14;
    at += t + 0.008;
  }
};
const plant = (p, x, y, z, s = 1) => {
  const g = group(p, x, y, z);
  g.scale.setScalar(s);
  cyl(g, 0.2, 0.15, 0.34, W.white, 0, 0.17, 0);
  for (let i = 0; i < 9; i++) {
    const l = mesh(
      g,
      new THREE.SphereGeometry(0.2, 12, 8).scale(0.55, 0.06, 1).translate(0, 0, 0.2),
      i % 2 ? W.leaf : W.indigo,
      0,
      0.36 + i * 0.05,
      0,
    );
    l.rotation.set(-0.7 + i * 0.05, i * 2.4, 0, 'YXZ');
  }
  return g;
};
const steamer = (p, x, y, z, n = 7, s = 1) => {
  const mat = Array.from(
    { length: n },
    () =>
      new THREE.SpriteMaterial({ map: softDot, transparent: true, depthWrite: false, opacity: 0 }),
  );
  const list = mat.map((m, i) => {
    const q = live(new THREE.Sprite(m));
    q.k = i / n;
    q.dx = rnd(-0.12, 0.12) * s;
    p.add(q);
    return q;
  });
  return (dt, power = 1) =>
    list.forEach((q) => {
      q.k = (q.k + dt * 0.28) % 1;
      q.position.set(x + q.dx + Math.sin(q.k * 7 + q.dx * 40) * 0.06 * s, y + q.k * 0.95 * s, z);
      q.scale.setScalar((0.14 + q.k * 0.42) * s);
      q.material.opacity = Math.sin(q.k * Math.PI) * 0.2 * power;
    });
};

/* ─────────── 工作室 ─────────── */
export function studio(parent) {
  const g = group(parent),
    hots = [],
    w = 7.4,
    d = 5.2;
  base(g, w, d, textured(planks(10, '#9b8262', '#4e3d2c')));
  const y0 = FLOOR + 0.03,
    back = -d / 2;
  // 牆：後牆開一扇大窗，左牆放書架
  box(g, 1.7, 3.2, 0.14, W.paper, -w / 2 + 0.85, y0 + 1.6, back);
  box(g, 2.5, 3.2, 0.14, W.paper, w / 2 - 1.25, y0 + 1.6, back);
  box(g, 3.2, 0.95, 0.14, W.paper, -0.4, y0 + 0.47, back);
  box(g, 3.2, 0.45, 0.14, W.paper, -0.4, y0 + 2.98, back);
  box(g, 0.14, 3.2, d, W.paper, -w / 2, y0 + 1.6, 0);
  for (const x of [-2, -0.93, 0.13, 1.2])
    box(g, 0.05, 1.85, 0.08, W.woodD, x, y0 + 1.85, back + 0.02);
  for (const y of [0.95, 1.85, 2.76]) box(g, 3.24, 0.05, 0.08, W.woodD, -0.4, y0 + y, back + 0.02);
  box(g, w + 0.1, 0.14, 0.2, W.woodD, 0, y0 + 3.26, back);
  box(g, 0.2, 0.14, d + 0.1, W.woodD, -w / 2, y0 + 3.26, 0);
  box(g, 3.4, 0.06, 0.32, W.wood, -0.4, y0 + 0.97, back + 0.2);
  // 書架
  for (let i = 0; i < 5; i++) {
    box(g, 0.34, 0.05, 2.5, W.wood, -w / 2 + 0.26, y0 + 0.35 + i * 0.55, -0.9);
    if (i < 4) {
      const s = group(g, -w / 2 + 0.28, y0 + 0.375 + i * 0.55, 0.3);
      s.rotation.y = Math.PI / 2;
      books(s, 0.05, 0, 0, i === 2 ? 1.3 : 2.3, 40);
    }
  }
  for (const z of [-2.13, 0.33]) box(g, 0.34, 2.6, 0.05, W.wood, -w / 2 + 0.26, y0 + 1.3, z);
  // 書桌
  const dz = back + 0.62;
  box(g, 3.7, 0.08, 1.0, W.wood, 1.35, y0 + 0.98, dz, 0.03);
  for (const x of [-0.4, 3.1])
    for (const z of [-0.4, 0.4]) box(g, 0.07, 0.96, 0.07, W.woodD, x, y0 + 0.48, dz + z);
  box(g, 0.75, 0.55, 0.8, W.white, 2.65, y0 + 0.62, dz);
  for (const y of [0.48, 0.74]) box(g, 0.2, 0.025, 0.03, W.brass, 2.65, y0 + y, dz + 0.42);
  // 螢幕：需求 → 平行開發 → 驗收
  let page = 1,
    tick = 0;
  const screens = [0, 1].map((side) =>
    draw(640, 400, (c, cw, ch) => {
      c.fillStyle = '#141a2b';
      c.fillRect(0, 0, cw, ch);
      c.fillStyle = '#7e9cd8';
      c.fillRect(0, 0, cw, 40);
      c.fillStyle = '#141a2b';
      c.font = `700 22px ${SANS}`;
      c.fillText(tr('studio.tabs')[page][side], 18, 28);
      if (page === 0) {
        c.font = `500 25px ${SANS}`;
        tr('studio.checks').forEach((s, i) => {
          const on = i < 2 + side * 2;
          c.strokeStyle = '#7e9cd8';
          c.lineWidth = 3;
          c.strokeRect(34, 82 + i * 74, 28, 28);
          if (on) {
            c.beginPath();
            c.moveTo(39, 96 + i * 74);
            c.lineTo(47, 104 + i * 74);
            c.lineTo(59, 86 + i * 74);
            c.stroke();
          }
          c.fillStyle = on ? '#edeae3' : '#7f879c';
          c.fillText(s, 84, 105 + i * 74);
        });
      }
      if (page === 1)
        for (let k = 0; k < 4; k++) {
          const x = (k % 2) * 320,
            y = 40 + (k >> 1) * 180;
          c.strokeStyle = '#2d4d8e';
          c.lineWidth = 2;
          c.strokeRect(x, y, 320, 180);
          for (let l = 0; l < 7; l++) {
            const n = (tick + k * 5 + side * 9 + l) * 53;
            c.fillStyle = l === 6 ? '#ffdf9f' : n % 3 ? '#7e9cd8' : '#edeae3';
            c.globalAlpha = 0.35 + l * 0.1;
            c.fillRect(x + 18 + (n % 3) * 16, y + 20 + l * 22, 60 + (n % 170), 9);
          }
          c.globalAlpha = 1;
        }
      if (page === 2) {
        c.font = `500 23px ${MONO}`;
        for (let l = 0; l < 6; l++) {
          const add = (l + side) % 3;
          c.fillStyle = add === 1 ? 'rgba(126,156,216,.28)' : 'transparent';
          c.fillRect(0, 62 + l * 38, cw, 34);
          c.fillStyle = '#a9c1f2';
          c.fillText(add === 1 ? '+' : ' ', 20, 87 + l * 38);
          c.fillStyle = '#edeae3';
          c.globalAlpha = 0.7;
          c.fillRect(54, 74 + l * 38, 130 + ((l * 97) % 330), 9);
          c.globalAlpha = 1;
        }
        c.fillStyle = '#ffdf9f';
        c.font = `700 30px ${SANS}`;
        c.fillText(tr('studio.results')[side], 34, 356);
      }
    }),
  );
  [
    [0.62, 0.16],
    [2.05, -0.16],
  ].forEach(([x, r], i) => {
    const m = group(g, x, y0 + 1.02, dz - 0.18);
    m.rotation.y = r;
    box(m, 1.36, 0.88, 0.06, W.ink, 0, 0.66, 0, 0.03);
    plane(m, 1.28, 0.8, lit(screens[i], '#d5d5d5'), 0, 0.66, 0.035);
    box(m, 0.07, 0.3, 0.05, W.steelD, 0, 0.15, -0.03);
    box(m, 0.4, 0.02, 0.24, W.steelD, 0, 0.01, 0);
  });
  box(g, 0.95, 0.035, 0.3, W.white, 1.3, y0 + 1.04, dz + 0.26, 0.015);
  for (let r = 0; r < 4; r++)
    for (let k = 0; k < 13; k++)
      box(
        g,
        0.055,
        0.02,
        0.05,
        k === 12 && r === 2 ? W.sky : W.paper,
        0.88 + k * 0.069,
        y0 + 1.067,
        dz + 0.16 + r * 0.066,
      );
  ball(g, 0.06, W.white, 1.98, y0 + 1.05, dz + 0.28, 0.8, 0.5, 1.2);
  cyl(g, 0.065, 0.055, 0.14, W.indigo, -0.18, y0 + 1.09, dz + 0.22);
  const mug = mesh(
    g,
    new THREE.TorusGeometry(0.045, 0.013, 8, 16),
    W.indigo,
    -0.25,
    y0 + 1.09,
    dz + 0.22,
  );
  mug.rotation.x = 0;
  const steam = steamer(g, -0.18, y0 + 1.17, dz + 0.22, 6, 0.45);
  // 檯燈
  cyl(g, 0.13, 0.15, 0.04, W.ink, 3.05, y0 + 1.04, dz - 0.2);
  const arm = cyl(g, 0.015, 0.015, 0.75, W.ink, 3.05, y0 + 1.4, dz - 0.13);
  arm.rotation.x = 0.2;
  const shade = mesh(
    g,
    new THREE.CylinderGeometry(0.07, 0.19, 0.2, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: '#2d4d8e', side: THREE.DoubleSide }),
    3.02,
    y0 + 1.76,
    dz,
  );
  shade.rotation.x = -0.35;
  const bulb = live(ball(g, 0.07, W.lamp.clone(), 3.02, y0 + 1.71, dz + 0.02));
  bulb.castShadow = false;
  // 椅子
  const chair = live(group(g, 1.35, y0, dz + 1.15));
  box(chair, 0.62, 0.1, 0.6, W.indigo, 0, 0.56, 0, 0.05);
  box(chair, 0.58, 0.72, 0.09, W.indigo, 0, 1.02, 0.29, 0.05);
  cyl(chair, 0.03, 0.03, 0.4, W.steelD, 0, 0.32, 0);
  for (let i = 0; i < 5; i++) {
    const l = box(
      chair,
      0.05,
      0.04,
      0.34,
      W.steelD,
      Math.sin(i * 1.257) * 0.16,
      0.1,
      Math.cos(i * 1.257) * 0.16,
    );
    l.rotation.y = i * 1.257;
    ball(chair, 0.04, W.ink, Math.sin(i * 1.257) * 0.31, 0.04, Math.cos(i * 1.257) * 0.31);
  }
  chair.rotation.y = 0.5;
  // 地毯、貓、白板、植物
  cyl(g, 1.35, 1.35, 0.03, W.night, -1.35, y0 + 0.01, 0.75, 48);
  cyl(g, 1.18, 1.18, 0.034, W.sky, -1.35, y0 + 0.012, 0.75, 48);
  cyl(g, 1.1, 1.1, 0.038, W.night, -1.35, y0 + 0.014, 0.75, 48);
  const cat = live(group(g, -1.45, y0 + 0.03, 0.85));
  cat.rotation.y = 0.5;
  const loaf = ball(cat, 0.27, W.ink, 0, 0.19, 0, 1.45, 0.78, 0.95);
  const ch = group(cat, 0.36, 0.33, 0.06);
  ball(ch, 0.155, W.ink, 0, 0, 0, 1, 0.88, 0.95);
  for (const s of [-1, 1]) {
    const e = mesh(ch, new THREE.ConeGeometry(0.055, 0.11, 4), W.ink, 0.02, 0.145, s * 0.08);
    e.rotation.x = s * 0.2;
  }
  const eyes = [-1, 1].map((s) => ball(ch, 0.022, W.yolk, 0.145, 0.02, s * 0.062, 0.5, 1, 1));
  const tail = mesh(
    cat,
    new THREE.TorusGeometry(0.26, 0.045, 8, 24, 2.4),
    W.ink,
    -0.14,
    0.07,
    0.12,
  );
  tail.rotation.set(Math.PI / 2, 0, 2.2);
  let awake = 0;
  const board = group(g, -w / 2 + 0.1, y0 + 1.75, 1.55);
  board.rotation.y = Math.PI / 2;
  box(board, 1.7, 1.1, 0.05, W.white, 0, 0, 0, 0.02);
  plane(
    board,
    1.6,
    1.0,
    textured(
      draw(640, 400, (c, cw, ch2) => {
        c.fillStyle = '#fbf9f4';
        c.fillRect(0, 0, cw, ch2);
        c.font = `600 44px ${SERIF}`;
        c.textAlign = 'center';
        tr('studio.board').forEach((s, i) => {
          c.fillStyle = ['#7e9cd8', '#c3d2ee', '#2d4d8e'][i];
          c.fillRect(38 + i * 200, 96, 164, 164);
          c.fillStyle = i === 2 ? '#fff' : '#1c2747';
          fitText(c, s, 120 + i * 200, 194, 148, 44, SERIF);
        });
        c.strokeStyle = '#2b2a26';
        c.lineWidth = 5;
        for (const x of [206, 406]) {
          c.beginPath();
          c.moveTo(x, 178);
          c.lineTo(x + 28, 178);
          c.lineTo(x + 18, 168);
          c.moveTo(x + 28, 178);
          c.lineTo(x + 18, 188);
          c.stroke();
        }
        c.fillStyle = '#2b2a26';
        fitText(c, tr('studio.note'), cw / 2, 326, cw - 60, 28, SANS, 500);
      }),
    ),
    0,
    0,
    0.03,
  );
  plant(g, 3.2, y0, 1.1, 1.5);
  plant(g, -1.75, y0 + 1.0, back + 0.2, 0.55);
  box(g, 0.32, 0.22, 0.24, W.sky, 0.9, y0 + 1.11, back + 0.2, 0.03);
  const pend = live(group(g, -1.75, y0 + 3.2, 0.35));
  cyl(pend, 0.008, 0.008, 0.62, W.ink, 0, -0.3, 0, 6);
  ball(pend, 0.2, W.lamp, 0, -0.72, 0, 1, 0.86, 1).castShadow = false;
  bake(g);

  let on = true;
  const r = {
    g,
    hots,
    floor: y0,
    walk: { at: V(0.1, 0, 2.2), look: [-0.12, -0.1], min: V(-2.9, 0, -1.2), max: V(3.2, 0, 2.3) },
    lamps: [V(-1.35, y0 + 2.0, 0.7), V(2.3, y0 + 1.95, dz + 0.9)],
    power: [6.5, 2.6],
    power1: 1,
  };
  hotspot(hots, g, 3.0, 1.0, 0.4, 1.35, y0 + 1.65, dz - 0.1, 'studio.screen', () => {
    page = (page + 1) % 3;
    screens.forEach((s) => s.redraw());
  });
  hotspot(hots, g, 0.5, 1.0, 0.6, 3.02, y0 + 1.5, dz, 'studio.lamp', () => {
    on = !on;
    bulb.material.color.set(on ? '#ffdf9f' : '#5d574c');
  });
  hotspot(hots, g, 1.1, 0.7, 0.8, -1.4, y0 + 0.35, 0.85, 'studio.cat', () => {
    awake = 3;
    tween(0.5, (k) => {
      cat.position.y = y0 + 0.03 + Math.sin(k * Math.PI) * 0.16;
    });
    return 'studio.meow';
  });
  hotspot(hots, g, 0.8, 1.4, 0.8, 1.35, y0 + 0.7, dz + 1.15, 'studio.chair', () => {
    const a = chair.rotation.y;
    tween(1.6, (k) => {
      chair.rotation.y = a + (1 - (1 - k) ** 3) * Math.PI * 2;
    });
  });
  let clock = 0;
  r.update = (dt, t) => {
    clock += dt;
    if (page === 1 && clock > 0.35) {
      clock = 0;
      tick++;
      screens.forEach((s) => s.redraw());
    }
    awake -= dt;
    eyes.forEach((e) => (e.scale.y = awake > 0 ? 1 : 0.12));
    loaf.scale.y = 1 + Math.sin(t * 1.8) * 0.025;
    tail.rotation.z = 2.2 + Math.sin(t * 1.1) * 0.12;
    steam(dt);
    pend.rotation.z = Math.sin(t * 0.8) * 0.02;
    r.power1 = on ? 1 : 0;
  };
  return r;
}

/* ─────────── 麵店 ─────────── */
export function noodleShop(parent) {
  const g = group(parent),
    hots = [],
    w = 7,
    d = 4.8;
  base(g, w, d, textured(planks(8, '#6d675c', '#2b2a26')));
  const y0 = FLOOR + 0.03,
    back = -d / 2;
  box(g, w, 3.1, 0.14, W.paper, 0, y0 + 1.55, back);
  box(g, 0.14, 3.1, d - 0.4, W.paper, -w / 2, y0 + 1.55, -0.2);
  box(g, w, 1.05, 0.05, W.indigo, 0, y0 + 0.52, back + 0.09);
  for (const x of [-w / 2, w / 2]) box(g, 0.13, 3.1, 0.13, W.woodD, x, y0 + 1.55, d / 2 - 0.4);
  // 屋頂只蓋後半，看得到裡面
  const roof = group(g, 0, y0 + 3.35, back + 0.95);
  roof.rotation.x = 0.3;
  box(roof, w + 0.9, 0.12, 2.5, W.night, 0, 0, 0, 0.03);
  for (let i = 0; i < 27; i++) {
    const t = cyl(roof, 0.07, 0.07, 2.5, W.indigo, -w / 2 - 0.3 + i * 0.292, 0.08, 0, 8);
    t.rotation.x = Math.PI / 2;
  }
  box(g, w + 0.3, 0.14, 0.14, W.woodD, 0, y0 + 3.05, d / 2 - 0.4);
  // 招牌與暖簾
  box(g, 1.15, 1.15, 0.12, W.wood, 2.55, y0 + 3.72, d / 2 - 0.4, 0.05);
  plane(
    g,
    1.05,
    1.05,
    textured(
      draw(256, 256, (c) => {
        c.fillStyle = '#e8e1d3';
        c.fillRect(0, 0, 256, 256);
        c.fillStyle = '#262420';
        c.font = `600 190px ${SERIF}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('麵', 128, 136);
      }),
    ),
    2.55,
    y0 + 3.72,
    d / 2 - 0.33,
  );
  const cloth = [0, 1, 2, 3].map((i) => {
    const p = live(group(g, -2.62 + i * 0.85, y0 + 2.98, d / 2 - 0.38));
    const m = mesh(
      p,
      new THREE.PlaneGeometry(0.8, 0.85, 1, 6).translate(0, -0.43, 0),
      textured(
        draw(200, 212, (c, cw, ch) => {
          c.fillStyle = '#2d4d8e';
          c.fillRect(0, 0, cw, ch);
          c.fillStyle = '#edeae3';
          c.font = `600 120px ${SERIF}`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText('熱湯拌麵'[i], cw / 2, ch / 2 + 8);
        }),
        { side: THREE.DoubleSide },
      ),
    );
    m.receiveShadow = true;
    return p;
  });
  let gust = 0;
  // 吧台
  const cz = 0.35;
  box(g, 5.3, 1.0, 0.5, W.wood, -0.5, y0 + 0.5, cz, 0.03);
  box(g, 5.6, 0.09, 0.85, W.woodD, -0.5, y0 + 1.05, cz + 0.08, 0.03);
  for (let i = 0; i < 4; i++) {
    const x = -2.6 + i * 1.3;
    cyl(g, 0.24, 0.24, 0.1, W.indigo, x, y0 + 0.68, cz + 1.05);
    cyl(g, 0.03, 0.03, 0.62, W.steelD, x, y0 + 0.32, cz + 1.05, 10);
    cyl(g, 0.2, 0.22, 0.03, W.steelD, x, y0 + 0.02, cz + 1.05);
  }
  // 麵碗
  const pts = [
    [0, 0.05],
    [0.13, 0.05],
    [0.14, 0],
    [0.17, 0],
    [0.18, 0.05],
    [0.31, 0.15],
    [0.37, 0.3],
    [0.345, 0.3],
    [0.29, 0.17],
    [0, 0.12],
  ].map((p) => new THREE.Vector2(...p));
  const bowlGeo = new THREE.LatheGeometry(pts, 40),
    bowlMat = new THREE.MeshStandardMaterial({
      color: '#7e9cd8',
      side: THREE.DoubleSide,
      roughness: 0.4,
    });
  const bowls = [-2.2, -0.6].map((x) => {
    const b = live(group(g, x, y0 + 1.1, cz + 0.12));
    mesh(b, bowlGeo, bowlMat);
    cyl(b, 0.33, 0.3, 0.02, W.woodD, 0, 0.23, 0, 32);
    for (let i = 0; i < 11; i++) {
      const a0 = rnd(6.28),
        rr = rnd(0.08, 0.24);
      const p = Array.from({ length: 7 }, (_, k) =>
        V(Math.cos(a0 + k * 0.45) * rr, 0.245 + rnd(0.03), Math.sin(a0 + k * 0.45) * rr),
      );
      mesh(b, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 18, 0.012, 5), W.paper);
    }
    ball(b, 0.09, W.white, 0.13, 0.25, 0.08, 1.2, 0.5, 1);
    ball(b, 0.05, W.yolk, 0.135, 0.275, 0.08, 1, 0.55, 1);
    const n = box(b, 0.17, 0.2, 0.01, W.ink, -0.13, 0.35, -0.16);
    n.rotation.set(-0.3, 0.3, 0);
    for (const z of [0, 0.035]) {
      const s = cyl(b, 0.009, 0.006, 0.8, W.woodD, 0.1, 0.33, z - 0.02, 6);
      s.rotation.set(0, 0.5, Math.PI / 2 + 0.04);
    }
    return b;
  });
  const steams = [
    steamer(g, -2.2, y0 + 1.38, cz + 0.12, 7, 0.9),
    steamer(g, -0.6, y0 + 1.38, cz + 0.12, 7, 0.9),
  ];
  // 廚房
  box(g, 5.4, 0.95, 0.75, W.metal, -0.6, y0 + 0.48, back + 0.55, 0.02);
  for (const x of [-2.4, -1.3]) {
    cyl(g, 0.36, 0.34, 0.5, W.steelD, x, y0 + 1.2, back + 0.55);
    cyl(g, 0.33, 0.33, 0.02, W.paper, x, y0 + 1.44, back + 0.55);
  }
  const potSteam = steamer(g, -1.85, y0 + 1.5, back + 0.55, 9, 1.6);
  box(g, 3.0, 0.05, 0.3, W.wood, -1.7, y0 + 2.05, back + 0.24);
  for (let i = 0; i < 7; i++)
    mesh(
      g,
      bowlGeo,
      i % 3 ? W.white : W.indigo,
      -2.9 + i * 0.4,
      y0 + 2.08,
      back + 0.24,
    ).scale.setScalar(0.48);
  ['雞絲麵', '乾麵', '滷蛋', '燙青菜', '豆腐'].forEach((s, i) => {
    box(g, 0.27, 0.8, 0.03, W.wood, 0.35 + i * 0.38, y0 + 2.3, back + 0.1);
    plane(
      g,
      0.25,
      0.78,
      textured(
        draw(80, 250, (c, cw, ch) => {
          c.fillStyle = '#d9c7a4';
          c.fillRect(0, 0, cw, ch);
          c.fillStyle = '#262420';
          c.font = `600 50px ${SERIF}`;
          c.textAlign = 'center';
          [...s].forEach((q, k) => c.fillText(q, cw / 2, 72 + k * 60 + (3 - s.length) * 26));
        }),
      ),
      0.35 + i * 0.38,
      y0 + 2.3,
      back + 0.12,
    );
  });
  // 點餐平板與出單機
  const shot = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}works/noodle-pos.png`);
  shot.colorSpace = THREE.SRGBColorSpace;
  shot.anisotropy = 8;
  const pad = group(g, 0.75, y0 + 1.1, cz + 0.1);
  pad.rotation.set(0, -0.12, 0);
  const tilt = group(pad, 0, 0.34, 0);
  tilt.rotation.x = -0.2;
  box(tilt, 0.98, 0.7, 0.04, W.ink, 0, 0, 0, 0.02);
  plane(tilt, 0.92, 0.64, lit(shot, '#e2e2e2'), 0, 0, 0.024);
  box(pad, 0.3, 0.03, 0.26, W.steelD, 0, 0.01, -0.02);
  const printer = group(g, 1.72, y0 + 1.1, cz + 0.06);
  printer.rotation.y = -0.2;
  box(printer, 0.42, 0.28, 0.36, W.white, 0, 0.14, 0, 0.04);
  box(printer, 0.32, 0.015, 0.08, W.ink, 0, 0.283, 0);
  live(ball(printer, 0.014, W.led, 0.15, 0.2, 0.182));
  const tickets = [0, 1, 2].map((n) => {
    const map = draw(300, 460, (c, cw, ch) => {
      c.fillStyle = '#fbf9f4';
      c.fillRect(0, 0, cw, ch);
      c.fillStyle = '#26241f';
      c.textAlign = 'center';
      fitText(c, tr('shop.tickets')[n], cw / 2, 72, cw - 40, 46, SANS, 700);
      fitText(c, tr('shop.table'), cw / 2, 168, cw - 40, 72, SANS, 700);
      c.fillRect(28, 196, cw - 56, 4);
      tr('shop.items').forEach((s, i) => {
        c.textAlign = 'left';
        fitText(c, s, 40, 256 + i * 50, 160, 34, SANS, 500);
        c.textAlign = 'right';
        c.fillText('x1', cw - 40, 256 + i * 50);
      });
      c.textAlign = 'left';
      c.fillRect(28, 382, cw - 56, 4);
      c.font = `400 24px ${SANS}`;
      c.fillText(tr('shop.sample'), 40, 426);
    });
    const m = live(
      mesh(
        printer,
        new THREE.PlaneGeometry(0.3, 0.46).translate(0, 0.23, 0),
        textured(map, { side: THREE.DoubleSide }),
      ),
    );
    m.visible = false;
    return m;
  });
  // 燈籠、路邊的販賣機
  const lanterns = [-3.15, 0.95].map((x) => {
    const l = live(group(g, x, y0 + 2.85, d / 2 - 0.05));
    ball(l, 0.27, W.lamp, 0, -0.35, 0, 1, 1.25, 1).castShadow = false;
    for (const y of [-0.02, -0.68]) cyl(l, 0.14, 0.14, 0.06, W.ink, 0, y, 0);
    return l;
  });
  const vm = group(g, w / 2 + 0.95, y0 - 0.45, 0.9);
  vm.rotation.y = -0.25;
  box(vm, 1.0, 1.9, 0.7, W.white, 0, 0.95, 0, 0.05);
  plane(
    vm,
    0.86,
    0.95,
    lit(
      draw(256, 280, (c, cw, ch) => {
        c.fillStyle = '#dfe8fb';
        c.fillRect(0, 0, cw, ch);
        for (let r = 0; r < 3; r++)
          for (let k = 0; k < 6; k++) {
            c.fillStyle = ['#2d4d8e', '#7e9cd8', '#26241f', '#e2b25c'][(r * 5 + k) % 4];
            c.fillRect(16 + k * 39, 18 + r * 88, 25, 54);
            c.fillStyle = '#9fb4de';
            c.fillRect(10, 76 + r * 88, cw - 20, 6);
          }
      }),
      '#ffffff',
    ),
    0,
    1.28,
    0.36,
  );
  box(vm, 0.7, 0.24, 0.03, W.ink, 0, 0.35, 0.35);
  // 門口的菜單立牌、木箱、腳踏車
  const ab = group(g, 2.55, y0, 1.35);
  ab.rotation.y = -0.35;
  for (const s of [-1, 1]) {
    const p = box(ab, 0.62, 0.95, 0.03, W.woodD, 0, 0.46, s * 0.13);
    p.rotation.x = -s * 0.24;
  }
  const abf = plane(
    ab,
    0.54,
    0.8,
    textured(
      draw(270, 400, (c, cw, ch) => {
        c.fillStyle = '#1c2747';
        c.fillRect(0, 0, cw, ch);
        c.fillStyle = '#edeae3';
        c.font = `600 58px ${SERIF}`;
        c.textAlign = 'center';
        tr('shop.open').forEach((s, i) =>
          fitText(c, s, cw / 2, i ? 200 : 90, cw - 40, i ? 72 : 58, SERIF),
        );
        c.fillStyle = '#7e9cd8';
        c.fillRect(50, 236, cw - 100, 5);
      }),
    ),
    0,
    0.47,
    0.15,
  );
  abf.rotation.x = -0.24;
  for (const [x, y, z] of [
    [3.05, 0.17, -0.5],
    [3.05, 0.5, -0.5],
    [3.05, 0.17, -1.15],
  ]) {
    box(g, 0.55, 0.3, 0.5, W.indigo, x, y0 + y, z, 0.03);
    box(g, 0.44, 0.02, 0.4, W.night, x, y0 + y + 0.15, z);
  }
  bake(g);

  const r = {
    g,
    hots,
    floor: y0,
    walk: { at: V(-0.1, 0, 2.55), look: [0.02, -0.12], min: V(-3.0, 0, 1.1), max: V(3.0, 0, 2.6) },
    lamps: [V(-1.0, y0 + 2.2, 1.7), V(0.6, y0 + 2.0, -0.7)],
    power: [5.5, 4.5],
    power1: 1,
  };
  let busy = false;
  r.order = async () => {
    if (busy) return;
    busy = true;
    gust = 1.2;
    tickets.forEach((t) => (t.visible = false));
    bowls.forEach((b, i) =>
      wait(i * 0.12).then(() =>
        tween(0.45, (k) => {
          b.position.y = y0 + 1.1 + Math.sin(k * Math.PI) * 0.12;
        }),
      ),
    );
    for (let i = 0; i < 3; i++) {
      const t = tickets[i];
      t.visible = true;
      t.position.set(0, 0.28, 0);
      t.rotation.set(-0.06, 0, 0);
      t.scale.setScalar(1);
      await tween(0.6, (k) => {
        const s = Math.max(0.02, Math.floor(k * 14) / 14);
        t.scale.y = s;
        t.material.map.repeat.y = s;
        t.material.map.offset.y = 1 - s;
      });
      const to = V(-0.36 + i * 0.36, 0.4 + (i === 1 ? 0.05 : 0), 0.06);
      tween(0.5, (k) => {
        const e = ease(k);
        t.position.set(to.x * e, lerp(0.28, to.y, e) + Math.sin(k * Math.PI) * 0.12, to.z * e);
        t.rotation.z = (1 - i) * 0.1 * e;
        t.scale.set(1 + e * 0.08, 1 + e * 0.08, 1);
      });
      await wait(0.15);
    }
    busy = false;
  };
  hotspot(hots, g, 2.6, 0.7, 0.9, -1.4, y0 + 1.4, cz + 0.1, 'shop.order', () => {
    r.order();
    return 'shop.orderSay';
  });
  hotspot(hots, g, 1.9, 1.1, 0.7, 1.2, y0 + 1.5, cz + 0.1, 'shop.print', () => {
    r.order();
    return 'shop.printSay';
  });
  hotspot(hots, g, 3.5, 0.95, 0.3, -1.35, y0 + 2.5, d / 2 - 0.38, 'shop.curtain', () => {
    gust = 1.4;
  });
  r.update = (dt, t) => {
    gust *= Math.exp(-dt * 1.1);
    cloth.forEach(
      (c, i) =>
        (c.rotation.x = Math.sin(t * 1.5 + i * 0.7) * 0.05 + Math.sin(t * 6 + i) * 0.35 * gust),
    );
    steams.forEach((s) => s(dt, 1 + gust * 1.5));
    potSteam(dt, 1);
    lanterns.forEach((l, i) => (l.rotation.z = Math.sin(t * 1.2 + i) * 0.04));
  };
  return r;
}

/* ─────────── 觀測所 ─────────── */
export function observatory(parent) {
  const g = group(parent),
    hots = [],
    R = 3.3,
    y0 = FLOOR + 0.03;
  cyl(g, R + 0.35, R + 0.5, FLOOR + 0.9, W.woodD, 0, FLOOR / 2 - 0.5, 0, 72);
  mesh(
    g,
    new THREE.CircleGeometry(R + 0.2, 72).rotateX(-Math.PI / 2),
    textured(
      draw(1024, 1024, (c, s) => {
        c.fillStyle = '#23315a';
        c.fillRect(0, 0, s, s);
        c.translate(s / 2, s / 2);
        c.strokeStyle = '#a9c1f2';
        c.lineWidth = 3;
        for (const r of [470, 440, 300, 170]) {
          c.globalAlpha = 0.7;
          c.beginPath();
          c.arc(0, 0, r, 0, 7);
          c.stroke();
        }
        for (let i = 0; i < 72; i++) {
          c.rotate(Math.PI / 36);
          c.beginPath();
          c.moveTo(0, 440);
          c.lineTo(0, i % 6 ? 452 : 470);
          c.stroke();
        }
        c.fillStyle = '#edeae3';
        for (let i = 0; i < 8; i++) {
          c.rotate(Math.PI / 4);
          c.globalAlpha = i % 2 ? 0.35 : 0.85;
          c.beginPath();
          c.moveTo(0, i % 2 ? 210 : 290);
          c.lineTo(34, 40);
          c.lineTo(-34, 40);
          c.fill();
        }
      }),
    ),
    0,
    y0,
    0,
  ).castShadow = false;
  // 牆和圓頂只留後半圈
  const ds = (color) =>
    new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.9 });
  const from = Math.PI * 0.42,
    len = Math.PI * 1.2; // 0 = +z（鏡頭方向）
  mesh(
    g,
    new THREE.CylinderGeometry(R, R, 2.5, 64, 1, true, from, len),
    ds('#e8e1d3'),
    0,
    y0 + 1.25,
    0,
  );
  mesh(
    g,
    new THREE.CylinderGeometry(R + 0.04, R + 0.04, 0.8, 64, 1, true, from, len),
    ds('#2d4d8e'),
    0,
    y0 + 0.4,
    0,
  );
  const rim = mesh(g, new THREE.TorusGeometry(R, 0.08, 8, 64, len), W.brass, 0, y0 + 2.5, 0);
  rim.rotation.set(-Math.PI / 2, 0, from - Math.PI / 2);
  const dome = live(group(g, 0, y0 + 2.55, 0));
  const phi = from - Math.PI / 2;
  mesh(
    dome,
    new THREE.SphereGeometry(R, 48, 24, phi + Math.PI, len * 0.44, 0, Math.PI / 2),
    ds('#7e9cd8'),
  );
  mesh(
    dome,
    new THREE.SphereGeometry(R, 48, 24, phi + Math.PI + len * 0.56, len * 0.44, 0, Math.PI / 2),
    ds('#7e9cd8'),
  );
  dome.children.forEach((m) => (m.castShadow = true));
  // 圓弧書架
  for (let s = 0; s < 4; s++)
    for (let k = 0; k < 13; k++) {
      const a = from + 0.16 + (k / 12) * (len - 0.32);
      if (k > 4 && k < 8 && s > 1) continue;
      const h = group(g, Math.sin(a) * (R - 0.22), y0 + 0.12 + s * 0.56, Math.cos(a) * (R - 0.22));
      h.rotation.y = a + Math.PI;
      box(h, 0.94, 0.04, 0.34, W.wood, 0, 0, 0);
      books(h, -0.44, 0.02, 0, 0.86, 14);
    }
  // 望遠鏡
  const mount = group(g, 1.35, y0, -0.35);
  mount.scale.setScalar(1.35);
  cyl(mount, 0.1, 0.34, 1.3, W.steelD, 0, 0.65, 0);
  cyl(mount, 0.5, 0.55, 0.1, W.woodD, 0, 0.05, 0);
  const scope = live(group(mount, 0, 1.42, 0));
  const tube = group(scope);
  tube.rotation.x = -0.62;
  const tz = (r1, r2, l, m, z) => {
    const c = cyl(tube, r1, r2, l, m, 0, 0, z, 32);
    c.rotation.x = Math.PI / 2;
    return c;
  };
  tz(0.27, 0.24, 1.9, W.white, 0.75);
  tz(0.3, 0.3, 0.14, W.brass, 1.7);
  tz(0.255, 0.255, 0.1, W.brass, 0.35);
  tz(0.13, 0.13, 0.6, W.indigo, -0.45);
  tz(0.09, 0.07, 0.2, W.brass, -0.82);
  tz(0.26, 0.26, 0.02, W.led, 1.74).castShadow = false;
  ball(scope, 0.2, W.brass, 0, 0, 0);
  scope.rotation.y = 0.95;
  // 桌上的大手冊：左頁給人看、右頁給 AI 讀
  const desk = group(g, -0.75, y0, 1.0);
  desk.rotation.y = 0.12;
  box(desk, 2.5, 0.09, 1.55, W.wood, 0, 0.92, 0, 0.03);
  for (const x of [-1.1, 1.1])
    for (const z of [-0.62, 0.62]) box(desk, 0.09, 0.9, 0.09, W.woodD, x, 0.45, z);
  const bk = group(desk, 0, 0.99, 0.62);
  bk.rotation.x = -Math.PI / 2 + 0.16;
  box(bk, 1.98, 1.3, 0.04, W.indigo, 0, 0.62, 0, 0.02);
  for (const s of [-1, 1]) box(bk, 0.94, 1.22, 0.07, W.white, s * 0.475, 0.62, 0.03);
  const CHAPTERS = ['architecture', 'dependencies', 'test-gaps', 'freshness'];
  const human = (i) =>
    draw(480, 630, (c, cw, ch) => {
      const ac = '#2d4d8e';
      c.fillStyle = '#fffdf8';
      c.fillRect(0, 0, cw, ch);
      c.fillStyle = ac;
      c.font = `500 24px ${SANS}`;
      c.fillText(tr('tower.human'), 44, 66);
      c.fillStyle = '#2b2a26';
      fitText(c, tr('tower.chapters')[i], 42, 136, cw - 84, 54, SERIF);
      c.fillStyle = 'rgba(43,42,38,.2)';
      [0, 1].forEach((k) => c.fillRect(44, 168 + k * 24, k ? 280 : 380, 9));
      c.strokeStyle = ac;
      c.lineWidth = 5;
      if (i === 0) {
        [
          [44, 250],
          [278, 250],
          [160, 420],
        ].forEach(([x, y], k) => {
          c.fillStyle = k === 2 ? ac : 'rgba(45,77,142,.18)';
          c.fillRect(x, y, 158, 90);
        });
        c.beginPath();
        c.moveTo(122, 340);
        c.lineTo(210, 420);
        c.moveTo(356, 340);
        c.lineTo(268, 420);
        c.stroke();
      }
      if (i === 1)
        [320, 250, 390, 160, 280].forEach((v, k) => {
          c.fillStyle = k === 2 ? ac : 'rgba(45,77,142,.3)';
          c.fillRect(44, 250 + k * 58, v, 36);
        });
      if (i === 2)
        for (let k = 0; k < 40; k++) {
          c.fillStyle = [7, 13, 14, 26, 33].includes(k) ? ac : 'rgba(45,77,142,.2)';
          c.fillRect(44 + (k % 8) * 50, 250 + (k >> 3) * 50, 40, 40);
        }
      if (i === 3) {
        c.lineWidth = 26;
        c.globalAlpha = 0.2;
        c.beginPath();
        c.arc(240, 390, 110, 0, 7);
        c.stroke();
        c.globalAlpha = 1;
        c.beginPath();
        c.arc(240, 390, 110, -1.57, 3.2);
        c.stroke();
      }
    });
  const machine = (i) =>
    draw(480, 630, (c, cw, ch) => {
      c.fillStyle = '#1b2136';
      c.fillRect(0, 0, cw, ch);
      c.fillStyle = '#a9c1f2';
      c.font = `500 24px ${SANS}`;
      c.fillText(tr('tower.machine'), 40, 66);
      c.font = `500 22px ${MONO}`;
      [
        '{',
        `  "page": "${CHAPTERS[i]}",`,
        '  "source": "same",',
        ...[['  "layers": 4,'], ['  "unused": [],'], ['  "missing": 5,'], ['  "stale": false,']][i],
        '  "audience": "ai"',
        '}',
      ].forEach((s, k) => {
        c.fillStyle = /":/.test(s) ? '#edeae3' : '#7e9cd8';
        c.fillText(s, 34, 136 + k * 46);
      });
    });
  const PG = { color: '#c4c4c4' };
  plane(bk, 0.92, 1.2, textured(human(0), PG), -0.47, 0.62, 0.068);
  plane(bk, 0.92, 1.2, textured(machine(3), PG), 0.47, 0.62, 0.068);
  const leaves = [0, 1, 2].map((i) => {
    const s = sheet(bk, 0.93, 1.2, textured(machine(i), PG), textured(flipped(human(i + 1)), PG));
    s.position.set(0, 0.02, 0.074 + (2 - i) * 0.005);
    return s;
  });
  let leaf = 0,
    busy = false;
  const turn = async () => {
    const put = (s, i, k) => {
      s.set(k);
      s.position.z = 0.074 + lerp(2 - i, i, k) * 0.005;
    };
    if (leaf < 3) {
      const i = leaf++;
      await tween(0.85, (k) => put(leaves[i], i, ease(k)));
    } else {
      leaf = 0;
      await Promise.all(
        leaves.map((s, i) =>
          wait((2 - i) * 0.09).then(() => tween(0.7, (k) => put(s, i, 1 - ease(k)))),
        ),
      );
    }
  };
  // 桌燈、星球儀、梯子
  const globe = group(g, -2.25, y0 + 0.95, 0.15);
  cyl(g, 0.3, 0.36, 0.95, W.wood, -2.25, y0 + 0.47, 0.15);
  const orb = live(ball(globe, 0.3, W.indigo, 0, 0.42, 0));
  mesh(orb, new THREE.TorusGeometry(0.31, 0.012, 6, 40), W.led).rotation.x = 1.2;
  cyl(globe, 0.12, 0.16, 0.06, W.brass, 0, 0.03, 0);
  const ringA = mesh(globe, new THREE.TorusGeometry(0.38, 0.015, 8, 48), W.brass, 0, 0.42, 0);
  ringA.rotation.y = 0.5;
  const lad = group(g, 2.25, y0, -1.35);
  lad.rotation.set(-0.2, -1.0, 0, 'YXZ');
  for (const x of [-0.24, 0.24]) box(lad, 0.05, 2.4, 0.06, W.wood, x, 1.2, 0);
  for (let i = 0; i < 7; i++) box(lad, 0.46, 0.04, 0.06, W.wood, 0, 0.3 + i * 0.32, 0);
  const hang = live(group(g, -0.75, y0 + 2.55, 0.6));
  ball(hang, 0.17, W.lamp, 0, 0, 0).castShadow = false;
  cyl(hang, 0.007, 0.007, 1.8, W.ink, 0, 1.0, 0, 6);
  // 從天上掃下來的資料卡
  const cards = [0, 1, 2, 3, 4, 5].map((n) => {
    const m = live(
      mesh(
        g,
        new THREE.PlaneGeometry(0.46, 0.3),
        new THREE.MeshBasicMaterial({
          side: THREE.DoubleSide,
          transparent: true,
          map: draw(230, 150, (c, cw, ch) => {
            c.fillStyle = '#a9c1f2';
            c.fillRect(0, 0, cw, ch);
            c.fillStyle = '#1c2747';
            c.textAlign = 'center';
            fitText(c, tr('tower.cards')[n], cw / 2, 98, cw - 30, 62, SANS, 700);
          }),
        }),
      ),
    );
    m.visible = m.castShadow = false;
    return m;
  });
  bake(g);

  const r = {
    g,
    hots,
    floor: y0,
    walk: { at: V(-0.2, 0, 2.75), look: [0.02, -0.16], min: V(-1.9, 0, 1.75), max: V(1.9, 0, 3.0) },
    lamps: [V(-0.2, y0 + 3.9, 1.6), V(-1.5, y0 + 2.3, -0.7)],
    power: [7, 3],
    power1: 1,
  };
  r.scan = async () => {
    if (busy) return;
    busy = true;
    const end = desk.localToWorld(V(0, 1.1, 0));
    g.worldToLocal(end);
    await Promise.all(
      cards.map((c, i) =>
        wait(i * 0.16).then(async () => {
          c.visible = true;
          const a = V(1.6 - i * 0.5, y0 + 6.5, -3.2 + i * 0.2),
            mid = V(1 - i * 0.7, y0 + 3.4, 1.4);
          await tween(1.25, (k) => {
            const e = ease(k);
            c.position.set(
              (1 - e) ** 2 * a.x + 2 * e * (1 - e) * mid.x + e * e * end.x,
              (1 - e) ** 2 * a.y + 2 * e * (1 - e) * mid.y + e * e * end.y,
              (1 - e) ** 2 * a.z + 2 * e * (1 - e) * mid.z + e * e * end.z,
            );
            c.rotation.set(-e * 1.2, (1 - e) * 5, 0);
            c.scale.setScalar(1.1 - e * 0.8);
          });
          c.visible = false;
        }),
      ),
    );
    await turn();
    busy = false;
  };
  hotspot(hots, g, 2.1, 0.5, 1.5, -0.75, y0 + 1.15, 1.0, 'tower.flip', () => {
    turn();
    return leaf ? 'tower.flipSay' : 'tower.flipBack';
  });
  hotspot(hots, g, 2.0, 2.9, 2.0, 1.5, y0 + 1.7, -0.1, 'tower.scan', () => {
    r.scan();
    return 'tower.scanSay';
  });
  hotspot(hots, g, 0.8, 1.0, 0.8, -2.25, y0 + 1.3, 0.15, 'tower.globe', () => {
    spin = 9;
  });
  let spin = 0.4;
  r.update = (dt, t) => {
    spin = lerp(spin, 0.4, dt * 1.2);
    orb.rotation.y += spin * dt;
    scope.rotation.y = 0.95 + Math.sin(t * 0.25) * 0.22;
    hang.rotation.z = Math.sin(t * 0.9) * 0.015;
  };
  return r;
}
