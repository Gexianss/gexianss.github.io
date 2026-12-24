// 星球、鐵道、列車、星空與銀河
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
  lit,
  softDot,
  live,
  tr,
  fitText,
  SERIF,
} from './kit.js';

export const R = 20,
  TRACK_Z = 5.0,
  TRACK_R = Math.sqrt(R * R - TRACK_Z * TRACK_Z);
export const ROOM_AT = [0, 1.25, 2.5]; // 三個房間在赤道上的角度
const near = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/* 值雜訊，決定海陸 */
const hash = (x, y, z) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
const noise = (x, y, z) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z),
    f = (t) => t * t * (3 - 2 * t),
    u = f(x - i),
    v = f(y - j),
    w = f(z - k);
  const m = (a, b, c) => hash(i + a, j + b, k + c);
  return lerp(
    lerp(lerp(m(0, 0, 0), m(1, 0, 0), u), lerp(m(0, 1, 0), m(1, 1, 0), u), v),
    lerp(lerp(m(0, 0, 1), m(1, 0, 1), u), lerp(m(0, 1, 1), m(1, 1, 1), u), v),
    w,
  );
};
export function heightAt(d) {
  // d 是單位方向；回傳離海平面多高
  const n =
    noise(d.x * 2.1 + 5, d.y * 2.1, d.z * 2.1 + 3) * 0.65 +
    noise(d.x * 5 + 9, d.y * 5, d.z * 5) * 0.35;
  const z = d.z * R,
    belt = clamp((8.2 - Math.abs(z - 0.5)) / 2.2); // 赤道這一圈一定是平地，鐵道和房間才放得下
  const wild = n > 0.47 ? 0.02 + (n - 0.47) * 7.4 : Math.max(-0.28, (n - 0.47) * 5);
  return lerp(wild, 0.1, belt);
}

