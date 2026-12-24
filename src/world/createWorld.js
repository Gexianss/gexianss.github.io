// 首頁的 3D 世界：句點 → 星球 → 三個房間 → 銀河。
//
// 這支只負責「誰在什麼時候出現在畫面哪裡」：每一站的鏡頭、文字跟著走、滑鼠點到什麼。
// 捲動在 journey、第一人稱在 visitor、燈光與後製在 stage、天空在 sky、星球長什麼樣在 earth／mars。
// 畫面全部由 journey.s（第幾站，0～5）算出來，不會自己跑；React 只負責文字與按鈕。
import * as THREE from 'three';
import { V, reduced, redrawAll, resetKit, runTweens, setTranslator, tr } from './kit.js';
import { along, clamp, ease, lerp, pageAt } from './motion.js';
import { R, ROOM_AT, TRACK_Z } from './ground.js';
import { planets } from './planets.js';
import { makeContrail } from './contrail.js';
import { makeJourney } from './journey.js';
import { makeOrbits } from './moons.js';
import { makeSky } from './sky.js';
import { makeStage } from './stage.js';
import { makeVisitor } from './visitor.js';

export const STOP = { hero: 0, planet: 1, studio: 2, shop: 3, tower: 4, contact: 5 };
const LAST = STOP.contact;
const FOV = 35;
const HALF = Math.tan((FOV * Math.PI) / 360);

/**
 * @param {object} o
 * @param {'earth'|'mars'} o.planet 哪一顆星球
 * @param {HTMLElement} o.stage     放 canvas 的容器
 * @param {HTMLElement} o.spacer    撐出捲動長度的元素
 * @param {HTMLElement[]} o.sections 六站的文字區塊，順序同 STOP
 * @param {HTMLElement[]} o.dots    開頭與結尾的「。」，星球縮小後要對準它們
 * @param {HTMLElement} o.moonList  三顆衛星的文字
 * @param {HTMLElement} o.tip       跟著游標的提示
 * @param {(key: string) => any} o.t i18n
 * @param {(kind: 'room'|'ride'|null) => void} o.onView 進出第一人稱
 * @param {(can: boolean) => void} o.onRideable 交通工具在不在可以坐的路段
 * @param {() => void} o.onTwin     點了天上那顆「另一顆星球」
 */
