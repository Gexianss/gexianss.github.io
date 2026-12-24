import { useEffect } from 'react';
import { usePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { photo, streaksUrl } from './voyageAssets.js';
import styles from './Voyage.module.css';

const ARRIVE = 1050; // 抵達動畫多長，跟 .voyage 的 transition 一致

/**
 * 換星球的轉場：這顆星球的交通工具飛向另一顆。
 * 放在 <AnimatePresence> 裡；移除時會先播完「抵達」（衝進目的地）才消失。
 *
 * 動畫全部是 CSS 的 transform 和 opacity：這段時間主執行緒正忙著蓋新的星球，
 * 用 JavaScript 算的動畫會卡住，交給合成器就不會。
 */
export default function Voyage({ from, to }) {
  const { t } = useTranslation();
  const [flying, remove] = usePresence();
  useEffect(() => {
    if (flying) return undefined;
    const timer = setTimeout(remove, ARRIVE);
    return () => clearTimeout(timer);
  }, [flying, remove]);
  return (
    <div className={styles.voyage} data-arriving={flying ? undefined : ''} role="status">
      <div className={styles.space} style={{ '--streaks': streaksUrl() }} aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <div className={styles.goal} aria-hidden="true">
        <img src={photo(to)} alt="" />
      </div>
      <div className={styles.ride} data-from={from} aria-hidden="true">
        <div>
          <s />
          <s />
          <img src={photo(`${from}-ride`)} alt="" />
        </div>
      </div>
      <span className={styles.spoken}>{t('nav.flyTo', { planet: t(`nav.planets.${to}`) })}</span>
    </div>
  );
}
