// AI Town — Verified expansion building, plaza, lantern, path & metadata specs (plus_z & minus_z banks, zero river/building overlap)
export const EXTRA_HOUSES = [
  { id: 'n_workshop', label: '西侧工坊', x: -13.8, z: 2.2, w: 4.2, d: 3.4, h: 2.8, rotY: Math.PI * 0.14, roof: 0x5c4a3e, chimney: false },
  { id: 'n_depot', label: '东侧储运仓', x: 13.2, z: 3.2, w: 4.4, d: 3.4, h: 2.7, rotY: -Math.PI * 0.12, roof: 0x4f5a60, chimney: false },
  { id: 'n_school', label: '南坡书屋', x: -5.4, z: 14.2, w: 4.4, d: 3.4, h: 2.5, rotY: 0, roof: 0x56646e, chimney: false },
  { id: 'n_market_s', label: '南市货栈', x: 6.2, z: 14.0, w: 4.4, d: 3.4, h: 2.45, rotY: 0, roof: 0x6b5142, chimney: false },
  { id: 'n_timber_n', label: '北岸伐木坊', x: -11.5, z: -19.5, w: 4.6, d: 3.6, h: 2.65, rotY: 0.12, roof: 0x5c4636, chimney: false },
  { id: 'n_watch_n', label: '北岭瞭望台', x: -3.0, z: -18.8, w: 3.4, d: 3.4, h: 3.80, rotY: -0.08, roof: 0x4b5b66, chimney: false },
  { id: 'n_inn_ne', label: '东北客舍', x: 6.5, z: -18.2, w: 4.8, d: 3.8, h: 2.75, rotY: -0.22, roof: 0x734a3a, chimney: true },
  { id: 'n_orchard_nw', label: '西北果园', x: -18.0, z: -19.8, w: 3.8, d: 3.2, h: 2.3, rotY: 0.22, roof: 0x5d6448, chimney: false },
  { id: 'n_dock_sw', label: '西南码头', x: -14.2, z: 12.6, w: 4.0, d: 3.2, h: 2.4, rotY: 0.18, roof: 0x4f5c63, chimney: false },
  { id: 'n_beacon_ne', label: '东北信标棚', x: 16.5, z: -17.8, w: 3.0, d: 3.0, h: 3.20, rotY: -0.30, roof: 0x4b5862, chimney: false },
  { id: 'n_garden_se', label: '东南花房', x: 14.5, z: 13.4, w: 4.2, d: 3.2, h: 2.30, rotY: -0.15, roof: 0x5d6d54, chimney: false },
];

export const EXTRA_PLAZAS = [
  { id: 'n_south_plaza', label: '南岸小广场', x: 0.5, z: 14.0, w: 2.6, d: 2.6 },
];

export const EXTRA_LANTERNS = [
  { x: -10.8, z: 4.4, light: false },
  { x: 10.2, z: 5.4, light: false },
  { x: 0.5, z: 11.8, light: false },
  { x: -7.2, z: -17.0, light: false },
  { x: 1.8, z: -16.5, light: false },
  { x: 10.0, z: -15.4, light: false },
  { x: -15.0, z: -17.6, light: false },
  { x: -10.6, z: 11.4, light: false },
  { x: 13.8, z: -15.6, light: false },
  { x: 11.2, z: 11.8, light: false },
];

