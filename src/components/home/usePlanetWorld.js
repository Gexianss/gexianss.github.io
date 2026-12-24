import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { prefersReducedMotion } from '../../hooks/useReducedMotion.js';
import { useTheme } from '../../hooks/useTheme.jsx';
import { prepare } from './voyageAssets.js';

// 錨點對應第幾站，跟平面版首頁用同一組 id
const ANCHORS = { works: 3, contact: 5 };
const LEAVE = 600; // 換星球：轉場蓋滿畫面後，才拆掉舊的世界
const VOYAGE = 2300; // 轉場至少播這麼久，新世界早就蓋好了也一樣

/**
 * 把 3D 世界接到 React：載入、換星球、換語言、離開時拆掉，都在這裡。
 * 元件只需要把 root 掛在最外層、用 data-part 標出幾個位置，然後看狀態、呼叫 act。
 *
 * phase：opening 第一次載入中／ready 可以玩／flying 正在飛往另一顆星球
 */
export function usePlanetWorld({ onFail }) {
  const { i18n } = useTranslation();
  const { hash } = useLocation();
  const { theme, next, fly } = useTheme();
  const [planet, setPlanet] = useState(theme); // 畫面上現在是哪一顆；換主題時先淡出才換
  const [ready, setReady] = useState(null); // 蓋好的是哪一顆
  const [view, setView] = useState(null); // 'room' | 'ride' | null
  const [rideable, setRideable] = useState(false);
  const root = useRef(null);
  const world = useRef(null);
  const stop = useRef(ANCHORS[hash.slice(1)] || 0); // 蓋好之後要停在哪一站
  const departed = useRef(-Infinity); // 上次出發的時間
  const latest = useRef({ fly, onFail });

  useEffect(() => {
    latest.current = { fly, onFail };
  }, [fly, onFail]);

  useEffect(() => {
    if (theme === planet) return undefined;
    departed.current = performance.now();
    const timer = setTimeout(() => setPlanet(theme), LEAVE);
    return () => clearTimeout(timer);
  }, [theme, planet]);

  // 蓋這顆星球；換星球就拆掉重蓋，回到剛才那一站
  useEffect(() => {
    let gone = false;
    let landing = 0;
    const restoration = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    const part = (name) => root.current.querySelector(`[data-part='${name}']`);

    // three.js 只有首頁用得到，拆成獨立檔案
    import('../../world/createWorld.js')
      .then(({ createWorld }) => {
        if (gone) return;
        world.current = createWorld({
          planet,
          stage: part('stage'),
          spacer: part('spacer'),
          sections: [...part('track').children],
          dots: [...root.current.querySelectorAll("[data-part='dot']")],
          moonList: part('moons'),
          tip: part('tip'),
          t: i18n.t.bind(i18n),
          onView: setView,
          onRideable: setRideable,
          onTwin: () => latest.current.fly(),
        });
        if (stop.current) world.current.jump(stop.current);
        const wait = prefersReducedMotion() ? 0 : departed.current + VOYAGE - performance.now();
        landing = setTimeout(() => setReady(planet), Math.max(0, wait));
      })
      .catch((error) => {
        if (gone) return;
        console.error('3D 首頁載入失敗，改用平面版', error);
        latest.current.onFail();
      });

    return () => {
      gone = true;
      clearTimeout(landing);
      if (world.current) stop.current = world.current.stop;
      world.current?.dispose();
      world.current = null;
      window.history.scrollRestoration = restoration;
    };
    // 語言改變由下面的 effect 處理，不用重蓋
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planet]);

  // 到了之後，先備好下一趟的素材
  useEffect(() => {
    if (ready !== theme) return undefined;
    const timer = setTimeout(() => prepare(theme, next), 1200);
    return () => clearTimeout(timer);
  }, [ready, theme, next]);

  useEffect(() => {
    world.current?.refresh();
  }, [i18n.language]);

  useEffect(() => {
    const target = ANCHORS[hash.slice(1)];
    if (target) world.current?.jump(target);
  }, [hash]);

  return {
    root,
    theme,
    from: ready, // 飛行途中：從哪一顆出發
    view,
    rideable,
    phase: ready === theme ? 'ready' : ready ? 'flying' : 'opening',
    /* 對世界下指令，名稱見 createWorld 的回傳值；還沒蓋好時不做事 */
    act: (name, ...args) => world.current?.[name](...args),
    toSection: (id) => world.current?.go(ANCHORS[id]),
  };
}
