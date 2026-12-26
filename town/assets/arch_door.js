// ARC-06 + 27-B1: Paneled timber door merged by material via mergeStaticGeos (5 draw calls, Mesh fallback)
import { PALETTE } from './palette.js';
import { makeWoodTex } from './textures.js';
import { mergeStaticGeos } from './merge_geo.js';

export function buildTimberDoor(THREE, doorW = 0.92, doorH = 1.82) {
  const group = new THREE.Group();
  group.name = 'arc06_timber_door';
  const woodTex = makeWoodTex(THREE, 606);
  const glowHex = PALETTE.windowGlow || '#ffcf70';

  const frameMat = new THREE.MeshStandardMaterial({ map: woodTex || undefined, color: PALETTE.woodDark || '#4e3623', roughness: 0.86, metalness: 0.03 });
  const slabMat = new THREE.MeshStandardMaterial({ map: woodTex || undefined, color: '#664228', roughness: 0.82, metalness: 0.02 });
  const seamMat = new THREE.MeshStandardMaterial({ color: '#3a2415', roughness: 0.9, metalness: 0 });
  const glassMat = new THREE.MeshStandardMaterial({ color: glowHex, emissive: glowHex, emissiveIntensity: 0.65, roughness: 0.25, metalness: 0.05 });
  const brassMat = new THREE.MeshStandardMaterial({ color: PALETTE.brass || '#d4a64a', roughness: 0.28, metalness: 0.72 });

  const finalGeos = [];
  const buckets = new Map();
  const addMesh = (geo, mat, cast, x = 0, y = 0, z = 0, rx = 0) => {
    if (!finalGeos.includes(geo)) finalGeos.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    m.castShadow = cast;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  const queue = (geo, mat, x, y, z, rx = 0, cast = true) => {
    let b = buckets.get(mat);
    if (!b) { b = { mat, cast, items: [] }; buckets.set(mat, b); }
    b.items.push({ geo, x, y, z, rx, dispose: false });
  };

  const fT = 0.085, fD = 0.14, sillH = 0.04;
  const innerW = Math.max(0.5, doorW - fT * 2);
  const innerH = Math.max(1.2, doorH - fT);
  const jambH = doorH - sillH;

  // Threshold sill seated at y = 0 + outer timber jamb frame
  queue(new THREE.BoxGeometry(doorW + 0.08, sillH, fD + 0.04), frameMat, 0, sillH * 0.5, 0.02);
  const jambGeo = new THREE.BoxGeometry(fT, jambH, fD);
  queue(jambGeo, frameMat, -doorW * 0.5 + fT * 0.5, sillH + jambH * 0.5, 0.02);
  queue(jambGeo, frameMat, doorW * 0.5 - fT * 0.5, sillH + jambH * 0.5, 0.02);
  queue(new THREE.BoxGeometry(doorW + 0.06, fT + 0.015, fD + 0.02), frameMat, 0, doorH - fT * 0.45, 0.03);

  // Slightly recessed paneled door slab (#664228) + 3 vertical plank seams
  const slabH = innerH - sillH, slabZ = -0.02, slabD = 0.065, slabY = sillH + slabH * 0.5;
  addMesh(new THREE.BoxGeometry(innerW + 0.01, slabH + 0.01, slabD), slabMat, true, 0, slabY, slabZ);
  const seamGeo = new THREE.BoxGeometry(0.012, slabH - 0.08, 0.01);
  for (let i = -1; i <= 1; i++) queue(seamGeo, seamMat, i * innerW * 0.25, slabY, slabZ + slabD * 0.5 + 0.002, 0, false);

  // Upper & lower cross rails for recessed depth
  const railGeo = new THREE.BoxGeometry(innerW - 0.04, 0.055, 0.02);
  queue(railGeo, frameMat, 0, sillH + slabH * 0.16, slabZ + slabD * 0.5 + 0.008);
  queue(railGeo, frameMat, 0, sillH + slabH * 0.62, slabZ + slabD * 0.5 + 0.008);

  // Small upper warm-glass peek window (independent Mesh) + slim trim
  const wW = innerW * 0.42, wH = 0.28, wY = sillH + slabH * 0.78, wZ = slabZ + slabD * 0.5 + 0.006;
  addMesh(new THREE.BoxGeometry(wW, wH, 0.016), glassMat, false, 0, wY, wZ);
  const hTrim = new THREE.BoxGeometry(wW + 0.05, 0.032, 0.026);
  const vTrim = new THREE.BoxGeometry(0.032, wH + 0.03, 0.026);
  queue(hTrim, frameMat, 0, wY + wH * 0.5, wZ + 0.006);
  queue(hTrim, frameMat, 0, wY - wH * 0.5, wZ + 0.006);
  queue(vTrim, frameMat, -wW * 0.5, wY, wZ + 0.006);
  queue(vTrim, frameMat, wW * 0.5, wY, wZ + 0.006);

  // Spherical brass doorknob on small rosette backplate
  const kX = innerW * 0.34, kY = 0.94, kZ = slabZ + slabD * 0.5;
  queue(new THREE.CylinderGeometry(0.034, 0.036, 0.014, 12), brassMat, kX, kY, kZ + 0.007, Math.PI * 0.5, false);
  queue(new THREE.CylinderGeometry(0.012, 0.012, 0.036, 8), brassMat, kX, kY, kZ + 0.025, Math.PI * 0.5, false);
  queue(new THREE.SphereGeometry(0.032, 12, 10), brassMat, kX, kY, kZ + 0.052, 0, false);

  for (const b of buckets.values()) {
    const merged = mergeStaticGeos(THREE, b.items);
    if (merged) {
      const seen = new Set();
      for (const it of b.items) { if (!seen.has(it.geo)) { seen.add(it.geo); it.geo.dispose?.(); } }
      addMesh(merged, b.mat, b.cast);
    } else {
      for (const it of b.items) addMesh(it.geo, b.mat, b.cast, it.x, it.y, it.z, it.rx);
    }
  }

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < finalGeos.length; i++) finalGeos[i].dispose?.();
    frameMat.dispose?.();
    slabMat.dispose?.();
    seamMat.dispose?.();
    glassMat.dispose?.();
    brassMat.dispose?.();
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  return group;
}