export const EXTRA_PATH_EDGES = [
  { from: 'n_granary', to: 'n_workshop', bank: 'plus_z', points: [[-8.6, 7.4], [-11.2, 4.8], [-13.8, 2.2]] },
  { from: 'n_mill', to: 'n_depot', bank: 'plus_z', points: [[5.8, 7.8], [9.6, 5.4], [13.2, 3.2]] },
  { from: 'n_house_c', to: 'n_depot', bank: 'plus_z', points: [[7.4, -4.2], [10.8, -0.5], [13.2, 3.2]] },
  { from: 'n_granary', to: 'n_school', bank: 'plus_z', points: [[-8.6, 7.4], [-7.0, 10.8], [-5.4, 14.2]] },
  { from: 'n_school', to: 'n_south_plaza', bank: 'plus_z', points: [[-5.4, 14.2], [-2.5, 14.1], [0.5, 14.0]] },
  { from: 'n_south_plaza', to: 'n_market_s', bank: 'plus_z', points: [[0.5, 14.0], [3.4, 14.0], [6.2, 14.0]] },
  { from: 'n_mill', to: 'n_market_s', bank: 'plus_z', points: [[5.8, 7.8], [6.0, 10.9], [6.2, 14.0]] },
  { from: 'bridge_north', to: 'n_watch_n', bank: 'minus_z', points: [[-2.2, -13.08], [-2.6, -15.8], [-3.0, -18.8]] },
  { from: 'n_watch_n', to: 'n_timber_n', bank: 'minus_z', points: [[-3.0, -18.8], [-7.2, -19.2], [-11.5, -19.5]] },
  { from: 'n_watch_n', to: 'n_inn_ne', bank: 'minus_z', points: [[-3.0, -18.8], [1.8, -18.5], [6.5, -18.2]] },
  { from: 'n_inn_ne', to: 'n_gen', bank: 'minus_z', points: [[6.5, -18.2], [10.2, -14.8], [13.5, -11.5]] },
  { from: 'n_timber_n', to: 'n_orchard_nw', bank: 'minus_z', points: [[-11.5, -19.5], [-14.8, -19.65], [-18.0, -19.8]] },
  { from: 'n_workshop', to: 'n_dock_sw', bank: 'plus_z', points: [[-13.8, 2.2], [-14.0, 7.4], [-14.2, 12.6]] },
  { from: 'n_dock_sw', to: 'n_school', bank: 'plus_z', points: [[-14.2, 12.6], [-9.8, 13.4], [-5.4, 14.2]] },
  { from: 'n_gen', to: 'n_beacon_ne', bank: 'minus_z', points: [[13.5, -11.5], [15.0, -14.6], [16.5, -17.8]] },
  { from: 'n_market_s', to: 'n_garden_se', bank: 'plus_z', points: [[6.2, 14.0], [10.35, 13.7], [14.5, 13.4]] },
  { from: 'n_depot', to: 'n_garden_se', bank: 'plus_z', points: [[13.2, 3.2], [13.85, 8.3], [14.5, 13.4]] },
];

export const EXTRA_NODE_META = [
  { node_id: 'n_workshop', label: '西侧工坊', tags: ['workshop', 'utility'], x: -13.8, z: 2.2, neighbors: ['n_granary', 'n_dock_sw'] },
  { node_id: 'n_depot', label: '东侧储运仓', tags: ['storage', 'utility'], x: 13.2, z: 3.2, neighbors: ['n_mill', 'n_house_c', 'n_garden_se'] },
  { node_id: 'n_school', label: '南坡书屋', tags: ['education', 'culture'], x: -5.4, z: 14.2, neighbors: ['n_granary', 'n_south_plaza', 'n_dock_sw'] },
  { node_id: 'n_south_plaza', label: '南岸小广场', tags: ['plaza', 'social'], x: 0.5, z: 14.0, neighbors: ['n_school', 'n_market_s'] },
  { node_id: 'n_market_s', label: '南市货栈', tags: ['market', 'storage'], x: 6.2, z: 14.0, neighbors: ['n_south_plaza', 'n_mill', 'n_garden_se'] },
  { node_id: 'n_timber_n', label: '北岸伐木坊', tags: ['workshop', 'timber'], x: -11.5, z: -19.5, neighbors: ['n_watch_n', 'n_orchard_nw'] },
  { node_id: 'n_watch_n', label: '北岭瞭望台', tags: ['watch', 'landmark'], x: -3.0, z: -18.8, neighbors: ['bridge_north', 'n_timber_n', 'n_inn_ne'] },
  { node_id: 'n_inn_ne', label: '东北客舍', tags: ['inn', 'social'], x: 6.5, z: -18.2, neighbors: ['n_watch_n', 'n_gen'] },
  { node_id: 'n_orchard_nw', label: '西北果园', tags: ['orchard', 'food'], x: -18.0, z: -19.8, neighbors: ['n_timber_n'] },
  { node_id: 'n_dock_sw', label: '西南码头', tags: ['dock', 'transport'], x: -14.2, z: 12.6, neighbors: ['n_workshop', 'n_school'] },
  { node_id: 'n_beacon_ne', label: '东北信标棚', tags: ['landmark', 'watch'], x: 16.5, z: -17.8, neighbors: ['n_gen'] },
  { node_id: 'n_garden_se', label: '东南花房', tags: ['garden', 'social'], x: 14.5, z: 13.4, neighbors: ['n_market_s', 'n_depot'] },
];