export function createWorld({
  planet,
  stage: container,
  spacer,
  sections,
  dots,
  moonList,
  tip,
  t,
  onView,
  onRideable,
  onTwin,
}) {
  const { palette, framing, build } = planets[planet];
  resetKit(palette);
  setTranslator(t);
  const abort = new AbortController();
  const on = (target, type, fn, options) =>
    target.addEventListener(type, fn, { signal: abort.signal, ...options });

  const stage = makeStage(container);
  const { canvas, scene, camera } = stage;
  const { ground, rooms, ride, track, moons } = build(scene, stage.renderer);
  const sky = makeSky(scene);
  const contrail = makeContrail(scene);
  const orbits = makeOrbits(scene, moons, moonList);
  const journey = makeJourney({ spacer, last: LAST, on });
  const visitor = makeVisitor({ canvas, on, onView });

  /* ───────── 每一站的鏡頭 ───────── */
  let time = 0;
  let [w, h, narrow] = [1, 1, false];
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

  function layout() {
    w = window.innerWidth;
    h = window.innerHeight;
    const ar = w / h;
    const focal = h / 2 / HALF;
    narrow = w < 820 || ar < 0.85;
    journey.resize(h);
    stage.resize(w, h);

    const [first, final] = dots.map(dotOf);
    const distFor = (px) => (R * focal) / px; // 星球半徑要佔幾個像素 → 鏡頭多遠
    const near = narrow ? framing.narrow / (2 * HALF * ar) : framing.wide * Math.max(1, 1.62 / ar);
    // 距離取對數，遠近縮放才會等速
    const at = (dist, pitch, x, y, turn, yaw = 0, up = 0) => ({
      up,
      ln: Math.log(dist),
      pitch,
      yaw,
      x,
      y,
      turn,
    });
    const roomAt = (i, yaw, k = 1) =>
      at(
        near * k,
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
    const start = V(Math.sin(-0.21) * track, Math.cos(-0.21) * track + 1, TRACK_Z);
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
    sky.placeGalaxy(
      w * 0.765 - final.x,
      final.y - h * (narrow ? 0.17 : 0.39),
      narrow ? 330 : 640,
      px,
    );
  }

  /* ───────── 導覽 ───────── */
  const go = (stop) => {
    visitor.leave();
    journey.go(stop);
  };
  const jump = (stop) => {
    visitor.leave();
    journey.jump(stop);
  };
  const enterRoom = (i) => {
    if (Math.abs(journey.s - i - STOP.studio) > 0.25) go(i + STOP.studio);
    visitor.enter(rooms[i]);
  };
  const board = () => {
    if (journey.s < 1.75 || journey.s > 4.3) go(STOP.studio);
    visitor.board(ride, narrow);
  };
  on(window, 'keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape') return visitor.leave();
    if (visitor.press(e)) return e.preventDefault();
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    visitor.leave();
    journey.step(by);
  });
  // 用 Tab 移到畫面外的按鈕時，把那一站帶進來
  sections.forEach((sec, i) =>
    on(sec, 'focusin', (e) => {
      if (e.target.matches(':focus-visible') && Math.abs(journey.s - i) > 0.4) go(i);
    }),
  );

  /* ───────── 滑鼠與觸控 ───────── */
  const orbit = { yaw: 0, pitch: 0, vy: 0, vp: 0 };
  const pointer = new THREE.Vector2(9, 9);
  const ray = new THREE.Raycaster();
  let down = null;
  let inside = false;
  let hovered = null;
  let tipTill = 0;

  const showTip = (text, hold = 0) => {
    if (!text) {
      if (time > tipTill) delete tip.dataset.on;
      return;
    }
    tip.textContent = text;
    tip.dataset.on = '';
    if (hold) tipTill = time + hold;
  };
  const moveTip = (e) => {
    const x = clamp(e.clientX + 16, 8, w - tip.offsetWidth - 8);
    const y = clamp(e.clientY - 42, 8, h - 50);
    tip.style.transform = `translate(${x}px,${y}px)`;
  };
  const aim = (e) => pointer.set((e.clientX / w) * 2 - 1, 1 - (e.clientY / h) * 2);

  /* 游標底下可以點的東西 */
  const twin = { label: `twin.${planet}`, act: onTwin };
  const pick = () => {
    if (visitor.kind === 'ride') return null;
    if (!visitor.kind && sky.twinFrom(pointer, camera, w, h) < 24) return twin;
    const room = visitor.room || rooms[Math.round(journey.s) - STOP.studio];
    if (!room) return null;
    ray.setFromCamera(pointer, camera);
    let best = null;
    let nearest = Infinity;
    for (const hot of room.hots) {
      const [found] = ray.intersectObject(hot.m);
      if (found && found.distance < nearest) {
        nearest = found.distance;
        best = hot;
      }
    }
    return best;
  };
  const tap = (e) => {
    const hot = pick();
    if (hot) {
      const said = hot.act();
      moveTip(e);
      if (said) showTip(tr(said), 1.6);
    } else if (visitor.room) {
      ray.setFromCamera(pointer, camera);
      visitor.walkTo(ray.ray);
    }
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
    if (visitor.kind) return visitor.look(dx, dy);
    orbit.vy = -dx * 0.0042;
    orbit.vp = dy * 0.0022;
    orbit.yaw += orbit.vy;
    orbit.pitch += orbit.vp;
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

  /* 拖曳轉動視角；沒在拖就慢慢轉回來，一捲動就回正 */
  function updateOrbit(dt, up) {
    if (!down) {
      orbit.yaw += orbit.vy;
      orbit.pitch += orbit.vp;
      orbit.vy *= Math.exp(-5 * dt);
      orbit.vp *= Math.exp(-5 * dt);
      const back = Math.exp(-(Math.abs(journey.v) > 0.04 ? 5 : 0.25) * dt);
      orbit.yaw *= back;
      orbit.pitch *= back;
    }
    const wide = lerp(2.6, 0.8, up);
    orbit.yaw = clamp(orbit.yaw, -wide, wide);
    orbit.pitch = clamp(orbit.pitch, lerp(-0.8, -0.2, up), lerp(0.9, 0.7, up));
  }

  /* ───────── 每一幀 ───────── */
  const target = V();
  const lookM = new THREE.Matrix4();
  const UP = V(0, 1, 0);

  /* 空拍鏡頭看著星球，第一人稱時往眼睛的位置拉 */
  function updateCamera(A, up, dist) {
    const k = visitor.blend;
    const yaw = A('yaw') + orbit.yaw + (inside && !down ? pointer.x * 0.035 * up : 0);
    const pitch = A('pitch') + orbit.pitch;
    target.set(0, lerp(0, R + framing.lift, up), lerp(0, -0.9, up));
    camera.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(dist)
      .add(target);
    camera.quaternion.setFromRotationMatrix(lookM.lookAt(camera.position, target, UP));
    visitor.pull(camera);
    camera.fov = lerp(FOV, narrow ? 74 : 62, k);
    camera.aspect = w / h;
    camera.near = lerp(Math.max(0.3, dist * 0.02), 0.06, k);
    camera.far = dist * 3 + 9000;
    // 用 view offset 把主體推到文字旁邊，而不是轉鏡頭，透視才不會歪
    camera.setViewOffset(w, h, (w / 2 - A('x')) * (1 - k), (h / 2 - A('y')) * (1 - k), w, h);
    camera.updateMatrixWorld();
  }

  /* 文字跟著世界往左走 */
  function updateSections(A, s, dist) {
    const page = pageAt(s, LAST);
    sections.forEach((el, i) => {
      const d = i - page;
      let o = clamp(1.25 - Math.abs(d) * 2.6) * (1 - clamp(visitor.blend * 2.2));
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
  }

  function updateHover() {
    if (inside && !down) {
      const found = pick();
      if (found === hovered) return;
      hovered = found;
      canvas.style.cursor = found ? 'pointer' : '';
      showTip(found ? tr(found.label) : '');
    } else if (!inside) showTip('');
  }

  let last = performance.now();
  let raf = 0;
  let rideable = null;

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const seconds = (now - last) / 1000;
    const dt = Math.min(0.05, seconds);
    last = now;
    time += dt;
    journey.update(dt);
    runTweens(dt);

    const { s, v } = journey;
    const A = (k) => along(path[k], s);
    const up = clamp(A('up')); // 0 看整顆星球，1 站在地表
    const far = 1 - up;
    const dist = Math.exp(A('ln'));
    updateOrbit(dt, up);

    // 星球
    const sway = reduced ? 0 : Math.sin(time * 0.13) * 0.14 * far * clamp(1.6 - Math.abs(s - 1));
    const spin = A('turn') + sway;
    ground.g.rotation.z = spin;
    ground.tick(reduced ? 0 : time, far);

    // 交通工具：畫面動就跟著開，最後一段離開星球
    const fly = ease(clamp((s - 4.12) / 0.82));
    ride.update({
      dt,
      fly,
      spin,
      curve: contrail.curve,
      rest: (narrow ? -0.1 : -0.21) + clamp(v * 0.035, -0.07, 0.07),
      show: s > 0.5 && s < 4.8,
      stop: s - STOP.studio,
    });
    contrail.update({
      head: fly,
      time: reduced ? 0 : time,
      width: w,
      height: h,
      dpr: stage.dpr,
      fade: clamp((s - 4.14) * 6),
      lampFade: clamp((s - 4.35) * 4),
    });

    visitor.update(dt, { time, speed: v, seatOpen: Math.min((s - 1.55) / 0.3, (4.32 - s) / 0.2) });
    updateCamera(A, up, dist);

    // 房間：只有附近的那一間會動
    const close = rooms.map((_, i) => clamp(1 - Math.abs(spin - ROOM_AT[i]) * 1.7));
    rooms.forEach((r, i) => {
      r.g.visible = s < 1.7 || close[i] > 0 || s > 4.4;
      if (close[i] > 0) r.update(dt, time);
    });
    const best = Math.max(...close);
    stage.light(up, rooms[close.indexOf(best)], best);

    ground.air.visible = visitor.blend < 0.5;
    ground.air.quaternion.copy(camera.quaternion);
    sky.update({ camera, dist, spin, finale: (s - 4.35) / 0.6, time, narrow });
    orbits({ show: 1.75 - Math.abs(s - 1) * 2.6, time, camera, w, h, narrow });
    updateSections(A, s, dist);
    updateHover();
    const can = s > 1.5 && s < 4.4;
    if (can !== rideable) onRideable((rideable = can));

    stage.render({ blur: up * (1 - visitor.blend), focus: A('y') / h, seconds });
  }

  /* ───────── 開始與結束 ───────── */
  layout();
  on(window, 'resize', layout);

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
    ride: board,
    leave: visitor.leave,
    refresh,
    /* 目前在第幾站，換星球時用來回到同一個地方 */
    get stop() {
      return journey.s;
    },
    dispose() {
      abort.abort();
      cancelAnimationFrame(raf);
      journey.dispose();
      stage.dispose();
      resetKit(palette);
    },
  };
}
