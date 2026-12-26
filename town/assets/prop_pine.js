import { createRng } from './noise.js';
import { PALETTE } from './palette.js';
import { sampleGroundY, getRiverCenterZ, getRiverHalfWidth } from './anchors.js';

function makeScallopedTier(THREE, topR, botR, h, lobes, segs, rng) {
  const geo = new THREE.CylinderGeometry(topR, botR, h, segs, 3, false);
  const pos = geo.attributes.position;
  const p1 = rng() * Math.PI * 2;
  const p2 = rng() * Math.PI * 2;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (Math.hypot(x, z) < 1e-4) continue;
    const t = Math.max(0, Math.min(1, (h * 0.5 - y) / h));
    const a = Math.atan2(z, x);
    const wave = Math.sin(a * lobes + p1);
    const rs = 1 + wave * 0.16 * t * t + Math.sin(a * 2 + p2) * 0.06 * t;
    const droop = -Math.max(0, wave) * 0.14 * h * Math.pow(t, 2.2);
    pos.setXYZ(i, x * rs, y + droop, z * rs);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export function buildPineTree(THREE, seed = 1, scale = 1.0) {
  const rng = createRng(seed);
  const group = new THREE.Group();
  group.name = `pine_tree_${seed}`;

  const geos = [];
  const mats = [];

  const tiers = rng() > 0.35 ? 5 : 4;
  const trunkH = 1.35 + rng() * 0.35;
  const barkMat = new THREE.MeshStandardMaterial({
    color: PALETTE.woodDark ?? 0x4e3726,
    roughness: 0.92,
    metalness: 0.02,
  });
  mats.push(barkMat);

  const cDark = new THREE.Color(PALETTE.pineDark ?? '#2f4f33');
  const cMid = new THREE.Color(PALETTE.pineMid ?? '#3d5c3a');
  const cLight = new THREE.Color(PALETTE.pineLight ?? '#4c7246');
  const hShift = (rng() - 0.5) * 0.03;
  const lShift = (rng() - 0.5) * 0.04;

  const pivot = new THREE.Group();
  pivot.rotation.set((rng() - 0.5) * 0.09, rng() * Math.PI * 2, (rng() - 0.5) * 0.09);
  group.add(pivot);

  const trunkGeo = new THREE.CylinderGeometry(0.11, 0.21, trunkH, 7);
  geos.push(trunkGeo);
  const trunk = new THREE.Mesh(trunkGeo, barkMat);
  trunk.position.y = trunkH * 0.5 - 0.02;
  trunk.castShadow = trunk.receiveShadow = true;
  pivot.add(trunk);

  const baseR = 1.18 + rng() * 0.24;
  let curY = trunkH * 0.62;
  for (let i = 0; i < tiers; i++) {
    const f = i / (tiers - 1);
    const tierH = (1.12 - f * 0.16) * (0.94 + rng() * 0.14);
    const botR = baseR * (1 - f * 0.58) * (0.95 + rng() * 0.1);
    const topR = i === tiers - 1 ? 0.02 : botR * 0.26;
    const lobes = 6 + (i % 2 === 0 ? 1 : 0);

    const col = new THREE.Color();
    if (f < 0.5) col.copy(cDark).lerp(cMid, f * 2);
    else col.copy(cMid).lerp(cLight, (f - 0.5) * 2);
    col.offsetHSL(hShift, 0.02 * (f - 0.5), lShift);

    const mat = new THREE.MeshStandardMaterial({
      color: col,
      roughness: 0.84 - f * 0.06,
      metalness: 0.01,
      flatShading: true,
    });
    mats.push(mat);
    const tierGeo = makeScallopedTier(THREE, topR, botR, tierH, lobes, lobes * 3, rng);
    geos.push(tierGeo);
    const mesh = new THREE.Mesh(tierGeo, mat);
    mesh.position.set((rng() - 0.5) * 0.05 * (1 - f), curY + tierH * 0.5, (rng() - 0.5) * 0.05 * (1 - f));
    mesh.rotation.y = rng() * Math.PI * 2;
    mesh.castShadow = mesh.receiveShadow = true;
    pivot.add(mesh);
    curY += tierH * 0.56;
  }

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < geos.length; i++) geos[i].dispose?.();
    for (let i = 0; i < mats.length; i++) mats[i].dispose?.();
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  group.scale.setScalar(scale);
  return group;
}

export function scatterPines(THREE, scene, count = 28, seed = 707) {
  const rng = createRng(seed);
  const group = new THREE.Group();
  group.name = 'pine_forest_scatter';

  const placed = [];
  let attempts = 0;
  while (placed.length < count && attempts < count * 28) {
    attempts++;
    const a = rng() * Math.PI * 2;
    const r = 12.5 + Math.pow(rng(), 0.72) * 44;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;

    if (Math.abs(x) < 11 && Math.abs(z) < 10) continue;
    const riverZ = getRiverCenterZ(x);
    const halfW = Math.max(0.5, getRiverHalfWidth(x));
    if (Math.abs(z - riverZ) < halfW + 3.2) continue;

    const minDist = 3.6 + rng() * 1.4;
    let ok = true;
    for (let i = 0; i < placed.length; i++) {
      const dx = x - placed[i].x, dz = z - placed[i].z;
      if (dx * dx + dz * dz < minDist * minDist) { ok = false; break; }
    }
    if (!ok) continue;

    const tree = buildPineTree(THREE, seed + placed.length * 17, 0.8 + rng() * 0.62);
    tree.position.set(x, sampleGroundY(x, z) - 0.14, z);
    tree.rotation.y = rng() * Math.PI * 2;
    group.add(tree);
    placed.push({ x, z });
  }

  if (scene?.add) scene.add(group);

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (scene?.remove) scene.remove(group);
    const geos = new Set(), mats = new Set();
    group.traverse((o) => {
      if (o.geometry) geos.add(o.geometry);
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach((m) => mats.add(m));
        else mats.add(o.material);
      }
    });
    geos.forEach((g) => g.dispose?.());
    mats.forEach((m) => m.dispose?.());
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  return { group, dispose };
}
