import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useLocation } from 'react-router-dom';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [manual, setManual] = useState(() => localStorage.getItem('theme')); // 'dark' | 'light' | null
  const { pathname } = useLocation();
  // 首頁是夜裡的 3D 世界，固定深色；手動選的主題只用在其他頁
  const theme = pathname === '/' ? 'dark' : manual || 'light';

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggle = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setManual(next);
    localStorage.setItem('theme', next);
  }, [theme]);

  return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
