/**
 * CHR-03: Stylized resident coat torso with V-neck lapel collar,
 * leather belt, brass buckle (+Z front), shoulder bevels, and back seam (-Z).
 * Anchored at waist/bottom y = 0, height 0.58m, width ~0.48m, facing +Z.
 */
import { PALETTE } from './palette.js';

export function buildCharTorso(THREE, coatColor, accentColor) {
  const group = new THREE.Group();
  group.name = 'char_torso';

  const baseCoat = new THREE.Color(coatColor ?? PALETTE.wood);
  const seamTint = baseCoat.clone().multiplyScalar(0.76);
  const accent = accentColor ?? PALETTE.plaster;

  const coatMat = new THREE.MeshStandardMaterial({
    color: baseCoat,
    roughness: 0.78,
    metalness: 0.04,
  });
  const seamMat = new THREE.MeshStandardMaterial({
    color: seamTint,
    roughness: 0.84,
    metalness: 0.03,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accent,
    roughness: 0.7,
    metalness: 0.04,
  });
  const beltMat = new THREE.MeshStandardMaterial({
    color: PALETTE.boot,
    roughness: 0.62,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: PALETTE.brass,
    roughness: 0.28,
    metalness: 0.78,
  });

  const add = (geo, mat, px, py, pz, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(px, py, pz);
    mesh.rotation.set(rx, ry, rz);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  // Lower hem flare (y: 0.00 -> 0.17)
  add(new THREE.CylinderGeometry(0.172, 0.214, 0.17, 16), coatMat, 0, 0.085, 0, 0, 0, 0, 1, 1, 0.72);
  // Subtle lower hem trim band
  add(new THREE.CylinderGeometry(0.212, 0.218, 0.022, 16), seamMat, 0, 0.011, 0, 0, 0, 0, 1, 1, 0.725);

  // Tapered main torso (y: 0.16 -> 0.49)
  add(new THREE.CylinderGeometry(0.204, 0.168, 0.33, 16), coatMat, 0, 0.325, 0, 0, 0, 0, 1, 1, 0.72);

  // Rounded beveled upper chest / shoulder yoke (y: 0.47 -> 0.54)
  add(new THREE.CylinderGeometry(0.156, 0.204, 0.075, 16), coatMat, 0, 0.505, 0, 0, 0, 0, 1, 1, 0.69);

  // Slight shoulder cap bevels (total width ~0.48m)
  const capGeo = new THREE.SphereGeometry(0.082, 12, 10);
  add(capGeo, coatMat, 0.188, 0.468, 0, 0, 0, -0.18, 0.64, 0.74, 0.88);
  add(capGeo, coatMat, -0.188, 0.468, 0, 0, 0, 0.18, 0.64, 0.74, 0.88);

  // Leather belt & brass buckle (+Z front)
  add(new THREE.CylinderGeometry(0.178, 0.18, 0.046, 18), beltMat, 0, 0.165, 0, 0, 0, 0, 1, 1, 0.74);
  add(new THREE.BoxGeometry(0.064, 0.052, 0.018), brassMat, 0, 0.165, 0.132);
  add(new THREE.BoxGeometry(0.036, 0.026, 0.012), beltMat, 0, 0.165, 0.139);

  // V-neck lapel collar (+Z front) in accentColor
  const lapelGeo = new THREE.BoxGeometry(0.054, 0.175, 0.022);
  add(lapelGeo, accentMat, 0.05, 0.472, 0.123, -0.18, 0.18, -0.36);
  add(lapelGeo, accentMat, -0.05, 0.472, 0.123, -0.18, -0.18, 0.36);

  // Standing back collar rim wrapping around -Z (top reaches y = 0.58m)
  add(
    new THREE.TorusGeometry(0.094, 0.022, 8, 16, Math.PI * 1.18),
    accentMat,
    0,
    0.558,
    -0.012,
    -Math.PI * 0.5,
    0,
    -Math.PI * 0.09,
    1.04,
    0.85,
    1
  );

  // Small brass front buttons (+Z) below lapel for unmistakable front read
  const btnGeo = new THREE.SphereGeometry(0.012, 8, 8);
  add(btnGeo, brassMat, 0, 0.34, 0.133);
  add(btnGeo, brassMat, 0, 0.255, 0.13);

  // Subtle back center seam (-Z) & lower waist tab for rear distinction
  add(new THREE.BoxGeometry(0.018, 0.46, 0.012), seamMat, 0, 0.25, -0.122);
  add(new THREE.BoxGeometry(0.068, 0.026, 0.014), seamMat, 0, 0.165, -0.132);

  const geos = new Set();
  const mats = new Set();
  group.traverse((o) => {
    if (o.geometry) geos.add(o.geometry);
    if (Array.isArray(o.material)) o.material.forEach((m) => { if (m) mats.add(m); });
    else if (o.material) mats.add(o.material);
  });

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (const geo of geos) geo.dispose?.();
    for (const mat of mats) mat.dispose?.();
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };

  return group;
}
