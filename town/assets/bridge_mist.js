import { getRiverCenterZ } from './anchors.js';

const BANDS = [
  [-4.0, 0, 0.95, 0],
  [-2.2, 0.03, 1.05, 2.1],
  [0.2, 0.01, 0.9, 4.2],
];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const normMode = (m) => (m === 'flood' || m === 'blackout' ? m : 'normal');
const styleFor = (m, d) =>
  m === 'flood' ? [0xbfd0dc, 0.26] : m === 'blackout' ? [0x4c6075, 0.12] : d ? [0xf2dcc8, 0.18] : [0xe6eff5, 0.06];

function setMatColor(mat, hex) {
  if (mat.color?.setHex) mat.color.setHex(hex);
  else if (mat.color?.set) mat.color.set(hex);
  else mat.color = hex;
}

function makeMistTex(THREE) {
  if (typeof document === 'undefined' || !document?.createElement || typeof THREE?.CanvasTexture !== 'function') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext?.('2d');
  if (!ctx?.createRadialGradient) return null;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(235,244,250,1)');
  g.addColorStop(0.55, 'rgba(235,244,250,0.45)');
  g.addColorStop(1, 'rgba(235,244,250,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

export function buildBridgeMist(THREE, scene) {
  const group = new THREE.Group();
  group.name = 'bridge_mist';
  const side = THREE.DoubleSide !== undefined ? THREE.DoubleSide : 2;
  const geo = new THREE.PlaneGeometry(3.4, 1.8);
  const tex = makeMistTex(THREE);
  const mats = [], ribbons = [];
  let mode = 'normal', dusk = false, level = 0, baseOp = 0.06, disposed = false;
  const baseY = () => 0.20 + level * 0.42;

  for (let i = 0; i < BANDS.length; i++) {
    const [x0, dy, sx, phase] = BANDS[i];
    const z0 = getRiverCenterZ(x0);
    const cfg = { color: 0xe6eff5, transparent: true, opacity: baseOp, depthWrite: false, side };
    if (tex) cfg.map = tex;
    const mat = new THREE.MeshBasicMaterial(cfg);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = false;
    mesh.rotation.x = -Math.PI / 2;
    mesh.scale?.set?.(sx, 1, 1);
    mesh.position.set(x0, baseY() + dy, z0);
    group.add(mesh);
    mats.push(mat);
    ribbons.push({ mesh, mat, x0, dy, phase });
  }

  function applyStyle() {
    if (disposed) return;
    const [hex, op] = styleFor(mode, dusk);
    baseOp = op;
    for (let i = 0; i < mats.length; i++) { setMatColor(mats[i], hex); mats[i].opacity = op; }
  }

  function syncY() {
    const by = baseY();
    for (let i = 0; i < ribbons.length; i++) ribbons[i].mesh.position.y = by + ribbons[i].dy;
  }

  applyStyle();
  if (scene?.add) scene.add(group);

  function setMode(next) { mode = normMode(next); applyStyle(); }
  function setDusk(flag) { dusk = Boolean(flag); applyStyle(); }
  function setLevel(lvl) { if (Number.isFinite(lvl)) { level = clamp(lvl, 0, 1); syncY(); } }

  function update(t = 0) {
    if (disposed) return;
    const time = Number.isFinite(t) ? t : 0;
    const by = baseY();
    for (let i = 0; i < ribbons.length; i++) {
      const r = ribbons[i];
      const x = r.x0 + Math.sin(time * 0.28 + r.phase) * 0.36;
      r.mesh.position.x = x;
      r.mesh.position.y = by + r.dy;
      r.mesh.position.z = getRiverCenterZ(x);
      r.mat.opacity = clamp(baseOp + Math.sin(time * 0.65 + r.phase * 1.3) * 0.02, 0, 1);
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (group.parent?.remove) group.parent.remove(group);
    else if (scene?.remove) scene.remove(group);
    geo.dispose?.();
    tex?.dispose?.();
    for (let i = 0; i < mats.length; i++) mats[i]?.dispose?.();
    ribbons.length = mats.length = 0;
  }

  group.dispose = dispose;
  group.userData = group.userData || {};
  group.userData.dispose = dispose;
  return { group, update, setMode, setDusk, setLevel, dispose };
}

export default buildBridgeMist;
