// 地球的配色。介面的主色在 src/styles/tokens.css，light／main 要跟它一致。
// 地球的天是藍的、夕陽是橘的，跟火星剛好相反
export const palette = {
  // 家具、招牌、螢幕：由淺到深
  glass: '#dfe8fb',
  wash: '#c3d2ee',
  tint: '#a9c1f2',
  shelf: '#9fb4de',
  light: '#7e9cd8',
  leaf: '#4c6cad',
  main: '#2d4d8e',
  rug: '#23315a',
  deep: '#1c2747',
  code: '#1b2136',
  screen: '#141a2b',
  lightRGB: '126,156,216',
  mainRGB: '45,77,142',
  // 地表
  sea: '#1a2f63',
  shore: '#8fa9cf',
  land: '#4d6a80',
  hill: '#8fa9b4',
  ice: '#dfe7f5',
  outdoor: {
    tree: '#5b86b0',
    tree2: '#3a6390',
    wall: '#cfc8ba',
    roof: '#2a3a66',
    cloud: '#d3dcf0',
    rail: '#a49d8d',
    stone: '#6a645a',
  },
  // 天空與光
  mid: '#212a49',
  low: '#3b4f86',
  halo: '#ffc08a',
  sun: '#fff0d8',
  star: '#a9c1f2',
  arm: '#edeae3',
  twin: '#ff9a6b', // 天上那顆小點：另一顆星球
  sky: '#c3d0f5',
  ground: '#4a4f6b',
  key: '#ffe9d2',
  rim: '#ffbf85',
  orbit: '#7e9cd8',
  // 各盞燈多亮；Far 結尾的是從太空看時再加多少
  shine: {
    hemi: 0.85,
    hemiFar: 0.9,
    key: 1.9,
    keyFar: 0.6,
    rim: 1.1,
    from: [-15, 24, 21],
    span: 13.5,
  },
  // 光暈、大氣、煙
  glow: '#7e9cd8',
  pale: '#dfe8ff',
  air: '#7e9cd8',
  smoke: '#b4c0dc',
  hot: '#f4f3ee',
};
