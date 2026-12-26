import { getRiverCenterZ, getRiverHalfWidth } from './anchors.js';

// 4 lily pads (+ 2 blossoms) in quiet water west of bridge (x in [-6.8, -3.5])
const PADS = [
  [-6.5, 0.58, 1.05, 0.4, true, 0.0],
  [-5.7, 0.46, 0.88, 2.1, false, 1.5],
  [-4.6, 0.55, 1.0, 3.8, true, 3.1],
  [-3.8, 0.48, 0.92, 5.2, false, 4.6],
];

const MODE_COLORS = {
  normal: [0x5d9966, 0xf4b6c2],
  flood: [0x46704e, 0xc9929e],
  blackout: [0x2b4133, 0x7d5a64],
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const normMode = (m) => (m === 'flood' || m === 'blackout' ? m : 'normal');

function setMatColor(mat, hex) {
  if (mat.color?.setHex) mat.color.setHex(hex);
  else if (mat.color?.set) mat.color.set(hex);
  else mat.color = hex;
}

export function buildWaterLilies(THREE, scene) {
  const group = new THREE.Group();
  group.name = 'water_lilies';
  const side = THREE.DoubleSide !== undefined ? THREE.DoubleSide : 2;

  const padGeo = new THREE.CircleGeometry(0.22, 10, 0, Math.PI * 1.85);
  const flowerGeo = new THREE.OctahedronGeometry(0.085, 0);
  const padMat = new THREE.MeshBasicMaterial({ color: MODE_COLORS.normal[0], side });
  const flowerMat = new THREE.MeshBasicMaterial({ color: MODE_COLORS.normal[1] });

  let mode = 'normal', level = 0, disposed = false;
  const baseY = () => 0.065 + level * 0.48;
  const nodes = [];

  for (let i = 0; i < PADS.length; i++) {
    const [x, frac, s, rot, hasFlower, phase] = PADS[i];
    const z = getRiverCenterZ(x) + getRiverHalfWidth(x) * frac;
    const rig = new THREE.Group();
    rig.position.set(x, baseY(), z);

    const pad = new THREE.Mesh(padGeo, padMat);
    pad.castShadow = pad.receiveShadow = false;
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = rot;
    pad.scale?.set?.(s, s, 1);
    rig.add(pad);

    if (hasFlower) {
      const fl = new THREE.Mesh(flowerGeo, flowerMat);
      fl.castShadow = fl.receiveShadow = false;
      fl.position.set(0.02, 0.055, 0.02);
      fl.scale?.set?.(1, 0.72, 1);
      rig.add(fl);
    }

    group.add(rig);
    nodes.push({ rig, rot, phase });
  }

  if (scene?.add) scene.add(group);

  function setMode(next) {
    if (disposed) return;
    mode = normMode(next);
    const [pc, fc] = MODE_COLORS[mode];
    setMatColor(padMat, pc);
    setMatColor(flowerMat, fc);
  }

  function setLevel(lvl) {
    if (disposed || !Number.isFinite(lvl)) return;
    level = clamp(lvl, 0, 1);
    const by = baseY();
    for (let i = 0; i < nodes.length; i++) nodes[i].rig.position.y = by;
  }

  function update(t = 0) {
    if (disposed) return;
    const time = Number.isFinite(t) ? t : 0;
    const by = baseY();
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      n.rig.position.y = by + Math.sin(time * 1.1 + n.phase) * 0.012;
      n.rig.rotation.y = Math.sin(time * 0.45 + n.phase) * 0.08;
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (group.parent?.remove) group.parent.remove(group);
    else if (scene?.remove) scene.remove(group);
    padGeo.dispose?.();
    flowerGeo.dispose?.();
    padMat.dispose?.();
    flowerMat.dispose?.();
    nodes.length = 0;
  }

  group.dispose = dispose;
  group.userData = group.userData || {};
  group.userData.dispose = dispose;
  return { group, count: PADS.length, update, setMode, setLevel, dispose };
}

export default buildWaterLilies;
