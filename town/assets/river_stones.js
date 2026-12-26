// TER-05: 6 irregular granite stepping stones arcing across the river ford
import { createRng } from './noise.js';
import { getRiverCenterZ, getRiverHalfWidth, sampleGroundY } from './anchors.js';

function perturbSides(geom, seed) {
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 1e-4) continue;
    const s = Math.sin(x * 11.7 + z * 19.3 + seed * 2.13) * 43758.545;
    const k = 0.88 + (s - Math.floor(s)) * 0.24;
    pos.setXYZ(i, x * k, y, z * k);
  }
  geom.computeVertexNormals();
  return geom;
}

export function buildSteppingStones(THREE, scene, fordX = 6.5, waterY = -0.18, seed = 505) {
  const rng = createRng(seed);
  const group = new THREE.Group();
  group.name = 'ter05_stepping_stones';

  const graniteMat = new THREE.MeshStandardMaterial({
    color: '#8d8b84',
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });

  const mossMat = new THREE.MeshStandardMaterial({
    color: '#4f6b47',
    roughness: 0.94,
    metalness: 0.0,
    flatShading: true,
  });

  const geometries = [];
  const positions = [];
  const centerZ = getRiverCenterZ(fordX);
  const hw = getRiverHalfWidth(fordX);
  const count = 6;
  const span = hw * 1.76;
  const topY = waterY + 0.12;

  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const z = centerZ - span * 0.5 + t * span + (rng() - 0.5) * 0.12;
    const x = fordX + Math.sin(t * Math.PI) * 0.48 + (rng() - 0.5) * 0.18;
    const groundY = sampleGroundY(x, z);
    const botY = Math.min(groundY - 0.14, waterY - 0.36);
    const stoneH = Math.max(0.32, topY - botY);
    const r = 0.38 + rng() * 0.12;
    const sides = 7 + (i % 3); // 7..9 sides

    const stoneGeo = perturbSides(new THREE.CylinderGeometry(r * 0.92, r * 1.12, stoneH, sides), seed + i * 29);
    geometries.push(stoneGeo);
    const stone = new THREE.Mesh(stoneGeo, graniteMat);
    stone.name = `stepping_stone_${i}`;
    stone.position.set(x, topY - stoneH * 0.5, z);
    stone.scale.set(0.95 + rng() * 0.25, 1, 0.82 + rng() * 0.26);
    stone.rotation.y = rng() * Math.PI * 2;
    stone.castShadow = true;
    stone.receiveShadow = true;
    group.add(stone);

    // Subtle mossy green skirt right along the waterline
    const skirtH = 0.11;
    const skirtGeo = perturbSides(new THREE.CylinderGeometry(r * 1.03, r * 1.16, skirtH, sides), seed + i * 29 + 7);
    geometries.push(skirtGeo);
    const skirt = new THREE.Mesh(skirtGeo, mossMat);
    skirt.name = `stepping_moss_${i}`;
    skirt.position.set(x, waterY + 0.005, z);
    skirt.scale.set(stone.scale.x, 1, stone.scale.z);
    skirt.rotation.y = stone.rotation.y;
    skirt.castShadow = false;
    skirt.receiveShadow = true;
    group.add(skirt);

    positions.push({ x, y: topY, z });
  }

  if (scene && typeof scene.add === 'function') scene.add(group);

  function dispose() {
    if (group.parent && typeof group.parent.remove === 'function') group.parent.remove(group);
    else if (scene && typeof scene.remove === 'function') scene.remove(group);
    for (const g of geometries) g.dispose();
    geometries.length = 0;
    graniteMat.dispose();
    mossMat.dispose();
  }

  return { group, positions, dispose };
}
