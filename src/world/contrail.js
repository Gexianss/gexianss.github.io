// 尾煙：幾千團小煙沿著航線排開。剛噴出來時是兩道細而亮的線，越久越寬、越淡、越散，最後消失。
// 寬度以螢幕像素計算，所以鏡頭從星球拉到銀河，煙的粗細都合理。
//
// 用在兩個地方：最後一幕離開星球（跟著捲動走）、飛往另一顆星球（跟著時間走）。
// 差別只有煙的年紀怎麼算和散得多開，見 LOOKS。
import * as THREE from 'three';
import { V, clamp, draw, softDot } from './kit.js';

const PUFFS = 5200;

const LOOKS = {
  /* 捲到哪、煙就噴到哪：年紀的單位是「佔整條航線的比例」 */
  leaving: {
    even: false,
    life: '.44', // 一團煙從噴出到散掉
    open: 'pow(a, .72)', // 散開的快慢
    knots: 'sin(u * 150. + sin(u * 47.) * 2.) * smoothstep(.12, .5, a)', // 一段一段的結
    sway: 'sin(u * 31. + time * .12) * 7. * a * a + sin(u * 83. - time * .2 + seed * 6.) * 3. * a',
    thin: '.5',
    wide: '30.',
    size: 'mix(4., 46., open)',
    dense: 'mix(.42, .1, smoothstep(0., .3, a)) * pow(1. - a, 1.35)',
    turn: '.12',
  },
  /* 燈飛過之後自己慢慢散：年紀的單位是秒 */
  crossing: {
    even: true,
    life: '3.4',
    open: '(smoothstep(.03, 1., a) * .75 + a * .25)',
    knots: 'sin(u * 58. + sin(u * 19.) * 2.) * smoothstep(.15, .5, a)',
    sway: '(sin(u * 14. + time * .9) * 9. + sin(u * 37. - time * 1.3 + seed * 6.) * 5.) * a * a',
    thin: '.12',
    wide: '40.',
    size: 'mix(3., 58., open)',
    dense: 'mix(.55, .1, smoothstep(.02, .34, a)) * pow(1. - a, 1.2)',
    turn: '.8',
  },
};

const vertexShader = (look) => `
  attribute vec3 ahead;
  attribute float u, seed, side, drift, born;
  uniform float clock, time, dpr, grow, fade;
  uniform vec2 view;
  varying float alpha, spin, young, way;
  void main() {
    float age = (clock - born) / ${look.life};
    vec4 here = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    vec4 next = projectionMatrix * modelViewMatrix * vec4(ahead, 1.);
    vec2 dir = (next.xy / next.w - here.xy / here.w) * view;
    dir = length(dir) > .0001 ? normalize(dir) : vec2(1., 0.);
    vec2 across = vec2(-dir.y, dir.x);

    float a = clamp(age, 0., 1.);
    float open = ${look.open};
    // 兩道尾流先平行，再捲在一起；隔一段鼓一段，是凝結尾特有的結
    float knot = 1. + .38 * ${look.knots};
    float gap = side * mix(2.6, 7., smoothstep(0., .35, a)) * (1. - smoothstep(.3, .75, a));
    float spread = drift * mix(${look.thin}, ${look.wide}, open) * knot;
    float wave = ${look.sway};
    vec2 off = (across * (gap + spread + wave) + dir * (seed - .5) * 12. * open) * grow;

    here.xy += off * 2. / view * here.w;
    gl_Position = here;
    gl_PointSize = ${look.size} * mix(1., .62 + seed * .76, smoothstep(0., .25, a)) * dpr * grow;
    alpha = smoothstep(0., .008, age) * ${look.dense} * (.55 + .45 * seed) * fade;
    alpha *= step(0., age) * step(age, 1.);
    spin = seed * 6.283 + time * (seed - .5) * ${look.turn};
    young = 1. - smoothstep(0., .17, a);
    way = u;
  }`;

const fragmentShader = `
  uniform sampler2D map;
  uniform vec3 cold1, cold2, hot1, hot2;
  varying float alpha, spin, young, way;
  void main() {
    if (alpha < .002) discard;
    vec2 p = gl_PointCoord - .5;
    float c = cos(spin), s = sin(spin);
    float shape = texture2D(map, mat2(c, -s, s, c) * p + .5).a * smoothstep(.5, .3, length(p));
    float core = smoothstep(.5, 0., length(p));
    vec3 cold = mix(cold1, cold2, way), hot = mix(hot1, hot2, way);
    gl_FragColor = vec4(mix(cold, hot, young), mix(shape, core, young) * alpha);
    #include <colorspace_fragment>
  }`;

