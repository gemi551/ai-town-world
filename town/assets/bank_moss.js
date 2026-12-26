// Soft riverbank stone moss pads module for AI Town
const MOSS_SPECS = [
  { x: -6.9, side: 1, sx: 1.15, sy: 0.78, ry: 0.3 },
  { x: -4.2, side: -1, sx: 1.0, sy: 0.72, ry: -0.4 },
  { x: 0.8, side: 1, sx: 1.22, sy: 0.82, ry: 0.5 },
  { x: 6.9, side: -1, sx: 0.96, sy: 0.74, ry: -0.25 },
];

const MODE_COLORS = {
  normal: 0x5d7d52,
  flood: 0x3d5c3b,
  blackout: 0x2b3b36,
};

function normMode(mode) {
  return mode === 'flood' || mode === 'blackout' ? mode : 'normal';
}

function defaultCenterZ(x) {
  return -10.5 + 3.2 * Math.sin(x * 0.048) + 1.1 * Math.sin(x * 0.021 + 0.6);
}

function defaultHalfWidth(x) {
  return 2.65 + 0.55 * Math.sin(x * 0.065 + 1.2);
}

function setMatColor(mat, hex) {
  if (!mat) return;
  if (mat.color && typeof mat.color.setHex === 'function') mat.color.setHex(hex);
  else if (mat.color && typeof mat.color.set === 'function') mat.color.set(hex);
  else mat.color = hex;
}

export function buildBankMoss(THREE, scene, opts = {}) {
  let mode = normMode(opts?.mode);
  let disposed = false;

  if (
    !THREE ||
    !scene ||
    typeof THREE.Group !== 'function' ||
    typeof THREE.Mesh !== 'function' ||
    typeof THREE.CircleGeometry !== 'function' ||
    typeof THREE.MeshBasicMaterial !== 'function'
  ) {
    return {
      group: null,
      count: 0,
      setMode(m) { mode = normMode(m); return mode; },
      dispose() { disposed = true; },
    };
  }

  const getCenterZ = typeof opts?.getRiverCenterZ === 'function' ? opts.getRiverCenterZ : defaultCenterZ;
  const getHalfW = typeof opts?.getRiverHalfWidth === 'function' ? opts.getRiverHalfWidth : defaultHalfWidth;

  const group = new THREE.Group();
  group.name = 'bank_moss_group';

  const geo = new THREE.CircleGeometry(0.42, 12);
  const mat = new THREE.MeshBasicMaterial({
    color: MODE_COLORS[mode],
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });

  for (let i = 0; i < MOSS_SPECS.length; i++) {
    const s = MOSS_SPECS[i];
    const z = getCenterZ(s.x) + s.side * (getHalfW(s.x) + 0.25);
    const m = new THREE.Mesh(geo, mat);
    m.name = `bank_moss_${i}`;
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = s.ry;
    m.scale?.set?.(s.sx, s.sy, 1);
    m.position.set(s.x, 0.04, z);
    m.castShadow = false;
    m.receiveShadow = false;
    group.add(m);
  }

  const applyMode = () => {
    if (disposed) return;
    setMatColor(mat, MODE_COLORS[mode]);
  };

  const setMode = (m) => {
    mode = normMode(m);
    applyMode();
    return mode;
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    scene.remove?.(group);
    geo.dispose?.();
    mat.dispose?.();
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  scene.add?.(group);
  applyMode();

  return { group, count: MOSS_SPECS.length, setMode, dispose };
}

export default buildBankMoss;
