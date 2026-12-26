// PRP-06 + 36-A2 + 29-A3: Curved village flagstone path (InstancedMesh batched, Mesh fallback)
import { createRng } from './noise.js';
import { PALETTE } from './palette.js';
import { sampleGroundY, WATER_BASE_Y } from './anchors.js';

function normPoints(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const p of raw) {
    if (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) {
      out.push({ x: p[0], z: p[1] });
    } else if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) {
      out.push({ x: p.x, z: p.z });
    }
  }
  return out;
}

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    z: 0.5 * ((2 * p1.z) + (-p0.z + p2.z) * t + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3),
  };
}

function sampleCurve(pts, stepDist) {
  const dense = [];
  const n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    const segLen = Math.hypot(p2.x - p1.x, p2.z - p1.z);
    const divs = Math.max(4, Math.ceil(segLen / 0.2));
    for (let s = 0; s < divs; s++) dense.push(catmullRom(p0, p1, p2, p3, s / divs));
  }
  dense.push(pts[n - 1]);
  const samples = [dense[0]];
  let acc = 0;
  for (let i = 1; i < dense.length; i++) {
    acc += Math.hypot(dense[i].x - dense[i - 1].x, dense[i].z - dense[i - 1].z);
    if (acc >= stepDist) { samples.push(dense[i]); acc = 0; }
  }
  const last = dense[dense.length - 1], prev = samples[samples.length - 1];
  if (Math.hypot(last.x - prev.x, last.z - prev.z) > stepDist * 0.4) samples.push(last);
  return samples;
}

export function buildStonePath(THREE, waypoints, width = 1.15, seed = 606, opts = {}) {
  const group = new THREE.Group();
  group.name = 'prp06_stone_path';
  const geometries = [], materials = [], instanced = [];
  const stats = { placed: 0, skippedWater: 0, skippedBlocked: 0 };

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    group.parent?.remove?.(group);
    for (const im of instanced) im.dispose?.();
    for (const g of geometries) g.dispose?.();
    for (const m of materials) m.dispose?.();
    instanced.length = geometries.length = materials.length = 0;
  };
  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), stats, dispose };

  const isSegmented = Array.isArray(waypoints) && waypoints[0] && Array.isArray(waypoints[0].points);
  const segments = (isSegmented ? waypoints : [{ points: waypoints, width }])
    .map((seg) => ({
      pts: normPoints(seg?.points),
      w: Math.max(0.55, Number.isFinite(seg?.width) ? seg.width : (Number.isFinite(width) ? width : 1.15)),
    }))
    .filter((seg) => seg.pts.length >= 2);
  if (!segments.length) return { group, dispose };

  const rng = createRng(seed);
  const waterY = Number.isFinite(opts?.waterBaseY) ? opts.waterBaseY : WATER_BASE_Y;
  const isBlocked = typeof opts?.isBlocked === 'function' ? opts.isBlocked : null;

  // Two natural flagstone materials from shared palette
  const mats = [
    new THREE.MeshStandardMaterial({ color: PALETTE.stoneLight || '#9a9488', roughness: 0.92, metalness: 0.02, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: PALETTE.stoneMid || '#827d73', roughness: 0.94, metalness: 0.02, flatShading: true }),
  ];
  materials.push(...mats);

  // Reusable flattened 6/7/8-sided rounded flagstone prototypes
  for (const sides of [6, 7, 8]) geometries.push(new THREE.CylinderGeometry(0.93, 1.0, 0.055, sides));

  const useInst = typeof THREE.InstancedMesh === 'function';
  const buckets = useInst ? Array.from({ length: geometries.length * mats.length }, () => []) : null;
  const dummy = useInst && typeof THREE.Object3D === 'function' ? new THREE.Object3D() : null;

  const toMatrix = (px, py, pz, scX, scZ, rotX, rotY, rotZ) => {
    if (dummy) {
      dummy.position.set(px, py, pz);
      dummy.scale.set(scX, 1, scZ);
      dummy.rotation.set(rotX, rotY, rotZ);
      dummy.updateMatrix();
      return typeof THREE.Matrix4 === 'function' ? new THREE.Matrix4().copy(dummy.matrix) : dummy.matrix.clone();
    }
    const m = new THREE.Matrix4();
    if (m.compose && THREE.Vector3 && THREE.Quaternion && THREE.Euler) {
      m.compose(new THREE.Vector3(px, py, pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, rotY, rotZ)), new THREE.Vector3(scX, 1, scZ));
    }
    return m;
  };

  for (let segIdx = 0; segIdx < segments.length; segIdx++) {
    const { pts, w } = segments[segIdx];
    const samples = sampleCurve(pts, Math.max(0.58, w * 0.62));
    for (let i = 0; i < samples.length; i++) {
      const cur = samples[i];
      const prev = samples[Math.max(0, i - 1)];
      const next = samples[Math.min(samples.length - 1, i + 1)];
      const tx = next.x - prev.x, tz = next.z - prev.z;
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len, nz = tx / len;
      const yaw = Math.atan2(tx, tz);
      const paired = w >= 0.95 && rng() < 0.48;
      const count = paired ? 2 : 1;

      for (let j = 0; j < count; j++) {
        const lat = paired ? (j === 0 ? -1 : 1) * (w * 0.24 + (rng() - 0.5) * 0.05) : (rng() - 0.5) * w * 0.16;
        const along = (rng() - 0.5) * 0.12;
        const sx = cur.x + nx * lat + (tx / len) * along;
        const sz = cur.z + nz * lat + (tz / len) * along;
        const sy = sampleGroundY(sx, sz) + 0.018;
        if (sy < waterY + 0.06) { stats.skippedWater++; continue; }
        if (isBlocked && isBlocked(sx, sz)) { stats.skippedBlocked++; continue; }

        const rx = (paired ? 0.24 : 0.34) * (0.85 + rng() * 0.34);
        const rz = rx * (0.82 + rng() * 0.42);
        const gi = Math.floor(rng() * geometries.length);
        const mi = rng() < 0.54 ? 0 : 1;
        const rotX = (rng() - 0.5) * 0.05;
        const rotY = yaw + (rng() - 0.5) * 0.75;
        const rotZ = (rng() - 0.5) * 0.05;

        if (useInst) {
          buckets[gi * mats.length + mi].push(toMatrix(sx, sy, sz, rx, rz, rotX, rotY, rotZ));
        } else {
          const stone = new THREE.Mesh(geometries[gi], mats[mi]);
          stone.name = isSegmented ? `flagstone_${segIdx}_${i}_${j}` : `flagstone_${i}_${j}`;
          stone.position.set(sx, sy, sz);
          stone.scale.set(rx, 1, rz);
          stone.rotation.set(rotX, rotY, rotZ);
          stone.castShadow = false;
          stone.receiveShadow = true;
          group.add(stone);
        }
        stats.placed++;
      }
    }
  }

  if (useInst) {
    for (let gi = 0; gi < geometries.length; gi++) {
      for (let mi = 0; mi < mats.length; mi++) {
        const matrices = buckets[gi * mats.length + mi];
        if (!matrices.length) continue;
        const im = new THREE.InstancedMesh(geometries[gi], mats[mi], matrices.length);
        im.name = `flagstone_inst_${gi}_${mi}`;
        for (let k = 0; k < matrices.length; k++) im.setMatrixAt(k, matrices[k]);
        if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
        im.castShadow = false;
        im.receiveShadow = true;
        group.add(im);
        instanced.push(im);
      }
    }
  }

  return { group, dispose };
}
