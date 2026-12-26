// PRP-06 + 36-A2: Curved village flagstone path (segmented input, water & AABB culling)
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
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(n - 1, i + 2)];
    const segLen = Math.hypot(p2.x - p1.x, p2.z - p1.z);
    const divs = Math.max(4, Math.ceil(segLen / 0.2));
    for (let s = 0; s < divs; s++) {
      dense.push(catmullRom(p0, p1, p2, p3, s / divs));
    }
  }
  dense.push(pts[n - 1]);

  const samples = [dense[0]];
  let acc = 0;
  for (let i = 1; i < dense.length; i++) {
    const a = dense[i - 1];
    const b = dense[i];
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    acc += d;
    if (acc >= stepDist) {
      samples.push(b);
      acc = 0;
    }
  }
  const last = dense[dense.length - 1];
  const prev = samples[samples.length - 1];
  if (Math.hypot(last.x - prev.x, last.z - prev.z) > stepDist * 0.4) {
    samples.push(last);
  }
  return samples;
}

export function buildStonePath(THREE, waypoints, width = 1.15, seed = 606, opts = {}) {
  const group = new THREE.Group();
  group.name = 'prp06_stone_path';
  const geometries = [];
  const materials = [];
  const stats = { placed: 0, skippedWater: 0, skippedBlocked: 0 };

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (group.parent && typeof group.parent.remove === 'function') {
      group.parent.remove(group);
    }
    for (const g of geometries) g.dispose?.();
    for (const m of materials) m.dispose?.();
    geometries.length = 0;
    materials.length = 0;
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
    new THREE.MeshStandardMaterial({
      color: PALETTE.stoneLight || '#9a9488',
      roughness: 0.92,
      metalness: 0.02,
      flatShading: true,
    }),
    new THREE.MeshStandardMaterial({
      color: PALETTE.stoneMid || '#827d73',
      roughness: 0.94,
      metalness: 0.02,
      flatShading: true,
    }),
  ];
  materials.push(...mats);

  // Reusable flattened 6/7/8-sided rounded flagstone prototypes
  const slabH = 0.055;
  for (const sides of [6, 7, 8]) {
    geometries.push(new THREE.CylinderGeometry(0.93, 1.0, slabH, sides));
  }

  for (let segIdx = 0; segIdx < segments.length; segIdx++) {
    const { pts, w } = segments[segIdx];
    const samples = sampleCurve(pts, Math.max(0.58, w * 0.62));
    for (let i = 0; i < samples.length; i++) {
      const cur = samples[i];
      const prev = samples[Math.max(0, i - 1)];
      const next = samples[Math.min(samples.length - 1, i + 1)];
      const tx = next.x - prev.x;
      const tz = next.z - prev.z;
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len;
      const nz = tx / len;
      const yaw = Math.atan2(tx, tz);

      const paired = w >= 0.95 && rng() < 0.48;
      const count = paired ? 2 : 1;

      for (let j = 0; j < count; j++) {
        const lat = paired
          ? (j === 0 ? -1 : 1) * (w * 0.24 + (rng() - 0.5) * 0.05)
          : (rng() - 0.5) * w * 0.16;
        const along = (rng() - 0.5) * 0.12;
        const sx = cur.x + nx * lat + (tx / len) * along;
        const sz = cur.z + nz * lat + (tz / len) * along;
        const sy = sampleGroundY(sx, sz) + 0.018;

        if (sy < waterY + 0.06) { stats.skippedWater++; continue; }
        if (isBlocked && isBlocked(sx, sz)) { stats.skippedBlocked++; continue; }

        const rx = (paired ? 0.24 : 0.34) * (0.85 + rng() * 0.34);
        const rz = rx * (0.82 + rng() * 0.42);
        const geo = geometries[Math.floor(rng() * geometries.length)];
        const mat = mats[rng() < 0.54 ? 0 : 1];

        const stone = new THREE.Mesh(geo, mat);
        stone.name = isSegmented ? `flagstone_${segIdx}_${i}_${j}` : `flagstone_${i}_${j}`;
        stone.position.set(sx, sy, sz);
        stone.scale.set(rx, 1, rz);
        stone.rotation.set(
          (rng() - 0.5) * 0.05,
          yaw + (rng() - 0.5) * 0.75,
          (rng() - 0.5) * 0.05
        );
        stone.castShadow = false;
        stone.receiveShadow = true;
        group.add(stone);
        stats.placed++;
      }
    }
  }

  return { group, dispose };
}
