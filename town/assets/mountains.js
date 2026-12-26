// TER-02: Layered organic ridge mountains framing North, East, West
import { createRng, fbm2 } from './noise.js';
import { PALETTE } from './palette.js';
import { mergeStaticGeos } from './merge_geo.js';

const FAR = '#7c92a0';
const ROCK = '#6d736e';
const SLOPE = '#46584b';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function buildPeakGeometry(THREE, peakSeed, isOuter) {
  const geom = new THREE.IcosahedronGeometry(1, 2);
  const pos = geom.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const cSlope = new THREE.Color(SLOPE);
  const cRock = new THREE.Color(ROCK);
  const cFar = new THREE.Color(FAR);
  const cFog = new THREE.Color(PALETTE.fog || '#cfe0ea');
  const tmp = new THREE.Color();

  const ox = (peakSeed % 97) * 0.37;
  const oz = ((peakSeed * 13) % 89) * 0.41;
  const steps = isOuter ? 4 : 5;
  const mist = isOuter ? 0.18 : 0.06;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const n1 = fbm2(x * 1.35 + ox, z * 1.35 + oz, 4, peakSeed);
    const n2 = fbm2(x * 2.8 - oz, z * 2.8 + ox, 3, peakSeed + 71);
    const ridge = 1 - Math.abs(n1 * 2 - 1);

    const radial = 0.86 + n1 * 0.34 + (n2 - 0.5) * 0.14;
    x *= radial;
    z *= radial * 0.72;

    if (y <= 0) {
      y = y * 0.32 - 0.08;
    } else {
      let h = Math.pow(y, 0.82) * (0.72 + ridge * 0.46 + (n2 - 0.5) * 0.18);
      h *= 1 - clamp(Math.abs(z) * 0.45, 0, 0.35);
      // Subtle stepped rocky ridgeline displacement
      y = h * 0.7 + (Math.floor(h * steps) / steps) * 0.3;
    }

    pos.setXYZ(i, x, y, z);

    const elev = clamp(y / 1.05, 0, 1);
    const rockMask = clamp((elev - 0.24) * 1.65 + (n2 - 0.5) * 0.35, 0, 1);
    const farBlend = isOuter
      ? clamp(0.42 + elev * 0.46 + (n1 - 0.5) * 0.16, 0, 0.92)
      : clamp((elev - 0.58) * 0.95, 0, 0.45);

    tmp.copy(cSlope).lerp(cRock, rockMask).lerp(cFar, farBlend).lerp(cFog, mist * (0.4 + elev * 0.6));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geom.computeVertexNormals();
  return geom;
}

export function buildRidgeMountains(THREE, scene, seed = 2026) {
  const rng = createRng(seed);
  const group = new THREE.Group();
  group.name = 'ter02_ridge_mountains';

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true,
  });

  const geometries = [];
  const arcStart = -Math.PI * 1.08;
  const arcSpan = Math.PI * 1.16;

  // 6 inner + 7 outer staggered peaks = 13 total (r = 52..74, framing N/E/W)
  const layers = [
    { count: 6, r0: 52, r1: 60, h0: 11.5, h1: 19.5, w0: 13, w1: 18.5, outer: false, off: 0.03 },
    { count: 7, r0: 64, r1: 74, h0: 17.5, h1: 28, w0: 15.5, w1: 22, outer: true, off: -0.02 },
  ];

  const items = [];
  let idx = 0;
  for (const L of layers) {
    for (let i = 0; i < L.count; i++) {
      const t = clamp((i + 0.5) / L.count + L.off + (rng() - 0.5) * 0.055, 0, 1);
      const a = arcStart + t * arcSpan;
      const r = L.r0 + rng() * (L.r1 - L.r0);
      const w = L.w0 + rng() * (L.w1 - L.w0);
      const h = (L.h0 + rng() * (L.h1 - L.h0)) * (0.78 + 0.28 * Math.sin(t * Math.PI));
      const px = Math.cos(a) * r;
      const pz = Math.sin(a) * r;
      const ry = -a - Math.PI * 0.5 + (rng() - 0.5) * 0.28;
      const sz = w * (0.58 + rng() * 0.24);

      const geom = buildPeakGeometry(THREE, (seed >>> 0) + idx * 197 + 31, L.outer);
      items.push({
        geo: geom,
        name: `ridge_peak_${L.outer ? 'outer' : 'inner'}_${i}`,
        x: px, y: -1.1, z: pz, rx: 0, ry, rz: 0, sx: w, sy: h, sz,
        dispose: true,
      });
      idx++;
    }
  }

  const merged = THREE.BufferAttribute ? mergeStaticGeos(THREE, items.map((it) => ({ ...it, dispose: false }))) : null;
  if (merged) {
    merged.computeVertexNormals?.();
    for (const it of items) it.geo.dispose?.();
    geometries.push(merged);
    const mesh = new THREE.Mesh(merged, material);
    mesh.name = 'ridge_peaks_merged';
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    group.add(mesh);
  } else {
    for (const it of items) {
      geometries.push(it.geo);
      const mesh = new THREE.Mesh(it.geo, material);
      mesh.name = it.name;
      mesh.position.set(it.x, it.y, it.z);
      mesh.rotation.y = it.ry;
      mesh.scale.set(it.sx, it.sy, it.sz);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }

  if (scene && typeof scene.add === 'function') scene.add(group);

  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    if (group.parent && typeof group.parent.remove === 'function') group.parent.remove(group);
    else if (scene && typeof scene.remove === 'function') scene.remove(group);
    for (const g of geometries) g.dispose();
    geometries.length = 0;
    material.dispose();
  }

  return { group, dispose };
}
