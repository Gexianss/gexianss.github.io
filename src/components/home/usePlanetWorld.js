import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../hooks/useTheme.jsx';

// 錨點對應第幾站，跟平面版首頁用同一組 id
const ANCHORS = { works: 3, contact: 5 };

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
  const [landed, setLanded] = useState(null); // 現在在哪一顆；還沒蓋好是 null
  const [view, setView] = useState(null); // 'room' | 'ride' | null
  const [rideable, setRideable] = useState(false);
  const root = useRef(null);
  const world = useRef(null);
  const latest = useRef({ i18n, theme, hash, fly, onFail });

  useEffect(() => {
    latest.current = { i18n, theme, hash, fly, onFail };
  }, [i18n, theme, hash, fly, onFail]);

  // 只蓋一次：換星球、換語言都在同一個世界裡發生，所以會變的東西都從 latest 拿
  useEffect(() => {
    let gone = false;
    const restoration = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    const part = (name) => root.current.querySelector(`[data-part='${name}']`);

    // three.js 只有首頁用得到，拆成獨立檔案
    import('../../world/createWorld.js')
      .then(({ createWorld }) => {
        if (gone) return;
        const { theme: planet, hash: anchor } = latest.current;
        world.current = createWorld({
          planet,
          stage: part('stage'),
          spacer: part('spacer'),
          sections: [...part('track').children],
          dots: [...root.current.querySelectorAll("[data-part='dot']")],
          moonList: part('moons'),
          tip: part('tip'),
          t: (...args) => latest.current.i18n.t(...args),
          onView: setView,
          onRideable: setRideable,
          onTwin: () => latest.current.fly(),
          onArrive: setLanded,
        });
        const stop = ANCHORS[anchor.slice(1)];
        if (stop) world.current.jump(stop);
        setLanded(planet);
      })
      .catch((error) => {
        if (gone) return;
        console.error('3D 首頁載入失敗，改用平面版', error);
        latest.current.onFail();
      });

    return () => {
      gone = true;
      world.current?.dispose();
      world.current = null;
      window.history.scrollRestoration = restoration;
    };
  }, []);

  // 主題換了就飛過去；已經在那裡就不會動
  useEffect(() => {
    if (landed) world.current?.fly(theme);
  }, [theme, landed]);

  // 到了之後，有空就先蓋好下一顆，按下去才不用等
  useEffect(() => {
    if (landed === theme) world.current?.prepare(next);
  }, [landed, theme, next]);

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
    view,
    rideable,
    phase: landed === theme ? 'ready' : landed ? 'flying' : 'opening',
    /* 對世界下指令，名稱見 createWorld 的回傳值；還沒蓋好時不做事 */
    act: (name, ...args) => world.current?.[name](...args),
    toSection: (id) => world.current?.go(ANCHORS[id]),
  };
}
