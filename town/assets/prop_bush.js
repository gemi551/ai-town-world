// PRP-04 + 28-A4: Broadleaf bush clusters (InstancedMesh batched, Mesh fallback)
import { createRng } from './noise.js';
import { PALETTE } from './palette.js';
import { sampleGroundY, getRiverCenterZ, getRiverHalfWidth, resolveSafeStandPos } from './anchors.js';

const LEAF = ['#4d733e', '#628949'], BUD = ['#f6e59a', '#fff8e8'];

function perturb(geom, seed) {
  const pos = geom?.attributes?.position;
  if (!pos) return geom;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const s = Math.sin(x * 12.99 + y * 78.23 + z * 37.72 + seed * 1.37) * 43758.545;
    const k = 0.85 + (s - Math.floor(s)) * 0.28;
    pos.setXYZ(i, x * k, y * k, z * k);
  }
  geom.computeVertexNormals?.();
  return geom;
}

function collectCluster(seed, sc, wx, wy, wz, wyaw, leafB, buds) {
  const rng = createRng(seed), cY = Math.cos(wyaw), sY = Math.sin(wyaw);
  const toW = (lx, ly, lz) => [wx + (lx * cY + lz * sY) * sc, wy + ly * sc, wz + (-lx * sY + lz * cY) * sc];
  const n = 3 + Math.floor(rng() * 3), puffs = [];
  for (let i = 0; i < n; i++) {
    const r = i === 0 ? 0.36 + rng() * 0.12 : 0.22 + rng() * 0.16, sy = 0.68 + rng() * 0.18;
    const ang = (i / Math.max(1, n - 1)) * Math.PI * 2 + rng() * 0.6, d = i === 0 ? 0 : 0.22 + rng() * 0.22;
    const px = Math.cos(ang) * d, pz = Math.sin(ang) * d, py = r * sy * 0.72, ci = rng() < 0.5 ? 0 : 1;
    const [x, y, z] = toW(px, py, pz);
    leafB[i % 2].push({ x, y, z, sx: (1 + (rng() - 0.5) * 0.22) * r * sc, sy: sy * r * sc, sz: (1 + (rng() - 0.5) * 0.22) * r * sc, ry: wyaw + rng() * Math.PI * 2, ci });
    puffs.push({ x: px, y: py, z: pz, r: r * sy });
  }
  if (rng() < 0.7) {
    const bc = 2 + (rng() < 0.45 ? 1 : 0);
    for (let b = 0; b < bc; b++) {
      const p = puffs[Math.floor(rng() * puffs.length)], th = rng() * Math.PI * 2;
      const [x, y, z] = toW(p.x + Math.cos(th) * p.r * 0.78, p.y + p.r * 0.65, p.z + Math.sin(th) * p.r * 0.78);
      buds.push({ x, y, z, s: sc, ci: b % 2 });
    }
  }
}

