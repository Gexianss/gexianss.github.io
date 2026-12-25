// 幫星球拍去背照片，給不載入 three.js 的地方用：內頁的背景、分享圖。
// 只有 scripts/gen-planets.mjs 會用到，不會打包進網站。
import { V, finish, makeOutfit, resetKit, setTranslator } from './kit.js';
import { R } from './ground.js';
import { planets } from './planets.js';
import { WHOLE, makeStage } from './stage.js';

const SIZE = 1100;
const DIST = 150; // 拉遠用長鏡頭，才不會變形
const TALL = R * 2.72; // 畫面裝得下多高
const FROM = V(0, 0.41, 0.91);
const TURN = -0.55; // 轉到右上方剛好有一間房子和交通工具

/* 回傳 webp 的 data URL */
export function portrait(name, t) {
  const { palette, build } = planets[name];
  resetKit();
  setTranslator(t);
  const stage = makeStage(document.createElement('div'));
  const { scene, camera, renderer } = stage;
  const { ground, rooms, ride } = makeOutfit(palette)(() => finish(build(scene, renderer)));
  ground.g.rotation.z = TURN;
  ground.tick(0, 0);
  ride.update({ dt: 0, rest: 0.05, fly: 0, show: true, spin: TURN, stop: 0 });
  scene.background = null;
  renderer.setClearColor(0x000000, 0);

  camera.fov = (2 * Math.atan(TALL / 2 / DIST) * 180) / Math.PI;
  camera.aspect = 1;
  camera.near = 1;
  camera.far = 400;
  camera.position.copy(FROM).normalize().multiplyScalar(DIST);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  ground.air.quaternion.copy(camera.quaternion);
  stage.mood(palette, palette, 0);
  stage.light({ up: 0, room: rooms[0], close: 0, at: V(), reach: WHOLE });

  // 畫大一點再縮小，邊緣才平滑
  renderer.setPixelRatio(1);
  renderer.setSize(SIZE * 2, SIZE * 2, false);
  renderer.render(scene, camera);
  const out = document.createElement('canvas');
  out.width = out.height = SIZE;
  const g = out.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(stage.canvas, 0, 0, SIZE, SIZE);
  stage.dispose();
  return out.toDataURL('image/webp', 0.86);
}