export function makePlanet(scene) {
  const g = group(scene);
  const geo = new THREE.IcosahedronGeometry(R, 60),
    pos = geo.attributes.position,
    hs = new Float32Array(pos.count),
    d = V();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    hs[i] = heightAt(d);
    d.multiplyScalar(R + hs[i]);
    pos.setXYZ(i, d.x, d.y, d.z);
  }
  geo.computeVertexNormals();
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3));
  mesh(
    g,
    geo,
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }),
  );
  {
    const c = ['sea', 'shore', 'land', 'hill'].map((k) => new THREE.Color(PAL[k])),
      o = new THREE.Color(),
      col = geo.attributes.color;
    for (let i = 0; i < hs.length; i += 3) {
      const h = (hs[i] + hs[i + 1] + hs[i + 2]) / 3;
      if (h < -0.05) o.copy(c[0]);
      else if (h < 0.05) o.copy(c[1]);
      else o.copy(c[2]).lerp(c[3], clamp((h - 0.1) * 1.1));
      const j = 0.95 + hash(i, 1, 2) * 0.1;
      for (let k = 0; k < 3; k++) col.setXYZ(i + k, o.r * j, o.g * j, o.b * j);
    }
  }

  /* 把東西放到球面上：a 是赤道角度，z 是前後 */
  const Y = V(0, 1, 0),
    q = new THREE.Quaternion(),
    dir = V();
  const spot = (o, a, z, lift = 0, yaw = 0, upright = false) => {
    const c = Math.sqrt(1 - (z / R) ** 2);
    dir.set(c * Math.sin(a), c * Math.cos(a), z / R);
    o.position.copy(dir).multiplyScalar(R + heightAt(dir) + lift);
    if (upright) dir.set(Math.sin(a), Math.cos(a), 0);
    o.quaternion.copy(q.setFromUnitVectors(Y, dir));
    o.rotateY(yaw);
    return o;
  };
  const o = new THREE.Object3D();
  const many = (geo2, mat, list, cast = true) => {
    const m = new THREE.InstancedMesh(geo2, mat, list.length);
    list.forEach((f, i) => {
      o.scale.set(1, 1, 1);
      f();
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.castShadow = cast;
    m.receiveShadow = true;
    m.frustumCulled = false;
    g.add(m);
    return m;
  };
  const free = (a, z) =>
    !ROOM_AT.some((r) => near(a, r) * R < 6.2 && z > -5.6 && z < 5.4) &&
    Math.abs(z - TRACK_Z) > 1.5;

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
    (rnd() > 0.45 ? trees : cones).push({ a, z, s: rnd(0.6, 1.35), y: rnd(6) });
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
      n > 0.6 &&
      homes.length < 46 &&
      !homes.some((q) => near(q.a, a) * R * c < 2 && Math.abs(q.z - z) < 1.8)
    )
      homes.push({ a, z, s: rnd(0.8, 1.2), y: rnd(6), two: rnd() > 0.7 });
    else if (n < 0.52) (rnd() > 0.5 ? trees : cones).push({ a, z, s: rnd(0.8, 1.7), y: rnd(6) });
  }
  for (let i = 0; i < 520 && homes.length < 122; i++) {
    const a = rnd(Math.PI * 2),
      z = rnd() > 0.3 ? rnd(-10, -6) : rnd(-4, 3.4);
    if (!free(a, z) || homes.some((h) => near(h.a, a) * R < 2.3 && Math.abs(h.z - z) < 2.2))
      continue;
    homes.push({ a, z, s: rnd(0.8, 1.15), y: rnd(-0.4, 0.4), two: rnd() > 0.6 });
  }
  const clear = (t) => !homes.some((h) => near(h.a, t.a) * R < 1.5 && Math.abs(h.z - t.z) < 1.5);
  const round = trees.filter(clear),
    pines = cones.filter(clear),
    at = (t, lift = 0) => {
      spot(o, t.a, t.z, 0, t.y);
      o.scale.setScalar(t.s);
      o.translateY(lift * t.s);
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
      o.translateX(0.22 * t.s);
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
      o.scale.y *= tall(h);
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
        o.translateX(x * h.s);
        o.translateZ(0.53 * h.s);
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
      o.translateZ(0.42 * h.s);
      o.rotateX(0.75);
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
    o.position.set(Math.sin(a) * (TRACK_R + h), Math.cos(a) * (TRACK_R + h), TRACK_Z + z);
    o.rotation.set(0, 0, -a);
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
          c.fillStyle = '#2d4d8e';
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
  const clouds = group(g),
    puffs = [];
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
  const cl = many(
    new THREE.IcosahedronGeometry(1, 2).scale(1.15, 0.62, 0.8),
    T.cloud,
    puffs.map((p) => () => {
      spot(o, p.a, p.z, p.up);
      o.scale.setScalar(p.s);
    }),
  );
  clouds.add(cl);
  cl.castShadow = false;

  /* 大氣 */
  const air = new THREE.Mesh(
    new THREE.SphereGeometry(R * 1.13, 64, 48),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      uniforms: { c: { value: new THREE.Color(PAL.accent) }, k: { value: 1 } },
      vertexShader:
        'varying vec3 n,v; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
      fragmentShader:
        'varying vec3 n,v; uniform vec3 c; uniform float k; void main(){ float f=pow(clamp(-dot(n,v),0.,1.)*1.9,3.2); gl_FragColor=vec4(c,clamp(f,0.,1.)*k);\n#include <colorspace_fragment>\n}',
    }),
  );
  scene.add(air);
  return { g, spot, clouds, air };
}

