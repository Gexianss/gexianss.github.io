// 飛往另一顆星球：一點亮光拖著尾煙從這顆飛到那顆，鏡頭跟過去。全程同一個世界、同一顆鏡頭，沒有換景。
// 對外：start() 出發、每一幀 update()，再照 trip 擺鏡頭。飛多久、走哪條路、煙什麼時候散，都是這裡的事。
import { V, clamp, ease } from './kit.js';
import { bezier, zoomPan } from './motion.js';
import { R, TRACK_Z } from './ground.js';
import { makeContrail } from './contrail.js';

export const PITCH = 0.42; // 飛行途中的俯角，跟「星球」那一站一樣
const CAMERA = 2.1; // 鏡頭從這顆移到那顆幾秒
const LAMP = 1.25; // 燈比鏡頭早到：先看到它飛出去，鏡頭才跟上
const GONE = [1.35, 2.6]; // 到了之後，剩下的煙在這段時間內散掉，不擋文字
const glide = bezier(0.45, 0.05, 0.3, 1); // 起步輕、收尾長
const dash = bezier(0.3, 0, 0.35, 1);

/* 燈在第幾秒經過航線上的 u：把緩動反過來查 */
function passedAt() {
  let t = 0;
  return (u) => {
    while (t < 1 && dash(t) < u) t += 0.001;
    return t * LAMP;
  };
}

const HOME = { k: 0, pan: 0, zoom: 1, mid: 0 };

export function makeFlight(scene) {
  const trail = makeContrail(scene, 'crossing');
  const apart = V(); // 另一顆星球離這顆多遠
  /* k：進度；pan：鏡頭平移了多少；zoom：拉遠幾倍；mid：0 停在星球旁，1 兩顆都看得到 */
  const trip = { ...HOME };
  let clock = -1; // 出發後幾秒；-1 是還沒出發
  let peak = 1;
  let route = null;
  let landed = null;
  return {
    trip,
    apart,
    /* from、to：兩顆的配色；gap：兩顆在畫面上差多少 [右, 上]（世界單位）；
       far：最遠時鏡頭拉到幾倍；done：鏡頭停好時呼叫 */
    start({ from, to, gap: [x, y], far, done }) {
      peak = far;
      route = zoomPan(far);
      apart.set(x, y * Math.cos(PITCH), -y * Math.sin(PITCH));
      const along = (k, lift) =>
        apart
          .clone()
          .multiplyScalar(k)
          .add(V(0, R + lift, TRACK_Z));
      // 從車子所在的地方順著地面滑出去，拉一道弧，再順著另一顆的地面落下
      const start = V(-4.4, R + 1, TRACK_Z);
      trail.build(
        [
          start,
          start
            .clone()
            .lerp(along(0.2, 0.5), 0.4)
            .add(V(1.2, -1, 0)),
          along(0.2, 0.5),
          along(0.42, -1),
          along(0.66, 0),
          along(0.86, 2.4),
          along(1, 1).add(V(-4.4, 0, 0)),
        ],
        { from, to, born: passedAt() },
      );
      trail.root.position.set(0, 0, 0);
      clock = 0;
      landed = done;
    },
    update(dt, { time, view, dpr }) {
      if (clock < 0) return;
      clock += dt;
      if (landed) {
        const t = clamp(clock / CAMERA);
        trip.k = glide(t);
        [trip.pan, trip.zoom] = route(trip.k);
        trip.mid = Math.sin(trip.k * Math.PI) ** 2;
        if (t === 1) {
          // 到了：新的星球變成原點，留下來的煙跟著搬，畫面上看不出來
          trail.root.position.copy(apart).negate();
          Object.assign(trip, HOME);
          const done = landed;
          landed = null;
          done();
        }
      }
      const lamp = clock / LAMP;
      trail.update({
        clock,
        head: dash(lamp),
        light: clamp(lamp * 8) * clamp((1.06 - lamp) * 7),
        fade: ease(clamp((GONE[1] - clock) / (GONE[1] - GONE[0]))),
        time,
        view,
        dpr,
        // 靠近時煙也跟著變大；從地表出發時拉得很遠，要有上限
        grow: Math.min(1.5, (peak / trip.zoom) ** 0.4) * clamp(view[0] / 1300, 0.62, 1.1),
      });
      if (clock > GONE[1]) clock = -1;
    },
  };
}
