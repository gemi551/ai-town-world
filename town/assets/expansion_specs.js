// AI Town — Verified expansion building, plaza, lantern, path & metadata specs (plus_z bank, zero river/building overlap)
export const EXTRA_HOUSES = [
  { id: 'n_workshop', label: '西侧工坊', x: -13.8, z: 2.2, w: 4.2, d: 3.4, h: 2.8, rotY: Math.PI * 0.14, roof: 0x5c4a3e, chimney: false },
  { id: 'n_depot', label: '东侧储运仓', x: 13.2, z: 3.2, w: 4.4, d: 3.4, h: 2.7, rotY: -Math.PI * 0.12, roof: 0x4f5a60, chimney: false },
  { id: 'n_school', label: '南坡书屋', x: -5.4, z: 14.2, w: 4.4, d: 3.4, h: 2.5, rotY: 0, roof: 0x56646e, chimney: false },
  { id: 'n_market_s', label: '南市货栈', x: 6.2, z: 14.0, w: 4.4, d: 3.4, h: 2.45, rotY: 0, roof: 0x6b5142, chimney: false },
];

export const EXTRA_PLAZAS = [
  { id: 'n_south_plaza', label: '南岸小广场', x: 0.5, z: 14.0, w: 2.6, d: 2.6 },
];

export const EXTRA_LANTERNS = [
  { x: -10.8, z: 4.4, light: false },
  { x: 10.2, z: 5.4, light: false },
  { x: 0.5, z: 11.8, light: false },
];

export const EXTRA_PATH_EDGES = [
  { from: 'n_granary', to: 'n_workshop', bank: 'plus_z', points: [[-8.6, 7.4], [-11.2, 4.8], [-13.8, 2.2]] },
  { from: 'n_mill', to: 'n_depot', bank: 'plus_z', points: [[5.8, 7.8], [9.6, 5.4], [13.2, 3.2]] },
  { from: 'n_house_c', to: 'n_depot', bank: 'plus_z', points: [[7.4, -4.2], [10.8, -0.5], [13.2, 3.2]] },
  { from: 'n_granary', to: 'n_school', bank: 'plus_z', points: [[-8.6, 7.4], [-7.0, 10.8], [-5.4, 14.2]] },
  { from: 'n_school', to: 'n_south_plaza', bank: 'plus_z', points: [[-5.4, 14.2], [-2.5, 14.1], [0.5, 14.0]] },
  { from: 'n_south_plaza', to: 'n_market_s', bank: 'plus_z', points: [[0.5, 14.0], [3.4, 14.0], [6.2, 14.0]] },
  { from: 'n_mill', to: 'n_market_s', bank: 'plus_z', points: [[5.8, 7.8], [6.0, 10.9], [6.2, 14.0]] },
];

export const EXTRA_NODE_META = [
  { node_id: 'n_workshop', label: '西侧工坊', tags: ['workshop', 'utility'], x: -13.8, z: 2.2, neighbors: ['n_granary'] },
  { node_id: 'n_depot', label: '东侧储运仓', tags: ['storage', 'utility'], x: 13.2, z: 3.2, neighbors: ['n_mill', 'n_house_c'] },
  { node_id: 'n_school', label: '南坡书屋', tags: ['education', 'culture'], x: -5.4, z: 14.2, neighbors: ['n_granary', 'n_south_plaza'] },
  { node_id: 'n_south_plaza', label: '南岸小广场', tags: ['plaza', 'social'], x: 0.5, z: 14.0, neighbors: ['n_school', 'n_market_s'] },
  { node_id: 'n_market_s', label: '南市货栈', tags: ['market', 'storage'], x: 6.2, z: 14.0, neighbors: ['n_south_plaza', 'n_mill'] },
];
