import { makeStoneTex } from './textures.js';
import { PALETTE } from './palette.js';
import { mergeStaticGeos } from './merge_geo.js';

function add(T, p, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sh = true) {
  const o = new T.Mesh(geo, m);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  o.castShadow = o.receiveShadow = sh;
  p.add(o);
  return o;
}

function addMerged(T, p, items, m, sh = true) {
  const merged = mergeStaticGeos(T, items);
  if (merged) {
    const o = new T.Mesh(merged, m);
    o.castShadow = o.receiveShadow = sh;
    p.add(o);
    return o;
  }
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    add(T, p, it.geo, m, it.x ?? 0, it.y ?? 0, it.z ?? 0, it.rx ?? 0, it.ry ?? 0, it.rz ?? 0, sh);
  }
  return null;
}

function cloneStoneTex(rawTex, THREE) {
  if (!rawTex || typeof rawTex.clone !== 'function') return rawTex || undefined;
  const cloned = rawTex.clone();
  if (!cloned) return undefined;
  if (cloned.wrapS !== undefined && THREE.RepeatWrapping !== undefined) {
    cloned.wrapS = cloned.wrapT = THREE.RepeatWrapping;
  }
  if (cloned.repeat && typeof cloned.repeat.set === 'function') {
    cloned.repeat.set(2, 1.5);
  }
  cloned.needsUpdate = true;
  return cloned;
}

