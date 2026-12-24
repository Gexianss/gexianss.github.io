// 首頁的 3D 世界：句點 → 星球 → 三個房間 → 銀河。
//
// 捲動用瀏覽器原生的：scrollY 換算成 s（第幾站，0～5），畫面全部由 s 算出來，不會自己跑。
// React 只負責文字與按鈕；這裡每一幀直接改那些元素的 transform／opacity，不經過 re-render。
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  V,
  T,
  PAL,
  group,
  mesh,
  reduced,
  redrawAll,
  resetKit,
  runTweens,
  setTranslator,
  tr,
} from './kit.js';
import { along, clamp, damp, ease, lerp, pageAt } from './motion.js';
import {
  R,
  ROOM_AT,
  TRACK_R,
  TRACK_Z,
  makeGalaxy,
  makePlanet,
  makeSky,
  makeTrain,
} from './planet.js';
import { makeContrail } from './contrail.js';
import { makeGlow } from './glow.js';
import { noodleShop, observatory, studio } from './rooms.js';

export const STOP = { hero: 0, planet: 1, studio: 2, shop: 3, tower: 4, contact: 5 };
const LAST = STOP.contact;
const FOV = 35;
const HALF = Math.tan((FOV * Math.PI) / 360);
const MOONS = [
  { angle: 2.5, orbit: 1.42, size: 1.7, mat: 'tree' },
  { angle: 0.52, orbit: 1.5, size: 1.25, mat: 'wall', ring: true },
  { angle: -0.62, orbit: 1.4, size: 1.45, mat: 'tree2' },
];

/* 移軸模糊：畫面上下糊掉，看起來像微縮模型 */
const tiltShift = () => ({
  uniforms: {
    tDiffuse: { value: null },
    px: { value: new THREE.Vector2() },
    k: { value: 0 },
    y: { value: 0.45 },
  },
  vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `
    varying vec2 u; uniform sampler2D tDiffuse; uniform vec2 px; uniform float k,y;
    void main(){
      float r=clamp((abs(u.y-y)-.24)/.4,0.,1.)*k; vec4 c=texture2D(tDiffuse,u)*.2;
      float w[4]; w[0]=.16; w[1]=.12; w[2]=.08; w[3]=.04;
      for(int i=0;i<4;i++){ vec2 o=px*r*float(i+1); c+=(texture2D(tDiffuse,u+o)+texture2D(tDiffuse,u-o))*w[i]; }
      gl_FragColor=c;
    }`,
});

/**
 * @param {object} o
 * @param {HTMLElement} o.stage     放 canvas 的容器
 * @param {HTMLElement} o.spacer    撐出捲動長度的元素
 * @param {HTMLElement[]} o.sections 六站的文字區塊，順序同 STOP
 * @param {HTMLElement[]} o.dots    開頭與結尾的「。」，星球縮小後要對準它們
 * @param {HTMLElement} o.moonList  三顆衛星的文字
 * @param {HTMLElement} o.tip       跟著游標的提示
 * @param {(key: string) => any} o.t i18n
 * @param {(kind: 'room'|'ride'|null) => void} o.onView 進出第一人稱
 * @param {(can: boolean) => void} o.onRideable 列車在不在可以搭的路段
 */