export const EXTRA_ZONE_PROPS = [
  { id: 'orch_fence_n1', type: 'fence', x: -18.0, z: -22.2, w: 4.40, d: 0.18, h: 0.85, rotY: 0 },
  { id: 'orch_fence_w1', type: 'fence', x: -20.8, z: -19.8, w: 0.18, d: 3.80, h: 0.85, rotY: 0 },
  { id: 'orch_crate_1', type: 'crate', x: -17.0, z: -17.5, w: 0.55, d: 0.55, h: 0.46, yOff: 0, rotY: 0.18 },
  { id: 'orch_crate_2', type: 'crate', x: -16.3, z: -17.4, w: 0.48, d: 0.48, h: 0.38, yOff: 0, rotY: -0.22 },
  { id: 'dock_deck_s', type: 'deck', x: -14.2, z: 15.1, w: 4.20, d: 1.40, h: 0.14, yOff: 0, rotY: 0 },
  { id: 'dock_crate_1', type: 'crate', x: -15.6, z: 15.0, w: 0.65, d: 0.65, h: 0.55, yOff: 0.14, rotY: 0.12 },
  { id: 'dock_crate_2', type: 'crate', x: -14.8, z: 15.2, w: 0.56, d: 0.56, h: 0.46, yOff: 0.14, rotY: -0.15 },
  { id: 'dock_crate_3', type: 'crate', x: -15.6, z: 15.0, w: 0.44, d: 0.44, h: 0.40, yOff: 0.69, rotY: 0.35 },
  { id: 'beacon_deck_s', type: 'deck', x: 16.5, z: -15.6, w: 3.20, d: 1.20, h: 0.14, yOff: 0, rotY: 0 },
  { id: 'beacon_crate_1', type: 'crate', x: 17.6, z: -15.5, w: 0.52, d: 0.52, h: 0.44, yOff: 0.14, rotY: 0.20 },
  { id: 'garden_fence_e', type: 'fence', x: 17.3, z: 13.4, w: 0.18, d: 3.60, h: 0.80, yOff: 0, rotY: 0 },
  { id: 'garden_crate_1', type: 'crate', x: 16.2, z: 15.6, w: 0.54, d: 0.54, h: 0.42, yOff: 0, rotY: -0.18 },
  { id: 'watch_fence_w',  type: 'fence', x: -5.2,  z: -18.8, w: 0.18, d: 2.80, h: 0.78, yOff: 0,    rotY: 0 },
  { id: 'watch_crate_1',  type: 'crate', x: -0.8,  z: -16.6, w: 0.48, d: 0.48, h: 0.40, yOff: 0,    rotY: 0.25 },
  { id: 'garden_bench_s', type: 'deck',  x: 13.8,  z:  15.7, w: 1.80, d: 0.52, h: 0.42, yOff: 0,    rotY: 0 },
  { id: 'orch_bench_e',   type: 'deck',  x: -15.3, z: -21.2, w: 0.52, d: 1.60, h: 0.42, yOff: 0,    rotY: 0 },
  { id: 'beacon_fence_n', type: 'fence', x: 16.5,  z: -19.9, w: 2.80, d: 0.18, h: 0.75, yOff: 0,    rotY: 0 },
  { id: 'dock_crate_4',   type: 'crate', x: -12.6, z:  15.1, w: 0.50, d: 0.50, h: 0.36, yOff: 0.14, rotY: -0.18 },
  { id: 'dock_barrel_1',     type: 'barrel', x: -13.4, z:  15.2, w: 0.52, d: 0.52, h: 0.66, yOff: 0.14, rotY: 0.1 },
  { id: 'workshop_barrel_1', type: 'barrel', x: -11.2, z:   2.8, w: 0.54, d: 0.54, h: 0.68, yOff: 0,    rotY: 0.3 },
  { id: 'orch_barrel_1',     type: 'barrel', x: -15.6, z: -18.0, w: 0.50, d: 0.50, h: 0.64, yOff: 0,    rotY: 0.2 },
  { id: 'garden_barrel_1',   type: 'barrel', x:  15.2, z:  15.7, w: 0.48, d: 0.48, h: 0.62, yOff: 0,    rotY: 0.4 },
  { id: 'inn_barrel_1',      type: 'barrel', x:   9.4, z: -17.6, w: 0.52, d: 0.52, h: 0.68, yOff: 0,    rotY: 0.0 },
];
