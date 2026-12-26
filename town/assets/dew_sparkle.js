import { getRiverCenterZ, getRiverHalfWidth, sampleGroundY } from './anchors.js';

// 6 lawn-edge dew sparkle points near riverbank grass
// Strictly clear of bridge (x=-2.2), n_ford (x=3.6), n_house_b, and c_chen (11.4, -13.0)
const SPOTS = [
  [-6.8, 1.0, 0.25],
  [-5.1, 1.0, 1.4],
  [-0.2, 1.0, 2.5],
  [6.4, 1.0, 3.6],
  [-5.6, -1.0, 4.7],
  [0.8, -1.0, 5.8],
];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const normMode = (m) => (m === 'flood' || m === 'blackout' ? m : 'normal');

export function buildDewSparkle(THREE, scene) {
  const group = new THREE.Group();
  group.name = 'dew_sparkle';

  const geo = new THREE.OctahedronGeometry(0.045, 0);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xe6f4ff,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  const drops = [];
  for (let i = 0; i < SPOTS.length; i++) {
    const [x, side, phase] = SPOTS[i];
    const z = getRiverCenterZ(x) + side * (getRiverHalfWidth(x) + 1.05);
    const y = sampleGroundY(x, z) + 0.08;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.position.set(x, y, z);
    group.add(mesh);
    drops.push({ mesh, phase });
  }

  let mode = 'normal';
  let dusk = false;
  let disposed = false;

  function syncVisible() {
    group.visible = !disposed && mode === 'normal' && !dusk;
  }

  syncVisible();
  if (scene?.add) scene.add(group);

  function setMode(next) { mode = normMode(next); syncVisible(); }
  function setDusk(flag) { dusk = Boolean(flag); syncVisible(); }

  function update(t = 0) {
    if (disposed || !group.visible) return;
    const time = Number.isFinite(t) ? t : 0;
    mat.opacity = clamp(0.32 + Math.sin(time * 2.1) * 0.16, 0.12, 0.6);
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      const s = 0.65 + (0.5 + 0.5 * Math.sin(time * 2.8 + d.phase)) * 0.65;
      d.mesh.scale?.set?.(s, s, s);
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    group.visible = false;
    if (group.parent?.remove) group.parent.remove(group);
    else if (scene?.remove) scene.remove(group);
    geo.dispose?.();
    mat.dispose?.();
    drops.length = 0;
  }

  group.dispose = dispose;
  group.userData = group.userData || {};
  group.userData.dispose = dispose;
  return { group, count: SPOTS.length, update, setMode, setDusk, dispose };
}

export default buildDewSparkle;
