// 車輪揚起的沙塵。沙塵留在原地（掛在星球上），車開走後慢慢散掉。
import * as THREE from 'three';
import { PAL, draw, rnd } from '../kit.js';

const COUNT = 46;
const LIFE = 1.9;

const puffTexture = () =>
  draw(128, 128, (g) => {
    let seed = 5;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 40; i++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * 34;
      const [x, y, r] = [64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 10 + rand() * 18];
      const c = g.createRadialGradient(x, y, 0, x, y, r);
      c.addColorStop(0, 'rgba(255,255,255,.17)');
      c.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = c;
      g.fillRect(0, 0, 128, 128);
    }
  });

export function makeDust(parent, radius, z) {
  const map = puffTexture();
  const puffs = Array.from({ length: COUNT }, () => {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map,
        color: PAL.puff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    s.visible = false;
    s.material.rotation = rnd(6);
    parent.add(s);
    return Object.assign(s, { age: LIFE, a: 0, dz: 0, up: 0, size: 1, power: 0 });
  });
  let next = 0;
  let owed = 0;
  /* angle：後輪在星球上的角度；speed：開多快（弧度／秒） */
  return (dt, angle, speed, show) => {
    const fast = Math.min(1, Math.abs(speed) * 2.4);
    owed = show && fast > 0.04 ? owed + dt * (8 + 26 * fast) : 0;
    while (owed > 1) {
      owed -= 1;
      const p = puffs[(next = (next + 1) % COUNT)];
      p.age = 0;
      p.a = angle + rnd(-0.012, 0.012);
      p.dz = (rnd() > 0.5 ? 1 : -1) * 0.7 + rnd(-0.15, 0.15);
      p.up = rnd(0.4, 1);
      p.size = rnd(0.8, 1.35);
      p.power = 0.25 + fast * 0.55;
    }
    for (const p of puffs) {
      p.age += dt;
      p.visible = show && p.age < LIFE;
      if (!p.visible) continue;
      const k = p.age / LIFE;
      const r = radius + 0.15 + Math.sqrt(k) * 0.95 * p.up;
      p.position.set(Math.sin(p.a) * r, Math.cos(p.a) * r, z + p.dz * (1 + k * 0.7));
      p.scale.setScalar((0.35 + Math.sqrt(k) * 1.75) * p.size);
      p.material.opacity = p.power * Math.min(1, p.age * 9) * (1 - k) ** 1.6;
    }
  };
}

/* 遠方的塵捲風：一疊往上變寬的煙，慢慢扭動 */
export function makeDevil(parent, height = 5.5) {
  const map = puffTexture();
  const g = new THREE.Group();
  parent.add(g);
  const N = 26;
  const list = Array.from({ length: N }, (_, i) => {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map, color: PAL.puff, transparent: true, depthWrite: false }),
    );
    s.k = i / (N - 1);
    g.add(s);
    return s;
  });
  g.tick = (t) => {
    for (const s of list) {
      const { k } = s;
      const a = t * 2.6 - k * 9;
      const r = 0.05 + k * k * 0.5;
      const lean = Math.sin(t * 0.5 + k * 2.4) * 0.45 * k;
      s.position.set(Math.cos(a) * r + lean, k * height, Math.sin(a) * r);
      s.scale.setScalar(0.35 + k * k * 1.7);
      s.material.rotation = a * 0.6;
      s.material.opacity = 0.5 * (1 - k * 0.8) * Math.min(1, k * 12 + 0.4);
    }
  };
  return g;
}
