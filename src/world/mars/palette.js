// 火星的配色。介面的主色在 src/styles/tokens.css，light／main 要跟它一致。
// 火星的天是紅的、夕陽是藍的，跟地球剛好相反
export const palette = {
  glass: '#fbeadd',
  wash: '#f0cdb4',
  tint: '#ffc79f',
  shelf: '#deb196',
  light: '#e8935f',
  leaf: '#8b6a42',
  main: '#9c4426',
  rug: '#4d2417',
  deep: '#3d1c13',
  code: '#2a1814',
  screen: '#231511',
  lightRGB: '232,147,95',
  mainRGB: '156,68,38',
  // 地表，由暗到亮
  basalt: '#4a241a',
  rust: '#9e4526',
  ochre: '#c0683a',
  dust: '#e0a274',
  strata: ['#8a3a22', '#b3562f', '#9c4527', '#cf7a48', '#7a3320'], // 岩柱的水平岩層
  road: '232,164,112',
  rut: '58,21,11', // 胎痕
  outdoor: { rock: '#8c4229', rockD: '#5f2c1d', tent: '#e6dac4', band: '#9c4426' },
  mid: '#3d2119',
  low: '#7d4229',
  halo: '#7e9cd8',
  sun: '#e8f0ff',
  star: '#f2cfb4',
  arm: '#e8a987',
  twin: '#a9c8ff',
  sky: '#e9b99a',
  ground: '#6e3420',
  key: '#ffd6ae',
  rim: '#9dbcff',
  orbit: '#e0a274',
  // 各盞燈多亮；Far 結尾的是從太空看時再加多少
  shine: {
    hemi: 0.8,
    hemiFar: 1.1,
    key: 2.3,
    keyFar: 0.5,
    rim: 1.5,
    from: [-20, 19, 21],
    span: 15,
  },
  lit: '#ff9d57', // 帆布透出來的光
  env: ['#2a2f45', '#8a7f8a', '#ffe6cf', '#e8a67a', '#8d452a', '#3a1c13'], // 車身反射的天色，由上到下
  glow: '#e8743e',
  pale: '#ffe2c8',
  air: '#e9986a',
  puff: '#cf8a5e',
  smoke: '#c99b80',
  hot: '#fff0df',
};
