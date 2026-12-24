import { BrowserRouter, Navigate, Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { useLang, usePageMeta } from './hooks/useLang.js';
import { ThemeProvider, useTheme } from './hooks/useTheme.jsx';
import { prefersReducedMotion } from './hooks/useReducedMotion.js';
import SplashCursor from './components/common/SplashCursor.jsx';
import HomePage from './components/home/HomePage.jsx';
import WorkDetail from './components/work/WorkDetail.jsx';
import ResumePage from './components/resume/ResumePage.jsx';

// 內頁跟著游標的煙霧。畫在 canvas 上吃不到 CSS 變數，所以讀出來給它；換星球就換一團
function Smoke() {
  const { theme } = useTheme();
  const root = getComputedStyle(document.documentElement);
  const color = root.getPropertyValue('--planet-bright').trim();
  return <SplashCursor key={theme} RAINBOW_MODE={false} COLOR={color} />;
}

function AnimatedRoutes() {
  const location = useLocation();
  const { page, to } = useLang();
  usePageMeta();
  return (
    <>
      {/* 首頁自己就是一整個 WebGL 畫面，游標流體只留給其他頁 */}
      {page !== '/' && !prefersReducedMotion() && <Smoke />}
      {/* 首頁有捲動長度，換頁時要回到最上面。key 不含語言：換語言時留在原地，不重新載入 */}
      <AnimatePresence mode="wait" onExitComplete={() => window.scrollTo(0, 0)}>
        <Routes location={location} key={page}>
          <Route path="/en?" element={<HomePage />} />
          <Route path="/en?/works/:slug" element={<WorkDetail />} />
          <Route path="/en?/resume" element={<ResumePage />} />
          <Route path="*" element={<Navigate to={to('/')} replace />} />
        </Routes>
      </AnimatePresence>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AnimatedRoutes />
      </ThemeProvider>
    </BrowserRouter>
  );
}
