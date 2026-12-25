// 首頁的 3D 世界：句點 → 星球 → 三個房間 → 銀河。
//
// 這支只負責「誰在什麼時候出現在畫面哪裡」：每一站的鏡頭、文字跟著走、滑鼠點到什麼、飛往另一顆星球。
// 捲動在 journey、第一人稱在 visitor、燈光與後製在 stage、天空在 sky、星球在 globe（長相在 earth／mars）、
// 飛行的路線與快慢在 flight。
// 畫面由 journey.s（第幾站，0～5）和 flight.trip（飛到哪）算出來；React 只負責文字與按鈕。
import * as THREE from 'three';
import { V, finish, reduced, redrawAll, resetKit, runTweens, setTranslator, tr } from './kit.js';
import { along, clamp, ease, lerp, pageAt } from './motion.js';
import { R, TRACK_Z, ROOM_AT } from './ground.js';
import { makeContrail } from './contrail.js';
import { PITCH, makeFlight } from './flight.js';
import { raiseGlobe } from './globe.js';
import { makeJourney } from './journey.js';
import { makeSky } from './sky.js';
import { WHOLE, makeStage } from './stage.js';
import { makeVisitor } from './visitor.js';

export const STOP = { hero: 0, planet: 1, studio: 2, shop: 3, tower: 4, contact: 5 };
const LAST = STOP.contact;
const ROLL = 1.5; // 飛一趟，星球多轉多少
const FOV = 35;
const HALF = Math.tan((FOV * Math.PI) / 360);

