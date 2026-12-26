// PRP-02: Bridge chamfered timber posts and dual arched handrails
import { makeWoodTex } from "./textures.js";
import { PALETTE } from "./palette.js";
import { mergeStaticGeos } from "./merge_geo.js";

function palColor(key, fallback) {
  const v = PALETTE && PALETTE[key];
  if (typeof v === "string" || typeof v === "number") return v;
  if (v && typeof v === "object") return v.base ?? v.primary ?? v.hex ?? fallback;
  return fallback;
}

function addMesh(parent, THREE, geo, mat, x, y, z, rx = 0, ry = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rx) m.rotation.x = rx;
  if (ry) m.rotation.y = ry;
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Builds twin curved waist-high handrails seated onto bridgeInfo.getDeckY(localZ).
 * @param {object} THREE
 * @param {{ getDeckY: (z: number) => number, deckHalfW: number, deckHalfLen: number }} bridgeInfo
 * @param {number} [height=0.85]
 */
export function buildBridgeHandrail(THREE, bridgeInfo, height = 0.85) {
  const group = new THREE.Group();
  group.name = "prop_bridge_rail";

  const { getDeckY, deckHalfW, deckHalfLen } = bridgeInfo;
  const railX = Math.max(0.2, deckHalfW - 0.1);
  const spanLen = deckHalfLen * 2;
  const postCount = 5;
  const postW = 0.11;
  const sink = 0.08;
  const railSegs = 16;

  const map = makeWoodTex(THREE, 602);
  const mkMat = (key, fb, roughness) =>
    new THREE.MeshStandardMaterial({ map: map || undefined, color: palColor(key, fb), roughness, metalness: 0.0 });
  const postMat = mkMat("woodPost", "#63452b", 0.86);
  const railMat = mkMat("woodRail", "#765336", 0.82);
  const capMat = mkMat("woodDark", "#4b3220", 0.88);

  const shaftH = height + sink - 0.06;
  const shaftGeo = new THREE.BoxGeometry(postW, shaftH, postW);
  const baseCollarGeo = new THREE.BoxGeometry(postW * 1.18, 0.06, postW * 1.18);
  const topCollarGeo = new THREE.BoxGeometry(postW * 1.14, 0.04, postW * 1.14);
  const capGeo = new THREE.CylinderGeometry(postW * 0.34, postW * 0.68, 0.065, 4);
  const geos = [shaftGeo, baseCollarGeo, topCollarGeo, capGeo];
  const mergedGeos = [];

  const zStart = -deckHalfLen + 0.16;
  const zEnd = deckHalfLen - 0.16;
  const rails = [
    { offY: height - 0.07, w: 0.095, h: 0.062 },
    { offY: height * 0.46, w: 0.07, h: 0.052 },
  ];

  // Bucket static items by material; dispose: false guards all reused post & rail geometries
  const postItems = [];
  const capItems = [];
  const railItems = [];
  for (const sx of [-1, 1]) {
    const x = sx * railX;
    for (let i = 0; i < postCount; i++) {
      const z = zStart + (zEnd - zStart) * (i / (postCount - 1));
      const py = getDeckY(z);
      postItems.push({ geo: shaftGeo, x, y: py + shaftH * 0.5 - sink, z, dispose: false });
      capItems.push({ geo: baseCollarGeo, x, y: py + 0.015, z, dispose: false });
      capItems.push({ geo: topCollarGeo, x, y: py + height - 0.08, z, dispose: false });
      capItems.push({ geo: capGeo, x, y: py + height - 0.025, z, ry: Math.PI * 0.25, dispose: false });
    }
  }

  for (const r of rails) {
    for (let s = 0; s < railSegs; s++) {
      const z0 = -deckHalfLen + (spanLen / railSegs) * s;
      const z1 = -deckHalfLen + (spanLen / railSegs) * (s + 1);
      const y0 = getDeckY(z0) + r.offY;
      const y1 = getDeckY(z1) + r.offY;
      const dz = z1 - z0;
      const dy = y1 - y0;
      const segLen = Math.hypot(dz, dy) + 0.03;
      const geo = new THREE.BoxGeometry(r.w, r.h, segLen);
      geos.push(geo);
      const ry = (y0 + y1) * 0.5;
      const rz = (z0 + z1) * 0.5;
      const rx = Math.atan2(-dy, dz);
      for (const sx of [-1, 1]) {
        railItems.push({ geo, x: sx * railX, y: ry, z: rz, rx, dispose: false });
      }
    }
  }

  const buckets = [
    { mat: postMat, items: postItems },
    { mat: capMat, items: capItems },
    { mat: railMat, items: railItems },
  ];
  const mergedResults = buckets.map((b) => mergeStaticGeos(THREE, b.items));
  if (mergedResults.every(Boolean)) {
    for (let i = 0; i < buckets.length; i++) {
      const mg = mergedResults[i];
      mergedGeos.push(mg);
      const m = new THREE.Mesh(mg, buckets[i].mat);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    }
  } else {
    for (const mg of mergedResults) mg?.dispose?.();
    for (const b of buckets) {
      for (const it of b.items) {
        addMesh(group, THREE, it.geo, b.mat, it.x, it.y, it.z, it.rx, it.ry);
      }
    }
  }

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < mergedGeos.length; i++) mergedGeos[i].dispose?.();
    for (let i = 0; i < geos.length; i++) geos[i].dispose?.();
    postMat.dispose?.();
    railMat.dispose?.();
    capMat.dispose?.();
  };

  group.dispose = dispose;
  group.userData = { height, postCount, railSegs, railX, dispose };
  return group;
}
