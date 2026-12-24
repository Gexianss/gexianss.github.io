// 網站有哪些頁、網址長什麼樣子、每頁對外的標題與描述。
// 路由、語言切換、sitemap、靜態頁都從這裡來，沒有依賴瀏覽器，Node 腳本也能用。
//
// 語言由網址決定：中文沒有前綴（/resume），英文在 /en 底下（/en/resume），
// 搜尋引擎才會把兩種語言當成兩頁各自收錄。
import { works } from '../data/works.js';

export const SITE = 'https://gexianss.github.io';
export const LANGS = { zh: 'zh-Hant', en: 'en' }; // 值是 <html lang> 與 hreflang
export const PAGES = ['/', '/resume', ...works.map((w) => `/works/${w.slug}`)];

/* 網址 → 哪個語言的哪一頁：/en/resume → { lang: 'en', page: '/resume' } */
export function parse(pathname) {
  const english = /^\/en(?=\/|$)/.test(pathname);
  const page = (english ? pathname.slice(3) : pathname).replace(/\/+$/, '') || '/';
  return { lang: english ? 'en' : 'zh', page };
}

/* 反過來：('/resume', 'en') → /en/resume */
export function address(page, lang) {
  return lang === 'en' ? `/en${page}` : page;
}

/* 每頁給搜尋引擎和分享預覽看的資料。文案在字典的 meta.<頁> */
export function metaOf(page, lang, dict) {
  const { title, description } = dict.meta[page === '/' ? 'home' : page.split('/').pop()];
  return {
    title,
    description,
    url: SITE + address(page, lang),
    image: `${SITE}/og/${lang}.jpg`,
    alternates: [
      ...Object.entries(LANGS).map(([code, hreflang]) => [hreflang, SITE + address(page, code)]),
      ['x-default', SITE + address(page, 'zh')],
    ],
  };
}