export function createWorld({
  stage,
  spacer,
  sections,
  dots,
  moonList,
  tip,
  t,
  onView,
  onRideable,
}) {
  resetKit();
  setTranslator(t);
  const abort = new AbortController();
  const on = (target, type, fn, options) =>
    target.addEventListener(type, fn, { signal: abort.signal, ...options });

  /* ───────── 舞台 ───────── */
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
  });
  stage.append(canvas);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PAL.bg);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 9000);
  const hemi = new THREE.HemisphereLight('#cfdcff', '#6b6152', 1);
  const key = new THREE.DirectionalLight('#dfe6ff', 2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.04;
  scene.add(hemi, key, key.target);
  // 兩盞燈跟著目前的房間走，燈的數量固定，材質就不用重新編譯
  const lamps = [0, 1].map(() => {
    const l = new THREE.PointLight('#ffd9a0', 0, 13, 1.6);
    scene.add(l);
    return l;
  });

  const planet = makePlanet(scene);
  const train = makeTrain(scene);
  const sky = makeSky(scene);
  const galaxy = makeGalaxy(scene);
  const contrail = makeContrail(scene);
  const rooms = [studio, noodleShop, observatory].map((make, i) => {
    const r = make(planet.g);
    planet.spot(r.g, ROOM_AT[i], -1.3, -0.1, 0, true);
    const c = Math.sqrt(R * R - 1.69);
    r.g.position.set(Math.sin(ROOM_AT[i]) * c, Math.cos(ROOM_AT[i]) * c, -1.3);
    return r;
  });

  const updateGlow = makeGlow(scene);

  const moons = MOONS.map((m, i) => {
    const g = group(scene);
    mesh(g, new THREE.IcosahedronGeometry(m.size, 3), T[m.mat]).castShadow = false;
    if (m.ring) {
      mesh(g, new THREE.TorusGeometry(m.size * 1.7, 0.07, 6, 60), T.tree2).rotation.x = 1.25;
    }
    const orbit = new THREE.Mesh(
      new THREE.TorusGeometry(R * m.orbit, 0.035, 4, 160),
      new THREE.MeshBasicMaterial({ color: PAL.accent, transparent: true, depthWrite: false }),
    );
    scene.add(orbit);
    return { ...m, g, orbitRing: orbit, label: moonList.children[i] };
  });

  /* ───────── 後製 ───────── */
  const composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }),
  );
  composer.addPass(new RenderPass(scene, camera));
  const tilt = [false, true].map((vertical) => {
    const pass = new ShaderPass(tiltShift());
    pass.vertical = vertical;
    composer.addPass(pass);
    return pass;
  });
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.5, 0.98));
  composer.addPass(new OutputPass());

  /* ───────── 版面與每一站的鏡頭 ───────── */
  const st = { s: 0, v: 0, t: 0, w: 1, h: 1, seg: 1000, dpr: 1, narrow: false };
  let path = null; // { up, ln, pitch, yaw, x, y, turn }，每個都是六站的數值

  const dotOf = (el) => {
    const sec = el.closest('section');
    const keep = sec.style.transform;
    sec.style.transform = 'none';
    const r = el.getBoundingClientRect();
    sec.style.transform = keep;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    return { x: r.left + fs * 0.5, y: r.top + r.height / 2, r: fs * 0.095 };
  };

  const setDpr = (d) => {
    st.dpr = d;
    renderer.setPixelRatio(d);
    renderer.setSize(st.w, st.h, false);
    composer.setPixelRatio(d);
    composer.setSize(st.w, st.h);
    for (const p of tilt)
      p.uniforms.px.value.set(p.vertical ? 0 : 1 / st.w, p.vertical ? 1 / st.h : 0);
  };

  function layout() {
    st.w = window.innerWidth;
    st.h = window.innerHeight;
    const { w, h } = st;
    const ar = w / h;
    const focal = h / 2 / HALF;
    const narrow = w < 820 || ar < 0.85;
    st.narrow = narrow;
    st.seg = clamp(h * 1.25, 820, 1250);
    spacer.style.height = `${h + st.seg * LAST}px`;

    const [first, final] = dots.map(dotOf);
    const distFor = (px) => (R * focal) / px; // 星球半徑要佔幾個像素 → 鏡頭多遠
    const room = narrow ? 9.6 / (2 * HALF * ar) : 21.5 * Math.max(1, 1.62 / ar);
    const at = (dist, pitch, x, y, turn, yaw = 0, up = 0) => ({
      up,
      ln: Math.log(dist), // 距離取對數，遠近縮放才會等速
      pitch,
      yaw,
      x,
      y,
      turn,
    });
    const roomAt = (i, yaw, k = 1) =>
      at(
        room * k,
        narrow ? 0.36 : 0.27,
        (narrow ? 0.5 : 0.66) * w,
        (narrow ? 0.36 : 0.54) * h,
        ROOM_AT[i],
        yaw,
        1,
      );
    const stops = [
      at(distFor(first.r), 0.12, first.x, first.y, -2.3),
      at(
        distFor(narrow ? w * 0.27 : Math.min(h * 0.33, w * 0.2)),
        0.42,
        (narrow ? 0.5 : 0.68) * w,
        (narrow ? 0.34 : 0.54) * h,
        -1.25,
      ),
      roomAt(0, 0.16),
      roomAt(1, -0.1),
      roomAt(2, 0.06, 1.04),
      at(distFor(final.r), 0.12, final.x, final.y, 3.6),
    ];
    path = Object.fromEntries(Object.keys(stops[0]).map((k) => [k, stops.map((p) => p[k])]));

    // 航線：先繞星球半圈，再拉成一道平順的弧線飛向右上角
    const px = Math.exp(stops[LAST].ln) / focal; // 最後一幕每個像素是多少單位
    const end = { x: w * (narrow ? 0.9 : 0.93) - final.x, y: h * (narrow ? 0.13 : 0.2) - final.y };
    const arc = [0.045, 0.12, 0.24, 0.4, 0.58, 0.78, 1].map((k) =>
      V(end.x * k * px, -(end.y * k ** 1.9 + Math.sin(k * Math.PI) * h * 0.035) * px, 0),
    );
    const start = V(Math.sin(-0.21) * TRACK_R, Math.cos(-0.21) * TRACK_R + 1, TRACK_Z);
    contrail.build([
      start,
      V(start.x + 5, start.y + 0.6, start.z + 0.6),
      V(6, R + 5, 9),
      V(18, R + 1, 11),
      V(29, 4, 8),
      V(22, -20, 2),
      V(-6, -31, -8),
      V(-32, -8, -10),
      V(-26, 22, 0),
      V(10, 38, 12),
      ...arc,
    ]);
    galaxy.g.position.set(
      (w * 0.765 - final.x) * px,
      (final.y - h * (narrow ? 0.17 : 0.39)) * px,
      -500 * px,
    );
    galaxy.g.scale.setScalar((narrow ? 330 : 640) * px);
    galaxy.g.rotation.set(0.62, 0, -0.38);
    setDpr(st.dpr);
  }

  /* ───────── 導覽 ───────── */
  let glide = 0;
  const stopGlide = () => cancelAnimationFrame(glide);
  const jump = (stop) => {
    leave();
    stopGlide();
    window.scrollTo(0, stop * st.seg);
    st.s = stop;
    st.v = 0;
  };
  const go = (stop) => {
    if (reduced) return jump(stop);
    leave();
    stopGlide();
    const from = window.scrollY;
    const to = stop * st.seg;
    const dur = Math.min(2600, 700 + Math.abs(to - from) * 0.55);
    const t0 = performance.now();
    const step = (now) => {
      const k = clamp((now - t0) / dur);
      const e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
      window.scrollTo(0, from + (to - from) * e);
      if (k < 1) glide = requestAnimationFrame(step);
    };
    glide = requestAnimationFrame(step);
  };
  // 使用者一動手就把捲動交還給他
  on(window, 'wheel', stopGlide, { passive: true });
  on(window, 'touchstart', stopGlide, { passive: true });

  /* ───────── 第一人稱：走進房間、坐上列車 ───────── */
  const view = {
    kind: null,
    last: null,
    k: 0,
    room: null,
    pos: V(),
    to: V(),
    yaw: 0,
    pitch: 0,
    from: 0,
  };
  const orbit = { yaw: 0, pitch: 0, vy: 0, vp: 0 };
  const held = new Set();

  const setView = (kind) => {
    if (view.kind) view.last = view.kind;
    view.kind = kind;
    canvas.style.touchAction = kind === 'room' ? 'none' : 'pan-y';
    onView(kind);
  };
  function leave() {
    if (view.kind) setView(null);
  }
  const enterRoom = (i) => {
    if (Math.abs(st.s - i - STOP.studio) > 0.25) go(i + STOP.studio);
    view.room = rooms[i];
    const { at, look } = view.room.walk;
    view.pos.copy(at);
    view.to.copy(at);
    [view.yaw, view.pitch] = look;
    view.from = window.scrollY;
    setView('room');
  };
  const ride = () => {
    if (st.s < 1.75 || st.s > 4.3) go(STOP.studio);
    view.yaw = -0.95;
    view.pitch = -0.03;
    setView('ride');
  };
  on(
    window,
    'scroll',
    () => {
      if (view.kind === 'room' && Math.abs(window.scrollY - view.from) > 24) leave();
    },
    { passive: true },
  );

  on(window, 'keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape') return leave();
    if (view.kind === 'room' && /^(Arrow|[wasd]$)/i.test(e.key)) {
      e.preventDefault();
      held.add(e.key.toLowerCase());
      return;
    }
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    go(clamp(Math.round(window.scrollY / st.seg) + step, 0, LAST));
  });
  on(window, 'keyup', (e) => held.delete(e.key.toLowerCase()));
  on(window, 'blur', () => held.clear());
  // 用 Tab 移到畫面外的按鈕時，把那一站帶進來
  sections.forEach((sec, i) =>
    on(sec, 'focusin', (e) => {
      if (e.target.matches(':focus-visible') && Math.abs(st.s - i) > 0.4) go(i);
    }),
  );

  /* ───────── 滑鼠與觸控 ───────── */
  const ndc = new THREE.Vector2(9, 9);
  const ray = new THREE.Raycaster();
  let down = null;
  let inside = false;
  let hovered = null;
  let tipTill = 0;

  const showTip = (text, hold = 0) => {
    if (!text) {
      if (st.t > tipTill) delete tip.dataset.on;
      return;
    }
    tip.textContent = text;
    tip.dataset.on = '';
    if (hold) tipTill = st.t + hold;
  };
  const moveTip = (e) => {
    const x = clamp(e.clientX + 16, 8, st.w - tip.offsetWidth - 8);
    const y = clamp(e.clientY - 42, 8, st.h - 50);
    tip.style.transform = `translate(${x}px,${y}px)`;
  };
  const aim = (e) => ndc.set((e.clientX / st.w) * 2 - 1, 1 - (e.clientY / st.h) * 2);

  /* 游標底下可以點的東西 */
  const pick = () => {
    if (view.kind === 'ride') return null;
    const i = view.kind === 'room' ? rooms.indexOf(view.room) : Math.round(st.s) - STOP.studio;
    if (!rooms[i]) return null;
    ray.setFromCamera(ndc, camera);
    let best = null;
    let nearest = Infinity;
    for (const h of rooms[i].hots) {
      const [found] = ray.intersectObject(h.m);
      if (found && found.distance < nearest) {
        nearest = found.distance;
        best = h;
      }
    }
    return best;
  };
  const inverse = new THREE.Matrix4();
  const tap = (e) => {
    const h = pick();
    if (h) {
      const said = h.act();
      moveTip(e);
      if (said) showTip(tr(said), 1.6);
      return;
    }
    if (view.kind !== 'room') return;
    // 點地板：走過去
    ray.setFromCamera(ndc, camera);
    const local = ray.ray.clone().applyMatrix4(inverse.copy(view.room.g.matrixWorld).invert());
    const k = (view.room.floor - local.origin.y) / local.direction.y;
    if (k <= 0) return;
    const { min, max } = view.room.walk;
    view.to.set(local.origin.x + local.direction.x * k, 0, local.origin.z + local.direction.z * k);
    view.to.clamp(min, max);
  };

  on(window, 'pointermove', (e) => {
    aim(e);
    inside = e.pointerType === 'mouse';
    moveTip(e);
    if (!down) return;
    const dx = e.clientX - down.x;
    const dy = e.clientY - down.y;
    down.x = e.clientX;
    down.y = e.clientY;
    down.far += Math.abs(dx) + Math.abs(dy);
    if (view.kind) {
      view.yaw += dx * 0.0042;
      view.pitch = clamp(view.pitch + dy * 0.0036, -0.95, 0.75);
    } else {
      orbit.vy = -dx * 0.0042;
      orbit.vp = dy * 0.0022;
      orbit.yaw += orbit.vy;
      orbit.pitch += orbit.vp;
    }
  });
  on(canvas, 'pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY, far: 0 };
    aim(e);
  });
  on(window, 'pointerup', (e) => {
    const d = down;
    down = null;
    if (d && e.target === canvas && d.far < 8) tap(e);
  });
  on(window, 'pointercancel', () => (down = null));
  on(document.documentElement, 'pointerleave', () => {
    inside = false;
    showTip('');
  });

  /* ───────── 每一幀 ───────── */
  const P0 = V();
  const Q0 = new THREE.Quaternion();
  const P1 = V();
  const Q1 = new THREE.Quaternion();
  const turnQ = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const target = V();
  const tmp = V();
  const tangent = V();
  const lookM = new THREE.Matrix4();
  const UP = V(0, 1, 0);

  function updateOrbit(dt, up) {
    if (!down) {
      orbit.yaw += orbit.vy;
      orbit.pitch += orbit.vp;
      orbit.vy *= Math.exp(-5 * dt);
      orbit.vp *= Math.exp(-5 * dt);
      // 沒在拖就慢慢轉回來；一捲動就回正
      const back = Math.exp(-(Math.abs(st.v) > 0.04 ? 5 : 0.25) * dt);
      orbit.yaw *= back;
      orbit.pitch *= back;
    }
    const wide = lerp(2.6, 0.8, up);
    orbit.yaw = clamp(orbit.yaw, -wide, wide);
    orbit.pitch = clamp(orbit.pitch, lerp(-0.8, -0.2, up), lerp(0.9, 0.7, up));
  }

  /* 畫面動，列車就跟著跑；最後一段離開星球 */
  function updateTrain(s) {
    const fly = ease(clamp((s - 4.12) / 0.82));
    const rest = (st.narrow ? -0.1 : -0.21) + clamp(st.v * 0.035, -0.07, 0.07);
    if (fly < 0.0005) train.place(rest);
    else {
      train.cars.forEach((c, i) => {
        const u = clamp(fly - i * 0.013);
        contrail.curve.getPoint(u, c.position);
        contrail.curve.getTangent(u, tangent);
        const flat = Math.hypot(tangent.x, tangent.y);
        c.rotation.set(0, -Math.atan2(tangent.z, flat) * 0.4, Math.atan2(tangent.y, tangent.x));
      });
    }
    for (const c of train.cars) c.visible = s > 0.5 && s < 4.8;
    contrail.update({
      head: fly,
      time: reduced ? 0 : st.t,
      width: st.w,
      height: st.h,
      dpr: st.dpr,
      fade: clamp((s - 4.14) * 6),
      lampFade: clamp((s - 4.35) * 4),
    });
    return rest;
  }

  function firstPerson(dt, rest) {
    const kind = view.kind || view.last;
    if (kind === 'room') {
      const { g, walk, floor } = view.room;
      const has = (a, b) => (held.has(a) || held.has(b) ? 1 : 0);
      const f = has('w', 'arrowup') - has('s', 'arrowdown');
      const r = has('d', 'arrowright') - has('a', 'arrowleft');
      if (f || r) {
        const sin = Math.sin(view.yaw);
        const cos = Math.cos(view.yaw);
        const reach = 13.8 * dt;
        view.to.copy(view.pos);
        view.to.x += (-sin * f + cos * r) * reach;
        view.to.z += (-cos * f - sin * r) * reach;
        view.to.clamp(walk.min, walk.max);
      }
      tmp.copy(view.to).sub(view.pos);
      const left = tmp.length();
      if (left > 0.001) {
        view.pos.addScaledVector(tmp, Math.min(1, (Math.min(left * 4, 2.4) * dt) / left));
      }
      const bob = reduced ? 0 : Math.sin(st.t * 9) * 0.02 * clamp(left * 2);
      P1.copy(view.pos).setY(floor + 1.5 + bob);
      g.updateWorldMatrix(true, false);
      g.localToWorld(P1);
      g.getWorldQuaternion(Q1);
    } else {
      const a = rest + 0.105;
      const h = TRACK_R + 1.95;
      const shake = Math.sin(st.t * 11) * 0.006 * clamp(Math.abs(st.v));
      P1.set(Math.sin(a) * h, Math.cos(a) * h + shake, TRACK_Z - 0.1);
      Q1.setFromEuler(euler.set(0, 0, -a));
    }
    Q1.multiply(turnQ.setFromEuler(euler.set(view.pitch, view.yaw, 0)));
  }

  let last = performance.now();
  let raf = 0;
  let slow = 0;
  let seen = 0;
  let rideable = null;

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const real = (now - last) / 1000;
    const dt = Math.min(0.05, real);
    last = now;
    st.t += dt;

    const raw = clamp(window.scrollY / st.seg, 0, LAST);
    if (reduced) st.s = raw;
    else [st.s, st.v] = damp(st.s, raw, st.v, 0.13, dt);
    if (Math.abs(st.s - raw) < 0.0002) st.s = raw;
    const { s, w, h } = st;
    const A = (k) => along(path[k], s);
    runTweens(dt);

    const up = clamp(A('up')); // 0 看整顆星球，1 站在地表
    const far = 1 - up;
    const dist = Math.exp(A('ln'));
    updateOrbit(dt, up);
    const sway = reduced ? 0 : Math.sin(st.t * 0.13) * 0.14 * far * clamp(1.6 - Math.abs(s - 1));
    planet.g.rotation.z = A('turn') + sway;
    planet.clouds.rotation.z = Math.sin(st.t * 0.05) * 0.05;

    // 空拍鏡頭
    target.set(0, lerp(0, R + 2.35, up), lerp(0, -0.9, up));
    const yaw = A('yaw') + orbit.yaw + (inside && !down ? ndc.x * 0.035 * up : 0);
    const pitch = A('pitch') + orbit.pitch;
    P0.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(dist)
      .add(target);
    Q0.setFromRotationMatrix(lookM.lookAt(P0, target, UP));

    const rest = updateTrain(s);

    // 第一人稱鏡頭，跟空拍之間平滑過渡
    let want = view.kind ? 1 : 0;
    if (view.kind === 'ride') want = clamp(Math.min((s - 1.55) / 0.3, (4.32 - s) / 0.2));
    view.k = reduced ? want : lerp(view.k, want, 1 - Math.exp(-3.4 * dt));
    if (view.k < 0.0008 && !want) view.k = 0;
    if (view.k > 0) firstPerson(dt, rest);
    const k = view.k ? ease(clamp(view.k)) : 0;
    camera.position.lerpVectors(P0, P1, k);
    camera.quaternion.copy(Q0);
    if (k) camera.quaternion.slerp(Q1, k);
    camera.fov = lerp(FOV, st.narrow ? 74 : 62, k);
    camera.aspect = w / h;
    camera.near = lerp(Math.max(0.3, dist * 0.02), 0.06, k);
    camera.far = dist * 3 + 9000;
    // 用 view offset 把主體推到文字旁邊，而不是轉鏡頭，透視才不會歪
    camera.setViewOffset(w, h, (w / 2 - A('x')) * (1 - k), (h / 2 - A('y')) * (1 - k), w, h);
    camera.updateMatrixWorld();

    // 光
    const span = lerp(27, 13.5, up);
    const cam = key.shadow.camera;
    if (Math.abs(cam.right - span) > 0.2) {
      Object.assign(cam, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 90 });
      cam.updateProjectionMatrix();
    }
    hemi.intensity = 0.85 * (1 + far * 0.9);
    key.intensity = 1.7 * (1 + far * 0.7);
    key.target.position.set(0, lerp(0, R, up), 0);
    key.position.copy(key.target.position).add(tmp.set(-15, 24, 21));
    const close = rooms.map((_, i) => clamp(1 - Math.abs(planet.g.rotation.z - ROOM_AT[i]) * 1.7));
    const nearest = close.indexOf(Math.max(...close));
    rooms.forEach((r, i) => {
      r.g.visible = s < 1.7 || close[i] > 0 || s > 4.4;
      if (close[i] > 0) r.update(dt, st.t);
    });
    lamps.forEach((l, i) => {
      const r = rooms[nearest];
      r.g.localToWorld(l.position.copy(r.lamps[i]));
      l.intensity = r.power[i] * (i ? r.power1 : 1) * ease(close[nearest]) * up * 1.5;
    });

    // 天空、銀河、句點
    sky.g.position.copy(camera.position);
    sky.g.scale.setScalar(dist * 1.6 + 2500);
    sky.g.rotation.z = planet.g.rotation.z * 0.16;
    const gk = ease(clamp((s - 4.35) / 0.6));
    galaxy.g.visible = gk > 0;
    galaxy.mat.opacity = gk * 0.75;
    galaxy.core.material.opacity = gk * 0.6;
    galaxy.pts.rotation.y = -st.t * 0.012;
    planet.air.visible = k < 0.5;
    planet.air.quaternion.copy(camera.quaternion);
    updateGlow(camera, ease(clamp((dist - 260) / 620)), reduced ? 0 : st.t);

    // 衛星與它們的文字
    const mk = ease(clamp(1.75 - Math.abs(s - 1) * 2.6));
    for (const m of moons) {
      const a = m.angle + (reduced ? 0 : Math.sin(st.t * 0.12 + m.angle) * 0.05);
      const r = R * m.orbit;
      m.g.visible = m.orbitRing.visible = mk > 0.01;
      m.g.position.set(Math.cos(a) * r, Math.sin(a) * r, 3);
      m.g.rotation.y = st.t * 0.2;
      m.g.scale.setScalar(Math.max(0.001, mk));
      m.orbitRing.material.opacity = mk * 0.24;
      tmp.copy(m.g.position).project(camera);
      const x = clamp(((tmp.x + 1) / 2) * w, 40, w - (st.narrow ? 40 : 92));
      m.label.style.transform = `translate(${x}px,${((1 - tmp.y) / 2) * h}px)`;
    }
    moonList.style.opacity = clamp(mk * 2 - 1);

    const blur = up * (1 - k) * (st.dpr < 0.95 ? 0 : 1.7);
    for (const p of tilt) {
      p.enabled = blur > 0.05;
      p.uniforms.k.value = blur;
      p.uniforms.y.value = 1 - A('y') / h;
    }

    // 文字跟著世界往左走
    const page = pageAt(s, LAST);
    sections.forEach((el, i) => {
      const d = i - page;
      let o = clamp(1.25 - Math.abs(d) * 2.6) * (1 - clamp(view.k * 2.2));
      let x = d * w * 0.92;
      let y = 0;
      if (i === LAST) {
        // 最後一句跟著星球走，星球才會一直待在句點的位置；等它縮得夠小，字才出現
        o = s > LAST - 1 ? clamp((44 - (R * h) / 2 / HALF / dist) / 24) : 0;
        x = A('x') - path.x[LAST];
        y = A('y') - path.y[LAST];
      }
      el.style.visibility = o > 0.002 ? 'visible' : 'hidden';
      el.style.opacity = o.toFixed(3);
      el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    });
    const can = s > 1.5 && s < 4.4;
    if (can !== rideable) onRideable((rideable = can));

    if (inside && !down) {
      const found = pick();
      if (found !== hovered) {
        hovered = found;
        canvas.style.cursor = found ? 'pointer' : '';
        showTip(found ? tr(found.label) : '');
      }
    } else if (!inside && st.t > tipTill) showTip('');

    composer.render();

    // 跑不動就自動降解析度
    if (real < 0.2) {
      slow = lerp(slow, real, 0.05);
      seen += 1;
      if (seen > 90 && slow > 0.024 && st.dpr > 0.8) {
        seen = 0;
        setDpr(Math.max(0.8, st.dpr * 0.82));
      }
    }
  }

  /* ───────── 開始與結束 ───────── */
  st.dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 820 ? 1.75 : 1.6);
  layout();
  on(window, 'resize', () => {
    const keep = window.scrollY / st.seg;
    layout();
    window.scrollTo(0, keep * st.seg);
  });

  /* 語言或字型變了：文字寬度會變，句點位置要重量，場景裡的字也要重畫 */
  const refresh = async () => {
    const words = JSON.stringify(t('scene'));
    await Promise.allSettled([
      document.fonts.load('600 40px "Noto Serif TC"', `${words}熱湯拌麵雞絲乾滷蛋燙青菜豆腐`),
      document.fonts.load('500 40px "Noto Sans TC"', words),
      document.fonts.ready,
    ]);
    if (abort.signal.aborted) return;
    redrawAll();
    layout();
  };
  refresh();
  raf = requestAnimationFrame(frame);

  return {
    go,
    jump,
    enterRoom,
    ride,
    leave,
    refresh,
    order: () => rooms[1].order(),
    scan: () => rooms[2].scan(),
    get state() {
      return { s: st.s, view: view.kind, seg: st.seg };
    },
    dispose() {
      abort.abort();
      cancelAnimationFrame(raf);
      stopGlide();
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.shadow?.map?.dispose();
        for (const m of [o.material].flat()) {
          m?.map?.dispose();
          m?.dispose();
        }
      });
      for (const p of composer.passes) p.dispose?.();
      composer.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      resetKit();
    },
  };
}
