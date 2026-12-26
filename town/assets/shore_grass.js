// North/south riverbank shore grass tufts module for AI Town
const TUFT_SPECS = [
  { x: -7.6, side: 1 },
  { x: -4.8, side: 1 },
  { x: 0.9, side: 1 },
  { x: 6.6, side: 1 },
  { x: -6.2, side: -1 },
  { x: -3.7, side: -1 },
  { x: 1.8, side: -1 },
  { x: 7.8, side: -1 },
];

const MODE_CFG = {
  normal: { color: 0x74a35d, amp: 0.05, speed: 1.0 },
  flood: { color: 0x3e6b48, amp: 0.14, speed: 1.8 },
  blackout: { color: 0x354d47, amp: 0.025, speed: 0.8 },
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

export function buildShoreGrass(THREE, scene, opts = {}) {
  let mode = normMode(opts?.mode);
  let disposed = false;

  if (
    !THREE ||
    !scene ||
    typeof THREE.Group !== 'function' ||
    typeof THREE.Mesh !== 'function' ||
    typeof THREE.ConeGeometry !== 'function' ||
    typeof THREE.MeshBasicMaterial !== 'function'
  ) {
    return {
      group: null,
      count: 0,
      update() {},
      setMode(m) { mode = normMode(m); return mode; },
      dispose() { disposed = true; },
    };
  }

  const getCenterZ = typeof opts?.getRiverCenterZ === 'function' ? opts.getRiverCenterZ : defaultCenterZ;
  const getHalfW = typeof opts?.getRiverHalfWidth === 'function' ? opts.getRiverHalfWidth : defaultHalfWidth;

  const group = new THREE.Group();
  group.name = 'shore_grass_group';

  const geo = new THREE.ConeGeometry(0.065, 0.34, 5);
  geo.translate?.(0, 0.17, 0);

  const mat = new THREE.MeshBasicMaterial({
    color: MODE_CFG[mode].color,
    transparent: true,
    opacity: 0.92,
  });

  const tufts = [];
  for (let i = 0; i < TUFT_SPECS.length; i++) {
    const s = TUFT_SPECS[i];
    const z = getCenterZ(s.x) + s.side * (getHalfW(s.x) + 0.35);
    const m = new THREE.Mesh(geo, mat);
    m.name = `shore_grass_${i}`;
    m.position.set(s.x, 0.03, z);
    m.castShadow = false;
    m.receiveShadow = false;
    tufts.push({ mesh: m, phase: i * 1.07, rate: 0.9 + (i % 3) * 0.12 });
    group.add(m);
  }

  const applyMode = () => {
    if (disposed) return;
    setMatColor(mat, MODE_CFG[mode].color);
  };

  const update = (t = 0) => {
    if (disposed) return;
    const sec = Number.isFinite(Number(t)) ? Number(t) : 0;
    const { amp, speed } = MODE_CFG[mode];
    for (let i = 0; i < tufts.length; i++) {
      const g = tufts[i];
      const w = sec * speed * g.rate + g.phase;
      g.mesh.rotation.x = Math.sin(w * 0.85) * amp * 0.65;
      g.mesh.rotation.z = Math.cos(w) * amp;
    }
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
  update(0);

  return { group, count: tufts.length, update, setMode, dispose };
}

export default buildShoreGrass;
