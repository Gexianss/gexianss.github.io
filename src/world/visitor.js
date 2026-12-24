// 訪客：第一人稱走進房間、坐上車。
// 對外是「進去、上車、離開」，還有每一幀把鏡頭從空拍平滑帶到眼睛的位置；走路、轉頭、按鍵都在這裡。
import * as THREE from 'three';
import { V, reduced } from './kit.js';
import { clamp, ease, lerp } from './motion.js';

export function makeVisitor({ canvas, on, onView }) {
  let kind = null; // 'room' | 'ride' | null
  let last = null; // 離開的途中還要知道剛才在哪裡
  let k = 0; // 0 空拍，1 完全第一人稱
  let room = null;
  let ride = null;
  let from = 0; // 進房間時捲到哪裡
  let yaw = 0;
  let pitch = 0;
  const pos = V();
  const to = V();
  const held = new Set();

  const set = (next) => {
    if (kind) last = kind;
    kind = next;
    canvas.style.touchAction = kind === 'room' ? 'none' : 'pan-y';
    onView(kind);
  };
  const leave = () => kind && set(null);

  // 在房間裡一捲動就是想離開
  on(window, 'scroll', () => kind === 'room' && Math.abs(window.scrollY - from) > 24 && leave(), {
    passive: true,
  });
  on(window, 'keyup', (e) => held.delete(e.key.toLowerCase()));
  on(window, 'blur', () => held.clear());

  const eye = V();
  const facing = new THREE.Quaternion();
  const turn = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const gap = V();
  const inverse = new THREE.Matrix4();

  function walk(dt, time) {
    const { g, walk: area, floor } = room;
    const has = (a, b) => (held.has(a) || held.has(b) ? 1 : 0);
    const f = has('w', 'arrowup') - has('s', 'arrowdown');
    const r = has('d', 'arrowright') - has('a', 'arrowleft');
    if (f || r) {
      const sin = Math.sin(yaw);
      const cos = Math.cos(yaw);
      const reach = 13.8 * dt;
      to.copy(pos);
      to.x += (-sin * f + cos * r) * reach;
      to.z += (-cos * f - sin * r) * reach;
      to.clamp(area.min, area.max);
    }
    gap.copy(to).sub(pos);
    const left = gap.length();
    if (left > 0.001) pos.addScaledVector(gap, Math.min(1, (Math.min(left * 4, 2.4) * dt) / left));
    const bob = reduced ? 0 : Math.sin(time * 9) * 0.02 * clamp(left * 2);
    eye.copy(pos).setY(floor + 1.5 + bob);
    g.updateWorldMatrix(true, false);
    g.localToWorld(eye);
    g.getWorldQuaternion(facing);
  }

  return {
    get kind() {
      return kind;
    },
    get room() {
      return kind === 'room' ? room : null;
    },
    /* 混合比例，0 空拍、1 第一人稱 */
    get blend() {
      return k ? ease(clamp(k)) : 0;
    },
    enter(next) {
      room = next;
      pos.copy(room.walk.at);
      to.copy(room.walk.at);
      [yaw, pitch] = room.walk.look;
      from = window.scrollY;
      set('room');
    },
    board(next, narrow) {
      ride = next;
      [yaw, pitch] = ride.look(narrow);
      set('ride');
    },
    leave,
    look(dx, dy) {
      yaw += dx * 0.0042;
      pitch = clamp(pitch + dy * 0.0036, -0.95, 0.75);
    },
    /* 點地板：走過去 */
    walkTo(ray) {
      const local = ray.clone().applyMatrix4(inverse.copy(room.g.matrixWorld).invert());
      const far = (room.floor - local.origin.y) / local.direction.y;
      if (far <= 0) return;
      to.set(local.origin.x + local.direction.x * far, 0, local.origin.z + local.direction.z * far);
      to.clamp(room.walk.min, room.walk.max);
    },
    /* 這個按鍵是不是拿來走路的 */
    press(e) {
      if (kind !== 'room' || !/^(Arrow|[wasd]$)/i.test(e.key)) return false;
      held.add(e.key.toLowerCase());
      return true;
    },
    /* seatOpen：車子開在可以坐的路段時是 1，快離開時漸漸變 0 */
    update(dt, { time, speed, seatOpen }) {
      let want = kind ? 1 : 0;
      if (kind === 'ride') want = clamp(seatOpen);
      k = reduced ? want : lerp(k, want, 1 - Math.exp(-3.4 * dt));
      if (k < 0.0008 && !want) k = 0;
      const now = kind || last;
      ride?.inside(now === 'ride' && ease(clamp(k)) > 0.62);
      if (!k) return;
      if (now === 'room') walk(dt, time);
      else {
        ride.seat(eye, facing);
        eye.y += Math.sin(time * 11) * 0.005 * clamp(Math.abs(speed));
      }
      facing.multiply(turn.setFromEuler(euler.set(pitch, yaw, 0)));
    },
    /* 把空拍鏡頭往眼睛的位置拉 */
    pull(camera) {
      const e = ease(clamp(k));
      if (!e) return;
      camera.position.lerp(eye, e);
      camera.quaternion.slerp(facing, e);
    },
  };
}
