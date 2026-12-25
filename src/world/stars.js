// 會流動的星空：每顆星有自己的遠近，鏡頭一動，近的跑得快、遠的跑得慢；停著的時候也慢慢飄。
// 飄出畫面的星會從另一邊的畫面外繞回來，所以往哪裡飛、轉到哪裡都有星星。
import * as THREE from 'three';
import { blend, reduced, softDot } from './kit.js';

const COUNT = 14000;
const NEAR = 260; // 最近的星離鏡頭多遠
const DEEP = 2300; // 最遠的再多這麼多
const BACK = 320; // 鏡頭往後拉的上限
const EDGE = 1.15; // 繞回來的位置比畫面大多少
const LEAN = -0.23; // 那條淡淡的星帶斜多少
const DRIFT = 4; // 停著的時候，一秒飄多遠

const vertexShader = `
  attribute vec4 star; // x、y 在這一層的位置 0～1；z 深度；w 亂數
  uniform vec2 pan, turn, middle;
  uniform float box, back, wide, roll, tilt, time, dpr;
  varying float alpha, warm;
  mat2 rot(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
  void main() {
    float d = star.z + back;
    float side = box * (star.z + ${BACK.toFixed(1)});
    // 畫面中心對到這一層的哪裡，星星就鋪在它四周
    vec2 look = rot(-roll) * (rot(tilt) * middle * d - turn * d + pan);
    vec2 p = look + (fract(star.xy - look / side) - .5) * side;
    p = rot(-tilt) * (rot(roll) * p - pan + turn * d);
    gl_Position = projectionMatrix * vec4(p * wide, -d, 1.);
    gl_Position.z = gl_Position.w * .99999; // 永遠在所有東西後面
    float big = pow(fract(star.w * 91.7), 9.);
    gl_PointSize = (1.9 + big * 3.6) * dpr;
    float twinkle = .82 + .18 * sin(time * (.6 + star.w * 1.7) + star.w * 40.);
    alpha = (.3 + .55 * fract(star.w * 37.3) + big * .4) * twinkle;
    warm = fract(star.w * 13.1);
  }`;
const fragmentShader = `
  uniform sampler2D map;
  uniform vec3 tint;
  uniform float power;
  varying float alpha, warm;
  void main() {
    vec3 c = mix(vec3(.85, .82, .77), tint, step(.72, warm));
    gl_FragColor = vec4(c, texture2D(map, gl_PointCoord).a * alpha * power);
    #include <colorspace_fragment>
  }`;

export function makeStars(scene) {
  const star = new Float32Array(COUNT * 4);
  let seed = 5;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < COUNT; i++) {
    const x = rand();
    let y = rand();
    if (i % 3 === 0) y = (x + 1.1 + (rand() + rand() - 1) * 0.16) % 1; // 星帶
    star.set([x, y, NEAR + rand() ** 1.6 * DEEP, rand()], i * 4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
  geo.setAttribute('star', new THREE.BufferAttribute(star, 4));
  const number = (value = 0) => ({ value });
  const pair = () => ({ value: new THREE.Vector2() });
  const uniforms = {
    map: { value: softDot },
    tint: { value: new THREE.Color() },
    pan: pair(),
    turn: pair(),
    middle: pair(),
    box: number(1),
    back: number(),
    wide: number(1),
    roll: number(),
    tilt: number(),
    time: number(),
    dpr: number(1),
    power: number(1),
  };
  const points = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
    }),
  );
  points.frustumCulled = false;
  points.renderOrder = -5;
  scene.add(points);

  const gone = new THREE.Vector2(); // 之前飛過的距離，加上平常飄的
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  let yaw = 0;
  return {
    mood(a, b, k) {
      blend(uniforms.tint.value, a.star, b.star, k);
    },
    /* 飛到了：這趟的距離記下來，星空才不會跳回去 */
    keep([x, y]) {
      gone.x += x;
      gone.y += y;
    },
    /* half：畫面上下緣是幾倍深度；view：[寬, 高]；middle：畫面中心被推到哪裡（-1～1）；
       roll：整片天轉多少；pan：這趟飛了多遠；back：鏡頭往後拉多少；power：多亮 */
    update({
      camera,
      half,
      view: [w, h],
      middle: [mx, my],
      roll,
      pan: [x, y],
      back,
      power,
      dt,
      time,
      dpr,
    }) {
      const aspect = w / h;
      if (!reduced) gone.x += dt * DRIFT;
      uniforms.pan.value.set(gone.x + x, gone.y + y);
      // 鏡頭轉多少，星空就反著轉多少；轉過背後時角度不能跳一圈
      euler.setFromQuaternion(camera.quaternion);
      const step = euler.y - yaw;
      yaw += step - Math.round(step / (2 * Math.PI)) * 2 * Math.PI;
      const wide = Math.tan((camera.fov * Math.PI) / 360) / half;
      uniforms.wide.value = wide;
      uniforms.turn.value.set(yaw / wide, -euler.x / wide);
      uniforms.tilt.value = euler.z;
      uniforms.roll.value = roll + LEAN;
      uniforms.middle.value.set(mx * half * aspect, my * half);
      // 怎麼轉都要蓋滿畫面，所以用對角線算；星星的密度固定，畫面越大顆數越多
      const wideness = 1 + aspect * aspect;
      uniforms.box.value = 2 * EDGE * half * Math.sqrt(wideness);
      geo.setDrawRange(0, Math.min(COUNT, 2125 * wideness * (aspect < 1 ? 1.6 : 1)));
      uniforms.back.value = Math.min(BACK, back);
      uniforms.time.value = reduced ? 0 : time;
      uniforms.dpr.value = dpr;
      uniforms.power.value = power;
    },
  };
}
