// 一班兩節的小列車。
// 對外是「交通工具」介面，跟火星的皮卡一樣：update／seat／look／inside（見 createWorld.js）
import * as THREE from 'three';
import { V, W, ball, bake, box, clamp, cyl, group, live, softDot } from '../kit.js';
import { TRACK_Z, flyAlong } from '../ground.js';
import { TRACK_R } from './planet.js';

export function makeTrain(scene) {
  const cars = [0, 1].map((n) => {
    const c = group(scene),
      L = 3.4,
      first = n === 0;
    box(c, L, 1.12, 1.12, W.paper, 0, 0.94, 0, 0.13);
    box(c, L + 0.02, 0.44, 1.14, W.main, 0, 0.56, 0, 0.08);
    box(c, L + 0.03, 0.05, 1.15, W.light, 0, 0.82, 0);
    box(c, L - 0.16, 0.1, 0.94, W.steelD, 0, 1.52, 0, 0.04);
    for (const z of [-0.565, 0.565]) {
      for (let i = 0; i < 6; i++)
        if (i !== 1 && i !== 4)
          box(c, 0.4, 0.38, 0.02, W.lamp, -1.33 + i * 0.532, 1.12, z).castShadow = false;
      for (const x of [-0.8, 0.8]) {
        box(c, 0.42, 0.88, 0.02, W.white, x, 0.92, z);
        box(c, 0.13, 0.36, 0.03, W.lamp, x - 0.1, 1.12, z).castShadow = false;
        box(c, 0.13, 0.36, 0.03, W.lamp, x + 0.1, 1.12, z).castShadow = false;
      }
    }
    if (first) {
      box(c, 0.03, 0.42, 0.88, W.deep, L / 2 + 0.005, 1.14, 0);
      for (const z of [-0.36, 0.36])
        ball(c, 0.075, W.lamp, L / 2 + 0.01, 0.66, z).castShadow = false;
      const s = live(
        new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: softDot,
            color: '#ffe3a6',
            transparent: true,
            opacity: 0.75,
            depthWrite: false,
          }),
        ),
      );
      s.position.set(L / 2 + 0.15, 0.66, 0);
      s.scale.setScalar(1.5);
      c.add(s);
      const a = box(c, 0.03, 0.46, 0.03, W.steelD, -0.2, 1.75, 0);
      a.rotation.z = 0.7;
      const b = box(c, 0.03, 0.46, 0.03, W.steelD, -0.2, 2.03, 0);
      b.rotation.z = -0.7;
      box(c, 0.05, 0.03, 0.8, W.steelD, -0.05, 2.2, 0);
    }
    for (const x of [-1.05, 1.05]) {
      box(c, 0.8, 0.16, 0.8, W.ink, x, 0.3, 0);
      for (const dx of [-0.24, 0.24])
        for (const z of [-0.36, 0.36]) {
          const w = cyl(c, 0.15, 0.15, 0.07, W.steelD, x + dx, 0.17, z, 18);
          w.rotation.x = Math.PI / 2;
        }
    }
    bake(c);
    return c;
  });
  const euler = new THREE.Euler();
  let at = 0; // 車頭在鐵道上的角度
  return {
    /* 畫面動，列車就跟著跑；fly 是離開星球後在航線上的位置 */
    update({ rest, fly, curve, show }) {
      at = rest;
      cars.forEach((c, i) => {
        c.visible = show;
        if (fly > 0.0005) return flyAlong(c, curve, clamp(fly - i * 0.013));
        const a = rest - i * (3.62 / TRACK_R);
        c.position.set(Math.sin(a) * (TRACK_R + 0.28), Math.cos(a) * (TRACK_R + 0.28), TRACK_Z);
        c.rotation.set(0, 0, -a);
      });
    },
    /* 乘客的眼睛在哪裡、面向哪邊 */
    seat(eye, facing) {
      const a = at + 0.105;
      const h = TRACK_R + 1.95;
      eye.copy(V(Math.sin(a) * h, Math.cos(a) * h, TRACK_Z - 0.1));
      facing.setFromEuler(euler.set(0, 0, -a));
    },
    look: () => [-0.95, -0.03],
    inside() {},
  };
}
