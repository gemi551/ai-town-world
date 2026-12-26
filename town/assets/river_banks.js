import { createRng } from './noise.js';
import { getRiverCenterZ, getRiverHalfWidth, sampleGroundY } from './anchors.js';

const STONE_COLORS = ['#7c766b', '#968d7d', '#5e625c'];
const DEFAULT_EXCLUDE_ZONES = [
  { x: -2.2, halfSpan: 1.85 },
  { x: 6.5, halfSpan: 1.55 },
];

export function buildRiverBanks(THREE, scene, seed = 404, excludeZones = DEFAULT_EXCLUDE_ZONES) {
  const rng = createRng(seed);
  const group = new THREE.Group();
  group.name = 'river_banks';

  const items = [];
  const xMin = -36;
  const xMax = 36;
  const steps = 62;

  for (const side of [-1, 1]) {
    for (let i = 0; i <= steps; i++) {
      const baseT = i / steps;
      const baseX = xMin + (xMax - xMin) * baseT;

      // Primary dense seam-hiding cobble row + secondary organic cluster stones
      const clusterCount = rng() > 0.35 ? 3 : 2;
      for (let c = 0; c < clusterCount; c++) {
        const x = Math.max(xMin, Math.min(xMax, baseX + (rng() - 0.5) * 1.15));
        if (Array.isArray(excludeZones) && excludeZones.some((ez) => ez && Math.abs(x - ez.x) < ez.halfSpan)) continue;
        const riverZ = getRiverCenterZ(x);
        const halfW = Math.max(0.5, getRiverHalfWidth(x));

        // Tightly hug both banks: ±(halfWidth + 0.15 .. +0.9)
        const offset = 0.15 + Math.pow(rng(), 0.85) * 0.75;
        const z = riverZ + side * (halfW + offset);
        const y = sampleGroundY(x, z);

        // Mix larger bank anchor stones with smaller flattened river pebbles
        const isBoulder = c === 0 && rng() > 0.72;
        const baseSize = isBoulder ? 0.36 + rng() * 0.28 : 0.16 + rng() * 0.2;
        const sx = baseSize * (0.9 + rng() * 0.45);
        const sz = baseSize * (0.85 + rng() * 0.42);
        const sy = baseSize * (0.34 + rng() * 0.22);

        // Estimate gentle slope tilt matching bank direction
        const bankTilt = side * (0.08 + rng() * 0.12);
        items.push({
          x,
          y: y + sy * 0.22 - 0.04,
          z,
          sx,
          sy,
          sz,
          rx: bankTilt + (rng() - 0.5) * 0.16,
          ry: rng() * Math.PI * 2,
          rz: (rng() - 0.5) * 0.18,
          colIdx: Math.floor(rng() * STONE_COLORS.length),
          lightJitter: (rng() - 0.5) * 0.08,
          nearWater: offset < 0.42,
        });
      }
    }
  }

  const geo = new THREE.DodecahedronGeometry(1, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.04,
    flatShading: true,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  mesh.name = 'river_bank_cobbles';
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const paletteCols = STONE_COLORS.map((hex) => new THREE.Color(hex));
  const color = new THREE.Color();

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(it.rx, it.ry, it.rz);
    dummy.scale.set(it.sx, it.sy, it.sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);

    color.copy(paletteCols[it.colIdx]);
    // Wet stones right at the waterline appear subtly darker
    color.offsetHSL(0, 0, it.lightJitter - (it.nearWater ? 0.05 : 0));
    mesh.setColorAt(i, color);
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  group.add(mesh);

  if (scene && typeof scene.add === 'function') {
    scene.add(group);
  }

  const dispose = () => {
    if (scene && typeof scene.remove === 'function') {
      scene.remove(group);
    }
    geo.dispose();
    mat.dispose();
  };

  return { group, dispose };
}
