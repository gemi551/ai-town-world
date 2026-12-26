/**
 * CHR-02: Swingable resident legs and cuffed leather boots.
 * Each returned group pivots at the hip (local y = 0) and drops to sole y = -0.56m.
 */

import { PALETTE } from './palette.js';

const HIP_OFFSET_X = 0.095;
const LEG_DROP = 0.56; // Pivot-to-sole height in meters (local y: 0 -> -0.56)

function makeLeg(THREE, side, name, pantsMat, cuffMat, bootMat, soleMat) {
  const leg = new THREE.Group();
  leg.name = name;
  leg.position.set(side * HIP_OFFSET_X, 0, 0);

  const place = (geom, mat, x, y, z, rx = 0, sx = 1, sy = 1, sz = 1) => {
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(x, y, z);
    if (rx) mesh.rotation.x = rx;
    if (sx !== 1 || sy !== 1 || sz !== 1) mesh.scale.set(sx, sy, sz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    leg.add(mesh);
    return mesh;
  };

  // Rounded hip cap so leg swing stays sealed against the torso
  place(new THREE.SphereGeometry(0.082, 12, 8), pantsMat, 0, 0, 0);

  // Rounded trouser cylinder (0 -> -0.38m)
  place(new THREE.CylinderGeometry(0.082, 0.070, 0.38, 12), pantsMat, 0, -0.19, 0);

  // Cuffed trouser hem around the ankle
  place(new THREE.CylinderGeometry(0.079, 0.077, 0.055, 12), cuffMat, 0, -0.385, 0);
  place(new THREE.TorusGeometry(0.073, 0.010, 8, 12), cuffMat, 0, -0.410, 0, Math.PI / 2);

  // Boot shaft (-0.41 -> -0.505m)
  place(new THREE.CylinderGeometry(0.064, 0.068, 0.095, 12), bootMat, 0, -0.4575, 0);

  // Boot upper vamp
  place(new THREE.BoxGeometry(0.118, 0.058, 0.145), bootMat, 0, -0.510, 0.036);

  // Slightly upturned rounded leather toe cap
  place(
    new THREE.SphereGeometry(0.062, 12, 8),
    bootMat,
    0,
    -0.514,
    0.104,
    -0.18,
    0.96,
    0.62,
    1.18
  );

  // Boot sole (bottom reaches exact y = -0.56m)
  place(new THREE.BoxGeometry(0.124, 0.026, 0.212), soleMat, 0, -(LEG_DROP - 0.013), 0.036);

  // Defined boot heel block (bottom reaches exact y = -0.56m)
  place(new THREE.BoxGeometry(0.120, 0.030, 0.070), soleMat, 0, -(LEG_DROP - 0.015), -0.035);

  return leg;
}

export function buildCharLegs(THREE, pantsColor = '#3f4b56', bootColor = PALETTE.boot) {
  const cuffColor = new THREE.Color(pantsColor).multiplyScalar(0.84);
  const soleColor = new THREE.Color(bootColor).multiplyScalar(0.68);

  const pantsMat = new THREE.MeshStandardMaterial({
    color: pantsColor,
    roughness: 0.85,
    metalness: 0.02,
  });

  const cuffMat = new THREE.MeshStandardMaterial({
    color: cuffColor,
    roughness: 0.88,
    metalness: 0.02,
  });

  const bootMat = new THREE.MeshStandardMaterial({
    color: bootColor,
    roughness: 0.48,
    metalness: 0.08,
  });

  const soleMat = new THREE.MeshStandardMaterial({
    color: soleColor,
    roughness: 0.72,
    metalness: 0.05,
  });

  const legL = makeLeg(THREE, -1, 'char_leg_L', pantsMat, cuffMat, bootMat, soleMat);
  const legR = makeLeg(THREE, 1, 'char_leg_R', pantsMat, cuffMat, bootMat, soleMat);

  const geos = new Set();
  const mats = new Set();
  const collect = (o) => {
    if (o.geometry) geos.add(o.geometry);
    if (Array.isArray(o.material)) o.material.forEach((m) => { if (m) mats.add(m); });
    else if (o.material) mats.add(o.material);
  };
  legL.traverse(collect);
  legR.traverse(collect);

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (const geo of geos) geo.dispose?.();
    for (const mat of mats) mat.dispose?.();
  };

  legL.dispose = dispose;
  legL.userData = { ...(legL.userData || {}), dispose };
  legR.dispose = dispose;
  legR.userData = { ...(legR.userData || {}), dispose };

  return { legL, legR, dispose };
}
