// 一顆蓋好的星球：長相、房間、交通工具、衛星、遠看時的光暈，全部掛在同一個群組下，可以整顆搬。
// 飛行途中兩顆會同時出現，所以每顆的事都收在這裡，主程式只要說它該怎麼擺。
import { clamp, ease, group, makeOutfit, reduced } from './kit.js';
import { ROOM_AT } from './ground.js';
import { makeGlow } from './glow.js';
import { makeOrbits } from './moons.js';
import { planets } from './planets.js';

/* 分步執行（generator）：蓋一顆要零點幾秒，每個 yield 都可以先讓畫面更新。最後回傳星球 */
export function* raiseGlobe(name, stage) {
  const { palette, framing, build } = planets[name];
  const dress = makeOutfit(palette);
  const g = group(stage.scene);
  g.visible = false;
  const steps = build(g, stage.renderer);
  let step = dress(() => steps.next());
  while (!step.done) {
    yield;
    step = dress(() => steps.next());
  }
  const { ground, rooms, ride, track, moons } = step.value;
  const [orbits, glow] = dress(() => [makeOrbits(g, moons), makeGlow(g)]);

  return {
    name,
    palette,
    framing,
    track,
    rooms,
    ride,
    g,
    /* 鏡頭動之前：星球轉到哪、車開到哪。far：0 站在地表，1 看整顆；whole：每間房間都看得到嗎。
       回傳離鏡頭最近的房間和多近（0～1） */
    move({ dt, time, spin, far, whole, ...ridden }) {
      ground.g.rotation.z = spin;
      ground.tick(reduced ? 0 : time, far);
      ride.update({ dt, spin, ...ridden });
      const close = rooms.map((_, i) => clamp(1 - Math.abs(spin - ROOM_AT[i]) * 1.7));
      rooms.forEach((room, i) => {
        room.g.visible = whole || close[i] > 0;
        if (close[i] > 0) room.update(dt, time); // 只有附近的那一間會動
      });
      const best = Math.max(...close);
      return { room: rooms[close.indexOf(best)], close: best };
    },
    /* 鏡頭擺好之後：要面向鏡頭的東西。air：畫不畫大氣；halo：光暈多亮；
       moons：衛星出現多少；labels：衛星的文字要寫在哪（沒有就不管文字） */
    face(camera, { time, air, halo, moons: show, labels }) {
      ground.air.visible = air;
      ground.air.quaternion.copy(camera.quaternion);
      glow(camera, ease(clamp(halo)), reduced ? 0 : time);
      orbits({ show, time, camera, labels });
    },
  };
}
