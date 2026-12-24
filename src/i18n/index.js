import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { address, parse } from '../site/pages.js';
import zh from './zh.json';
import en from './en.json';

// 語言由網址決定。上次選英文的人打開中文網址，直接帶到英文版；英文網址則照網址走，分享連結才會準
const { lang, page } = parse(window.location.pathname);
const wanted = lang === 'zh' && localStorage.getItem('lang') === 'en' ? 'en' : lang;
if (wanted !== lang) {
  const { search, hash } = window.location;
  window.history.replaceState(null, '', address(page, wanted) + search + hash);
}

i18n.use(initReactI18next).init({
  resources: { zh: { translation: zh }, en: { translation: en } },
  lng: wanted,
  fallbackLng: 'zh',
  interpolation: { escapeValue: false },
  returnObjects: true,
});

export default i18n;
