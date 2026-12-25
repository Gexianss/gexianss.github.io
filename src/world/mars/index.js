// 火星：胎痕路、三座帳篷、兩顆馬鈴薯衛星。介面說明見 ../planets.js
import { makeRooms } from '../rooms.js';
import { asteroid, probe } from '../moons.js';
import { camps } from './camps.js';
import { palette } from './palette.js';
import { TRACK_R, makePlanet } from './planet.js';
import { makeTruck } from './truck.js';

export const mars = {
  palette,
  framing: { wide: 25, narrow: 11, lift: 2.05 },
  *build(parent, renderer) {
    const ground = yield* makePlanet(parent);
    yield;
    const rooms = yield* makeRooms(ground, camps);
    const ride = makeTruck(parent, renderer, ground.g);
    yield;
    const moons = [
      asteroid(1.65, 1.3, 1.25, '#a88470'),
      probe(),
      asteroid(1.3, 4.1, 1.12, '#c3a288'),
    ];
    return { ground, rooms, ride, track: TRACK_R, moons };
  },
};
