import { getRiverCenterZ, getRiverHalfWidth } from './anchors.js';

// 2 tiny warm-yellow butterflies over south-bank open lawn
// Strictly clear of bridge (-2.2), n_ford (3.6), n_house_b ([-0.2,4.2]x[-9.0,-5.4]), c_chen (11.4,-13.0)
const SPOTS = [
  [-6.2, 0.96, 0.0],
  [-4.4, 1.12, 2.4],
];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const normMode = (m) => (m === 'flood' || m === 'blackout' ? m : 'normal');

export function buildButterflies(THREE, scene) {
  const group = new THREE.Group();
  group.name = 'butterflies';
  const side = THREE.DoubleSide !== undefined ? THREE.DoubleSide : 2;

  const wingGeo = new THREE.PlaneGeometry(0.14, 0.11);
  const wingMat = new THREE.MeshBasicMaterial({
    color: 0xffe07a,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    side,
  });

  const flies = [];
  for (let i = 0; i < SPOTS.length; i++) {
    const [x0, y0, phase] = SPOTS[i];
    const z0 = getRiverCenterZ(x0) + getRiverHalfWidth(x0) + 1.65;
    const rig = new THREE.Group();
    rig.position.set(x0, y0, z0);

    const wingL = new THREE.Mesh(wingGeo, wingMat);
    wingL.castShadow = wingL.receiveShadow = false;
    wingL.position?.set?.(-0.07, 0, 0);
    rig.add(wingL);

    const wingR = new THREE.Mesh(wingGeo, wingMat);
    wingR.castShadow = wingR.receiveShadow = false;
    wingR.position?.set?.(0.07, 0, 0);
    rig.add(wingR);

    group.add(rig);
    flies.push({ rig, wingL, wingR, x0, y0, z0, phase });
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
    for (let i = 0; i < flies.length; i++) {
      const f = flies[i];
      const p = f.phase;
      const x = f.x0 + Math.sin(time * 0.65 + p) * 0.55;
      const y = clamp(f.y0 + Math.sin(time * 1.45 + p * 1.3) * 0.18, 0.7, 1.4);
      const z = f.z0 + Math.cos(time * 0.52 + p * 0.8) * 0.42;
      f.rig.position.set(x, y, z);
      f.rig.rotation.y = Math.atan2(Math.cos(time * 0.65 + p) * 0.55, -Math.sin(time * 0.52 + p * 0.8) * 0.42);
      const flap = Math.sin(time * 14 + p * 1.7) * 0.72;
      f.wingL.rotation.z = flap;
      f.wingR.rotation.z = -flap;
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    group.visible = false;
    if (group.parent?.remove) group.parent.remove(group);
    else if (scene?.remove) scene.remove(group);
    wingGeo.dispose?.();
    wingMat.dispose?.();
    flies.length = 0;
  }

  group.dispose = dispose;
  group.userData = group.userData || {};
  group.userData.dispose = dispose;
  return { group, count: SPOTS.length, update, setMode, setDusk, dispose };
}

export default buildButterflies;