/* ───────── 一班兩節的小列車 ───────── */
export function makeTrain(scene) {
  const cars = [0, 1].map((n) => {
    const c = group(scene),
      L = 3.4,
      first = n === 0;
    box(c, L, 1.12, 1.12, W.paper, 0, 0.94, 0, 0.13);
    box(c, L + 0.02, 0.44, 1.14, W.indigo, 0, 0.56, 0, 0.08);
    box(c, L + 0.03, 0.05, 1.15, W.sky, 0, 0.82, 0);
    box(c, L - 0.16, 0.1, 0.94, W.steelD, 0, 1.52, 0, 0.04);
    for (const z of [-0.565, 0.565]) {
      for (let i = 0; i < 6; i++)
        if (i !== 1 && i !== 4)
          box(c, 0.4, 0.38, 0.02, W.lamp, -1.33 + i * 0.532, 1.12, z).castShadow = false;
      for (const x of [-0.8, 0.8]) {
        box(c, 0.42, 0.88, 0.02, W.white, x, 0.92, z);
        box(c, 0.13, 0.36, 0.03, W.lamp, x - 0.1, 1.12, z).castShadow = false;
        box(c, 0.13, 0.36, 0.03, W.lamp, x + 0.1, 1.12, z).castShadow = false;
      }
    }
    if (first) {
      box(c, 0.03, 0.42, 0.88, W.night, L / 2 + 0.005, 1.14, 0);
      for (const z of [-0.36, 0.36])
        ball(c, 0.075, W.lamp, L / 2 + 0.01, 0.66, z).castShadow = false;
      const s = live(
        new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: softDot,
            color: '#ffe3a6',
            transparent: true,
            opacity: 0.75,
            depthWrite: false,
          }),
        ),
      );
      s.position.set(L / 2 + 0.15, 0.66, 0);
      s.scale.setScalar(1.5);
      c.add(s);
      const a = box(c, 0.03, 0.46, 0.03, W.steelD, -0.2, 1.75, 0);
      a.rotation.z = 0.7;
      const b = box(c, 0.03, 0.46, 0.03, W.steelD, -0.2, 2.03, 0);
      b.rotation.z = -0.7;
      box(c, 0.05, 0.03, 0.8, W.steelD, -0.05, 2.2, 0);
    }
    for (const x of [-1.05, 1.05]) {
      box(c, 0.8, 0.16, 0.8, W.ink, x, 0.3, 0);
      for (const dx of [-0.24, 0.24])
        for (const z of [-0.36, 0.36]) {
          const w = cyl(c, 0.15, 0.15, 0.07, W.steelD, x + dx, 0.17, z, 18);
          w.rotation.x = Math.PI / 2;
        }
    }
    bake(c);
    return c;
  });
  return {
    cars,
    place: (a) =>
      cars.forEach((c, i) => {
        const b = a - i * (3.62 / TRACK_R);
        c.position.set(Math.sin(b) * (TRACK_R + 0.28), Math.cos(b) * (TRACK_R + 0.28), TRACK_Z);
        c.rotation.set(0, 0, -b);
      }),
  };
}

/* ───────── 星空與銀河 ───────── */
export function makeSky(scene) {
  const g = group(scene),
    mats = [];
  [
    [2300, 1.5, 0.55],
    [520, 2.5, 0.8],
    [90, 4.2, 1],
  ].forEach(([n, size, op], k) => {
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const d = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1));
      if (i % 3 === 0) {
        d.z -= 0.2;
        d.applyAxisAngle(V(0, 0, 1), 0);
        d.y = d.x * 0.42 + rnd(-0.13, 0.13);
      }
      d.normalize();
      p.set([d.x, d.y, d.z], i * 3);
    }
    const geo = new THREE.BufferGeometry().setAttribute(
      'position',
      new THREE.BufferAttribute(p, 3),
    );
    const m = new THREE.PointsMaterial({
      map: softDot,
      size,
      sizeAttenuation: false,
      transparent: true,
      opacity: op,
      depthWrite: false,
      color: k === 1 ? '#a9c1f2' : '#edeae3',
    });
    m.userData = { op, size };
    mats.push(m);
    const pts = new THREE.Points(geo, m);
    pts.frustumCulled = false;
    g.add(pts);
  });
  return { g, mats };
}
export function makeGalaxy(scene) {
  const n = 24000,
    p = new Float32Array(n * 3),
    c = new Float32Array(n * 3),
    A = new THREE.Color('#7e9cd8'),
    B = new THREE.Color('#fff0cf'),
    D = new THREE.Color('#edeae3'),
    q = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const r = Math.pow(rnd(), 0.62),
      arm = (i % 3) * 2.094,
      a = arm + r * 5.4 + (rnd() - 0.5) * (0.62 + 1.1 * (1 - r)) + (rnd() > 0.82 ? rnd(-1, 1) : 0);
    p.set([Math.cos(a) * r, (rnd() - 0.5) * 0.09 * (1.3 - r), Math.sin(a) * r], i * 3);
    q.copy(B).lerp(i % 4 ? A : D, clamp(r * 1.9));
    c.set([q.r, q.g, q.b], i * 3);
  }
  const geo = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.BufferAttribute(p, 3))
    .setAttribute('color', new THREE.BufferAttribute(c, 3));
  const mat = new THREE.PointsMaterial({
    map: softDot,
    size: 2.6,
    sizeAttenuation: false,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const g = group(scene),
    pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  g.add(pts);
  const core = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: softDot,
      color: '#ffe9bf',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  core.scale.setScalar(0.42);
  g.add(core);
  return { g, pts, mat, core };
}
