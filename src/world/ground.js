// 兩顆星球共用的地面：把一顆球捏出地形、把東西擺到球面上
import * as THREE from 'three';
import { PAL, V, clamp, ease, group, lerp, mesh } from './kit.js';

export const R = 20;
export const TRACK_Z = 5.0; // 列車／皮卡走的那一圈
export const ROOM_AT = [0, 1.25, 2.5]; // 三站在赤道上的角度

export const near = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/* 值雜訊 */
export const hash = (x, y, z) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
export const noise = (x, y, z) => {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const k = Math.floor(z);
  const u = ease(x - i);
  const v = ease(y - j);
  const w = ease(z - k);
  const m = (a, b, c) => hash(i + a, j + b, k + c);
  return lerp(
    lerp(lerp(m(0, 0, 0), m(1, 0, 0), u), lerp(m(0, 1, 0), m(1, 1, 0), u), v),
    lerp(lerp(m(0, 0, 1), m(1, 0, 1), u), lerp(m(0, 1, 1), m(1, 1, 1), u), v),
    w,
  );
};

/* 球面座標：a 是赤道角度，z 是前後 */
export const dirOf = (a, z, out = V()) => {
  const c = Math.sqrt(1 - (z / R) ** 2);
  return out.set(c * Math.sin(a), c * Math.cos(a), z / R);
};
/* 赤道這一圈一定是平地，路和三站才放得下。回傳 0～1 */
export const beltAt = (d) => clamp((8.3 - Math.abs(d.z * R - 0.5)) / 2.2);

const BATCH = 24000; // 捏幾個頂點就先喘口氣

/**
 * 分步執行（generator）：捏地形很花時間，每個 yield 都可以先讓畫面更新。
 * @param {object} o
 * @param {(d: THREE.Vector3) => number} o.heightAt 單位方向 → 離標準球面多高
 * @param {(color: THREE.Color, d: THREE.Vector3, h: number) => void} o.paint 每一片三角形的顏色
 */
export function* makeGround(scene, { heightAt, paint, detail = 60 }) {
  const g = group(scene);
  const geo = new THREE.IcosahedronGeometry(R, detail);
  const pos = geo.attributes.position;
  const hs = new Float32Array(pos.count);
  const d = V();
  const seen = new Map(); // 三角形不共用頂點，同一點只算一次
  for (let i = 0; i < pos.count; i++) {
    if (i % BATCH === 0) yield;
    d.fromBufferAttribute(pos, i).normalize();
    const id = `${d.x.toFixed(4)},${d.y.toFixed(4)},${d.z.toFixed(4)}`;
    if (!seen.has(id)) seen.set(id, heightAt(d));
    hs[i] = seen.get(id);
    d.multiplyScalar(R + hs[i]);
    pos.setXYZ(i, d.x, d.y, d.z);
  }
  geo.computeVertexNormals();
  yield;
  const col = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
  geo.setAttribute('color', col);
  const color = new THREE.Color();
  for (let i = 0; i < hs.length; i += 3) {
    if (i % BATCH === 0) yield;
    d.fromBufferAttribute(pos, i).normalize();
    paint(color, d, (hs[i] + hs[i + 1] + hs[i + 2]) / 3);
    const j = 0.95 + hash(i, 1, 2) * 0.1;
    for (let k = 0; k < 3; k++) col.setXYZ(i + k, color.r * j, color.g * j, color.b * j);
  }
  mesh(
    g,
    geo,
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.97 }),
  );

  const Y = V(0, 1, 0);
  const q = new THREE.Quaternion();
  const dir = V();
  /* 把 o 放到球面上；upright 時站直，不跟著地面往前後傾 */
  const spot = (o, a, z, lift = 0, yaw = 0, upright = false) => {
    dirOf(a, z, dir);
    o.position.copy(dir).multiplyScalar(R + heightAt(dir) + lift);
    if (upright) dir.set(Math.sin(a), Math.cos(a), 0);
    o.quaternion.copy(q.setFromUnitVectors(Y, dir));
    o.rotateY(yaw);
    return o;
  };
  /* 大量重複的小東西一次畫完：list 裡每個函式負責把 pen 擺好位置 */
  const pen = new THREE.Object3D();
  const many = (geo2, mat, list, cast = true) => {
    const m = new THREE.InstancedMesh(geo2, mat, list.length);
    list.forEach((put, i) => {
      pen.scale.set(1, 1, 1);
      put();
      pen.updateMatrix();
      m.setMatrixAt(i, pen.matrix);
    });
    m.castShadow = cast;
    m.receiveShadow = true;
    m.frustumCulled = false;
    g.add(m);
    return m;
  };
  return { g, spot, pen, many };
}

/* 大氣：星球邊緣一圈薄光 */
export function makeAir(scene, size = 1.13) {
  const air = new THREE.Mesh(
    new THREE.SphereGeometry(R * size, 64, 48),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      uniforms: { c: { value: new THREE.Color(PAL.air) } },
      vertexShader:
        'varying vec3 n,v; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
      fragmentShader:
        'varying vec3 n,v; uniform vec3 c; void main(){ float f=pow(clamp(-dot(n,v),0.,1.)*1.9,3.2); gl_FragColor=vec4(c,clamp(f,0.,1.));\n#include <colorspace_fragment>\n}',
    }),
  );
  scene.add(air);
  return air;
}

/* 離開星球後沿著航線飛：u 是航線上的位置，o 的車頭朝 +x */
const tangent = V();
export function flyAlong(o, curve, u, tilt = 0) {
  curve.getPoint(u, o.position);
  curve.getTangent(u, tangent);
  const flat = Math.hypot(tangent.x, tangent.y);
  o.rotation.set(tilt, -Math.atan2(tangent.z, flat) * 0.4, Math.atan2(tangent.y, tangent.x));
}
