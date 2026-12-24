import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTheme } from '../../hooks/useTheme.jsx';
import { prefersReducedMotion } from '../../hooks/useReducedMotion.js';
import styles from './PlanetBackdrop.module.css';

const photo = (name) => `${import.meta.env.BASE_URL}planets/${name}.webp`;

// 內頁左下角的星球。換主題時舊的沉下去、新的轉上來。
// 圖是 `npm run planets` 從首頁的 3D 模型拍的，所以跟首頁是同一顆
export default function PlanetBackdrop() {
  const { theme, next } = useTheme();
  const still = prefersReducedMotion();

  // 先載好另一顆，切換時才不會空一下
  useEffect(() => {
    new Image().src = photo(next);
  }, [next]);

  const away = still ? { opacity: 0 } : { opacity: 0, rotate: -50, x: '-18%', y: '34%' };
  const below = still ? { opacity: 0 } : { opacity: 0, rotate: 50, x: '-18%', y: '34%' };
  return (
    <div className={styles.corner} aria-hidden="true">
      <AnimatePresence initial={false}>
        <motion.img
          key={theme}
          className={styles.planet}
          src={photo(theme)}
          alt=""
          width="1100"
          height="1100"
          initial={below}
          animate={{ opacity: 1, rotate: 0, x: 0, y: 0 }}
          exit={away}
          transition={{ duration: still ? 0.2 : 1.1, ease: [0.3, 0.8, 0.3, 1] }}
        />
      </AnimatePresence>
    </div>
  );
}
