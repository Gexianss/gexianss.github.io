// 天空：星星、黃昏、銀河、句點的光暈，還有天上那顆「另一顆星球」。
// 對外只有 makeSky()：每一幀告訴它鏡頭在哪、離星球多遠，什麼時候該出現什麼由這裡決定。
import * as THREE from 'three';
import { PAL, V, clamp, ease, group, reduced, rnd, softDot } from './kit.js';
import { makeGlow } from './glow.js';

/* ───────── 天空：站在地表才看得到 ─────────
   天色由配色決定；太陽旁邊那一圈光永遠是天色的對比色 */
export const SUN = V(-0.2, -0.045, -1).normalize();
function makeDusk(scene) {
  const uniforms = {
    sun: { value: SUN },
    top: { value: new THREE.Color(PAL.bg) },
    mid: { value: new THREE.Color(PAL.mid) },
    low: { value: new THREE.Color(PAL.low) },
    halo: { value: new THREE.Color(PAL.halo) },
    disc: { value: new THREE.Color(PAL.sun) },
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

/* ───────── 星空與銀河 ───────── */
function makeStars(scene) {
  const g = group(scene);
  const mats = [];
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
      color: k === 1 ? PAL.star : '#edeae3',
    });
    m.userData = { op };
    mats.push(m);
    const pts = new THREE.Points(geo, m);
    pts.frustumCulled = false;
    g.add(pts);
  });
  // 天上那顆特別亮的小點是另一顆星球，點它就飛過去
  const twin = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: softDot,
      color: PAL.twin,
      transparent: true,
      depthWrite: false,
      sizeAttenuation: false,
    }),
  );
  twin.scale.setScalar(0.017);
  scene.add(twin);
  return { g, mats, twin };
}
function makeGalaxy(scene) {
  const n = 24000;
  const p = new Float32Array(n * 3);
  const c = new Float32Array(n * 3);
  const A = new THREE.Color('#7e9cd8');
  const B = new THREE.Color('#fff0cf');
  const D = new THREE.Color(PAL.arm);
  const q = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const r = Math.pow(rnd(), 0.62);
    const arm = (i % 3) * 2.094;
    const a =
      arm + r * 5.4 + (rnd() - 0.5) * (0.62 + 1.1 * (1 - r)) + (rnd() > 0.82 ? rnd(-1, 1) : 0);
    p.set([Math.cos(a) * r, (rnd() - 0.5) * 0.09 * (1.3 - r), Math.sin(a) * r], i * 3);
    q.copy(B).lerp(i % 3 ? A : D, clamp(r * 1.9));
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
  return { g, pts, mat, core };
}

export function makeSky(scene) {
  const stars = makeStars(scene);
  const dusk = makeDusk(scene);
  const galaxy = makeGalaxy(scene);
  const glow = makeGlow(scene);
  const at = V();
  return {
    /* 銀河放在最後一幕的背景。x、y 是離句點幾個像素，px 是一個像素等於多少單位 */
    placeGalaxy(x, y, size, px) {
      galaxy.g.position.set(x * px, y * px, -500 * px);
      galaxy.g.scale.setScalar(size * px);
      galaxy.g.rotation.set(0.62, 0, -0.38);
    },
    /* dist：鏡頭離星球多遠；spin：星球轉了多少；finale：0～1，最後一幕出現了多少 */
    update({ camera, dist, spin, finale, time, narrow }) {
      const size = dist * 1.6 + 2500;
      const air = ease(clamp((74 - dist) / 42)); // 離開地面，天色就退成太空
      stars.g.position.copy(camera.position);
      stars.g.scale.setScalar(size);
      stars.g.rotation.z = spin * 0.16;
      for (const m of stars.mats) m.opacity = m.userData.op * (1 - 0.6 * air);
      dusk.m.position.copy(camera.position);
      dusk.m.scale.setScalar(size);
      dusk.uniforms.power.value = air;
      dusk.m.visible = air > 0.002;
      stars.twin.position
        .copy(SUN)
        .add(at.set(narrow ? 0.12 : -0.2, narrow ? -0.17 : -0.02, 0)) // 太陽左邊的空曠處
        .multiplyScalar(size * 0.9)
        .add(camera.position);
      stars.twin.material.opacity = air;
      const k = ease(clamp(finale));
      galaxy.g.visible = k > 0;
      galaxy.mat.opacity = k * 0.75;
      galaxy.core.material.opacity = k * 0.6;
      galaxy.pts.rotation.y = -time * 0.012;
      glow(camera, ease(clamp((dist - 260) / 620)), reduced ? 0 : time);
    },
    /* 另一顆星球離游標幾個像素；看不到時是無限遠 */
    twinFrom(pointer, camera, w, h) {
      if (stars.twin.material.opacity < 0.5) return Infinity;
      at.copy(stars.twin.position).project(camera);
      return Math.hypot(((at.x - pointer.x) * w) / 2, ((at.y - pointer.y) * h) / 2);
    },
  };
}
