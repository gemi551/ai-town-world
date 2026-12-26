// AI Town — Verified expansion building, path & metadata specs (plus_z bank, zero river/building overlap)
export const EXTRA_HOUSES = [
  { id: 'n_workshop', label: '西侧工坊', x: -13.8, z: 2.2, w: 4.2, d: 3.4, h: 2.8, rotY: Math.PI * 0.14, roof: 0x5c4a3e, chimney: false },
  { id: 'n_depot', label: '东侧储运仓', x: 13.2, z: 3.2, w: 4.4, d: 3.4, h: 2.7, rotY: -Math.PI * 0.12, roof: 0x4f5a60, chimney: false },
];

export const EXTRA_PATH_EDGES = [
  { from: 'n_granary', to: 'n_workshop', bank: 'plus_z', points: [[-8.6, 7.4], [-11.2, 4.8], [-13.8, 2.2]] },
  { from: 'n_mill', to: 'n_depot', bank: 'plus_z', points: [[5.8, 7.8], [9.6, 5.4], [13.2, 3.2]] },
  { from: 'n_house_c', to: 'n_depot', bank: 'plus_z', points: [[7.4, -4.2], [10.8, -0.5], [13.2, 3.2]] },
];

export const EXTRA_NODE_META = [
  { node_id: 'n_workshop', label: '西侧工坊', tags: ['workshop', 'utility'], x: -13.8, z: 2.2, neighbors: ['n_granary'] },
  { node_id: 'n_depot', label: '东侧储运仓', tags: ['storage', 'utility'], x: 13.2, z: 3.2, neighbors: ['n_mill', 'n_house_c'] },
];
