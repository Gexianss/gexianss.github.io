import { useCallback, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import i18n from '../i18n/index.js';
import { LANGS, PAGES, address, metaOf, parse } from '../site/pages.js';

/**
 * 現在是哪個語言的哪一頁。元件看的都是不含語言前綴的 page（'/'、'/resume'…），
 * 要產生連結就用 to()，網址怎麼帶語言是 site/pages.js 的事。
 */
export function useLang() {
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  const { lang, page } = parse(pathname);
  const to = useCallback(
    (target) => {
      const [path, anchor] = target.split('#');
      return address(path || '/', lang) + (anchor ? `#${anchor}` : '');
    },
    [lang],
  );
  const switchLang = () => {
    const next = lang === 'zh' ? 'en' : 'zh';
    localStorage.setItem('lang', next);
    navigate(address(page, next) + hash);
  };
  return { lang, page, to, switchLang };
}

/* 換頁或換語言時，字典、<html lang>、標題與描述跟著網址走。整個 app 只用一次 */
export function usePageMeta() {
  const { lang, page } = useLang();
  useEffect(() => {
    i18n.changeLanguage(lang);
    document.documentElement.lang = LANGS[lang];
    if (!PAGES.includes(page)) return;
    const meta = metaOf(page, lang, i18n.getResourceBundle(lang, 'translation'));
    const set = (selector, attribute, value) =>
      document.head.querySelector(selector)?.setAttribute(attribute, value);
    document.title = meta.title;
    set('meta[name=description]', 'content', meta.description);
    set('link[rel=canonical]', 'href', meta.url);
    set('meta[property="og:title"]', 'content', meta.title);
    set('meta[property="og:description"]', 'content', meta.description);
    set('meta[property="og:url"]', 'content', meta.url);
  }, [lang, page]);
}
