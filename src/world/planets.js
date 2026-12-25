// 有哪些星球。主程式（createWorld.js）只透過下面這個介面認識它們，不知道自己在哪一顆。
//
// 一顆星球 = 一個資料夾，index.js 匯出：
//   palette   配色與燈光（整個世界的材質都跟著換）
//   framing   站在地表時鏡頭多遠：wide／narrow（寬、窄螢幕）、lift（看多高）
//   *build(parent, renderer) → {   分步執行（generator），yield 的地方可以先讓畫面更新
//     ground  { g 會轉的整顆星球, air 大氣, tick(秒, 0 地表～1 太空) }
//     rooms   三個房間，用 makeRooms(ground, 外殼[]) 產生
//     ride    交通工具 { update(狀態), seat(眼睛, 朝向), look(窄螢幕) → [左右, 上下], inside(是否坐在裡面) }
//     track   那條路離球心多遠
//     moons   三個衛星造型（見 moons.js）
//   }
//
// 加一顆新星球：新增資料夾、在這裡登記，再補 tokens.css 的主色和 i18n 的 nav.planets／home.<名字>。
import { earth } from './earth/index.js';
import { mars } from './mars/index.js';

export const planets = { earth, mars };
