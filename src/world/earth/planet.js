// 地球：真的大陸輪廓、台灣、城市燈火，還有繞著赤道的鐵道
import * as THREE from 'three';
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
  ball,
  bake,
  draw,
  live,
  lit,
  softDot,
  tr,
  fitText,
  SANS,
  SERIF,
} from '../kit.js';
import { R, ROOM_AT, TRACK_Z, beltAt, dirOf, makeAir, makeGround, near, noise } from '../ground.js';
import { landAt, latitude, placeOf } from './atlas.js';

export const TRACK_R = Math.sqrt(R * R - TRACK_Z * TRACK_Z);
const TAIWAN = placeOf(23.7, 121);
// 燈火特別多的城市，[緯度, 經度]
const CITIES = [
  [25, 121.5],
  [22.8, 120.4],
  [35.7, 139.7],
  [34.7, 135.5],
  [37.5, 127],
  [31.2, 121.4],
  [39.9, 116.4],
  [22.5, 114],
  [30.6, 104],
  [14.6, 121],
  [10.8, 106.7],
  [13.8, 100.5],
  [1.4, 103.9],
  [-6.3, 106.8],
  [22.6, 88.4],
  [28.6, 77.2],
  [19, 72.9],
  [-33.8, 151],
  [-37.8, 145],
  [-27.5, 153],
  [-31.9, 115.9],
  [43, 141.3],
  [21, 105.8],
  [-36.9, 174.8],
];

function heightAt(d) {
  const n =
    noise(d.x * 4 + 5, d.y * 4, d.z * 4 + 3) * 0.6 + noise(d.x * 9 + 9, d.y * 9, d.z * 9) * 0.4;
  const land = landAt(d);
  const wild =
    land > 0.5 ? 0.06 + (land - 0.5) * 0.2 + Math.max(0, n - 0.46) * 3.2 : -0.15 + land * 0.2;
  return lerp(wild, 0.1, beltAt(d));
}
function painter() {
  const [sea, shore, land, hill, ice] = ['sea', 'shore', 'land', 'hill', 'ice'].map(
    (k) => new THREE.Color(PAL[k]),
  );
  return (o, d, h) => {
    const cold = Math.abs(latitude(d));
    if (h < -0.03) o.copy(sea).lerp(shore, clamp((h + 0.13) * 9) * 0.4);
    else if (h < 0.05) o.copy(shore);
    else o.copy(land).lerp(hill, clamp((h - 0.12) * 1.2));
    if (h > -0.03) o.lerp(ice, clamp((cold - 62) / 9) * (1 - beltAt(d)));
  };
}

