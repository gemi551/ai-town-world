// ARC-01: Rubble-stone foundation plinth with -0.35m skirt and beveled coping ledge
import { makeStoneTex } from "./textures.js";
import { PALETTE } from "./palette.js";
import { mergeStaticGeos } from "./merge_geo.js";

function tintHex(key, fallback) {
  const v = PALETTE && PALETTE[key];
  if (typeof v === "string" || typeof v === "number") return v;
  if (v && typeof v === "object") return v.base ?? v.primary ?? v.hex ?? fallback;
  return fallback;
}

/**
 * Builds a stone plinth whose foundation extends to y = -0.35 and top deck sits exactly at y = h.
 * @param {object} THREE
 * @param {number} [w=4.6]
 * @param {number} [d=4.0]
 * @param {number} [h=0.45]
 * @param {number} [seed=11]
 * @returns {object} THREE.Group
 */
export function buildPlinth(THREE, w = 4.6, d = 4.0, h = 0.45, seed = 11) {
  const group = new THREE.Group();
  group.name = "arch_plinth";

  const SKIRT_DEPTH = 0.35;
  const COPING_H = Math.min(0.08, Math.max(0.04, h * 0.3));
  const baseW = w + 0.25;
  const baseD = d + 0.25;
  const bodyH = Math.max(0.05, h - COPING_H + SKIRT_DEPTH);

  const rawStoneTex = makeStoneTex(THREE, seed);
  let stoneTex = rawStoneTex || undefined;
  if (rawStoneTex && typeof rawStoneTex.clone === "function") {
    stoneTex = rawStoneTex.clone();
    if (stoneTex) stoneTex.needsUpdate = true;
    if (stoneTex && stoneTex.repeat && typeof stoneTex.repeat.set === "function") {
      stoneTex.repeat.set(Math.max(1, baseW / 2.4), Math.max(0.5, bodyH / 1.4));
    }
  }

  const bodyMat = new THREE.MeshStandardMaterial({
    map: stoneTex || undefined,
    color: tintHex("stone", 0xffffff),
    roughness: 0.9,
    metalness: 0.0,
  });

  // Main foundation body: y in [-0.35, h - COPING_H]
  const bodyY = -SKIRT_DEPTH + bodyH * 0.5;
  const bodyGeo = new THREE.BoxGeometry(baseW, bodyH, baseD);

  // Subtle beveled top coping ledge: top surface exact at y = h
  const copingW = baseW + 0.12;
  const copingD = baseD + 0.12;
  const copingMat = new THREE.MeshStandardMaterial({
    color: tintHex("stoneLight", 0xa8a49c),
    roughness: 0.9,
    metalness: 0.0,
  });

  const copingY = h - COPING_H * 0.5;
  const copingGeo = new THREE.BoxGeometry(copingW, COPING_H, copingD);

  // Four slim chamfered trim strips just beneath the coping edge for a stepped profile
  const trimH = 0.03;
  const trimGeoFB = new THREE.BoxGeometry(baseW + 0.06, trimH, 0.06);
  const trimGeoLR = new THREE.BoxGeometry(0.06, trimH, baseD + 0.06);
  const trimY = h - COPING_H - trimH * 0.5;

  // Shared geometries (trimGeoFB, trimGeoLR) MUST use dispose: false to avoid double-free
  const bodyItems = [{ geo: bodyGeo, y: bodyY, dispose: false }];
  const copingItems = [
    { geo: copingGeo, y: copingY, dispose: false },
    { geo: trimGeoFB, y: trimY, z: -baseD * 0.5, dispose: false },
    { geo: trimGeoLR, x: -baseW * 0.5, y: trimY, dispose: false },
    { geo: trimGeoFB, y: trimY, z: baseD * 0.5, dispose: false },
    { geo: trimGeoLR, x: baseW * 0.5, y: trimY, dispose: false },
  ];

  const mergedBody = mergeStaticGeos(THREE, bodyItems);
  const mergedCoping = mergedBody ? mergeStaticGeos(THREE, copingItems) : null;

  const geos = [];
  if (mergedBody && mergedCoping) {
    bodyGeo.dispose?.();
    copingGeo.dispose?.();
    trimGeoFB.dispose?.();
    trimGeoLR.dispose?.();

    geos.push(mergedBody, mergedCoping);

    const bodyMesh = new THREE.Mesh(mergedBody, bodyMat);
    bodyMesh.name = "plinth_body";
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);

    const copingMesh = new THREE.Mesh(mergedCoping, copingMat);
    copingMesh.name = "plinth_coping";
    copingMesh.castShadow = true;
    copingMesh.receiveShadow = true;
    group.add(copingMesh);
  } else {
    mergedBody?.dispose?.();
    mergedCoping?.dispose?.();
    geos.push(bodyGeo, copingGeo, trimGeoFB, trimGeoLR);

    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.position.y = bodyY;
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);

    const copingMesh = new THREE.Mesh(copingGeo, copingMat);
    copingMesh.position.y = copingY;
    copingMesh.castShadow = true;
    copingMesh.receiveShadow = true;
    group.add(copingMesh);

    for (const s of [-1, 1]) {
      const fb = new THREE.Mesh(trimGeoFB, copingMat);
      fb.position.set(0, trimY, s * (baseD * 0.5));
      fb.receiveShadow = true;
      group.add(fb);
      const lr = new THREE.Mesh(trimGeoLR, copingMat);
      lr.position.set(s * (baseW * 0.5), trimY, 0);
      lr.receiveShadow = true;
      group.add(lr);
    }
  }

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < geos.length; i++) geos[i].dispose?.();
    bodyMat.dispose?.();
    copingMat.dispose?.();
  };

  group.dispose = dispose;
  group.userData = { w: baseW, d: baseD, h, skirtDepth: SKIRT_DEPTH, copingH: COPING_H, dispose };
  return group;
}
