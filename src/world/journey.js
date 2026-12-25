// 旅程：把瀏覽器原生的捲動換算成「走到第幾站」。
// 對外就是 s（位置）、v（速度）和兩種移動方式；捲多長算一站、怎麼滑過去，都是這裡的事。
import { reduced } from './kit.js';
import { clamp, damp } from './motion.js';

export function makeJourney({ spacer, last, on }) {
  let seg = 1000; // 一站要捲幾個像素
  let glide = 0;
  const stopGlide = () => cancelAnimationFrame(glide);
  // 使用者一動手就把捲動交還給他
  on(window, 'wheel', stopGlide, { passive: true });
  on(window, 'touchstart', stopGlide, { passive: true });

  const journey = {
    s: 0,
    v: 0,
    /* 視窗大小改變：重算長度，留在原本那一站 */
    resize(height) {
      const keep = window.scrollY / seg;
      seg = clamp(height * 1.25, 820, 1250);
      spacer.style.height = `${height + seg * last}px`;
      window.scrollTo(0, keep * seg);
    },
    /* 臨界阻尼：跟手、停手就停。held：先停在原地，放開後再跟上 */
    update(dt, held) {
      if (held) return void (journey.v = 0);
      const raw = clamp(window.scrollY / seg, 0, last);
      if (reduced) journey.s = raw;
      else [journey.s, journey.v] = damp(journey.s, raw, journey.v, 0.13, dt);
      if (Math.abs(journey.s - raw) < 0.0002) journey.s = raw;
    },
    jump(stop) {
      stopGlide();
      window.scrollTo(0, stop * seg);
      journey.s = stop;
      journey.v = 0;
    },
    go(stop) {
      if (reduced) return journey.jump(stop);
      stopGlide();
      const from = window.scrollY;
      const to = clamp(stop, 0, last) * seg;
      const dur = Math.min(2600, 700 + Math.abs(to - from) * 0.55);
      const t0 = performance.now();
      const step = (now) => {
        const k = clamp((now - t0) / dur);
        const e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
        window.scrollTo(0, from + (to - from) * e);
        if (k < 1) glide = requestAnimationFrame(step);
      };
      glide = requestAnimationFrame(step);
    },
    /* 往前或往後一站 */
    step: (by) => journey.go(Math.round(window.scrollY / seg) + by),
    dispose: stopGlide,
  };
  return journey;
}
