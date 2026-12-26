import { getRiverCenterZ } from './anchors.js';

// 2 tiny cyan-blue dragonflies west of bridge (bx=-2.2), clear of n_ford (3.6) & n_house_b
const SPOTS = [
  [-5.4, 1.02, 0.75, 0.0],
  [-4.1, 1.18, -0.85, 2.3],
];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const normMode = (m) => (m === 'flood' || m === 'blackout' ? m : 'normal');

export function buildPondDragonfly(THREE, scene) {
  const group = new THREE.Group();
  group.name = 'pond_dragonfly';
  const side = THREE.DoubleSide !== undefined ? THREE.DoubleSide : 2;

  const bodyGeo = new THREE.BoxGeometry(0.24, 0.035, 0.035);
  const wingGeo = new THREE.PlaneGeometry(0.08, 0.28);
  const bodyMat = new THREE.MeshBasicMaterial({ color: 0x3ea8c4 });
  const wingMat = new THREE.MeshBasicMaterial({
    color: 0xdff6ff,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    side,
  });

  const flies = [];
  for (let i = 0; i < SPOTS.length; i++) {
    const [x0, y0, zOff, phase] = SPOTS[i];
    const rig = new THREE.Group();
    const z0 = getRiverCenterZ(x0) + zOff;
    rig.position.set(x0, y0, z0);

    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.castShadow = body.receiveShadow = false;
    rig.add(body);

    const wingL = new THREE.Mesh(wingGeo, wingMat);
    wingL.castShadow = wingL.receiveShadow = false;
    wingL.position?.set?.(0.03, 0.02, 0.14);
    wingL.rotation.x = Math.PI / 2;
    rig.add(wingL);

    const wingR = new THREE.Mesh(wingGeo, wingMat);
    wingR.castShadow = wingR.receiveShadow = false;
    wingR.position?.set?.(0.03, 0.02, -0.14);
    wingR.rotation.x = Math.PI / 2;
    rig.add(wingR);

    group.add(rig);
    flies.push({ rig, wingL, wingR, x0, y0, zOff, phase });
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
      const x = f.x0 + Math.sin(time * 0.72 + p) * 0.48;
      const y = clamp(f.y0 + Math.sin(time * 1.65 + p * 1.4) * 0.11, 0.85, 1.35);
      const z = getRiverCenterZ(x) + f.zOff + Math.cos(time * 0.58 + p * 0.9) * 0.24;
      f.rig.position.set(x, y, z);
      f.rig.rotation.y = Math.cos(time * 0.72 + p) * 0.35;
      const flap = Math.sin(time * 38 + p * 2.1) * 0.32;
      f.wingL.rotation.x = Math.PI / 2 + flap;
      f.wingR.rotation.x = Math.PI / 2 - flap;
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    group.visible = false;
    if (group.parent?.remove) group.parent.remove(group);
    else if (scene?.remove) scene.remove(group);
    bodyGeo.dispose?.();
    wingGeo.dispose?.();
    bodyMat.dispose?.();
    wingMat.dispose?.();
    flies.length = 0;
  }

  group.dispose = dispose;
  group.userData = group.userData || {};
  group.userData.dispose = dispose;
  return { group, count: SPOTS.length, update, setMode, setDusk, dispose };
}

export default buildPondDragonfly;
