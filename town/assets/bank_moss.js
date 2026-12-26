// Damp riverbank moss pads module for AI Town (aligned to anchors.js)
import { getRiverCenterZ, getRiverHalfWidth, sampleGroundY } from './anchors.js';

const MOSS_SPECS = [
  { x: -6.9, side: 1, sx: 1.15, sy: 0.78, ry: 0.3 },
  { x: -4.2, side: -1, sx: 1.0, sy: 0.72, ry: -0.4 },
  { x: 0.8, side: 1, sx: 1.22, sy: 0.82, ry: 0.5 },
  { x: 6.9, side: -1, sx: 0.96, sy: 0.74, ry: -0.25 },
];

// 5-state palette: day / dusk / blackout / flood / flood+blackout
const LOOK = {
  day: [0x56744c, 0.86, 0.82],
  dusk: [0x42563c, 0.84, 0.84],
  blackout: [0x22302b, 0.82, 0.88],
  flood: [0x2d4630, 0.42, 0.9],
  floodBlackout: [0x182622, 0.38, 0.92],
};

const normMode = (m) => (m === 'flood' || m === 'blackout' ? m : 'normal');
const clamp01 = (v) => { const n = Number(v); return Number.isFinite(n) ? (n < 0 ? 0 : n > 1 ? 1 : n) : 0; };
const pickLook = (s) => s.flood && s.blackout ? LOOK.floodBlackout : s.flood ? LOOK.flood : s.blackout ? LOOK.blackout : s.dusk ? LOOK.dusk : LOOK.day;
const setHex = (mat, hex) => {
  if (!mat) return;
  if (mat.color?.setHex) mat.color.setHex(hex);
  else if (mat.color?.set) mat.color.set(hex);
  else mat.color = hex;
};

