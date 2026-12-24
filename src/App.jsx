import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { ThemeProvider } from './hooks/useTheme.jsx';
import { prefersReducedMotion } from './hooks/useReducedMotion.js';
import SplashCursor from './components/common/SplashCursor.jsx';
import HomePage from './components/home/HomePage.jsx';
import WorkDetail from './components/work/WorkDetail.jsx';
import ResumePage from './components/resume/ResumePage.jsx';

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <>
      {/* 首頁自己就是一整個 WebGL 畫面，游標流體只留給其他頁 */}
      {location.pathname !== '/' && !prefersReducedMotion() && (
        <SplashCursor RAINBOW_MODE={false} COLOR="#7e9cd8" />
      )}
      {/* 首頁有捲動長度，換頁時要回到最上面 */}
      <AnimatePresence mode="wait" onExitComplete={() => window.scrollTo(0, 0)}>
        <Routes location={location} key={location.pathname}>
          <Route path="/" element={<HomePage />} />
          <Route path="/works/:slug" element={<WorkDetail />} />
          <Route path="/resume" element={<ResumePage />} />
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
