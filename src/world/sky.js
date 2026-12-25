// 天空：星星、黃昏、銀河，還有天上那顆「另一顆星球」。
// 對外只有 makeSky()：每一幀告訴它鏡頭在哪、離星球多遠，什麼時候該出現什麼由這裡決定。
import * as THREE from 'three';
import { BG, V, blend, clamp, ease, group, rnd, softDot } from './kit.js';
import { makeStars } from './stars.js';

/* ───────── 天空：站在地表才看得到 ─────────
   天色由配色決定；太陽旁邊那一圈光永遠是天色的對比色 */
export const SUN = V(-0.2, -0.045, -1).normalize();
function makeDusk(scene) {
  const uniforms = {
    sun: { value: SUN },
    top: { value: new THREE.Color(BG) },
    mid: { value: new THREE.Color() },
    low: { value: new THREE.Color() },
    halo: { value: new THREE.Color() },
    disc: { value: new THREE.Color() },
    power: { value: 0 },
  };
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(1.06, 48, 32),
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      vertexShader:
        'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `
        varying vec3 d; uniform vec3 sun,top,mid,low,halo,disc; uniform float power;
        float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        void main(){
          vec3 n=normalize(d); float h=n.y; vec3 zen=mix(top,mid,.5);
          vec3 c=mix(low,mid,smoothstep(-.4,-.04,h)); c=mix(c,zen,smoothstep(-.1,.7,h));
          float s=max(dot(n,sun),0.);
          float front=smoothstep(-.4,1.,dot(normalize(n.xz),normalize(sun.xz)));
          c*=mix(.72,1.06,front);
          c=mix(c,halo*.62,pow(s,26.)*.34);
          c=mix(c,halo*1.05,pow(s,300.)*.5);
          c+=disc*(smoothstep(.99985,.99993,s)*1.0+pow(s,5200.)*.35);
          c+=(hash(gl_FragCoord.xy)-.5)*.0018;
          gl_FragColor=vec4(c,power);
          #include <colorspace_fragment>
        }`,
    }),
  );
  m.renderOrder = -10;
  m.frustumCulled = false;
  scene.add(m);
  return { m, uniforms };
}

/* 天上那顆特別亮的小點是另一顆星球，點它就飛過去 */
function makeTwin(scene) {
  const twin = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: softDot,
      transparent: true,
      depthWrite: false,
      sizeAttenuation: false,
    }),
  );
  twin.scale.setScalar(0.017);
  scene.add(twin);
  return twin;
}

/* ───────── 銀河 ───────── */
function makeGalaxy(scene) {
  const n = 24000;
  const p = new Float32Array(n * 3);
  const c = new Float32Array(n * 3);
  const far = new Float32Array(n); // 離中心多遠，決定顏色
  for (let i = 0; i < n; i++) {
    const r = Math.pow(rnd(), 0.62);
    const arm = (i % 3) * 2.094;
    const a =
      arm + r * 5.4 + (rnd() - 0.5) * (0.62 + 1.1 * (1 - r)) + (rnd() > 0.82 ? rnd(-1, 1) : 0);
    p.set([Math.cos(a) * r, (rnd() - 0.5) * 0.09 * (1.3 - r), Math.sin(a) * r], i * 3);
    far[i] = clamp(r * 1.9);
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
  const g = group(scene);
  const pts = new THREE.Points(geo, mat);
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
  /* 三條旋臂有一條跟著星球換色 */
  const [warm, cool, own, q] = ['#fff0cf', '#7e9cd8', '#ffffff', '#ffffff'].map(
    (color) => new THREE.Color(color),
  );
  let painted = null;
  const paint = (arm) => {
    if (arm === painted) return;
    painted = arm;
    own.set(arm);
    for (let i = 0; i < n; i++) {
      q.copy(warm).lerp(i % 3 ? cool : own, far[i]);
      c.set([q.r, q.g, q.b], i * 3);
    }
    geo.attributes.color.needsUpdate = true;
  };
  return { g, pts, mat, core, paint };
}

export function makeSky(scene) {
  const stars = makeStars(scene);
  const twin = makeTwin(scene);
  const dusk = makeDusk(scene);
  const galaxy = makeGalaxy(scene);
  const at = V();
  const place = V(); // 銀河放在星球的哪個方向
  return {
    /* 天色：a、b 兩顆星球的配色混在一起，k 是 b 佔多少 */
    mood(a, b, k) {
      const { mid, low, halo, disc } = dusk.uniforms;
      blend(mid.value, a.mid, b.mid, k);
      blend(low.value, a.low, b.low, k);
      blend(halo.value, a.halo, b.halo, k);
      blend(disc.value, a.sun, b.sun, k);
      blend(twin.material.color, a.twin, b.twin, k);
      stars.mood(a, b, k);
      galaxy.paint((k < 0.5 ? a : b).arm); // 飛到一半時銀河正好看不見，這時換色
    },
    keep: stars.keep,
    /* 銀河放在最後一幕的背景。x、y 是離句點幾個像素，px 是一個像素等於多少單位 */
    placeGalaxy(x, y, size, px) {
      place.set(x * px, y * px, -500 * px);
      galaxy.g.scale.setScalar(size * px);
      galaxy.g.rotation.set(0.62, 0, -0.38);
    },
    /* dist：鏡頭離星球多遠；spin：星球轉了多少；finale：0～1，最後一幕出現了多少；
       home：星球現在在哪；其他是給星空的，見 stars.js */
    update({ camera, dist, spin, finale, home, narrow, time, ...view }) {
      const size = dist * 1.6 + 2500;
      const air = ease(clamp((74 - dist) / 42)); // 離開地面，天色就退成太空
      stars.update({ camera, time, roll: spin * 0.16, power: 1 - 0.6 * air, ...view });
      dusk.m.position.copy(camera.position);
      dusk.m.scale.setScalar(size);
      dusk.uniforms.power.value = air;
      dusk.m.visible = air > 0.002;
      twin.position
        .copy(SUN)
        .add(at.set(narrow ? 0.12 : -0.2, narrow ? -0.17 : -0.02, 0)) // 太陽左邊的空曠處
        .multiplyScalar(size * 0.9)
        .add(camera.position);
      twin.material.opacity = air;
      const k = ease(clamp(finale));
      galaxy.g.visible = k > 0;
      galaxy.g.position.copy(place).add(home);
      galaxy.mat.opacity = k * 0.75;
      galaxy.core.material.opacity = k * 0.6;
      galaxy.pts.rotation.y = -time * 0.012;
    },
    /* 另一顆星球離游標幾個像素；看不到時是無限遠 */
    twinFrom(pointer, camera, w, h) {
      if (twin.material.opacity < 0.5) return Infinity;
      at.copy(twin.position).project(camera);
      return Math.hypot(((at.x - pointer.x) * w) / 2, ((at.y - pointer.y) * h) / 2);
    },
  };
}