export function buildBankMoss(THREE, scene, opts = {}) {
  const state = { flood: false, blackout: false, dusk: Boolean(opts?.dusk) };
  const initM = normMode(opts?.mode);
  if (initM === 'flood') state.flood = true;
  if (initM === 'blackout') state.blackout = true;
  let level = clamp01(opts?.level ?? (state.flood ? 1 : 0)), lastT = 0, disposed = false;

  const getMode = () => (state.flood ? 'flood' : state.blackout ? 'blackout' : 'normal');
  const setDusk = (f) => { state.dusk = Boolean(f); apply(); return state.dusk; };
  const setLevel = (l = 0) => { level = clamp01(l); state.flood = level > 0.5; apply(); return level; };
  const setMode = (m) => {
    const nm = normMode(m);
    state.flood = nm === 'flood'; state.blackout = nm === 'blackout';
    if (nm === 'flood' && level < 0.5) level = 1;
    if (nm === 'normal') level = 0;
    apply(); return getMode();
  };
  const setState = (n = {}) => {
    if (n && typeof n === 'object') {
      if ('flood' in n) state.flood = Boolean(n.flood);
      if ('blackout' in n) state.blackout = Boolean(n.blackout);
      if ('dusk' in n) state.dusk = Boolean(n.dusk);
    }
    apply(); return { ...state };
  };
  let apply = () => {};

  if (
    !THREE || !scene ||
    typeof THREE.Group !== 'function' ||
    typeof THREE.Mesh !== 'function' ||
    typeof THREE.CircleGeometry !== 'function' ||
    typeof THREE.MeshStandardMaterial !== 'function'
  ) {
    return { group: null, count: 0, update(t = 0) { lastT = Number(t) || 0; }, setMode, setDusk, setLevel, setState, dispose() { disposed = true; } };
  }

  const cZ = typeof opts?.getRiverCenterZ === 'function' ? opts.getRiverCenterZ : getRiverCenterZ;
  const hW = typeof opts?.getRiverHalfWidth === 'function' ? opts.getRiverHalfWidth : getRiverHalfWidth;
  const gY = typeof opts?.sampleGroundY === 'function' ? opts.sampleGroundY : sampleGroundY;

  const group = new THREE.Group();
  group.name = 'bank_moss_group';
  const geo = new THREE.CircleGeometry(0.42, 12);
  const [c0, r0, o0] = pickLook(state);
  const mat = new THREE.MeshStandardMaterial({ color: c0, roughness: r0, metalness: 0, transparent: true, opacity: o0, depthWrite: false });

  const useInstanced =
    typeof THREE.InstancedMesh === 'function' && typeof THREE.Matrix4 === 'function';
  let im = null;

  if (useInstanced) {
    im = new THREE.InstancedMesh(geo, mat, MOSS_SPECS.length);
    im.name = 'bank_moss_instanced';
    im.castShadow = false;
    im.receiveShadow = true;

    const tmpMat = new THREE.Matrix4();
    const canCompose =
      typeof tmpMat.compose === 'function' &&
      typeof THREE.Vector3 === 'function' &&
      typeof THREE.Quaternion === 'function' &&
      typeof THREE.Euler === 'function';
    const tmpPos = canCompose ? new THREE.Vector3() : null;
    const tmpQuat = canCompose ? new THREE.Quaternion() : null;
    const tmpEuler = typeof THREE.Euler === 'function' ? new THREE.Euler() : null;
    const tmpScale = canCompose ? new THREE.Vector3() : null;

    for (let i = 0; i < MOSS_SPECS.length; i++) {
      const s = MOSS_SPECS[i];
      const z = cZ(s.x) + s.side * (hW(s.x) + 0.25);
      const y = gY(s.x, z) + 0.025;
      if (canCompose) {
        tmpPos.set(s.x, y, z);
        tmpEuler.set(-Math.PI / 2, 0, s.ry);
        tmpQuat.setFromEuler(tmpEuler);
        tmpScale.set(s.sx, s.sy, 1);
        tmpMat.compose(tmpPos, tmpQuat, tmpScale);
      } else if (typeof tmpMat.makeRotationFromEuler === 'function' && tmpEuler) {
        tmpEuler.set(-Math.PI / 2, 0, s.ry);
        tmpMat.makeRotationFromEuler(tmpEuler);
        tmpMat.setPosition?.(s.x, y, z);
      } else if (typeof tmpMat.makeTranslation === 'function') {
        tmpMat.makeTranslation(s.x, y, z);
      } else {
        tmpMat.setPosition?.(s.x, y, z);
      }
      im.setMatrixAt(i, tmpMat);
    }
    if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
    group.add(im);
  } else {
    for (let i = 0; i < MOSS_SPECS.length; i++) {
      const s = MOSS_SPECS[i];
      const z = cZ(s.x) + s.side * (hW(s.x) + 0.25);
      const m = new THREE.Mesh(geo, mat);
      m.name = `bank_moss_${i}`;
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = s.ry;
      m.scale?.set?.(s.sx, s.sy, 1);
      m.position.set(s.x, gY(s.x, z) + 0.025, z);
      m.castShadow = false;
      m.receiveShadow = true;
      group.add(m);
    }
  }

  apply = () => {
    if (disposed) return;
    const [hex, baseR, opacity] = pickLook(state);
    setHex(mat, hex);
    const sheen = state.flood ? 0.02 * Math.sin(lastT * 1.1) : 0;
    mat.roughness = Number(Math.max(0.28, Math.min(0.95, baseR - level * 0.08 + sheen)).toFixed(3));
    mat.opacity = opacity;
  };
  const update = (t = 0) => { if (disposed) return; lastT = Number(t) || 0; apply(); };
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    scene.remove?.(group);
    im?.dispose?.();
    geo.dispose?.();
    mat.dispose?.();
    im = null;
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  scene.add?.(group);
  apply();
  return { group, count: MOSS_SPECS.length, update, setMode, setDusk, setLevel, setState, dispose };
}

export default buildBankMoss;
