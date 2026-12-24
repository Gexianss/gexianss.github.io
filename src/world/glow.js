// 句點的光暈：遠看時星球就是名字後面那個「。」，外面一團慢慢飄的藍霧，沒有實心的邊。
// 一張永遠面向鏡頭的平面，形狀全部由著色器畫。
import * as THREE from 'three';
import { PAL } from './kit.js';
import { R } from './planet.js';

const REACH = 9; // 霧最遠畫到星球半徑的幾倍

const vertexShader = `
  varying vec2 q;
  void main() {
    q = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`;

const fragmentShader = `
  varying vec2 q;
  uniform vec3 tint, pale;
  uniform float time, power;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float cloud(vec2 p) {
    return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15;
  }

  void main() {
    float d = length(q) * ${REACH.toFixed(1)}; // 以星球半徑為單位的距離
    float outside = max(d - 1., 0.);

    // 一團一團的霧，離星球越遠濃淡差越多
    vec2 dir = q / max(length(q), .0001);
    float m = cloud(q * 5.5 + dir * .5 + vec2(-time * .05, time * .035) + 9.);
    float veil = mix(1., .3 + m * 1.45, .75 * smoothstep(1., 2.6, d));
    float fog = (exp(-outside * .62) * .34 + exp(-outside * outside * .9) * .24) * veil;

    // 星球本身也微微發亮，邊緣最亮
    float body = smoothstep(1.35, .5, d);
    float rim = exp(-pow((d - 1.02) / .34, 2.)) * .1;
    float a = mix(fog, .3 * (.55 + .45 * d * d), body) + rim;
    a *= smoothstep(${REACH.toFixed(1)}, ${(REACH * 0.55).toFixed(2)}, d) * power;

    vec3 c = mix(tint, pale, clamp(rim * .8 + exp(-outside * 2.) * .22, 0., 1.));
    a += (hash(gl_FragCoord.xy) - .5) * .012 * step(.004, a); // 打散漸層的色階
    gl_FragColor = vec4(c * max(a, 0.), 1.);
    #include <colorspace_fragment>
  }`;

export function makeGlow(scene) {
  const uniforms = {
    tint: { value: new THREE.Color(PAL.accent) },
    pale: { value: new THREE.Color('#dfe8ff') },
    time: { value: 0 },
    power: { value: 0 },
  };
  const fog = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  fog.scale.setScalar(R * REACH);
  fog.renderOrder = 5;
  fog.frustumCulled = false;
  scene.add(fog);

  /* power：0 近看時沒有，1 遠看成一個點 */
  return (camera, power, time) => {
    fog.visible = power > 0.004;
    if (!fog.visible) return;
    fog.quaternion.copy(camera.quaternion);
    uniforms.time.value = time;
    uniforms.power.value = power * (1 + Math.sin(time * 1.5) * 0.1); // 很慢的呼吸
  };
}
