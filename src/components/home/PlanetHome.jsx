import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import Link from '../common/LocalLink.jsx';
import FixedUI from '../layout/FixedUI.jsx';
import PageReveal from '../layout/PageReveal.jsx';
import ui from '../layout/FixedUI.module.css';
import Voyage from './Voyage.jsx';
import { usePlanetWorld } from './usePlanetWorld.js';
import ticket from '../common/Ticket.module.css';
import styles from './PlanetHome.module.css';

// 走進房間：跟畫面互動的動作，層級比連結低，所以只是小字加一個進門的圖示
function EnterButton({ children, onClick }) {
  return (
    <button className={styles.enter} onClick={onClick}>
      {children}
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d="M11 3.5h4.5v13H11M2.5 10h9M8.5 6.5 12 10l-3.5 3.5" />
      </svg>
    </button>
  );
}

// 3D 首頁的 React 層：文字、按鈕、無障礙語意。
// 世界怎麼載入、怎麼換星球在 usePlanetWorld；畫面與捲動在 src/world/。
export default function PlanetHome({ onFail }) {
  const { t } = useTranslation();
  const {
    root,
    theme,
    from,
    view,
    rideable,
    phase,
    act: call,
    toSection,
  } = usePlanetWorld({ onFail });
  const here = (key) => t(`home.${theme}.${key}`); // 每顆星球說法不同的文案

  const lines = (key) => t(key, { returnObjects: true });
  const act =
    (name, ...args) =>
    () =>
      call(name, ...args);
  const dot = (
    <span className={styles.dot} data-part="dot">
      。
    </span>
  );

  return (
    <div
      ref={root}
      className={styles.home}
      data-ready={phase === 'ready' ? '' : undefined}
      data-flying={phase === 'flying' ? '' : undefined}
      data-view={view || undefined}
      data-shade={rideable ? '' : undefined}
    >
      <PageReveal hold={phase === 'opening'} />
      <div className={styles.stage} data-part="stage" role="img" aria-label={here('canvas')} />
      <AnimatePresence>
        {phase === 'flying' && <Voyage key="voyage" from={from} to={theme} />}
      </AnimatePresence>

      <ul className={styles.moons} data-part="moons">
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
        onNavigateSection={toSection}
        quiet={Boolean(view)}
        away={phase === 'flying'}
        showGithub={false}
        extra={
          rideable &&
          !view && (
            <button className={ui.pill} onClick={act('ride')} aria-label={here('ride')}>
              <span className={ui.long}>{here('ride')}</span>
              <span className={ui.short}>{here('rideShort')}</span>
            </button>
          )
        }
      />

      <main className={styles.track} data-part="track">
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
          <div className={styles.card}>
            <p className={styles.kind}>{t('home.studio.kind')}</p>
            <h2>{t('home.studio.title')}</h2>
            <p>{t('home.studio.text')}</p>
            <div className={styles.acts}>
              <Link className={`${ticket.ticket} ${ticket.main}`} to="/resume">
                {t('home.studio.resume')}
              </Link>
              <EnterButton onClick={act('enterRoom', 0)}>{t('home.enter')}</EnterButton>
            </div>
          </div>
        </section>

        <section>
          <div className={styles.card}>
            <p className={styles.kind}>{t('home.shop.kind')}</p>
            <h2>{t('works.noodle-pos.title')}</h2>
            <p>{t('home.shop.text')}</p>
            <div className={styles.acts}>
              <Link className={`${ticket.ticket} ${ticket.main}`} to="/works/noodle-pos">
                {t('home.more')}
              </Link>
              <EnterButton onClick={act('enterRoom', 1)}>{t('home.enter')}</EnterButton>
            </div>
          </div>
        </section>

        <section>
          <div className={styles.card}>
            <p className={styles.kind}>{t('home.tower.kind')}</p>
            <h2>{t('works.project-handbook.title')}</h2>
            <p>{t('home.tower.text')}</p>
            <div className={styles.acts}>
              <Link className={`${ticket.ticket} ${ticket.main}`} to="/works/project-handbook">
                {t('home.more')}
              </Link>
              <EnterButton onClick={act('enterRoom', 2)}>{t('home.enter')}</EnterButton>
            </div>
          </div>
        </section>

        <section className={styles.contact}>
          <h2>
            {t('contact.line')}
            {dot}
          </h2>
          <p>{t('home.contact')}</p>
          <div className={styles.acts}>
            <a className={`${ticket.ticket} ${ticket.main}`} href={`mailto:${t('contact.email')}`}>
              {t('contact.email')}
            </a>
            <a
              className={ticket.ticket}
              href="https://github.com/Gexianss"
              target="_blank"
              rel="noreferrer"
            >
              {t('contact.github')}
            </a>
          </div>
        </section>
      </main>

      <div data-part="spacer" />
      <div className={styles.tip} data-part="tip" aria-hidden="true" />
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
              <p className={ticket.note}>
                {view === 'room' ? t('home.roomHint') : here('rideHint')}
              </p>
              <button className={`${ticket.ticket} ${ticket.stub}`} onClick={act('leave')}>
                {here(view === 'room' ? 'leaveRoom' : 'leaveRide')}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
