// ARC-08: Stone masonry chimney flue with corbel ledges and pitched rain cap
import { makeStoneTex } from './textures.js';
import { PALETTE } from './palette.js';
import { mergeStaticGeos } from './merge_geo.js';

function cloneTexWithRepeat(tex, rx, ry) {
  if (!tex || typeof tex.clone !== 'function') return tex || undefined;
  const cloned = tex.clone();
  if (cloned && cloned.repeat && typeof cloned.repeat.set === 'function') {
    cloned.repeat.set(rx, ry);
  }
  if (cloned) cloned.needsUpdate = true;
  return cloned || undefined;
}

export function buildChimney(THREE, h = 2.4, seed = 81) {
  const group = new THREE.Group();
  group.name = 'arc08_chimney';

  const stoneTex = cloneTexWithRepeat(
    makeStoneTex(THREE, seed),
    1,
    Math.max(1, h / 1.4)
  );

  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex || undefined,
    color: '#82756a',
    roughness: 0.92,
    metalness: 0.02,
  });

  const corbelMat = new THREE.MeshStandardMaterial({
    map: stoneTex || undefined,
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

  const geos = [];
  const itemsByMat = new Map([
    [stoneMat, []],
    [corbelMat, []],
    [sootMat, []],
    [capMat, []],
  ]);
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, cast = true) => {
    if (!geos.includes(geo)) geos.push(geo);
    itemsByMat.get(mat).push({ geo, x, y, z, rx, ry, rz, cast, dispose: false });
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

  const buckets = [
    ['chimney_stone_merged', stoneMat, true],
    ['chimney_corbel_merged', corbelMat, true],
    ['chimney_soot_merged', sootMat, false],
    ['chimney_cap_merged', capMat, true],
  ];
  const mergedGeos = [];
  const merged = buckets.map(([, mat]) => mergeStaticGeos(THREE, itemsByMat.get(mat)));
  if (merged.every(Boolean)) {
    for (let i = 0; i < buckets.length; i++) {
      const m = new THREE.Mesh(merged[i], buckets[i][1]);
      m.name = buckets[i][0];
      m.castShadow = buckets[i][2];
      m.receiveShadow = true;
      group.add(m);
      mergedGeos.push(merged[i]);
    }
  } else {
    for (let i = 0; i < merged.length; i++) merged[i]?.dispose?.();
    for (let i = 0; i < buckets.length; i++) {
      const mat = buckets[i][1];
      const items = itemsByMat.get(mat);
      for (const it of items) {
        const m = new THREE.Mesh(it.geo, mat);
        m.position.set(it.x, it.y, it.z);
        if (it.rx || it.ry || it.rz) { m.rotation.x = it.rx; m.rotation.y = it.ry; m.rotation.z = it.rz; }
        m.castShadow = it.cast;
        m.receiveShadow = true;
        group.add(m);
      }
    }
  }

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < mergedGeos.length; i++) mergedGeos[i].dispose?.();
    for (let i = 0; i < geos.length; i++) geos[i].dispose?.();
    stoneMat.dispose?.();
    corbelMat.dispose?.();
    sootMat.dispose?.();
    capMat.dispose?.();
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  const smokeAnchor = { x: 0, y: h + 0.12, z: 0 };
  return { group, smokeAnchor, dispose };
}
