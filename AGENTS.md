# 程式規則

這個網站以**星球**為主：主題就是星球，沒有深色／淺色切換。目前有兩顆，火星（預設）和地球。
換星球時，全站主色、底色、文案一起換；首頁是同一個 3D 世界，鏡頭直接飛到另一顆，不會重蓋。

- 首頁在太空裡，一律深底。內頁跟著星球：地球有白天，是淺底；火星的天空接近太空，是深底。
- 圓形圖示和開場簾幕固定用星球的深色配白（`--color-brand`），不分深淺底。

## 頁面在哪裡

| 網址           | 元件                                   | 內容                                                                              |
| -------------- | -------------------------------------- | --------------------------------------------------------------------------------- |
| `/`            | `src/components/home/HomePage.jsx`     | 跑得動 WebGL 就是 `PlanetHome`（3D），跑不動就是 `ClassicHome`（平面橫向 slider） |
| `/resume`      | `src/components/resume/ResumePage.jsx` | 履歷，也是 PDF 的內容來源                                                         |
| `/works/:slug` | `src/components/work/WorkDetail.jsx`   | 作品介紹，作品清單在 `src/data/works.js`                                          |

英文版在同樣的網址前面加 `/en`（`/en/resume`）。語言由網址決定，搜尋引擎才會把兩種語言分開收錄。
有哪些頁、網址規則、每頁的標題與描述都在 `src/site/pages.js`；路由在 `src/App.jsx`。
首頁由六站組成，順序固定：開場 → 星球 → 工作室 → 麵店 → 觀測所 → 聯絡。

## 東西要改去哪裡

| 想改的東西                     | 檔案                                                                                |
| ------------------------------ | ----------------------------------------------------------------------------------- |
| 任何文字（中英文）             | `src/i18n/zh.json`、`en.json`，兩邊的 key 必須一致                                  |
| 搜尋結果與分享預覽的標題、描述 | 字典的 `meta`                                                                       |
| 只有某顆星球才有的說法         | 字典的 `home.earth`、`home.mars`                                                    |
| 畫在 3D 場景裡的字             | 字典的 `scene`                                                                      |
| 車票按鈕的樣式                 | `src/components/common/Ticket.module.css`（首頁按鈕、作品選單、第一人稱說明列共用） |
| 換星球怎麼飛：多久、走哪條路   | `src/world/flight.js`                                                               |
| 尾煙的粗細、濃淡、散開的快慢   | `src/world/contrail.js` 的 `LOOKS`                                                  |
| 介面主色、車票按鈕的顏色       | `src/styles/tokens.css` 的 `[data-theme='…']`                                       |
| 3D 世界的顏色與燈光            | `src/world/<星球>/palette.js`                                                       |
| 首頁的文字排版與按鈕           | `src/components/home/PlanetHome.jsx`＋`.module.css`                                 |
| 每一站的鏡頭、文字怎麼移動     | `src/world/createWorld.js`                                                          |
| 導覽列、作品選單、履歷頁的星球 | `src/components/layout/` 的 `FixedUI`、`WorksMenu`、`PlanetBackdrop`                |
| 有哪些作品                     | `src/data/works.js`＋字典的 `works.<slug>`，選單會自己跟著變                        |
| 房間裡的東西、點了會怎樣       | `src/world/rooms.js`                                                                |
| 房間的外殼（木屋、帳篷）       | `src/world/earth/houses.js`、`src/world/mars/camps.js`                              |
| 交通工具                       | `src/world/earth/train.js`、`src/world/mars/truck.js`                               |

## 3D 世界（`src/world/`）

不依賴 React。`createWorld.js` 只負責「誰在什麼時候出現在畫面哪裡」，**不知道自己在哪一顆星球**。

| 模組                                 | 藏起來的事                                             |
| ------------------------------------ | ------------------------------------------------------ |
| `planets.js`                         | 有哪些星球，以及一顆星球要提供什麼（介面寫在檔案開頭） |
| `earth/`、`mars/`                    | 地形、配色、房間外殼、交通工具、衛星                   |
| `ground.js`                          | 把球捏出地形、把東西擺到球面上                         |
| `rooms.js`                           | 三個房間的內容與互動，兩顆星球共用                     |
| `journey.js`                         | 捲動換算成「第幾站」                                   |
| `visitor.js`                         | 第一人稱：走進房間、坐上車                             |
| `stage.js`                           | 畫布、燈光、後製、自動降解析度                         |
| `globe.js`                           | 一顆蓋好的星球，可以整顆搬；兩顆會同時出現             |
| `flight.js`                          | 飛往另一顆星球：路線、快慢、煙什麼時候散               |
| `sky.js`、`stars.js`                 | 黃昏與銀河、會流動的星空                               |
| `moons.js`、`contrail.js`、`glow.js` | 三顆衛星、尾煙、遠看時的光暈                           |
| `kit.js`                             | 每顆星球一套的材質與配色，造型、貼圖、補間的小工具     |
| `motion.js`                          | 純數學，有單元測試                                     |

