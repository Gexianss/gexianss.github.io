// 地球：鐵道、三間房子、月球。介面說明見 ../planets.js
import { makeRooms } from '../rooms.js';
import { moon, probe, station } from '../moons.js';
import { houses } from './houses.js';
import { palette } from './palette.js';
import { TRACK_R, makePlanet } from './planet.js';
import { makeTrain } from './train.js';

export const earth = {
  palette,
  framing: { wide: 21.5, narrow: 9.6, lift: 2.35 },
  *build(parent) {
    const ground = yield* makePlanet(parent);
    yield;
    const rooms = yield* makeRooms(ground, houses);
    const ride = makeTrain(parent);
    yield;
    return { ground, rooms, ride, track: TRACK_R, moons: [moon(1.7), station(), probe()] };
  },
};
