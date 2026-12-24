import { useTranslation } from 'react-i18next';
import { useTheme } from '../../hooks/useTheme.jsx';
import { useLang } from '../../hooks/useLang.js';
import Link from '../common/LocalLink.jsx';
import { CodeBadge } from '../common/BrandMark.jsx';
import WorksMenu from './WorksMenu.jsx';
import styles from './FixedUI.module.css';

// extra：首頁塞在導覽最前面的按鈕；quiet：第一人稱時畫面很滿，先收起文字連結
// away：正在飛往另一顆星球，整條導覽都收起來，只留圖示
export default function FixedUI({
  onNavigateSection,
  extra,
  quiet = false,
  away = false,
  showGithub = true,
}) {
  const { t } = useTranslation();
  const { next, fly } = useTheme();
  const { page, switchLang } = useLang();
  const isHome = page === '/';
  const planetName = t(`nav.planets.${next}`);

  const sectionLink = (id, label) =>
    isHome ? (
      <a
        href={`#${id}`}
        onClick={(e) => {
          e.preventDefault();
          onNavigateSection?.(id);
        }}
      >
        {label}
      </a>
    ) : (
      <Link to={`/#${id}`}>{label}</Link>
    );

  return (
    <>
      <Link to="/" className={styles.logo} aria-label="Home">
        <CodeBadge className={styles.logoGlyph} outerRing={false} />
      </Link>
      {!away && (
        <nav className={`${styles.nav} ${quiet ? styles.quiet : ''}`}>
          {extra}
          <Link to="/resume">{t('nav.resume')}</Link>
          {!quiet && <WorksMenu />}
          {sectionLink('contact', t('nav.contact'))}
          <span className={styles.sep} />
          <button className={styles.pill} onClick={switchLang}>
            {t('nav.lang')}
          </button>
          {/* 與語系切換同邏輯：顯示「切換後」會到哪裡。第一人稱時先收起來 */}
          {!quiet && (
            <button
              className={`${styles.pill} ${styles.fly}`}
              onClick={fly}
              aria-label={t('nav.flyTo', { planet: planetName })}
            >
              <i data-planet={next} />
              <span className={styles.long}>{t('nav.flyTo', { planet: planetName })}</span>
              <span className={styles.short}>{planetName}</span>
            </button>
          )}
        </nav>
      )}
      {showGithub && (
        <a
          className={styles.github}
          href="https://github.com/Gexianss"
          target="_blank"
          rel="noreferrer"
        >
          GITHUB — GEXIANSS
        </a>
      )}
    </>
  );
}
