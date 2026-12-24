import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useLang } from './useLang.js';

// 主題就是星球，第一顆是預設。值是內頁的底色：地球有白天，火星的天空接近太空。
// 加新的星球見 AGENTS.md
const PLANETS = { mars: 'dark', earth: 'light' };
const names = Object.keys(PLANETS);

const ThemeContext = createContext(null);

// 主色跟著星球走（data-theme）；底色（data-tone）在首頁一律是深的，內頁跟著星球
export function ThemeProvider({ children }) {
  const { page } = useLang();
  // 首次繪製前 index.html 已經決定好了，直接沿用
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || names[0]);
  const tone = page === '/' ? 'dark' : PLANETS[theme];
  const next = names[(names.indexOf(theme) + 1) % names.length];

  useEffect(() => {
    document.documentElement.dataset.tone = tone;
  }, [tone]);

  /* 飛往下一顆星球。先換掉 CSS 的主色再通知元件，元件讀到的才會是新顏色 */
  const fly = useCallback(() => {
    document.documentElement.dataset.theme = next;
    localStorage.setItem('planet', next);
    setTheme(next);
  }, [next]);

  return <ThemeContext.Provider value={{ theme, next, fly }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