React 這邊只透過 `src/components/home/usePlanetWorld.js` 接 3D 世界：元件看 `phase`、呼叫 `act()`，不直接碰 three.js。

### 兩顆星球同時存在

- 蓋一顆要零點幾秒，所以 `build` 是分步執行的（generator），每個 `yield` 都先讓畫面更新。另一顆趁使用者停下來時先蓋好，按下去才不會頓。
- `PAL`、`W`、`T` 是「現在換上的那一套」，只在蓋星球和重畫貼圖時有效。每一幀才執行的程式不要讀它們，要用的顏色先存起來。
- 星球不一定在原點。每一幀用到的位置都從自己的群組算，不要假設球心是 (0, 0, 0)。

### 加一顆新星球

1. 新增 `src/world/<名字>/`，照 `planets.js` 開頭的介面寫 `index.js`，並在 `planets.js` 登記
2. `src/hooks/useTheme.jsx` 的 `PLANETS` 加上名字和內頁底色（`dark`／`light`），`index.html` 開頭的小程式同步改
3. `src/styles/tokens.css` 加 `[data-theme='<名字>']`；`FixedUI.module.css` 加小星球圖示
4. 中英文字典加 `nav.planets.<名字>`、`home.<名字>`、`scene.twin.<名字>`
5. 跑 `npm run planets`，拍出內頁背景用的照片（改了星球長相也要重跑）
6. 跑 `npm test`，`tests/planets.test.mjs` 會檢查有沒有漏

## 怎麼寫

- **深模組**：對外的介面小，複雜的事藏在裡面。新增功能先想「呼叫的人需要知道什麼」，其他都不要露出來。不要拆成一堆互相傳參數的小檔，也不要把所有事塞進一支。
- **不要判斷現在是哪顆星球**：共用的程式裡不寫 `if (planet === 'mars')`。差異放進星球自己的資料夾，用同一個介面提供。
- **顏色不要寫死**：介面用 `tokens.css` 的變數，3D 用 `PAL`。同一個顏色只寫在一個地方。
- **文字不要寫死**：一律進字典，中英文一起補。
- **按鈕有層級**：連到內容的是車票（`ticket main`），跟畫面互動的是小字加圖示（`.enter`）。一張卡片只有一張車票。
- **站內連結用 `LocalLink`**，`to` 寫不含語言的路徑（`/resume`），英文版會自動帶 `/en`。要知道現在在哪一頁用 `useLang()` 的 `page`，不要自己解析網址。
- **首頁不經過 re-render 做動畫**：每一幀直接改元素的 `transform`／`opacity`。
- **尊重使用者設定**：`prefers-reduced-motion` 時不做持續的動畫；沒有 WebGL 時平面版要能完整使用。
- 註解寫「為什麼」，用中文。JavaScript、CSS Modules，格式交給 Prettier。
- 履歷內容只寫真的做過、查得到的事；公司專案只寫在經歷，不放作品區。

## 檢查與發布

```bash
npm run lint && npm run lint:css && npm test   # 改完就跑
npm run smoke                                  # 會先 build，再用瀏覽器測
```

- 推到 `main` 就會自動部署到公開網站。
- build 時 `scripts/prerender.mjs` 會把每一頁、每種語言輸出成獨立的 HTML（含內文），GitHub Pages 才會回 200、不執行 JavaScript 的爬蟲也讀得到。新增頁面時在 `src/site/pages.js` 的 `PAGES` 登記，並補字典的 `meta`。
- 改了星球或交通工具的長相：`npm run planets`；改了名字、職稱或星球：再跑 `npm run og` 更新分享圖。
- 裝新套件後檢查 `package-lock.json`：每個 `resolved` 都必須是 `https://registry.npmjs.org`，否則 CI 裝不起來。
- `public/` 裡的 `resume.json`、`llms.txt`、`robots.txt`、`sitemap.xml`、履歷 PDF 是 build 時產生的，不要手改。
