// 舞台：畫布、燈光、後製。
// 對外只要說「現在是誰的天色、離地表多近、照哪個房間、哪裡要清楚」，陰影、移軸模糊、泛光、自動降解析度都在這裡。
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { BG, V, blend } from './kit.js';
import { ease, lerp } from './motion.js';
import { R } from './ground.js';
import { SUN } from './sky.js';

export const WHOLE = 27; // 照亮整顆星球要多大一片

/* 移軸模糊：畫面上下糊掉，看起來像微縮模型 */
const tiltShift = {
  uniforms: {
    tDiffuse: { value: null },
    px: { value: new THREE.Vector2() },
    k: { value: 0 },
    y: { value: 0.45 },
  },
  vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `
    varying vec2 u; uniform sampler2D tDiffuse; uniform vec2 px; uniform float k,y;
    void main(){
      float r=clamp((abs(u.y-y)-.3)/.4,0.,1.)*k; vec4 c=texture2D(tDiffuse,u)*.2;
      float w[4]; w[0]=.16; w[1]=.12; w[2]=.08; w[3]=.04;
      for(int i=0;i<4;i++){ vec2 o=px*r*float(i+1); c+=(texture2D(tDiffuse,u+o)+texture2D(tDiffuse,u-o))*w[i]; }
      gl_FragColor=c;
    }`,
};

export function makeStage(container) {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
  });
  container.append(canvas);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 9000);

  /* 燈。顏色和亮度由 mood() 決定 */
  let shine = null;
  const hemi = new THREE.HemisphereLight();
  const key = new THREE.DirectionalLight();
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0005;
  const rim = new THREE.DirectionalLight(); // 落日那一側的光，勾出輪廓
  rim.position.copy(SUN).setY(0.22).multiplyScalar(60);
  scene.add(hemi, key, key.target, rim);
  // 兩盞燈跟著目前的房間走，燈的數量固定，材質就不用重新編譯
  const lamps = [0, 1].map(() => {
    const l = new THREE.PointLight('#ffd9a0', 0, 13, 1.6);
    scene.add(l);
    return l;
  });

  /* 後製 */
  const composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }),
  );
  composer.addPass(new RenderPass(scene, camera));
  const tilt = [false, true].map((vertical) => {
    const pass = new ShaderPass(tiltShift);
    pass.vertical = vertical;
    composer.addPass(pass);
    return pass;
  });
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.5, 0.98));
  composer.addPass(new OutputPass());

  let size = [1, 1];
  let dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 820 ? 1.75 : 1.6);
  const fit = () => {
    const [w, h] = size;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    for (const p of tilt) p.uniforms.px.value.set(p.vertical ? 0 : 1 / w, p.vertical ? 1 / h : 0);
  };

  /* 跑不動就自動降解析度 */
  let slow = 0;
  let seen = 0;
  const pace = (seconds) => {
    if (seconds >= 0.2) return; // 切到別的分頁再回來，不算慢
    slow = lerp(slow, seconds, 0.05);
    seen += 1;
    if (seen > 90 && slow > 0.024 && dpr > 0.8) {
      seen = 0;
      dpr = Math.max(0.8, dpr * 0.82);
      fit();
    }
  };

  const from = V();
  let gone = false;
  return {
    canvas,
    renderer,
    scene,
    camera,
    get dpr() {
      return dpr;
    },
    resize(w, h) {
      size = [w, h];
      fit();
    },
    /* 天色：a、b 兩顆星球的配色混在一起，k 是 b 佔多少 */
    mood(a, b, k) {
      blend(hemi.color, a.sky, b.sky, k);
      blend(hemi.groundColor, a.ground, b.ground, k);
      blend(key.color, a.key, b.key, k);
      blend(rim.color, a.rim, b.rim, k);
      shine = { from: a.shine.from.map((v, i) => lerp(v, b.shine.from[i], k)) };
      for (const name of ['hemi', 'hemiFar', 'key', 'keyFar', 'rim', 'span'])
        shine[name] = lerp(a.shine[name], b.shine[name], k);
    },
    /* up：0 看整顆星球，1 站在地表。room 是目前最近的房間，close 是離它多近；
       at：照著哪裡；reach：從太空看時要照多大一片（飛行途中要涵蓋兩顆） */
    light({ up, room, close, at, reach }) {
      const far = 1 - up;
      const span = lerp(reach, shine.span, up);
      const deep = Math.max(1, span / WHOLE); // 照得越大，燈要退得越遠
      const cam = key.shadow.camera;
      if (Math.abs(cam.right - span) > 0.2) {
        Object.assign(cam, {
          left: -span,
          right: span,
          top: span,
          bottom: -span,
          near: 1,
          far: 90 * deep,
        });
        cam.updateProjectionMatrix();
        key.shadow.normalBias = 0.04 * deep;
      }
      hemi.intensity = shine.hemi * (1 + far * shine.hemiFar);
      key.intensity = shine.key * (1 + far * shine.keyFar);
      rim.intensity = shine.rim * up + 0.5;
      key.target.position.set(at.x, at.y + lerp(0, R, up), at.z);
      key.position.copy(key.target.position).addScaledVector(from.fromArray(shine.from), deep);
      lamps.forEach((l, i) => {
        room.g.localToWorld(l.position.copy(room.lamps[i]));
        l.intensity = room.power[i] * (i ? room.power1 : 1) * ease(close) * up * 1.5;
      });
    },
    /* blur：移軸模糊的強度；focus：畫面哪個高度是清楚的（0 上、1 下）；seconds：上一幀花多久 */
    render({ blur, focus, seconds }) {
      const k = dpr < 0.95 ? 0 : blur * 1.3;
      for (const p of tilt) {
        p.enabled = k > 0.05;
        p.uniforms.k.value = k;
        p.uniforms.y.value = 1 - focus;
      }
      composer.render();
      pace(seconds);
    },
    /* 第一次出現之前，先把著色器、貼圖、形狀都送進顯示卡，出場時才不會頓 */
    async warm(object) {
      const tiny = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
      const eye = new THREE.PerspectiveCamera(35, 1, 1, 1000);
      eye.position.z = 160; // 整顆都在鏡頭裡
      eye.updateMatrixWorld();
      /* 偷偷讓它出現一下，畫到看不見的地方 */
      const aside = (fn) => {
        if (gone) return undefined;
        const seen = object.visible;
        object.visible = true;
        renderer.setRenderTarget(tiny);
        const result = fn();
        renderer.setRenderTarget(null);
        object.visible = seen;
        return result;
      };
      await aside(() => renderer.compileAsync(object, eye, scene));
      const maps = new Set();
      object.traverse((o) => o.material?.map && maps.add(o.material.map));
      for (const map of maps) {
        await new Promise(requestAnimationFrame); // 一幀一張，不搶畫面
        if (!gone) renderer.initTexture(map);
      }
      aside(() => renderer.render(scene, eye));
      tiny.dispose();
    },
    dispose() {
      gone = true;
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.shadow?.map?.dispose();
        for (const m of [o.material].flat()) {
          m?.map?.dispose();
          m?.dispose();
        }
      });
      for (const p of composer.passes) p.dispose?.();
      composer.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
