// 地圖：把真實的經緯度對應到這顆小地球上。
// 對外兩件事：landAt(方向) 這裡是陸地還是海；placeOf(緯度, 經度) 某個城市在小地球的哪個方向。
//
// 小地球的「赤道」是鐵道那一圈，不是真的赤道，所以整張地圖轉過一個角度：
// 從太空看過來的那一面，正中間剛好是台灣附近。
import { V } from '../kit.js';

const FACE = V(-0.389, 0.129, 0.912).normalize(); // 太空那一幕正對鏡頭的方向
const CENTER = { lat: 19, lon: 121 };
const rad = (deg) => (deg * Math.PI) / 180;

const up = V(Math.sin(-1.25), Math.cos(-1.25), 0); // 那一幕畫面上的「上」
const north = up.clone().addScaledVector(FACE, -up.dot(FACE)).normalize();
const east = V().crossVectors(north, FACE).normalize();
const pole = FACE.clone()
  .multiplyScalar(Math.sin(rad(CENTER.lat)))
  .addScaledVector(north, Math.cos(rad(CENTER.lat)));
const zero = FACE.clone()
  .multiplyScalar(Math.cos(rad(CENTER.lat)))
  .addScaledVector(north, -Math.sin(rad(CENTER.lat)));

export function placeOf(lat, lon) {
  const c = Math.cos(rad(lat));
  const a = rad(lon - CENTER.lon);
  return V()
    .addScaledVector(zero, c * Math.cos(a))
    .addScaledVector(east, c * Math.sin(a))
    .addScaledVector(pole, Math.sin(rad(lat)));
}
export const latitude = (d) => (Math.asin(Math.min(1, Math.max(-1, d.dot(pole)))) * 180) / Math.PI;

/* 大陸輪廓，每一點是「經度,緯度」。看得出來是哪裡就好 */
const LANDS = {
  歐亞: '-10,36 -9,43 -2,44 -5,48 2,51 8,54 10,57 5,59 5,62 14,68 25,71 40,67 44,68 60,69 70,73 85,74 105,78 115,74 130,72 150,71 170,70 180,68 178,63 165,60 163,57 157,51 155,58 143,59 136,54 141,52 138,46 131,43 128,40 129.5,35.5 126.5,34.5 126,37.5 124.5,39.7 121,39 121,40.7 118,38.5 122.5,37.2 119,35 122,31 121,28 117,23.7 110,21 106,19 109,14 107,10 104.5,9 102,12.5 100,13 99.5,9 103.5,1.5 101,3 98,9 98,16 94,17 91,22 87,21 80,15 80,10 77,8 73,16 72,21 67,24 57,26 50,30 48,30 52,25 56,26 60,22 55,17 45,13 43,13 39,21 35,28 35,32 36,36 28,36 26,40 23,37 19,41 13,45 18,40 16,38 10,44 3,43 -1,37 -6,36',
  非洲: '-6,35 10,37 11,33 20,31 32,31 35,28 37,21 43,12 51,12 47,4 40,-4 40,-15 35,-20 32,-27 27,-34 19,-35 14,-23 13,-12 9,-1 9,4 -4,5 -8,4 -15,10 -17,15 -16,21 -10,30',
  澳洲: '114,-22 114,-34 118,-35 124,-33 131,-31 136,-35 140,-38 146,-39 150,-37 153,-30 153,-25 146,-19 145,-15 142,-11 141,-17 136,-15 136,-12 131,-11 127,-14 122,-18',
  北美: '-168,66 -156,71 -130,70 -110,68 -95,69 -82,68 -94,59 -82,55 -79,52 -78,60 -65,59 -56,52 -65,47 -70,43 -75,38 -81,31 -80,26 -84,30 -97,27 -97,20 -90,21 -88,16 -83,10 -78,8 -86,12 -105,20 -113,30 -124,40 -124,48 -135,58 -150,60 -162,55 -165,62',
  南美: '-78,8 -62,10 -50,1 -35,-6 -39,-17 -48,-27 -57,-37 -65,-42 -68,-53 -74,-52 -71,-30 -70,-18 -81,-5',
  格陵蘭: '-55,61 -43,60 -22,70 -20,81 -60,81 -68,76 -53,69',
  日本: '130,31 131,34 136,36.5 140,41 141,45.5 145.5,44 142,40 141,35 135,33.5',
  呂宋: '120,18.5 122.3,18.3 122,14 124.5,12.5 120,14',
  民答那峨: '122,8 125.5,9.7 126.5,6.5 124,6',
  婆羅洲: '109,1 113,3 117,7 119,5 117.5,1 116,-4 110,-3',
  蘇門答臘: '95,5.5 98,4 106,-4 105,-6 101,-2',
  爪哇: '105,-6 114,-7 114,-8.8 106,-7.8',
  蘇拉威西: '119,-5 120,1 125,1.5 121,0 123,-4 121,-3',
  新幾內亞: '131,-1 138,-2 146,-6 150,-10 143,-9 138,-8 133,-4',
  紐西蘭: '173,-35 178,-38 175,-41.5 172,-43.5 167,-46 168,-44 173,-40',
  英國: '-5,50 1,51 0,53 -2,57 -5,58 -4,54',
  馬達加斯加: '44,-25 47,-25 50,-15 48,-13 44,-17',
  斯里蘭卡: '80,9.5 82,7 80.3,6',
  海南: '108.7,19 110.5,20 110.3,18.4',
};
// 照比例太小看不到，所以以島的中心放大
const TAIWAN = '121.5,25.3 122,25 121.4,23 120.9,21.9 120.3,22.6 120.1,23.7 120.8,24.7';
const outline = (text) => text.split(' ').map((p) => p.split(',').map(Number));
const enlarge = ([lon, lat]) => [121 + (lon - 121) * 2.3, 23.7 + (lat - 23.7) * 1.9];

/* 畫成一張世界地圖，再用內插查詢 */
const [WIDE, TALL] = [1080, 540];
let chart = null;
function draw() {
  const c = document.createElement('canvas');
  c.width = WIDE;
  c.height = TALL;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000';
  g.fillRect(0, 0, WIDE, TALL);
  g.fillStyle = g.strokeStyle = '#fff';
  g.lineWidth = 3;
  g.lineJoin = 'round';
  for (const land of [...Object.values(LANDS).map(outline), outline(TAIWAN).map(enlarge)]) {
    g.beginPath();
    for (const [lon, lat] of land) g.lineTo(((lon + 180) / 360) * WIDE, ((90 - lat) / 180) * TALL);
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.fillRect(0, ((90 + 69) / 180) * TALL, WIDE, TALL); // 南極
  const { data } = g.getImageData(0, 0, WIDE, TALL);
  return Uint8Array.from({ length: WIDE * TALL }, (_, i) => data[i * 4]);
}

/* 0 是海，1 是陸地，海岸線在 0.5 */
export function landAt(d) {
  chart ||= draw();
  const lon = CENTER.lon + (Math.atan2(d.dot(east), d.dot(zero)) * 180) / Math.PI;
  const x = ((((lon + 180) % 360) + 360) % 360) * (WIDE / 360);
  const y = Math.min(TALL - 2, Math.max(0, ((90 - latitude(d)) / 180) * TALL));
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - i, y - j];
  const at = (a, b) => chart[(j + b) * WIDE + ((i + a) % WIDE)];
  return (
    ((at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v) / 255
  );
}
