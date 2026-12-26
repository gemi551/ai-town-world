// ARC-04: Triangular stucco gable infills, V-shaped fascia bargeboards & ridge beam
import { makePlasterTex, makeWoodTex } from './textures.js';
import { PALETTE } from './palette.js';
import { mergeStaticGeos } from './merge_geo.js';

export function buildGableTrim(THREE, w = 4.4, d = 3.8, roofH = 1.65, overhang = 0.45) {
  const group = new THREE.Group();
  group.name = 'arc04_gable_trim';

  const plasterTex = makePlasterTex(THREE, 404);
  const woodTex = makeWoodTex(THREE, 406);

  const plasterMat = new THREE.MeshStandardMaterial({
    map: plasterTex || undefined,
    color: PALETTE.plaster || '#e6dec8',
    roughness: 0.9,
    metalness: 0.0,
  });

  const timberMat = new THREE.MeshStandardMaterial({
    map: woodTex || undefined,
    color: PALETTE.woodDark || '#4e3623',
    roughness: 0.84,
    metalness: 0.04,
  });

  const srcGeos = [];
  const plasterItems = [];
  const timberItems = [];
  const push = (list, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    if (!srcGeos.includes(geo)) srcGeos.push(geo);
    list.push({ geo, mat, x, y, z, rx, ry, rz, dispose: false });
  };

  // Triangular stucco gable end infills (Shape + ExtrudeGeometry) closing roof gap cleanly
  const halfD = d * 0.5;
  const wallT = 0.22;
  const shape = new THREE.Shape();
  shape.moveTo(-halfD, 0);
  shape.lineTo(halfD, 0);
  shape.lineTo(0, roofH);
  shape.closePath();

  const gableGeo = new THREE.ExtrudeGeometry(shape, { depth: wallT, bevelEnabled: false });
  // Local +Z extrudes to +X after rotation.y = PI/2
  push(plasterItems, gableGeo, plasterMat, -w * 0.5, 0, 0, 0, Math.PI * 0.5, 0);
  push(plasterItems, gableGeo, plasterMat, w * 0.5 - wallT, 0, 0, 0, Math.PI * 0.5, 0);

  // V-shaped dark timber fascia bargeboards along both overhanging gable ends
  const halfSpan = halfD + overhang;
  const slopeLen = Math.hypot(halfSpan, roofH) + 0.08;
  const angle = Math.atan2(roofH, halfSpan);
  const bargeGeo = new THREE.BoxGeometry(0.065, 0.16, slopeLen);
  const kingGeo = new THREE.BoxGeometry(0.07, Math.min(0.45, roofH * 0.32), 0.09);

  for (const ex of [-1, 1]) {
    const bx = ex * (w * 0.5 + overhang);
    for (const s of [-1, 1]) {
      push(timberItems, bargeGeo, timberMat, bx, roofH * 0.5 - 0.02, s * halfSpan * 0.5, s * angle, 0, 0);
    }
    // Small king-post vertical trim accent inside the gable apex
    push(timberItems, kingGeo, timberMat, ex * (w * 0.5 + 0.02), roofH * 0.72, 0);
  }

  // Projecting cylindrical ridge beam at peak y = roofH
  const ridgeLen = w + overhang * 2 + 0.38;
  const ridgeGeo = new THREE.CylinderGeometry(0.085, 0.085, ridgeLen, 10);
  push(timberItems, ridgeGeo, timberMat, 0, roofH - 0.03, 0, 0, 0, Math.PI * 0.5);

  const geos = [];
  const mergedPlaster = mergeStaticGeos(THREE, plasterItems);
  const mergedTimber = mergeStaticGeos(THREE, timberItems);
  if (mergedPlaster && mergedTimber) {
    for (let i = 0; i < srcGeos.length; i++) srcGeos[i].dispose?.();
    const pm = new THREE.Mesh(mergedPlaster, plasterMat);
    pm.castShadow = true;
    pm.receiveShadow = true;
    pm.name = 'gable_plaster';
    group.add(pm);
    const tm = new THREE.Mesh(mergedTimber, timberMat);
    tm.castShadow = true;
    tm.receiveShadow = true;
    tm.name = 'gable_timber';
    group.add(tm);
    geos.push(mergedPlaster, mergedTimber);
  } else {
    mergedPlaster?.dispose?.();
    mergedTimber?.dispose?.();
    const all = plasterItems.concat(timberItems);
    for (let i = 0; i < all.length; i++) {
      const it = all[i];
      const m = new THREE.Mesh(it.geo, it.mat);
      m.position.set(it.x, it.y, it.z);
      if (it.rx || it.ry || it.rz) { m.rotation.x = it.rx; m.rotation.y = it.ry; m.rotation.z = it.rz; }
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    }
    geos.push(...srcGeos);
  }

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < geos.length; i++) geos[i].dispose?.();
    plasterMat.dispose?.();
    timberMat.dispose?.();
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  return group;
}
