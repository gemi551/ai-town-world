const LEAF_COLORS = [0xc49a6c, 0xd6b88e, 0xb5895a];
const LANES = [
  [-10.5, -0.95, 0.34, 1.05, 0.4],
  [-5.8, 0.85, 0.28, 0.92, 1.7],
  [-1.9, -1.32, 0.38, 1.12, 2.6],
  [3.4, 1.18, 0.31, 0.96, 3.8],
  [8.1, -0.78, 0.36, 1.08, 4.9],
  [11.4, 1.42, 0.29, 0.94, 5.7],
];
const SPAN = 26, HALF = 13;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const normMode = (m) => (m === 'flood' || m === 'blackout' ? m : 'normal');

export function buildRiverLeaves(THREE, scene, opts = {}) {
  const count = clamp(Number.isFinite(opts?.count) ? Math.round(opts.count) : 5, 4, 6);
  const group = new THREE.Group();
  group.name = 'river_leaves';
  const geo = new THREE.PlaneGeometry(0.18, 0.11);
  const side = THREE.DoubleSide !== undefined ? THREE.DoubleSide : 2;
  const mats = [], leaves = [];
  let level = Number.isFinite(opts?.level) ? clamp(opts.level, 0, 1) : 0;
  let mode = normMode(opts?.mode);
  let lastT = null, travel = 0, disposed = false;
  const baseY = () => 0.08 + level * 0.48;

  for (let i = 0; i < count; i++) {
    const [x0, z0, speed, s, rot0] = LANES[i % LANES.length];
    const mat = new THREE.MeshBasicMaterial({
      color: LEAF_COLORS[i % LEAF_COLORS.length],
      side, transparent: true, opacity: 0.85, depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = rot0;
    mesh.scale.set(s, s, 1);
    mesh.position.set(x0, baseY(), z0);
    group.add(mesh);
    mats.push(mat);
    leaves.push({ mesh, x0, z0, speed, rot0, phase: i * 1.31 + 0.5 });
  }

  function syncMode() {
    const op = mode === 'blackout' ? 0.32 : mode === 'flood' ? 0.88 : 0.85;
    for (let i = 0; i < mats.length; i++) mats[i].opacity = op;
  }

  function syncY(t = 0) {
    const by = baseY();
    for (let i = 0; i < leaves.length; i++) {
      const l = leaves[i];
      l.mesh.position.y = by + Math.sin(t * 1.15 + l.phase) * 0.012;
    }
  }

  syncMode();
  if (scene && typeof scene.add === 'function') scene.add(group);

  function setMode(next) { mode = normMode(next); syncMode(); }
  function getMode() { return mode; }
  function setLevel(next) {
    if (!Number.isFinite(next)) return;
    level = clamp(next, 0, 1);
    syncY(lastT === null ? 0 : lastT);
  }

  function update(t = 0) {
    if (disposed) return;
    const time = Number.isFinite(t) ? t : 0;
    const dt = lastT === null ? 0 : Math.max(0, time - lastT);
    lastT = time;
    travel += dt * (mode === 'flood' ? 2.1 : mode === 'blackout' ? 0.85 : 1.0);
    const by = baseY();
    for (let i = 0; i < leaves.length; i++) {
      const l = leaves[i];
      let x = (l.x0 + HALF + travel * l.speed) % SPAN;
      if (x < 0) x += SPAN;
      l.mesh.position.x = x - HALF;
      l.mesh.position.y = by + Math.sin(time * 1.15 + l.phase) * 0.012;
      l.mesh.position.z = l.z0 + Math.sin(time * 0.65 + l.phase) * 0.09;
      l.mesh.rotation.z = l.rot0 + Math.sin(time * 0.78 + l.phase * 1.4) * 0.18;
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (group.parent?.remove) group.parent.remove(group);
    else if (scene?.remove) scene.remove(group);
    geo.dispose?.();
    for (let i = 0; i < mats.length; i++) mats[i]?.dispose?.();
    leaves.length = 0;
    mats.length = 0;
  }

  group.dispose = dispose;
  group.userData = group.userData || {};
  group.userData.dispose = dispose;
  return { group, count, setMode, getMode, setLevel, update, dispose };
}

export default buildRiverLeaves;
