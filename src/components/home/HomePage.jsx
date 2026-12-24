import { useState } from 'react';
import PlanetHome from './PlanetHome.jsx';
import ClassicHome from './ClassicHome.jsx';

// 只有軟體模擬、沒有硬體加速時也算跑不動：3D 會慢到整頁卡住
function hasFastWebGL() {
  try {
    const gl = document
      .createElement('canvas')
      .getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

// 首頁：跑得動 WebGL 就看 3D 世界，不行就看平面版
export default function HomePage() {
  const [flat, setFlat] = useState(() => !hasFastWebGL());
  return flat ? <ClassicHome /> : <PlanetHome onFail={() => setFlat(true)} />;
}
