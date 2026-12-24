import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { works } from '../../data/works.js';
import { useLang } from '../../hooks/useLang.js';
import Link from '../common/LocalLink.jsx';
import ticket from '../common/Ticket.module.css';
import styles from './WorksMenu.module.css';

// 導覽的「作品」：點開列出 src/data/works.js 的每一個作品，再進到各自的頁面
export default function WorksMenu() {
  const { t } = useTranslation();
  const { page } = useLang();
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const button = useRef(null);

  // 點外面、按 Esc、焦點離開都會收起來
  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => !root.current.contains(e.target) && setOpen(false);
    const escape = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div className={styles.menu} ref={root}>
      <button
        ref={button}
        className={styles.toggle}
        aria-expanded={open}
        aria-controls="works-menu"
        onClick={() => setOpen(!open)}
      >
        {t('nav.works')}
        <svg viewBox="0 0 10 10" aria-hidden="true">
          <path d="m2 3.5 3 3 3-3" />
        </svg>
      </button>
      <ul id="works-menu" className={styles.list} data-open={open || undefined}>
        {works.map(({ slug }) => (
          <li key={slug}>
            <Link
              className={`${ticket.ticket} ${ticket.main} ${ticket.small}`}
              to={`/works/${slug}`}
              aria-current={page === `/works/${slug}` ? 'page' : undefined}
              onClick={() => setOpen(false)}
            >
              {t(`works.${slug}.title`)}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
