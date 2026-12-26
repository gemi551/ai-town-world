import { makeStoneTex } from './textures.js';
import { PALETTE } from './palette.js';

function add(T, p, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sh = true) {
  const o = new T.Mesh(geo, m);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  o.castShadow = o.receiveShadow = sh;
  p.add(o);
  return o;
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

  // Stepped concrete plinth grounded at y = 0
  add(THREE, group, new THREE.BoxGeometry(3.2, 0.28, 2.4), concreteMat, 0, 0.14);
  add(THREE, group, new THREE.BoxGeometry(2.65, 0.22, 1.85), concreteMat, 0, 0.39);

  // Ribbed steel cooling-fin cabinet + exhaust stacks + brass gauge
  const cx = -0.38;
  add(THREE, group, new THREE.BoxGeometry(1.62, 1.36, 1.3), steelMat, cx, 1.18);
  add(THREE, group, new THREE.BoxGeometry(1.74, 0.11, 1.42), darkMat, cx, 1.91);
  const finGeo = new THREE.BoxGeometry(1.48, 0.055, 1.44);
  for (let i = 0; i < 6; i++) add(THREE, group, finGeo, darkMat, cx, 0.76 + i * 0.175, 0, 0, 0, 0, false);

  add(THREE, group, new THREE.BoxGeometry(0.46, 0.38, 0.06), darkMat, cx - 0.34, 1.34, 0.67, 0, 0, 0, false);
  add(THREE, group, new THREE.CylinderGeometry(0.085, 0.085, 0.04, 14), brassMat, cx - 0.34, 1.36, 0.7, Math.PI / 2, 0, 0, false);
  add(THREE, group, new THREE.CylinderGeometry(0.09, 0.11, 0.56, 12), darkMat, cx - 0.26, 2.24, -0.28);
  add(THREE, group, new THREE.CylinderGeometry(0.13, 0.13, 0.04, 12), darkMat, cx - 0.26, 2.55, -0.28);
  add(THREE, group, new THREE.CylinderGeometry(0.075, 0.095, 0.44, 12), darkMat, cx + 0.18, 2.18, -0.28);

  // Exposed copper-wound flywheel / turbine
  const rotor = new THREE.Group();
  rotor.name = 'generator_flywheel';
  rotor.position.set(0.76, 1.12, 0);
  group.add(rotor);

  const hpi = Math.PI / 2;
  add(THREE, rotor, new THREE.CylinderGeometry(0.08, 0.08, 0.78, 12), darkMat, -0.05, 0, 0, 0, 0, hpi);
  add(THREE, rotor, new THREE.TorusGeometry(0.56, 0.068, 10, 24), darkMat, 0, 0, 0, 0, hpi);
  add(THREE, rotor, new THREE.TorusGeometry(0.42, 0.055, 10, 20), copperMat, 0, 0, 0, 0, hpi);
  add(THREE, rotor, new THREE.TorusGeometry(0.42, 0.045, 8, 20), copperMat, -0.14, 0, 0, 0, hpi, 0, false);
  add(THREE, rotor, new THREE.TorusGeometry(0.42, 0.045, 8, 20), copperMat, 0.14, 0, 0, 0, hpi, 0, false);

  const spokeGeo = new THREE.BoxGeometry(0.055, 1.04, 0.06);
  for (let i = 0; i < 3; i++) add(THREE, rotor, spokeGeo, copperMat, 0, 0, 0, (i * Math.PI) / 3);
  add(THREE, group, new THREE.BoxGeometry(0.28, 0.68, 0.42), darkMat, 1.08, 0.84);

  // Warning mast beacon lamp
  const mx = -0.96, mz = -0.44;
  add(THREE, group, new THREE.CylinderGeometry(0.032, 0.048, 1.24, 10), darkMat, mx, 2.52, mz);
  add(THREE, group, new THREE.CylinderGeometry(0.11, 0.09, 0.08, 12), darkMat, mx, 3.12, mz, 0, 0, 0, false);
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
