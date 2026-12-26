// PRP-04: Rounded broadleaf bush clusters with optional wildflower buds
import { createRng } from './noise.js';
import { PALETTE } from './palette.js';
import { sampleGroundY, getRiverCenterZ, getRiverHalfWidth, resolveSafeStandPos } from './anchors.js';

const LEAF = ['#4d733e', '#628949'];
const BUD = ['#f6e59a', '#fff8e8'];

function perturb(geom, seed) {
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const s = Math.sin(x * 12.99 + y * 78.23 + z * 37.72 + seed * 1.37) * 43758.545;
    const k = 0.85 + (s - Math.floor(s)) * 0.28;
    pos.setXYZ(i, x * k, y * k, z * k);
  }
  geom.computeVertexNormals();
  return geom;
}

export function buildBushCluster(THREE, seed = 1, scale = 1.0) {
  const rng = createRng(seed);
  const group = new THREE.Group();
  group.name = `prp04_bush_${seed}`;

  const geos = new Set(), mats = new Set();
  const leafMats = LEAF.map((c) => {
    const mat = new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, metalness: 0, flatShading: true });
    mats.add(mat);
    return mat;
  });
  const n = 3 + Math.floor(rng() * 3);
  const puffs = [];

  for (let i = 0; i < n; i++) {
    const r = i === 0 ? 0.36 + rng() * 0.12 : 0.22 + rng() * 0.16;
    const sy = 0.68 + rng() * 0.18;
    const ang = (i / Math.max(1, n - 1)) * Math.PI * 2 + rng() * 0.6;
    const d = i === 0 ? 0 : 0.22 + rng() * 0.22;
    const px = Math.cos(ang) * d, pz = Math.sin(ang) * d, py = r * sy * 0.72;

    const geo = perturb(new THREE.IcosahedronGeometry(r, 1), seed * 19 + i * 7);
    geos.add(geo);
    const m = new THREE.Mesh(geo, leafMats[rng() < 0.5 ? 0 : 1]);
    m.position.set(px, py, pz);
    m.scale.set(1 + (rng() - 0.5) * 0.22, sy, 1 + (rng() - 0.5) * 0.22);
    m.rotation.y = rng() * Math.PI * 2;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    puffs.push({ x: px, y: py, z: pz, r: r * sy });
  }

  if (rng() < 0.7) {
    const bc = 2 + (rng() < 0.45 ? 1 : 0);
    const bGeo = new THREE.IcosahedronGeometry(0.055, 0);
    geos.add(bGeo);
    const bMats = BUD.map((c) => {
      const mat = new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0 });
      mats.add(mat);
      return mat;
    });
    for (let b = 0; b < bc; b++) {
      const p = puffs[Math.floor(rng() * puffs.length)], th = rng() * Math.PI * 2;
      const bud = new THREE.Mesh(bGeo, bMats[b % 2]);
      bud.position.set(p.x + Math.cos(th) * p.r * 0.78, p.y + p.r * 0.65, p.z + Math.sin(th) * p.r * 0.78);
      bud.receiveShadow = true;
      group.add(bud);
    }
  }

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    geos.forEach((g) => g.dispose?.());
    mats.forEach((m) => m.dispose?.());
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  if (PALETTE && scale !== 1) group.scale.set(scale, scale, scale);
  return group;
}

export function scatterBushes(THREE, scene, count = 24, seed = 808) {
  const rng = createRng(seed);
  const group = new THREE.Group();
  group.name = 'prp04_bush_scatter';
  const placed = [];
  const clusters = [];

  for (let a = 0; a < count * 10 && placed.length < count; a++) {
    const zone = a % 3;
    const x = zone === 0 ? (rng() - 0.5) * 34 : zone === 1 ? (rng() - 0.5) * 28 : (rng() - 0.5) * 32;
    const z = zone === 0
      ? getRiverCenterZ(x) + (rng() < 0.5 ? -1 : 1) * (getRiverHalfWidth(x) + 1.05 + rng() * 1.9)
      : zone === 1 ? (rng() < 0.5 ? -1 : 1) * (1.8 + rng() * 2.2) : (rng() - 0.45) * 26;

    if (Math.abs(z - getRiverCenterZ(x)) < getRiverHalfWidth(x) + 0.85) continue;
    const safe = resolveSafeStandPos(x, z, 0.35);
    if (safe.x !== x || safe.z !== z) continue;
    const y = sampleGroundY(x, z);
    if (y < -0.05 || placed.some((p) => Math.hypot(p.x - x, p.z - z) < 1.85)) continue;

    const c = buildBushCluster(THREE, seed + placed.length * 13, 0.78 + rng() * 0.52);
    c.position.set(x, y, z);
    c.rotation.y = rng() * Math.PI * 2;
    group.add(c);
    clusters.push(c);
    placed.push({ x, z });
  }

  if (scene && typeof scene.add === 'function') scene.add(group);

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (group.parent?.remove) group.parent.remove(group);
    else if (scene?.remove) scene.remove(group);
    for (let i = 0; i < clusters.length; i++) clusters[i].dispose?.();
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  return { group, dispose };
}