export function* makePlanet(scene) {
  const { g, spot, pen, many } = yield* makeGround(scene, {
    heightAt,
    paint: painter(),
    detail: 64,
  });
  const dir = V();

  const free = (a, z) =>
    !ROOM_AT.some((r) => near(a, r) * R < 6.2 && z > -5.6 && z < 5.4) &&
    Math.abs(z - TRACK_Z) > 1.5;

  const small = (z) => (z > 8 ? 0.42 : 1); // 從太空看的那一面是真的地圖，樹要小一點
  const trees = [],
    cones = [],
    homes = [];
  for (let i = 0; i < 1700; i++) {
    const a = rnd(Math.PI * 2),
      z = rnd(-17, 16);
    if (!free(a, z)) continue;
    const c = Math.sqrt(1 - (z / R) ** 2);
    dir.set(c * Math.sin(a), c * Math.cos(a), z / R);
    if (heightAt(dir) < 0.08) continue;
    const clump = noise(dir.x * 7, dir.y * 7, dir.z * 7);
    if (clump < 0.46) continue;
    (rnd() > 0.45 ? trees : cones).push({ a, z, s: rnd(0.6, 1.35) * small(z), y: rnd(6) });
  }
  for (let i = 0; i < 900; i++) {
    const u = rnd(-1, 1),
      a = rnd(Math.PI * 2),
      z = u * R * 0.985;
    if (Math.abs(z) < 7.5 || (z > 0 && z < 12 && ROOM_AT.some((r) => near(a, r) < 0.55))) continue;
    const c = Math.sqrt(1 - (z / R) ** 2);
    dir.set(c * Math.sin(a), c * Math.cos(a), z / R);
    const h = heightAt(dir),
      n = noise(dir.x * 5 + 2, dir.y * 5, dir.z * 5);
    if (h < 0.12) continue;
    if (
      z < 0 &&
      n > 0.6 &&
      homes.length < 46 &&
      !homes.some((q) => near(q.a, a) * R * c < 2 && Math.abs(q.z - z) < 1.8)
    )
      homes.push({ a, z, s: rnd(0.8, 1.2), y: rnd(6), two: rnd() > 0.7 });
    else if (n < 0.52)
      (rnd() > 0.5 ? trees : cones).push({ a, z, s: rnd(0.8, 1.7) * small(z), y: rnd(6) });
  }
  for (let i = 0; i < 520 && homes.length < 122; i++) {
    const a = rnd(Math.PI * 2),
      z = rnd() > 0.3 ? rnd(-10, -6) : rnd(-4, 1.8);
    if (!free(a, z) || homes.some((h) => near(h.a, a) * R < 2.3 && Math.abs(h.z - z) < 2.2))
      continue;
    homes.push({ a, z, s: rnd(0.8, 1.15), y: rnd(-0.4, 0.4), two: rnd() > 0.6 });
  }
  const clear = (t) => !homes.some((h) => near(h.a, t.a) * R < 1.5 && Math.abs(h.z - t.z) < 1.5);
  const round = trees.filter(clear),
    pines = cones.filter(clear),
    at = (t, lift = 0) => {
      spot(pen, t.a, t.z, 0, t.y);
      pen.scale.setScalar(t.s);
      pen.translateY(lift * t.s);
    };
  many(
    new THREE.CylinderGeometry(0.05, 0.08, 0.6, 6),
    W.woodD,
    [...round, ...pines].map((t) => () => at(t, 0.26)),
  );
  many(
    new THREE.IcosahedronGeometry(0.46, 1).scale(1, 0.92, 1),
    T.tree,
    round.map((t) => () => at(t, 0.92)),
  );
  many(
    new THREE.IcosahedronGeometry(0.3, 1),
    T.tree2,
    round.map((t) => () => {
      at(t, 1.2);
      pen.translateX(0.22 * t.s);
    }),
  );
  many(
    new THREE.ConeGeometry(0.44, 0.95, 7),
    T.tree2,
    pines.map((t) => () => at(t, 0.85)),
  );
  many(
    new THREE.ConeGeometry(0.32, 0.8, 7),
    T.tree,
    pines.map((t) => () => at(t, 1.4)),
  );
  // 鐵道邊的草和小花，坐在車上才有東西從窗外流過去
  const tufts = Array.from({ length: 1500 }, () => ({
    a: rnd(Math.PI * 2),
    z: rnd() > 0.35 ? rnd(-5, 3.6) : rnd(6.4, 8.5),
    s: rnd(0.5, 1.3),
    y: rnd(6),
  })).filter((t) => free(t.a, t.z));
  many(
    new THREE.ConeGeometry(0.09, 0.3, 4).translate(0, 0.13, 0),
    T.tree2,
    tufts.filter((_, i) => i % 3).map((t) => () => at(t)),
    false,
  );
  many(
    new THREE.IcosahedronGeometry(0.07, 0).translate(0, 0.17, 0),
    T.wall,
    tufts.filter((_, i) => !(i % 3)).map((t) => () => at(t)),
    false,
  );
  const tall = (h) => (h.two ? 1.7 : 1);
  many(
    new THREE.BoxGeometry(1.35, 0.95, 1.05),
    T.wall,
    homes.map((h) => () => {
      at(h, 0.42 * tall(h));
      pen.scale.y *= tall(h);
    }),
  );
  const gable = new THREE.CylinderGeometry(0.86, 0.86, 1.6, 3)
    .rotateZ(Math.PI / 2)
    .rotateX((Math.PI / 2) * 0 + Math.PI)
    .scale(1, 0.62, 1.02);
  many(
    gable,
    T.roof,
    homes.map((h) => () => at(h, 0.95 * tall(h) + 0.18)),
  );
  const panes = homes.flatMap((h) =>
    (h.two ? [0.5, 1.2] : [0.5]).flatMap((y) =>
      [-0.32, 0.32].map((x) => () => {
        at(h, y);
        pen.translateX(x * h.s);
        pen.translateZ(0.53 * h.s);
      }),
    ),
  );
  many(new THREE.BoxGeometry(0.28, 0.32, 0.03), T.window, panes, false);
  const roofLight = homes.filter((h) => Math.abs(h.z) > 7.5); // 遠看是一點一點的燈
  many(
    new THREE.BoxGeometry(0.5, 0.05, 0.3),
    T.window,
    roofLight.map((h) => () => {
      at(h, 1.02 * tall(h) + 0.3);
      pen.translateZ(0.42 * h.s);
      pen.rotateX(0.75);
    }),
    false,
  );

  /* 鐵道：路堤、枕木、鐵軌、電線桿 */
  const bed = [
    [TRACK_R - 0.9, -1.15],
    [TRACK_R + 0.16, -0.72],
    [TRACK_R + 0.16, 0.72],
    [TRACK_R - 0.9, 1.15],
  ].map((p) => new THREE.Vector2(...p));
  mesh(g, new THREE.LatheGeometry(bed, 260).rotateX(Math.PI / 2), T.stone, 0, 0, TRACK_Z);
  T.stone.side = THREE.DoubleSide;
  const ties = Array.from({ length: 280 }, (_, i) => (i / 280) * Math.PI * 2);
  const onTrack = (a, z, h) => {
    pen.position.set(Math.sin(a) * (TRACK_R + h), Math.cos(a) * (TRACK_R + h), TRACK_Z + z);
    pen.rotation.set(0, 0, -a);
  };
  many(
    new THREE.BoxGeometry(0.17, 0.07, 1.1),
    W.woodD,
    ties.map((a) => () => onTrack(a, 0, 0.19)),
  );
  for (const z of [-0.34, 0.34])
    mesh(g, new THREE.TorusGeometry(TRACK_R + 0.27, 0.035, 6, 420), T.rail, 0, 0, TRACK_Z + z);
  const STEP = (Math.PI * 2) / 34,
    line = group(g),
    poleAt = Array.from({ length: 34 }, (_, i) => (i / 34) * Math.PI * 2 + 0.09);
  poleAt.forEach((a, i) => {
    const p = group(line, Math.sin(a) * TRACK_R, Math.cos(a) * TRACK_R, TRACK_Z - 1.05);
    p.rotation.z = -a;
    cyl(p, 0.04, 0.055, 2.9, W.woodD, 0, 1.45, 0, 8);
    box(p, 0.05, 0.05, 0.9, W.woodD, 0, 2.62, 0.18);
    const b = poleAt[(i + 1) % 34],
      P = (an, z) =>
        V(Math.sin(an) * (TRACK_R + 2.66), Math.cos(an) * (TRACK_R + 2.66), TRACK_Z - 1.05 + z);
    for (const z of [-0.2, 0.55]) {
      const s = P(a, z),
        e = P(b, z),
        m = s.clone().add(e).multiplyScalar(0.5).multiplyScalar(0.993);
      mesh(
        line,
        new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(s, m, e), 8, 0.011, 4),
        W.ink,
      ).castShadow = false;
    }
  });
  bake(line);

  /* 月台、站牌、路燈、平交道 */
  const extra = group(g);
  ROOM_AT.forEach((roomAt, i) => {
    const a = roomAt - 0.2,
      s = group(extra, Math.sin(a) * TRACK_R, Math.cos(a) * TRACK_R, TRACK_Z - 1.6);
    s.rotation.z = -a;
    box(s, 5, 0.8, 1.1, T.stone, 0, 0.12, 0);
    box(s, 5, 0.03, 0.1, W.yolk, 0, 0.53, 0.46);
    const gapMid = 0.09 + (Math.round((roomAt - 0.25 - 0.09) / STEP - 0.5) + 0.5) * STEP;
    const b = group(s, (gapMid - a) * TRACK_R, 0.5, -0.2); // 站牌放在兩根電線桿中間
    for (const x of [-0.6, 0.6]) cyl(b, 0.03, 0.03, 1.4, W.steelD, x, 0.7, 0, 8);
    box(b, 1.5, 0.62, 0.06, W.white, 0, 1.18, 0, 0.02);
    mesh(
      b,
      new THREE.PlaneGeometry(1.42, 0.55),
      lit(
        draw(568, 220, (c, w, h) => {
          c.fillStyle = '#f6f3ec';
          c.fillRect(0, 0, w, h);
          c.fillStyle = PAL.main;
          c.fillRect(0, h - 52, w, 34);
          c.fillStyle = '#262420';
          c.textAlign = 'center';
          fitText(c, tr('signs')[i], w / 2, 112, w - 60, 92, SERIF);
        }),
        '#dcdcdc',
      ),
      0,
      1.18,
      0.035,
    ).castShadow = false;
    cyl(s, 0.03, 0.04, 2.1, W.steelD, 1.9, 1.5, -0.25, 8);
    ball(s, 0.12, W.lamp, 1.9, 2.58, -0.25).castShadow = false;
  });
  for (const a of [0.62, 1.88, 3.3, 4.4, 5.4]) {
    const s = group(extra, Math.sin(a) * TRACK_R, Math.cos(a) * TRACK_R, TRACK_Z);
    s.rotation.z = -a;
    box(s, 1.5, 0.06, 3.6, W.steelD, 0, 0.17, 0);
    for (const z of [-1.5, 1.5]) {
      cyl(s, 0.05, 0.05, 1.9, W.yolk, 0.95, 0.95, z, 8);
      for (const r of [0.75, -0.75]) {
        const x = box(s, 0.62, 0.1, 0.03, W.yolk, 0.95, 1.75, z + 0.04);
        x.rotation.z = r;
      }
      for (const x of [0.8, 1.1]) ball(s, 0.07, W.lamp, x, 1.35, z + 0.05).castShadow = false;
    }
  }
  bake(extra);

  /* 雲 */
  const puffs = [];
  for (let i = 0; i < 34; i++) {
    const a = rnd(Math.PI * 2),
      z = rnd(-14, -7),
      up = rnd(5, 7.5);
    if (
      ROOM_AT.some((r) => {
        const e = Math.atan2(Math.sin(a - r), Math.cos(a - r));
        return e < 0.42 && e > -0.95;
      })
    )
      continue;
    for (let k = 0; k < 4; k++)
      puffs.push({
        a: a + (k - 1.5) * 0.045,
        z: z + rnd(-0.4, 0.4),
        up: up + rnd(-0.2, 0.25),
        s: [0.55, 0.95, 0.8, 0.5][k] * rnd(0.85, 1.2),
      });
  }
  // 太空看過去的那一面也要有雲，壓低一點，站在地表時不會擋到畫面
  for (let i = 0; i < 26; i++) {
    const a = rnd(Math.PI * 2);
    const z = rnd(10.5, 18.6);
    if (dirOf(a, z, dir).angleTo(TAIWAN) < 0.2) continue;
    const long = 3 + Math.floor(rnd(4));
    for (let k = 0; k < long; k++)
      puffs.push({
        a: a + ((k - long / 2) * 0.62) / Math.sqrt(R * R - z * z),
        z: z + rnd(-0.35, 0.35),
        up: rnd(0.95, 1.2),
        s: rnd(0.34, 0.62) * (1 - Math.abs(k - long / 2) / long),
        flat: 0.55,
      });
  }
  const cl = many(
    new THREE.IcosahedronGeometry(1, 2).scale(1.15, 0.62, 0.8),
    T.cloud,
    puffs.map((p) => () => {
      spot(pen, p.a, p.z, p.up);
      pen.scale.set(p.s, p.s * (p.flat || 1), p.s);
    }),
  );
  cl.castShadow = false;

  /* 城市燈火 */
  const lights = CITIES.flatMap((city) => {
    const at = placeOf(...city);
    return Array.from({ length: 13 }, () => {
      const p = at.clone().add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(0.034 * rnd()));
      return p.normalize();
    });
  }).filter((d) => landAt(d) > 0.5 && beltAt(d) < 0.02);
  const Y = V(0, 1, 0);
  many(
    new THREE.BoxGeometry(0.1, 0.1, 0.1),
    T.window,
    lights.map((d) => () => {
      pen.position.copy(d).multiplyScalar(R + heightAt(d) + 0.05);
      pen.quaternion.setFromUnitVectors(Y, d);
      pen.scale.setScalar(rnd(0.6, 1.5));
    }),
    false,
  );

  /* 台灣：一根圖釘和名字，只有從太空看才出現 */
  const pin = live(group(g));
  pin.position.copy(TAIWAN).multiplyScalar(R + 0.2);
  pin.quaternion.setFromUnitVectors(Y, TAIWAN);
  cyl(pin, 0.035, 0.035, 1.5, W.white, 0, 0.75, 0, 6).castShadow = false;
  ball(pin, 0.2, W.lamp, 0, 1.6, 0).castShadow = false;
  const sprite = (map, w, h, y) => {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false }),
    );
    s.scale.set(w, h, 1);
    s.position.y = y;
    s.renderOrder = 3;
    pin.add(s);
    return s;
  };
  const halo = sprite(softDot, 1.9, 1.9, 1.6);
  halo.material.color.set('#ffdf9f');
  const name = sprite(
    draw(384, 128, (c, w, h) => {
      c.fillStyle = '#fff8ea';
      c.shadowColor = 'rgba(10,18,44,.9)';
      c.shadowBlur = 14;
      c.textBaseline = 'middle';
      fitText(c, tr('taiwan'), 20, h / 2, w - 40, 78, SANS, 700);
    }),
    6,
    2,
    1.6,
  );
  name.center.set(-0.14, 0.5); // 名字放在東邊的海面上，才不會跟島上的燈火疊在一起

  return {
    g,
    spot,
    air: makeAir(scene),
    /* far：0 站在地表，1 從太空看 */
    tick(t, far) {
      pin.visible = far > 0.5;
      const k = clamp((far - 0.5) * 3);
      halo.material.opacity = k * (0.65 + Math.sin(t * 2) * 0.2);
      name.material.opacity = k;
    },
  };
}