/* 煙的形狀：很多顆軟圓疊成一團，邊緣不規則 */
const smokeTexture = () =>
  draw(128, 128, (g) => {
    let seed = 11;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 46; i++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * 38;
      const x = 64 + Math.cos(a) * d;
      const y = 64 + Math.sin(a) * d;
      const r = 9 + rand() * 17 * (1 - d / 60);
      const c = g.createRadialGradient(x, y, 0, x, y, r);
      c.addColorStop(0, 'rgba(255,255,255,.16)');
      c.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = c;
      g.fillRect(0, 0, 128, 128);
    }
  });

/** @param {keyof LOOKS} kind */
export function makeContrail(scene, kind) {
  const look = LOOKS[kind];
  const color = () => ({ value: new THREE.Color() });
  const uniforms = {
    map: { value: smokeTexture() },
    cold1: color(),
    cold2: color(),
    hot1: color(),
    hot2: color(),
    clock: { value: 0 },
    time: { value: 0 },
    dpr: { value: 1 },
    grow: { value: 1 },
    fade: { value: 0 },
    view: { value: new THREE.Vector2(1, 1) },
  };
  const geo = new THREE.BufferGeometry();
  const smoke = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: vertexShader(look),
      fragmentShader,
      transparent: true,
      depthWrite: false,
    }),
  );
  smoke.frustumCulled = false;
  // 最前端：遠去的燈
  const lamp = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: softDot,
      color: '#fff1d0',
      transparent: true,
      depthTest: false,
      sizeAttenuation: false,
    }),
  );
  const root = new THREE.Group();
  root.visible = false;
  root.add(smoke, lamp);
  scene.add(root);

  const trail = { curve: null, root };
  const at = (u, p) => (look.even ? trail.curve.getPointAt(u, p) : trail.curve.getPoint(u, p));

  /* points：航線經過的點，由近到遠；from、to：頭尾兩端的配色；
     born：航線上 u（0～1）這一點的煙什麼時候噴出來，單位跟 update 的 clock 一樣 */
  trail.build = (points, { from, to = from, born = (u) => u }) => {
    trail.curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    const here = new Float32Array(PUFFS * 3);
    const ahead = new Float32Array(PUFFS * 3);
    const one = { u: [], seed: [], side: [], drift: [], born: [] };
    const p = V();
    for (let i = 0; i < PUFFS; i++) {
      const u = i / PUFFS;
      at(u, p).toArray(here, i * 3);
      at(Math.min(1, u + 0.002), p).toArray(ahead, i * 3);
      one.u.push(u);
      one.seed.push((i * 0.618034) % 1);
      one.side.push(i % 2 ? 1 : -1);
      // 近似常態分布：中間濃、兩側淡
      const k = (n) => (Math.sin(i * n) * 43758.5453) % 1;
      one.drift.push((k(12.9898) + k(78.233) + k(37.719)) / 1.5);
      one.born.push(born(u));
    }
    geo.setAttribute('position', new THREE.BufferAttribute(here, 3));
    geo.setAttribute('ahead', new THREE.BufferAttribute(ahead, 3));
    for (const [name, list] of Object.entries(one)) {
      geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), 1));
    }
    uniforms.cold1.value.set(from.smoke);
    uniforms.cold2.value.set(to.smoke);
    uniforms.hot1.value.set(from.hot);
    uniforms.hot2.value.set(to.hot);
  };

  /* clock：現在是什麼時候；head：燈在航線上的哪裡；light：燈多亮；
     fade：整條煙多濃（0 就不畫）；grow：煙放大幾倍 */
  trail.update = ({ clock, head = clock, light, fade, time, view, dpr, grow = 1 }) => {
    root.visible = clock > 0.001 && fade > 0;
    if (!root.visible) return;
    uniforms.clock.value = clock;
    uniforms.time.value = time;
    uniforms.view.value.set(...view);
    uniforms.dpr.value = dpr;
    uniforms.grow.value = grow;
    uniforms.fade.value = fade;
    lamp.visible = light > 0;
    at(clamp(head), lamp.position);
    lamp.scale.setScalar(0.03 + 0.006 * Math.sin(time * 5));
    lamp.material.opacity = light;
  };
  return trail;
}
