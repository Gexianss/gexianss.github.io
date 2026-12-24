// 車子離開火星後留下的尾煙，越遠越散。
// 幾千團小煙沿著航線排開：剛噴出來時是兩道細而亮的線，越久越寬、越淡、越散，最後消失。
// 寬度以螢幕像素計算，所以鏡頭從星球拉到銀河，煙的粗細都合理。
import * as THREE from 'three';
import { PAL, V, draw, softDot } from './kit.js';

const PUFFS = 5200;
const LIFE = 0.44; // 一團煙從噴出到散掉，佔整條航線的比例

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

const vertexShader = `
  attribute vec3 ahead;
  attribute float u, seed, side, drift;
  uniform float head, time, life, dpr, fade;
  uniform vec2 view;
  varying float alpha, spin, young;
  void main() {
    float age = (head - u) / life;
    vec4 here = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    vec4 next = projectionMatrix * modelViewMatrix * vec4(ahead, 1.);
    vec2 dir = (next.xy / next.w - here.xy / here.w) * view;
    dir = length(dir) > .0001 ? normalize(dir) : vec2(1., 0.);
    vec2 across = vec2(-dir.y, dir.x);

    float a = clamp(age, 0., 1.);
    float open = pow(a, .72);
    // 兩道尾流先平行，再捲在一起；隔一段鼓一段，是凝結尾特有的結
    float knot = 1. + .38 * sin(u * 150. + sin(u * 47.) * 2.) * smoothstep(.12, .5, a);
    float gap = side * mix(2.6, 7., smoothstep(0., .35, a)) * (1. - smoothstep(.3, .75, a));
    float spread = drift * mix(.5, 30., open) * knot;
    float wave = sin(u * 31. + time * .12) * 7. * a * a + sin(u * 83. - time * .2 + seed * 6.) * 3. * a;
    vec2 off = across * (gap + spread + wave) + dir * (seed - .5) * 10. * open;

    here.xy += off * 2. / view * here.w;
    gl_Position = here;
    gl_PointSize = mix(4., 46., open) * mix(1., .65 + seed * .7, smoothstep(0., .25, a)) * dpr;
    float born = smoothstep(0., .006, age);
    alpha = born * mix(.42, .1, smoothstep(0., .3, a)) * pow(1. - a, 1.35) * (.55 + .45 * seed) * fade;
    alpha *= step(0., age) * step(age, 1.);
    spin = seed * 6.283 + time * (seed - .5) * .12;
    young = 1. - smoothstep(0., .16, a);
  }`;

const fragmentShader = `
  uniform sampler2D map;
  uniform vec3 cold, hot;
  varying float alpha, spin, young;
  void main() {
    if (alpha < .002) discard;
    vec2 p = gl_PointCoord - .5;
    float c = cos(spin), s = sin(spin);
    float shape = texture2D(map, mat2(c, -s, s, c) * p + .5).a * smoothstep(.5, .3, length(p));
    float core = smoothstep(.5, 0., length(p));
    gl_FragColor = vec4(mix(cold, hot, young), mix(shape, core, young) * alpha);
    #include <colorspace_fragment>
  }`;

export function makeContrail(scene) {
  const uniforms = {
    map: { value: smokeTexture() },
    cold: { value: new THREE.Color(PAL.smoke) },
    hot: { value: new THREE.Color(PAL.hot) },
    head: { value: 0 },
    time: { value: 0 },
    life: { value: LIFE },
    dpr: { value: 1 },
    fade: { value: 0 },
    view: { value: new THREE.Vector2(1, 1) },
  };
  const geo = new THREE.BufferGeometry();
  const smoke = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
    }),
  );
  smoke.frustumCulled = false;
  smoke.visible = false;

  // 最前端：車子遠去的燈
  const lamp = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: softDot,
      color: '#fff1d0',
      transparent: true,
      depthTest: false,
      sizeAttenuation: false,
    }),
  );
  lamp.visible = false;
  scene.add(smoke, lamp);

  const trail = { curve: null };

  /* points：航線經過的點，由近到遠 */
  trail.build = (points) => {
    trail.curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    const here = new Float32Array(PUFFS * 3);
    const ahead = new Float32Array(PUFFS * 3);
    const one = { u: [], seed: [], side: [], drift: [] };
    const p = V();
    for (let i = 0; i < PUFFS; i++) {
      const u = i / PUFFS;
      trail.curve.getPoint(u, p).toArray(here, i * 3);
      trail.curve.getPoint(Math.min(1, u + 0.002), p).toArray(ahead, i * 3);
      one.u.push(u);
      one.seed.push((i * 0.618034) % 1);
      one.side.push(i % 2 ? 1 : -1);
      // 近似常態分布：中間濃、兩側淡
      const k = (n) => (Math.sin(i * n) * 43758.5453) % 1;
      one.drift.push((k(12.9898) + k(78.233) + k(37.719)) / 1.5);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(here, 3));
    geo.setAttribute('ahead', new THREE.BufferAttribute(ahead, 3));
    for (const [name, list] of Object.entries(one)) {
      geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), 1));
    }
  };

  trail.update = ({ head, time, width, height, dpr, fade, lampFade }) => {
    smoke.visible = head > 0.001 && fade > 0;
    lamp.visible = head > 0.001 && lampFade > 0;
    if (!smoke.visible) return;
    uniforms.head.value = head;
    uniforms.time.value = time;
    uniforms.view.value.set(width, height);
    uniforms.dpr.value = dpr;
    uniforms.fade.value = fade;
    trail.curve.getPoint(head, lamp.position);
    lamp.scale.setScalar(0.03 + 0.006 * Math.sin(time * 5));
    lamp.material.opacity = lampFade;
  };
  return trail;
}
