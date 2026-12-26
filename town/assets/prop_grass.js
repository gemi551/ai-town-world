import { createRng } from './noise.js';
import { sampleGroundY, getRiverCenterZ, getRiverHalfWidth, resolveSafeStandPos } from './anchors.js';

function createTuftGeometry(THREE) {
  const pos = [], col = [];
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * Math.PI * 2 + (b % 2) * 0.25;
    const dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx;
    const h = 0.26 + (b % 3) * 0.065, hw = 0.036, lean = 0.05 + (b % 2) * 0.035;
    const ox = dx * 0.032, oz = dz * 0.032, mh = h * 0.55;
    const b0x = ox - px * hw, b0z = oz - pz * hw, b1x = ox + px * hw, b1z = oz + pz * hw;
    const m0x = ox + dx * lean * 0.45 - px * hw * 0.52, m0z = oz + dz * lean * 0.45 - pz * hw * 0.52;
    const m1x = ox + dx * lean * 0.45 + px * hw * 0.52, m1z = oz + dz * lean * 0.45 + pz * hw * 0.52;
    const tx = ox + dx * lean, tz = oz + dz * lean;
    pos.push(
      b0x, 0, b0z, b1x, 0, b1z, m1x, mh, m1z,
      b0x, 0, b0z, m1x, mh, m1z, m0x, mh, m0z,
      m0x, mh, m0z, m1x, mh, m1z, tx, h, tz
    );
    col.push(
      0.66, 0.72, 0.62, 0.66, 0.72, 0.62, 0.96, 1.0, 0.9,
      0.66, 0.72, 0.62, 0.96, 1.0, 0.9, 0.96, 1.0, 0.9,
      0.96, 1.0, 0.9, 0.96, 1.0, 0.9, 1.08, 1.12, 0.98
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

export function buildGrassTufts(THREE, scene, count = 420, seed = 909) {
  const rng = createRng(seed);
  const items = [];
  let attempts = 0;
  while (items.length < count && attempts < count * 8) {
    attempts++;
    const a = rng() * Math.PI * 2;
    const r = 2.4 + Math.pow(rng(), 0.68) * 44;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(z - getRiverCenterZ(x)) < Math.max(0.5, getRiverHalfWidth(x)) + 1.05) continue;

    const safe = resolveSafeStandPos(x, z, 0.85);
    const sx = Array.isArray(safe) ? safe[0] : (safe?.x ?? x);
    const sz = Array.isArray(safe) ? safe[1] : (safe?.z ?? z);
    if (Math.hypot(sx - x, sz - z) > 0.12) continue;

    const sc = 0.78 + rng() * 0.75;
    items.push({
      x, y: sampleGroundY(x, z) - 0.025, z, ry: rng() * Math.PI * 2,
      sx: sc, sy: sc * (0.85 + rng() * 0.45), sz: sc,
      phase: x * 0.23 + z * 0.17 + rng() * 1.4, mix: rng(),
    });
  }

  const geo = createTuftGeometry(THREE);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff, vertexColors: true, roughness: 0.9, metalness: 0.0, side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  mesh.name = 'meadow_grass_tufts';
  mesh.castShadow = false;
  mesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const cLow = new THREE.Color('#6b8f45'), cHigh = new THREE.Color('#92b05c'), tmp = new THREE.Color();
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(0, it.ry, 0);
    dummy.scale.set(it.sx, it.sy, it.sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, tmp.copy(cLow).lerp(cHigh, it.mix));
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  if (scene?.add) scene.add(mesh);

  const update = (t = 0) => {
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const sway = Math.sin(t * 1.35 + it.phase) * 0.085 + Math.sin(t * 0.6 + it.phase * 0.5) * 0.035;
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(sway * 0.6, it.ry, sway);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (scene?.remove) scene.remove(mesh);
    geo.dispose?.();
    mat.dispose?.();
  };

  mesh.dispose = dispose;
  mesh.userData = { ...(mesh.userData || {}), dispose };
  return { mesh, update, dispose };
}