export function buildRidgeGenerator(THREE, scene, anchorPos = { x: 0, y: 0, z: 0 }) {
  const group = new THREE.Group();
  group.name = 'ridge_generator';
  group.position.set(anchorPos?.x ?? 0, anchorPos?.y ?? 0, anchorPos?.z ?? 0);

  const rawStoneTex = typeof makeStoneTex === 'function' ? makeStoneTex(THREE) : null;
  const stoneTex = cloneStoneTex(rawStoneTex, THREE);

  const sm = (color, roughness, metalness, extra) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

  const concreteMat = sm('#8c8e8a', 0.9, 0.03, { map: stoneTex || undefined });
  const steelMat = sm('#5c676d', 0.48, 0.45);
  const darkMat = sm('#3a4247', 0.56, 0.55);
  const copperMat = sm('#c47c48', 0.32, 0.72);
  const brassMat = sm(PALETTE.brass ?? '#c8a24a', 0.36, 0.72);
  const beaconMat = sm('#55cc77', 0.25, 0.1, { emissive: '#55cc77', emissiveIntensity: 1.4 });

  const canMerge = Boolean(THREE?.BufferGeometry && THREE?.BufferAttribute);
  const cx = -0.38;
  const mx = -0.96, mz = -0.44;
  const hpi = Math.PI / 2;

  const finGeo = new THREE.BoxGeometry(1.48, 0.055, 1.44);
  const spokeGeo = new THREE.BoxGeometry(0.055, 1.04, 0.06);

  // Exposed copper-wound flywheel / turbine (kept independent for rotation)
  const rotor = new THREE.Group();
  rotor.name = 'generator_flywheel';
  rotor.position.set(0.76, 1.12, 0);

  if (canMerge) {
    // Stepped concrete plinth grounded at y = 0
    addMerged(THREE, group, [
      { geo: new THREE.BoxGeometry(3.2, 0.28, 2.4), y: 0.14 },
      { geo: new THREE.BoxGeometry(2.65, 0.22, 1.85), y: 0.39 },
    ], concreteMat, true);

    // Steel cooling-fin cabinet body
    addMerged(THREE, group, [
      { geo: new THREE.BoxGeometry(1.62, 1.36, 1.3), x: cx, y: 1.18 },
    ], steelMat, true);

    // Shadow-casting dark cabinet cap, exhaust stacks, bracket, mast pole
    addMerged(THREE, group, [
      { geo: new THREE.BoxGeometry(1.74, 0.11, 1.42), x: cx, y: 1.91 },
      { geo: new THREE.CylinderGeometry(0.09, 0.11, 0.56, 12), x: cx - 0.26, y: 2.24, z: -0.28 },
      { geo: new THREE.CylinderGeometry(0.13, 0.13, 0.04, 12), x: cx - 0.26, y: 2.55, z: -0.28 },
      { geo: new THREE.CylinderGeometry(0.075, 0.095, 0.44, 12), x: cx + 0.18, y: 2.18, z: -0.28 },
      { geo: new THREE.BoxGeometry(0.28, 0.68, 0.42), x: 1.08, y: 0.84 },
      { geo: new THREE.CylinderGeometry(0.032, 0.048, 1.24, 10), x: mx, y: 2.52, z: mz },
    ], darkMat, true);

    // Non-shadow dark parts: 6 cooling fins (dispose: false) + panel + mast collar
    const darkNoSh = [];
    for (let i = 0; i < 6; i++) {
      darkNoSh.push({ geo: finGeo, x: cx, y: 0.76 + i * 0.175, dispose: false });
    }
    darkNoSh.push({ geo: new THREE.BoxGeometry(0.46, 0.38, 0.06), x: cx - 0.34, y: 1.34, z: 0.67 });
    darkNoSh.push({ geo: new THREE.CylinderGeometry(0.11, 0.09, 0.08, 12), x: mx, y: 3.12, z: mz });
    addMerged(THREE, group, darkNoSh, darkMat, false);
    finGeo.dispose?.();

    // Brass gauge
    addMerged(THREE, group, [
      { geo: new THREE.CylinderGeometry(0.085, 0.085, 0.04, 14), x: cx - 0.34, y: 1.36, z: 0.7, rx: hpi },
    ], brassMat, false);

    // Rotor internal static batches (kept inside rotating rotor group)
    group.add(rotor);
    addMerged(THREE, rotor, [
      { geo: new THREE.CylinderGeometry(0.08, 0.08, 0.78, 12), x: -0.05, rz: hpi },
      { geo: new THREE.TorusGeometry(0.56, 0.068, 10, 24), ry: hpi },
    ], darkMat, true);

    const copperSh = [{ geo: new THREE.TorusGeometry(0.42, 0.055, 10, 20), ry: hpi }];
    for (let i = 0; i < 3; i++) {
      copperSh.push({ geo: spokeGeo, rx: (i * Math.PI) / 3, dispose: false });
    }
    addMerged(THREE, rotor, copperSh, copperMat, true);
    spokeGeo.dispose?.();

    addMerged(THREE, rotor, [
      { geo: new THREE.TorusGeometry(0.42, 0.045, 8, 20), x: -0.14, ry: hpi },
      { geo: new THREE.TorusGeometry(0.42, 0.045, 8, 20), x: 0.14, ry: hpi },
    ], copperMat, false);
  } else {
    add(THREE, group, new THREE.BoxGeometry(3.2, 0.28, 2.4), concreteMat, 0, 0.14);
    add(THREE, group, new THREE.BoxGeometry(2.65, 0.22, 1.85), concreteMat, 0, 0.39);
    add(THREE, group, new THREE.BoxGeometry(1.62, 1.36, 1.3), steelMat, cx, 1.18);
    add(THREE, group, new THREE.BoxGeometry(1.74, 0.11, 1.42), darkMat, cx, 1.91);
    for (let i = 0; i < 6; i++) add(THREE, group, finGeo, darkMat, cx, 0.76 + i * 0.175, 0, 0, 0, 0, false);
    add(THREE, group, new THREE.BoxGeometry(0.46, 0.38, 0.06), darkMat, cx - 0.34, 1.34, 0.67, 0, 0, 0, false);
    add(THREE, group, new THREE.CylinderGeometry(0.085, 0.085, 0.04, 14), brassMat, cx - 0.34, 1.36, 0.7, hpi, 0, 0, false);
    add(THREE, group, new THREE.CylinderGeometry(0.09, 0.11, 0.56, 12), darkMat, cx - 0.26, 2.24, -0.28);
    add(THREE, group, new THREE.CylinderGeometry(0.13, 0.13, 0.04, 12), darkMat, cx - 0.26, 2.55, -0.28);
    add(THREE, group, new THREE.CylinderGeometry(0.075, 0.095, 0.44, 12), darkMat, cx + 0.18, 2.18, -0.28);

    group.add(rotor);
    add(THREE, rotor, new THREE.CylinderGeometry(0.08, 0.08, 0.78, 12), darkMat, -0.05, 0, 0, 0, 0, hpi);
    add(THREE, rotor, new THREE.TorusGeometry(0.56, 0.068, 10, 24), darkMat, 0, 0, 0, 0, hpi);
    add(THREE, rotor, new THREE.TorusGeometry(0.42, 0.055, 10, 20), copperMat, 0, 0, 0, 0, hpi);
    add(THREE, rotor, new THREE.TorusGeometry(0.42, 0.045, 8, 20), copperMat, -0.14, 0, 0, 0, hpi, 0, false);
    add(THREE, rotor, new THREE.TorusGeometry(0.42, 0.045, 8, 20), copperMat, 0.14, 0, 0, 0, hpi, 0, false);
    for (let i = 0; i < 3; i++) add(THREE, rotor, spokeGeo, copperMat, 0, 0, 0, (i * Math.PI) / 3);

    add(THREE, group, new THREE.BoxGeometry(0.28, 0.68, 0.42), darkMat, 1.08, 0.84);
    add(THREE, group, new THREE.CylinderGeometry(0.032, 0.048, 1.24, 10), darkMat, mx, 2.52, mz);
    add(THREE, group, new THREE.CylinderGeometry(0.11, 0.09, 0.08, 12), darkMat, mx, 3.12, mz, 0, 0, 0, false);
  }

  // Warning mast beacon lamp (kept independent for status color/pulse)
  add(THREE, group, new THREE.SphereGeometry(0.105, 14, 10), beaconMat, mx, 3.24, mz, 0, 0, 0, false).name = 'generator_beacon';

  let healthy = true;
  const setStatus = (ok) => {
    healthy = Boolean(ok);
    const hex = healthy ? '#55cc77' : '#ffaa3b';
    beaconMat.color.set(hex);
    beaconMat.emissive.set(hex);
    group.userData.statusOk = healthy;
  };
  setStatus(true);

  const update = (t = 0) => {
    rotor.rotation.x = t * (healthy ? 1.45 : 0.35);
    beaconMat.emissiveIntensity = healthy
      ? 1.15 + Math.sin(t * 2.4) * 0.3
      : 0.7 + Math.max(0, Math.sin(t * 6.0)) * 1.4;
  };

  if (scene?.add) scene.add(group);

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (scene?.remove) scene.remove(group);
    const geos = new Set(), mats = new Set();
    group.traverse((o) => { if (o.geometry) geos.add(o.geometry); if (o.material) mats.add(o.material); });
    geos.forEach((g) => g.dispose?.());
    mats.forEach((m) => m.dispose?.());
  };

  group.dispose = dispose;
  group.userData.dispose = dispose;
  return { group, update, setStatus, dispose };
}
