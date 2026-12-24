// 幫星球和交通工具拍去背照片，給不載入 three.js 的地方用：內頁的背景、換星球的轉場。
// 只有 scripts/gen-planets.mjs 會用到，不會打包進網站。
import * as THREE from 'three';
import { V, resetKit, setTranslator } from './kit.js';
import { R } from './ground.js';
import { planets } from './planets.js';
import { makeStage } from './stage.js';

/* 兩種拍法：相機看哪裡、從哪個方向看、多遠、畫面裝得下多高 */
const SHOTS = {
  // 整顆星球。轉到右上方剛好有一間房子和交通工具
  planet: { size: [1100, 1100], at: [0, 0, 0], from: [0, 0.41, 0.91], dist: 150, tall: R * 2.72 },
  // 交通工具從右後方看，正要往遠處開
  ride: { size: [1700, 1088], at: [-0.9, 0.75, 0], from: [-0.8, 0.34, 0.5], dist: 26, tall: 4.6 },
};
const TURN = -0.55;

/* 裁掉四周的空白 */
function trim(canvas) {
  const { width: w, height: h } = canvas;
  const { data } = canvas.getContext('2d').getImageData(0, 0, w, h);
  let [left, top, right, bottom] = [w, h, 0, 0];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (data[(y * w + x) * 4 + 3] > 12) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
  const out = document.createElement('canvas');
  [out.width, out.height] = [right - left + 1, bottom - top + 1];
  out.getContext('2d').drawImage(canvas, -left, -top);
  return out;
}

/* 回傳 webp 的 data URL */
export function portrait(name, kind, t) {
  const { size, at, from, dist, tall } = SHOTS[kind];
  const [w, h] = size;
  const { palette, build } = planets[name];
  resetKit(palette);
  setTranslator(t);
  const stage = makeStage(document.createElement('div'));
  const { scene, camera, renderer } = stage;
  const { ground, rooms, ride } = build(scene, renderer);
  ground.g.rotation.z = TURN;
  ground.tick(0, 0);
  const whole = kind === 'planet';
  ground.g.visible = ground.air.visible = whole;
  // 拍車的時候擺在一條直線航道上，車頭朝 +x
  const lane = new THREE.LineCurve3(V(-139, 0, 0), V(139, 0, 0));
  ride.update({
    dt: 0,
    rest: 0.05,
    fly: whole ? 0 : 0.5,
    curve: lane,
    show: true,
    spin: TURN,
    stop: 0,
  });
  scene.background = null;
  renderer.setClearColor(0x000000, 0);

  camera.fov = (2 * Math.atan(tall / 2 / dist) * 180) / Math.PI; // 拉遠用長鏡頭，才不會變形
  camera.aspect = w / h;
  camera.near = 1;
  camera.far = 400;
  camera.position.copy(
    V(...from)
      .normalize()
      .multiplyScalar(dist)
      .add(V(...at)),
  );
  camera.lookAt(...at);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  ground.air.quaternion.copy(camera.quaternion);
  stage.light(0, rooms[0], 0);

  // 畫大一點再縮小，邊緣才平滑
  renderer.setPixelRatio(1);
  renderer.setSize(w * 2, h * 2, false);
  renderer.render(scene, camera);
  const out = document.createElement('canvas');
  [out.width, out.height] = size;
  const g = out.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(stage.canvas, 0, 0, w, h);
  stage.dispose();
  return (whole ? out : trim(out)).toDataURL('image/webp', 0.86);
}