/**
 * @param {object} o
 * @param {'earth'|'mars'} o.planet 從哪一顆星球開始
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
 * @param {(planet: string) => void} o.onArrive 飛到了，文字可以回來了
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
  onArrive,
}) {
  resetKit();
  setTranslator(t);
  const abort = new AbortController();
  const on = (target, type, fn, options) =>
    target.addEventListener(type, fn, { signal: abort.signal, ...options });

  const stage = makeStage(container);
  const { canvas, scene, camera } = stage;
  const sky = makeSky(scene);
  const contrail = makeContrail(scene, 'leaving');
  const flight = makeFlight(scene);
  const journey = makeJourney({ spacer, last: LAST, on });
  const visitor = makeVisitor({ canvas, on, onView });

  /* ───────── 星球 ─────────
     蓋好的都留著，飛回來就不用重蓋 */
  const sites = new Map(); // 名字 → { steps 還沒蓋完的步驟, globe }
  /* 往前蓋一步；蓋好了就回傳那顆星球 */
  const work = (name) => {
    if (!sites.has(name)) sites.set(name, { steps: raiseGlobe(name, stage), globe: null });
    const site = sites.get(name);
    site.globe ??= site.steps.next().value ?? null;
    return site.globe;
  };
  const ready = (name) => work(name) ?? (sites.get(name).globe = finish(sites.get(name).steps));
  let here = ready(planet); // 現在在哪一顆
  let there = null; // 正要飛去哪一顆

  /* ───────── 每一站的鏡頭 ───────── */
  let time = 0;
  let [w, h, narrow] = [1, 1, false];
  let spots = null; // 畫面上的尺寸，見 layout
  const paths = new Map(); // 星球 → { up, ln, pitch, yaw, x, y, turn }，每個都是六站的數值

  const dotOf = (el) => {
    const sec = el.closest('section');
    const keep = sec.style.transform;
    sec.style.transform = 'none';
    const r = el.getBoundingClientRect();
    sec.style.transform = keep;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    return { x: r.left + fs * 0.5, y: r.top + r.height / 2, r: fs * 0.095 };
  };

  function pathOf(globe) {
    if (paths.has(globe)) return paths.get(globe);
    const { first, final, focal, whole } = spots;
    const { framing } = globe;
    const ar = w / h;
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
      at(distFor(whole), PITCH, (narrow ? 0.5 : 0.68) * w, (narrow ? 0.34 : 0.54) * h, -1.25),
      roomAt(0, 0.16),
      roomAt(1, -0.1),
      roomAt(2, 0.06, 1.04),
      at(distFor(final.r), 0.12, final.x, final.y, 3.6),
    ];
    const path = Object.fromEntries(
      Object.keys(stops[0]).map((k) => [k, stops.map((stop) => stop[k])]),
    );
    paths.set(globe, path);
    return path;
  }

  /* 最後一幕的航線：先繞星球半圈，再拉成一道平順的弧線飛向右上角 */
  function layContrail() {
    const { final } = spots;
    const px = R / final.r; // 最後一幕每個像素是多少單位
    const end = { x: w * (narrow ? 0.9 : 0.93) - final.x, y: h * (narrow ? 0.13 : 0.2) - final.y };
    const arc = [0.045, 0.12, 0.24, 0.4, 0.58, 0.78, 1].map((k) =>
      V(end.x * k * px, -(end.y * k ** 1.9 + Math.sin(k * Math.PI) * h * 0.035) * px, 0),
    );
    const start = V(Math.sin(-0.21) * here.track, Math.cos(-0.21) * here.track + 1, TRACK_Z);
    contrail.build(
      [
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
      ],
      { from: here.palette },
    );
    sky.placeGalaxy(
      w * 0.765 - final.x,
      final.y - h * (narrow ? 0.17 : 0.39),
      narrow ? 330 : 640,
      px,
    );
  }

  function layout() {
    w = window.innerWidth;
    h = window.innerHeight;
    narrow = w < 820 || w / h < 0.85;
    journey.resize(h);
    stage.resize(w, h);
    const [first, final] = dots.map(dotOf);
    const whole = narrow ? w * 0.27 : Math.min(h * 0.33, w * 0.2);
    spots = {
      first, // 開頭與結尾的句點
      final,
      whole, // 看整顆星球時，半徑幾個像素
      focal: h / 2 / HALF,
      // 兩顆同框時：半徑幾個像素、另一顆在右邊和上面多遠
      pair: whole / (narrow ? 2.1 : 2.6),
      gap: narrow ? [w * 0.5, h * 0.34] : [Math.min(w * 0.46, h * 0.86), h * 0.36],
    };
    paths.clear();
    layContrail();
  }

  /* 換成這顆星球的天色 */
  const mood = (a, b = a, k = 0) => {
    stage.mood(a.palette, b.palette, k);
    sky.mood(a.palette, b.palette, k);
  };

  /* ───────── 飛往另一顆星球 ───────── */
  let bound = planet; // 最後要去哪一顆；飛到一半又改主意，就到了再飛
  let told = true; // 有沒有說過「到了」
  let trace = 1; // 最後一幕那道尾煙多濃：出發時淡掉，到了再出現

  const arrive = () => {
    if (told) return;
    told = true;
    onArrive(there?.name ?? here.name);
  };
  const land = () => {
    if (abort.signal.aborted) return;
    here.g.visible = false;
    here = there;
    there = null;
    here.g.position.set(0, 0, 0);
    mood(here);
    layContrail();
    arrive();
    if (bound !== here.name) fly(bound);
  };
  /* 出發時的鏡頭要拉多遠、另一顆擺在哪，由現在這一站決定 */
  function fly(name) {
    bound = name;
    if (there || name === here.name) return;
    visitor.leave();
    there = ready(name);
    told = false;
    if (reduced) {
      flight.apart.set(0, 0, 0);
      setTimeout(land, 220); // 畫面先淡出再換
      return;
    }
    const dist = Math.exp(along(pathOf(here).ln, journey.s));
    const { focal, pair, gap } = spots;
    const now = (R * focal) / dist; // 星球現在半徑幾個像素
    const far = Math.max(1.8, now / pair); // 遠看只剩一個點時不用拉太遠
    const unit = (dist * far) / focal; // 同框時，一個像素是多少單位
    flight.start({
      from: here.palette,
      to: there.palette,
      gap: gap.map((px) => px * unit),
      far,
      done() {
        sky.keep(starsFor(1));
        land();
      },
    });
  }
  /* 飛到 pan（0～1）時，星空流動了多遠。從哪一站出發都一樣，近看時才不會刷過去 */
  const starsFor = (pan) => spots.gap.map((px) => ((px * R) / spots.pair) * pan);

  /* 趁使用者停下來看的時候，先蓋好下一顆；一幀只蓋一步 */
  let ahead = null;
  let still = 0; // 停了幾秒
  function buildAhead(dt) {
    if (!ahead || there) return;
    still = Math.abs(journey.v) > 0.01 || down || visitor.kind ? 0 : still + dt;
    if (still < 0.8) return;
    const globe = work(ahead);
    if (!globe) return;
    ahead = null;
    stage.warm(globe.g);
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
    visitor.enter(here.rooms[i]);
  };
  const board = () => {
    if (journey.s < 1.75 || journey.s > 4.3) go(STOP.studio);
    visitor.board(here.ride, narrow);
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
  const twin = { label: '', act: onTwin };
  const pick = () => {
    if (there || visitor.kind === 'ride') return null;
    if (!visitor.kind && sky.twinFrom(pointer, camera, w, h) < 24) {
      twin.label = `twin.${here.name}`;
      return twin;
    }
    const room = visitor.room || here.rooms[Math.round(journey.s) - STOP.studio];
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

  /* 空拍鏡頭看著星球，第一人稱時往眼睛的位置拉；飛行途中退到兩顆都看得到的地方 */
  function updateCamera(A, up, dist) {
    const { pan, mid } = flight.trip;
    const k = visitor.blend;
    const yaw = A('yaw') + orbit.yaw + (inside && !down ? pointer.x * 0.035 * up : 0);
    const turned = yaw * (1 - mid);
    const pitch = lerp(A('pitch') + orbit.pitch, PITCH, mid);
    target.set(0, lerp(0, R + here.framing.lift, up), lerp(0, -0.9, up));
    target.addScaledVector(flight.apart, pan);
    camera.position
      .set(Math.sin(turned) * Math.cos(pitch), Math.sin(pitch), Math.cos(turned) * Math.cos(pitch))
      .multiplyScalar(dist)
      .add(target);
    camera.quaternion.setFromRotationMatrix(lookM.lookAt(camera.position, target, UP));
    visitor.pull(camera);
    camera.fov = lerp(FOV, narrow ? 74 : 62, k);
    camera.aspect = w / h;
    camera.near = lerp(Math.max(0.3, dist * 0.02), 0.06, k);
    camera.far = dist * 3 + 9000;
    // 用 view offset 把主體推到文字旁邊，而不是轉鏡頭，透視才不會歪
    const x = (w / 2 - lerp(A('x'), w / 2, mid)) * (1 - k);
    const y = (h / 2 - lerp(A('y'), h / 2, mid)) * (1 - k);
    camera.setViewOffset(w, h, x, y, w, h);
    camera.updateMatrixWorld();
    return [(2 * x) / w, (-2 * y) / h]; // 畫面中心被推到哪裡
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
        x = A('x') - spots.final.x;
        y = A('y') - spots.final.y;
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

  const focus = V();
  const ORIGIN = V();

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const seconds = (now - last) / 1000;
    const dt = Math.min(0.05, seconds);
    last = now;
    time += dt;
    journey.update(dt, Boolean(there)); // 飛行途中先不管捲動，到了再跟上
    runTweens(dt);
    // 就算某一格慢了，也只往前飛一小步：會晚一點到，但不會跳
    flight.update(Math.min(1 / 30, dt), { time, view: [w, h], dpr: stage.dpr });

    const { s, v } = journey;
    const { k, pan, zoom, mid } = flight.trip;
    const A = (key) => {
      const from = along(pathOf(here)[key], s);
      return there ? lerp(from, along(pathOf(there)[key], s), k) : from;
    };
    const up = clamp(A('up')) * (1 - mid); // 0 看整顆星球，1 站在地表
    const far = 1 - up;
    const rest = Math.exp(A('ln')); // 停在這一站時離星球多遠
    const dist = rest * zoom;
    updateOrbit(dt, up);
    focus.copy(flight.apart).multiplyScalar(pan);

    // 星球：平常慢慢轉，飛行時順著同一個方向多轉一段
    const sway = reduced ? 0 : Math.sin(time * 0.32) * 0.17 * far * clamp(1.6 - Math.abs(s - 1));
    const spin = A('turn') + sway;
    // 交通工具：畫面動就跟著開，最後一段離開星球
    const leaving = ease(clamp((s - 4.12) / 0.82));
    const state = {
      dt,
      time,
      far,
      fly: leaving,
      curve: contrail.curve,
      whole: Boolean(there) || s < 1.7 || s > 4.4,
      rest: (narrow ? -0.1 : -0.21) + clamp(v * 0.035, -0.07, 0.07),
      show: s > 0.5 && s < 4.8,
      stop: s - STOP.studio,
    };
    here.g.visible = !there || k < 0.98;
    let near = here.move({ ...state, spin: spin + k * ROLL });
    if (there) {
      there.g.visible = !reduced && k > 0.02;
      there.g.position.copy(flight.apart);
      const other = there.move({ ...state, spin: spin + (k - 1) * ROLL });
      if (k > 0.5) near = other;
      mood(here, there, k);
      if (k > 0.93) arrive(); // 快到了，文字先回來，不用等鏡頭完全停好
    }
    trace = clamp(trace + (there ? -dt / 0.4 : dt / 0.9));
    contrail.update({
      clock: leaving,
      time: reduced ? 0 : time,
      view: [w, h],
      dpr: stage.dpr,
      fade: clamp((s - 4.14) * 6) * trace,
      light: clamp((s - 4.35) * 4) * trace,
    });

    visitor.update(dt, { time, speed: v, seatOpen: Math.min((s - 1.55) / 0.3, (4.32 - s) / 0.2) });
    const middle = updateCamera(A, up, dist);
    stage.light({
      up,
      ...near,
      at: focus,
      reach: WHOLE + mid * flight.apart.length() * 0.5,
    });

    // 衛星：離開時縮回去，抵達前長出來
    const orbits = 1.75 - Math.abs(s - 1) * 2.6;
    const halo = (rest - 260) / 620; // 只看站在哪一站：飛到一半拉遠時不要冒出光暈
    const labels = { list: moonList, w, h, narrow };
    const face = (globe, share) =>
      globe.face(camera, {
        time,
        air: visitor.blend < 0.5,
        halo: halo * clamp(share * 6),
        moons: Math.min(orbits, share * 7 - 5),
        labels: share > 0.5 ? labels : null,
      });
    face(here, 1 - k);
    if (there) face(there, k);

    sky.update({
      camera,
      dist,
      spin,
      finale: ((s - 4.35) / 0.6) * (1 - mid),
      home: there && k > 0.5 ? flight.apart : ORIGIN,
      narrow,
      time,
      dt,
      half: HALF,
      view: [w, h],
      middle,
      pan: starsFor(pan),
      back: mid * R * spots.focal * (1 / spots.pair - 1 / spots.whole),
      dpr: stage.dpr,
    });
    updateSections(A, s, dist);
    updateHover();
    const can = s > 1.5 && s < 4.4;
    if (can !== rideable) onRideable((rideable = can));

    stage.render({
      blur: up * (1 - visitor.blend),
      focus: lerp(A('y') / h, 0.5, mid),
      seconds,
    });
    buildAhead(dt);
  }

  /* ───────── 開始與結束 ───────── */
  layout();
  mood(here);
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
    /* 飛往另一顆星球，留在同一站；到了會呼叫 onArrive */
    fly,
    /* 等一下可能會去的星球，有空先蓋好 */
    prepare(name) {
      ahead = name;
    },
    dispose() {
      abort.abort();
      cancelAnimationFrame(raf);
      journey.dispose();
      stage.dispose();
      resetKit();
    },
  };
}
