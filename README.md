# 張溦珊 ｜ 個人網站

[![Deploy](https://github.com/Gexianss/gexianss.github.io/actions/workflows/deploy.yml/badge.svg)](https://github.com/Gexianss/gexianss.github.io/actions/workflows/deploy.yml)

> 嗨，我是張溦珊，一位前端出身的 AI 產品工程師。這是我的個人網站，也是我的履歷與作品集。

**🌐 Live:** https://gexianss.github.io

首頁是一個用 three.js 做的小世界：名字後面的句點「。」其實是一顆星球，往下捲會靠近它、
跟著一班小列車經過三個微縮房間，最後拉遠到整個銀河。作品與履歷是安靜的日系留白內頁。支援中英雙語、深淺色主題，是一個可安裝、離線也能看的 PWA，
並提供給 AI 工具直接讀取的機器可讀履歷。

這個 repo 本身就是我的一份作品——從設計系統、元件拆分到 CI/CD，都是我平常的工作方式。

## ✨ 特色

- **3D 首頁** — 句點 → 星球 → 工作室、麵店、觀測所 → 銀河。用瀏覽器原生捲動驅動鏡頭，停手就停；可以走進房間用第一人稱逛、坐上列車看窗外、點物件互動
- **跑不動 3D 也看得到** — 沒有 WebGL 或硬體加速的裝置，自動改用平面的橫向 slider 首頁；three.js 只在首頁載入
- **講究的動態** — 逐字浮現的標題、滾動進場、邊緣漸層柔化（Gradual Blur），以及內頁跟著游標的靛藍流體效果（Splash Cursor）
- **圓形品牌識別** — 自製 `</>` 雙圈圓形 logo，貫穿左上標記、PWA icon 與開場簾幕；載入時中央 `</>` 緩緩旋轉
- **作品頁側邊翻頁** — 左右邊緣的 PREV／NEXT 標籤固定不動，hover 時整頁高度的色塊自邊緣拉出（寬度隨視窗縮放）
- **中英雙語** — react-i18next，文案全部集中在字典檔，一鍵切換
- **深淺色主題** — 首頁固定深色；內頁預設淺色，手動切換後記住；首次繪製前就套用，不閃色
- **PWA** — 可加入主畫面、離線可用
- **AI 可讀 + SEO** — [`llms.txt`](https://gexianss.github.io/llms.txt)（給 AI 的網站導覽）＋ [`resume.json`](https://gexianss.github.io/resume.json)（JSON Resume 標準格式）由 i18n 字典同源產生，再搭配 JSON-LD（Person）、sitemap、robots、語言 alternate，對搜尋引擎與 AI 工具都友善
- **履歷一鍵下載 PDF** — 可選取文字的 A4 履歷，由 i18n 字典自動生成，內容永遠與網站同步

## 🛠 技術

React 19 · three.js · Vite 7 · react-i18next · Framer Motion · vite-plugin-pwa · CSS Modules + design tokens · Playwright（E2E／履歷 PDF／icon 生成）· ESLint + Stylelint + Prettier（純 JavaScript）

部署在 GitHub Pages，透過 GitHub Actions 自動 lint → test → build → deploy。

## 📁 專案結構

```
src/components/      依職責分區的 React 元件
  home/              首頁：PlanetHome（3D 版的文字與按鈕）、ClassicHome（平面版）
  work/              作品詳情頁（側邊翻頁）
  resume/            履歷頁（一鍵下載 PDF）
  layout/            固定 UI、掀頁開場
  common/            共用元件（品牌符號 BrandMark、動態效果、Tag…）
src/world/           首頁的 3D 世界（星球、房間、凝結尾、捲動與鏡頭），不依賴 React
src/hooks/           自訂 hooks（橫向捲動、主題、reduced-motion）
src/i18n/            zh / en 雙語字典
scripts/             建置腳本（生成 resume.json／llms.txt、履歷 PDF、icon、404）

design-system/       設計系統原稿（色票、字型、元件）
prototypes/          設計階段的可動原型
docs/superpowers/    設計規格（specs）與實作計畫（plans）
```

## 💻 在本機開發

```bash
npm install
npm run dev      # 開發伺服器（http://localhost:5173）
npm test         # 單元測試
npm run lint     # ESLint（src + e2e）
npm run lint:css # Stylelint
npm run smoke    # Playwright E2E 測試
npm run pdf      # 本機預覽用：手動重生履歷 PDF（部署時會自動重生，平常不需手動跑）
npm run build    # 產出 dist/（build 時自動重生 resume.json、llms.txt、履歷 PDF、404.html）
```

> 履歷 PDF（`resume-zh.pdf` / `resume-en.pdf`）由 `prebuild` 從 i18n 字典自動生成，
> 跟著每次 `npm run build` / CI 部署重生，內容永遠與網站同步——改履歷不需手動處理 PDF。

## 📮 聯絡我

- Email：shiaushen@gmail.com
- GitHub：[@Gexianss](https://github.com/Gexianss)
