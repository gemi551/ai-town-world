/**
 * FND-02: Warm morning valley palette, world scale, and resident metadata.
 */

export const PALETTE = Object.freeze({
  skyTop: '#8ec5fc',
  skyHorizon: '#fef3d6',
  grassLight: '#789652',
  grassBase: '#6f8f4e',
  grassSlope: '#5a7342',
  pineDark: '#2f4f33',
  pineMid: '#3d5c3a',
  pineLight: '#4c7246',
  wood: '#6e4b30',
  woodDark: '#4e3623',
  plaster: '#e6dec8',
  roofMain: '#5a4638',
  roofWarm: '#7d4a3a',
  roofSlate: '#4f595e',
  riverDeep: '#2f7fa3',
  riverMid: '#3b87a8',
  riverBed: '#8c7a5b',
  windowGlow: '#ffcf70',
  brass: '#d4a64a',
  stoneLight: '#9a9488',
  stoneMid: '#827d73',
  skin: '#f0ccb0',
  boot: '#3d2e24',
  fog: '#cfe0ea',
});

export const WORLD_SCALE = Object.freeze({
  unitMeters: 1,
  charHeight: 1.72,
  eyeLevel: 1.52,
  doorHeight: 1.82,
});

export const RESIDENT_META = Object.freeze({
  c_chen: Object.freeze({
    name: '陈工',
    coat: '#3d6080',
    accent: '#b8c7d6',
    tool: 'wrench',
  }),
  c_lin: Object.freeze({
    name: '林伯',
    coat: '#6d5640',
    accent: '#c9b89b',
    tool: 'cane',
    brow: '#b5b2aa',
  }),
  c_su: Object.freeze({
    name: '苏姨',
    coat: '#c2765c',
    accent: '#f2e2ce',
    tool: 'basket',
  }),
  c_ye: Object.freeze({
    name: '阿野',
    coat: '#486b54',
    accent: '#d4c39a',
    tool: 'sketchbook',
  }),
  c_zhou: Object.freeze({
    name: '周账房',
    coat: '#4a4f66',
    accent: '#dcd6c8',
    tool: 'abacus',
    brow: '#2e2620',
  }),
});

export function getResidentName(id) {
  if (typeof id !== 'string') return '居民';
  const key = id.trim();
  if (!key) return '居民';
  if (Object.prototype.hasOwnProperty.call(RESIDENT_META, key)) {
    return RESIDENT_META[key].name;
  }
  return key.startsWith('c_') ? '居民' : key;
}
