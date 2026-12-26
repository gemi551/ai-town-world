const BANDS = [
  [-2.6, 0.0, 0.85, 1.05, 0.0],
  [0.2, 0.06, -0.75, 1.15, 2.1],
  [3.4, 0.02, 0.65, 0.92, 4.2],
];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const normMode = (m) => (m === 'flood' || m === 'blackout' ? m : 'normal');

function styleFor(mode, dusk) {
  if (mode === 'flood') return [0xbfd0dc, 0.26];
  if (mode === 'blackout') return [0x4c6075, 0.12];
  return dusk ? [0xf2dcc8, 0.18] : [0xe6eff5, 0.06];
}

function setMatColor(mat, hex) {
  if (typeof mat.color?.setHex === 'function') mat.color.setHex(hex);
  else if (typeof mat.color?.set === 'function') mat.color.set(hex);
  else mat.color = hex;
}

export function buildBridgeMist(THREE, scene) {
  const group = new THREE.Group();
  group.name = 'bridge_mist';
  const side = THREE.DoubleSide !== undefined ? THREE.DoubleSide : 2;
  const geo = new THREE.PlaneGeometry(4.6, 1.35);
  const mats = [];
  const ribbons = [];

  let mode = 'normal';
  let dusk = false;
  let level = 0;
  let baseOp = 0.06;
  let disposed = false;

  const baseY = () => 0.22 + level * 0.42;

  for (let i = 0; i < BANDS.length; i++) {
    const [x0, dy, z0, sx, phase] = BANDS[i];
    const mat = new THREE.MeshBasicMaterial({
      color: 0xe6eff5,
      transparent: true,
      opacity: baseOp,
      depthWrite: false,
      side,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.rotation.x = -Math.PI / 2 + 0.06;
    mesh.scale?.set?.(sx, 1, 1);
    mesh.position.set(x0, baseY() + dy, z0);
    group.add(mesh);
    mats.push(mat);
    ribbons.push({ mesh, mat, x0, dy, z0, phase });
  }

  function applyStyle() {
    if (disposed) return;
    const [hex, op] = styleFor(mode, dusk);
    baseOp = op;
    for (let i = 0; i < mats.length; i++) {
      setMatColor(mats[i], hex);
      mats[i].opacity = op;
    }
  }

  function syncY() {
    const by = baseY();
    for (let i = 0; i < ribbons.length; i++) {
      const r = ribbons[i];
      r.mesh.position.y = by + r.dy;
    }
  }

  applyStyle();
  if (scene?.add) scene.add(group);

  function setMode(next) { mode = normMode(next); applyStyle(); }
  function setDusk(flag) { dusk = Boolean(flag); applyStyle(); }
  function setLevel(lvl) {
    if (!Number.isFinite(lvl)) return;
    level = clamp(lvl, 0, 1);
    syncY();
  }

  function update(t = 0) {
    if (disposed) return;
    const time = Number.isFinite(t) ? t : 0;
    const by = baseY();
    for (let i = 0; i < ribbons.length; i++) {
      const r = ribbons[i];
      r.mesh.position.x = r.x0 + Math.sin(time * 0.28 + r.phase) * 0.42;
      r.mesh.position.y = by + r.dy;
      r.mat.opacity = clamp(baseOp + Math.sin(time * 0.65 + r.phase * 1.3) * 0.02, 0, 1);
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (group.parent?.remove) group.parent.remove(group);
    else if (scene?.remove) scene.remove(group);
    geo.dispose?.();
    for (let i = 0; i < mats.length; i++) mats[i]?.dispose?.();
    ribbons.length = 0;
    mats.length = 0;
  }

  group.dispose = dispose;
  group.userData = group.userData || {};
  group.userData.dispose = dispose;
  return { group, update, setMode, setDusk, setLevel, dispose };
}

export default buildBridgeMist;
