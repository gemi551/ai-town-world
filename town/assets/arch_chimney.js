// ARC-08: Stone masonry chimney flue with corbel ledges and pitched rain cap
import { makeStoneTex } from './textures.js';
import { PALETTE } from './palette.js';

export function buildChimney(THREE, h = 2.4, seed = 81) {
  const group = new THREE.Group();
  group.name = 'arc08_chimney';

  const stoneTex = makeStoneTex(THREE, seed);
  if (stoneTex.repeat && typeof stoneTex.repeat.set === 'function') {
    stoneTex.repeat.set(1, Math.max(1, h / 1.4));
  }

  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: '#82756a',
    roughness: 0.92,
    metalness: 0.02,
  });

  const corbelMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: PALETTE.stoneMid || '#827d73',
    roughness: 0.9,
    metalness: 0.02,
  });

  const sootMat = new THREE.MeshStandardMaterial({
    color: '#1e1d1c',
    roughness: 0.98,
    metalness: 0,
  });

  const capMat = new THREE.MeshStandardMaterial({
    color: '#3a3d40',
    roughness: 0.5,
    metalness: 0.55,
  });

  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, cast = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) { m.rotation.x = rx; m.rotation.y = ry; m.rotation.z = rz; }
    m.castShadow = cast;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // Tapered/square ashlar stone flue column grounded at y = 0
  const capH = 0.24;
  const colH = Math.max(0.8, h - capH);
  add(new THREE.BoxGeometry(0.68, colH * 0.52, 0.68), stoneMat, 0, colH * 0.26, 0);
  add(new THREE.BoxGeometry(0.60, colH * 0.52, 0.60), stoneMat, 0, colH * 0.74, 0);

  // Two stepped corbel brick cap ledges
  add(new THREE.BoxGeometry(0.72, 0.11, 0.72), corbelMat, 0, h - 0.185, 0);
  add(new THREE.BoxGeometry(0.82, 0.13, 0.82), corbelMat, 0, h - 0.065, 0);

  // Dark flue mouth recessed on top
  add(new THREE.BoxGeometry(0.42, 0.05, 0.42), sootMat, 0, h - 0.015, 0, 0, 0, 0, false);

  // 4 slim iron corner posts
  const postH = 0.28;
  const postGeo = new THREE.CylinderGeometry(0.022, 0.022, postH, 6);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      add(postGeo, capMat, sx * 0.26, h + postH * 0.5 - 0.01, sz * 0.26);
    }
  }

  // Pitched dark metal rain cap (#3a3d40, metalness: 0.55)
  const roofY = h + postH - 0.01;
  add(new THREE.ConeGeometry(0.62, 0.26, 4), capMat, 0, roofY + 0.12, 0, 0, Math.PI * 0.25, 0);

  const smokeAnchor = { x: 0, y: h + 0.12, z: 0 };
  return { group, smokeAnchor };
}
