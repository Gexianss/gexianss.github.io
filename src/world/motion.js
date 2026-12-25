// 捲動與鏡頭用的純函式。沒有 three、沒有 DOM，方便單獨測試。
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => t * t * (3 - 2 * t);

const END_SLOPE = 0.35;
const STOP_SLOPE = 0.4;

/* 平滑曲線穿過每一站的數值。
   站上會慢下來，但斜率不歸零：一捲就有反應，不會有「捲了沒動」的死區。 */
export function along(values, s) {
  const last = values.length - 1;
  const i = clamp(Math.floor(s), 0, last - 1);
  const u = s - i;
  const step = (j) => values[j + 1] - values[j];
  const slope = (j) => {
    if (j === 0) return step(0) * END_SLOPE;
    if (j === last) return step(last - 1) * END_SLOPE;
    const a = step(j - 1);
    const b = step(j);
    return a * b <= 0 ? 0 : ((2 * a * b) / (a + b)) * STOP_SLOPE;
  };
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * values[i] +
    (u3 - 2 * u2 + u) * slope(i) +
    (3 * u2 - 2 * u3) * values[i + 1] +
    (u3 - u2) * slope(i + 1)
  );
}

/* 文字區塊的位置：每一站附近停久一點，好讀 */
export function pageAt(s, last) {
  const i = clamp(Math.floor(s), 0, last - 1);
  const u = s - i;
  return i + lerp(u, ease(u), 0.62);
}

/* 臨界阻尼：跟手、不回彈、停手就停。回傳 [新位置, 新速度] */
export function damp(current, target, velocity, time, dt) {
  const omega = 2 / time;
  const x = omega * dt;
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x ** 3);
  const change = current - target;
  const temp = (velocity + omega * change) * dt;
  return [target + (change + temp) * decay, (velocity - omega * temp) * decay];
}

/* 三次貝茲緩動，跟 CSS 的 cubic-bezier 一樣 */
export function bezier(x1, y1, x2, y2) {
  const at = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x) => {
    if (x <= 0 || x >= 1) return clamp(x);
    let [lo, hi] = [0, 1];
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (at(x1, x2, mid) < x) lo = mid;
      else hi = mid;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}

/* 平滑縮放平移（van Wijk & Nuij，地圖 flyTo 的算法）：拉遠、平移、再靠近同時進行，
   眼睛感覺到的速度全程一樣。peak 是最遠時拉到幾倍。
   回傳的函式：進度 0～1 → [平移了多少 0～1, 鏡頭距離是原本的幾倍] */
export function zoomPan(peak) {
  const r = Math.acosh(peak);
  return (k) => {
    const x = lerp(-r, r, k);
    return [0.5 + Math.tanh(x) / Math.tanh(r) / 2, peak / Math.cosh(x)];
  };
}
