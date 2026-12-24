// 換星球轉場要用的素材。首頁閒下來時先 prepare()，按下去的那一刻才不會卡。
export const photo = (name) => `${import.meta.env.BASE_URL}planets/${name}.webp`;

let streaks = null; // 星光圖的網址，整個網站只畫一次

/* 高速前進時的星光：從消失點往外拉的細線 */
function drawStreaks() {
  const size = 1400;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  g.translate(size / 2, size / 2);
  g.lineCap = 'round';
  for (let i = 0; i < 190; i++) {
    const random = (n) => Math.abs((Math.sin((i + 1) * n) * 43758.5453) % 1);
    const angle = i * 2.39996 + random(12.9);
    const near = 70 + random(78.2) * 560;
    const far = near * (1.1 + random(37.7) * 0.22);
    const [x, y] = [Math.cos(angle), Math.sin(angle)];
    const line = g.createLinearGradient(x * near, y * near, x * far, y * far);
    line.addColorStop(0, 'rgba(237,234,227,0)');
    line.addColorStop(1, `rgba(237,234,227,${0.25 + random(5.3) * 0.6})`);
    g.strokeStyle = line;
    g.lineWidth = 0.7 + random(91.7) * 1.6;
    g.beginPath();
    g.moveTo(x * near, y * near);
    g.lineTo(x * far, y * far);
    g.stroke();
  }
  return new Promise((done) => canvas.toBlob((blob) => done(URL.createObjectURL(blob))));
}

/* from、to：從哪一顆飛到哪一顆 */
export async function prepare(from, to) {
  streaks ??= drawStreaks();
  const load = (src) => {
    const img = new Image();
    img.src = src;
    return img.decode().catch(() => {}); // 沒載到就算了，轉場少一張圖而已
  };
  streaks = await streaks;
  await Promise.all([load(streaks), load(photo(`${from}-ride`)), load(photo(to))]);
}

/* 還沒準備好時是 none，轉場照樣能播 */
export const streaksUrl = () => (typeof streaks === 'string' ? `url(${streaks})` : 'none');
