import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import FixedUI from '../layout/FixedUI.jsx';
import PageReveal from '../layout/PageReveal.jsx';
import ui from '../layout/FixedUI.module.css';
import styles from './PlanetHome.module.css';

// 錨點對應第幾站，跟平面版首頁用同一組 id
const ANCHORS = { works: 3, contact: 5 };

// 3D 首頁的 React 層：文字、按鈕、無障礙語意。畫面與捲動都在 src/world/。
export default function PlanetHome({ onFail }) {
  const { t, i18n } = useTranslation();
  const { hash } = useLocation();
  const [world, setWorld] = useState(null); // createWorld() 的回傳值，載入完成前是 null
  const [view, setView] = useState(null); // 'room' | 'ride' | null
  const [rideable, setRideable] = useState(false);
  const stage = useRef(null);
  const spacer = useRef(null);
  const track = useRef(null);
  const moonList = useRef(null);
  const tip = useRef(null);

  useEffect(() => {
    let gone = false;
    let made = null;
    const restoration = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';

    // three.js 只有首頁用得到，拆成獨立檔案
    import('../../world/createWorld.js')
      .then(({ createWorld }) => {
        if (gone) return;
        made = createWorld({
          stage: stage.current,
          spacer: spacer.current,
          sections: [...track.current.children],
          dots: [...track.current.querySelectorAll('[data-dot]')],
          moonList: moonList.current,
          tip: tip.current,
          t: i18n.t.bind(i18n),
          onView: setView,
          onRideable: setRideable,
        });
        setWorld(made);
      })
      .catch((error) => {
        if (gone) return;
        console.error('3D 首頁載入失敗，改用平面版', error);
        onFail();
      });

    return () => {
      gone = true;
      made?.dispose();
      window.history.scrollRestoration = restoration;
    };
    // 世界只建立一次；語言改變由下面的 effect 處理
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    world?.refresh();
  }, [world, i18n.language]);

  useEffect(() => {
    const stop = ANCHORS[hash.slice(1)];
    if (stop) world?.jump(stop);
  }, [world, hash]);

  const lines = (key) => t(key, { returnObjects: true });
  const act =
    (name, ...args) =>
    () =>
      world?.[name](...args);
  const dot = (
    <span className={styles.dot} data-dot="">
      。
    </span>
  );

  return (
    <div
      className={styles.home}
      data-ready={world ? '' : undefined}
      data-view={view || undefined}
      data-shade={rideable ? '' : undefined}
    >
      <PageReveal hold={!world} />
      <div className={styles.stage} ref={stage} role="img" aria-label={t('home.canvas')} />

      <ul className={styles.moons} ref={moonList}>
        {lines('home.moons').map((m) => (
          <li key={m.name}>
            <div>
              <b>{m.name}</b>
              {m.items.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
          </li>
        ))}
      </ul>

      <FixedUI
        onNavigateSection={(id) => world?.go(ANCHORS[id])}
        quiet={Boolean(view)}
        showGithub={false}
        extra={
          rideable &&
          !view && (
            <button className={ui.pill} onClick={act('ride')}>
              {t('home.ride')}
            </button>
          )
        }
      />

      <main className={styles.track} ref={track}>
        <section className={styles.hero}>
          <p className={styles.greet}>{t('hero.greet')}</p>
          <h1>
            {t('hero.name')}
            {dot}
          </h1>
          <p className={styles.enName}>{t('hero.enName')}</p>
          <p className={styles.role}>{t('home.role')}</p>
          <p className={styles.scroll}>{t('home.scroll')}</p>
        </section>

        <section>
          <h2>
            {lines('home.planet.title').map((line) => (
              <span key={line}>{line}</span>
            ))}
          </h2>
          {lines('home.planet.text').map((line) => (
            <p key={line}>{line}</p>
          ))}
        </section>

        <section>
          <p className={styles.kind}>{t('home.studio.kind')}</p>
          <h2>{t('home.studio.title')}</h2>
          <p>{t('home.studio.text')}</p>
          <div className={styles.acts}>
            <button className={`${styles.btn} ${styles.primary}`} onClick={act('enterRoom', 0)}>
              {t('home.enter')}
            </button>
            <Link className={styles.btn} to="/resume">
              {t('home.studio.resume')}
            </Link>
          </div>
        </section>

        <section>
          <p className={styles.kind}>{t('home.shop.kind')}</p>
          <h2>{t('works.noodle-pos.title')}</h2>
          <p>{t('home.shop.text')}</p>
          <div className={styles.acts}>
            <button className={`${styles.btn} ${styles.primary}`} onClick={act('enterRoom', 1)}>
              {t('home.enter')}
            </button>
            <button className={styles.btn} onClick={act('order')}>
              {t('home.shop.order')}
            </button>
            <Link className={styles.btn} to="/works/noodle-pos">
              {t('home.more')}
            </Link>
          </div>
        </section>

        <section>
          <p className={styles.kind}>{t('home.tower.kind')}</p>
          <h2>{t('works.project-handbook.title')}</h2>
          <p>{t('home.tower.text')}</p>
          <div className={styles.acts}>
            <button className={`${styles.btn} ${styles.primary}`} onClick={act('enterRoom', 2)}>
              {t('home.enter')}
            </button>
            <button className={styles.btn} onClick={act('scan')}>
              {t('home.tower.scan')}
            </button>
            <Link className={styles.btn} to="/works/project-handbook">
              {t('home.more')}
            </Link>
          </div>
        </section>

        <section className={styles.contact}>
          <h2>
            {t('contact.line')}
            {dot}
          </h2>
          <p>{t('home.contact')}</p>
          <div className={styles.acts}>
            <a className={`${styles.btn} ${styles.primary}`} href={`mailto:${t('contact.email')}`}>
              {t('contact.email')}
            </a>
            <a
              className={styles.btn}
              href="https://github.com/Gexianss"
              target="_blank"
              rel="noreferrer"
            >
              {t('contact.github')}
            </a>
          </div>
        </section>
      </main>

      <div ref={spacer} />
      <div className={styles.tip} ref={tip} aria-hidden="true" />
      <div className={styles.inside} role="status">
        <AnimatePresence mode="wait">
          {view && (
            <motion.div
              key={view}
              className={styles.guide}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              transition={{ duration: 0.3 }}
            >
              <p>{t(view === 'room' ? 'home.roomHint' : 'home.rideHint')}</p>
              <button className={styles.btn} onClick={act('leave')}>
                {t(view === 'room' ? 'home.leaveRoom' : 'home.leaveRide')}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