function buildBatched(THREE, group, leafB, buds, geos, mats, inst) {
  const lGeos = [perturb(new THREE.IcosahedronGeometry(1, 1), 19), perturb(new THREE.IcosahedronGeometry(1, 1), 53)];
  geos.push(...lGeos);
  const bGeo = buds.length ? new THREE.IcosahedronGeometry(0.055, 0) : null;
  if (bGeo) geos.push(bGeo);

  if (typeof THREE.InstancedMesh === 'function') {
    const mkC = (h) => (THREE.Color ? new THREE.Color(h) : h);
    const lCols = LEAF.map(mkC), bCols = BUD.map(mkC);
    const d = THREE.Object3D ? new THREE.Object3D() : null;
    const toM = (x, y, z, sx, sy, sz, ry) => {
      if (d) {
        d.position.set(x, y, z); d.scale.set(sx, sy, sz); d.rotation.set(0, ry, 0); d.updateMatrix();
        return THREE.Matrix4 ? new THREE.Matrix4().copy(d.matrix) : d.matrix.clone();
      }
      const m = new THREE.Matrix4();
      m.compose?.(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz));
      return m;
    };
    const fill = (geo, mat, items, cols, name, cast) => {
      const im = new THREE.InstancedMesh(geo, mat, items.length);
      im.name = name;
      for (let i = 0; i < items.length; i++) {
        const t = items[i];
        im.setMatrixAt(i, toM(t.x, t.y, t.z, t.sx ?? t.s, t.sy ?? t.s, t.sz ?? t.s, t.ry ?? 0));
        im.setColorAt?.(i, cols[t.ci]);
      }
      if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = cast; im.receiveShadow = true; group.add(im); inst.push(im);
    };
    const lMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0, flatShading: true });
    mats.push(lMat);
    for (let gi = 0; gi < 2; gi++) if (leafB[gi].length) fill(lGeos[gi], lMat, leafB[gi], lCols, `prp04_leaf_inst_${gi}`, true);
    if (bGeo) {
      const bMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 });
      mats.push(bMat);
      fill(bGeo, bMat, buds, bCols, 'prp04_bud_inst', false);
    }
    return;
  }

  const lMats = LEAF.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, metalness: 0, flatShading: true }));
  mats.push(...lMats);
  for (let gi = 0; gi < 2; gi++) {
    for (const t of leafB[gi]) {
      const m = new THREE.Mesh(lGeos[gi], lMats[t.ci]);
      m.position.set(t.x, t.y, t.z); m.scale.set(t.sx, t.sy, t.sz); m.rotation.y = t.ry;
      m.castShadow = true; m.receiveShadow = true; group.add(m);
    }
  }
  if (bGeo) {
    const bMats = BUD.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0 }));
    mats.push(...bMats);
    for (const b of buds) {
      const m = new THREE.Mesh(bGeo, bMats[b.ci]);
      m.position.set(b.x, b.y, b.z); m.scale.set(b.s, b.s, b.s);
      m.receiveShadow = true; group.add(m);
    }
  }
}

function attachDispose(group, geos, mats, inst, scene) {
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (group.parent?.remove) group.parent.remove(group);
    else scene?.remove?.(group);
    for (const im of inst) im.dispose?.();
    for (const g of geos) g.dispose?.();
    for (const m of mats) m.dispose?.();
    inst.length = geos.length = mats.length = 0;
  };
  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  return dispose;
}

export function buildBushCluster(THREE, seed = 1, scale = 1.0) {
  const group = new THREE.Group();
  group.name = `prp04_bush_${seed}`;
  const geos = [], mats = [], inst = [], leafB = [[], []], buds = [];
  collectCluster(seed, PALETTE ? scale : 1, 0, 0, 0, 0, leafB, buds);
  buildBatched(THREE, group, leafB, buds, geos, mats, inst);
  attachDispose(group, geos, mats, inst, null);
  return group;
}

export function scatterBushes(THREE, scene, count = 24, seed = 808) {
  const rng = createRng(seed), group = new THREE.Group();
  group.name = 'prp04_bush_scatter';
  const placed = [], geos = [], mats = [], inst = [], leafB = [[], []], buds = [];
  for (let a = 0; a < count * 10 && placed.length < count; a++) {
    const z0 = a % 3;
    const x = z0 === 0 ? (rng() - 0.5) * 34 : z0 === 1 ? (rng() - 0.5) * 28 : (rng() - 0.5) * 32;
    const z = z0 === 0 ? getRiverCenterZ(x) + (rng() < 0.5 ? -1 : 1) * (getRiverHalfWidth(x) + 1.05 + rng() * 1.9)
      : z0 === 1 ? (rng() < 0.5 ? -1 : 1) * (1.8 + rng() * 2.2) : (rng() - 0.45) * 26;
    if (Math.abs(z - getRiverCenterZ(x)) < getRiverHalfWidth(x) + 0.85) continue;
    const safe = resolveSafeStandPos(x, z, 0.35);
    if (safe.x !== x || safe.z !== z) continue;
    const y = sampleGroundY(x, z);
    if (y < -0.05 || placed.some((p) => Math.hypot(p.x - x, p.z - z) < 1.85)) continue;
    collectCluster(seed + placed.length * 13, 0.78 + rng() * 0.52, x, y, z, rng() * Math.PI * 2, leafB, buds);
    placed.push({ x, z });
  }
  if (leafB[0].length || leafB[1].length) buildBatched(THREE, group, leafB, buds, geos, mats, inst);
  scene?.add?.(group);
  return { group, dispose: attachDispose(group, geos, mats, inst, scene) };
}
