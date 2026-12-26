// ARC-07: Entry porch canopy with stepped stoop and stone-footed timber posts
import { makeWoodTex, makeStoneTex } from './textures.js';
import { PALETTE } from './palette.js';
import { mergeStaticGeos } from './merge_geo.js';

export function buildEntryPorch(THREE, pw = 2.1, pd = 1.0, plinthH = 0.45) {
  const group = new THREE.Group();
  group.name = 'arc07_entry_porch';

  const woodTex = makeWoodTex(THREE, 711);
  const stoneTex = makeStoneTex(THREE, 713);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex || undefined,
    color: PALETTE.stoneMid || '#827d73',
    roughness: 0.92,
    metalness: 0.02,
  });

  const deckMat = new THREE.MeshStandardMaterial({
    map: stoneTex || undefined,
    color: PALETTE.stoneLight || '#9a9488',
    roughness: 0.88,
    metalness: 0.02,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex || undefined,
    color: PALETTE.woodDark || '#4e3623',
    roughness: 0.86,
    metalness: 0.03,
  });

  const roofMat = new THREE.MeshStandardMaterial({
    color: PALETTE.roofMain || '#5a4638',
    roughness: 0.84,
    metalness: 0.04,
  });

  const srcGeos = [];
  const items = [];
  const add = (geo, mat, x, y, z, rx = 0, cast = true) => {
    if (!srcGeos.includes(geo)) srcGeos.push(geo);
    items.push({ geo, mat, x, y, z, rx, cast: !!cast, dispose: false });
  };

  // Two stepped stone stoop steps rising cleanly from y = 0 to y = plinthH (back flush at z = 0)
  const stepH = plinthH * 0.5;
  add(new THREE.BoxGeometry(pw, plinthH, pd), deckMat, 0, plinthH * 0.5, pd * 0.5);
  add(new THREE.BoxGeometry(pw * 0.86, stepH, 0.34), stoneMat, 0, stepH * 0.5, pd + 0.17);
  // Subtle front timber nosing trim along deck edge
  add(new THREE.BoxGeometry(pw + 0.04, 0.05, 0.07), woodMat, 0, plinthH - 0.025, pd + 0.01);

  // Two front timber posts resting on square stone pier bases
  const postX = pw * 0.5 - 0.14;
  const postZ = pd - 0.14;
  const pierH = plinthH + 0.12;
  const eaveY = plinthH + 2.02;
  const postH = eaveY - pierH;
  const pierGeo = new THREE.BoxGeometry(0.24, pierH, 0.24);
  const postGeo = new THREE.BoxGeometry(0.11, postH, 0.11);

  for (const s of [-1, 1]) {
    add(pierGeo, stoneMat, s * postX, pierH * 0.5, postZ);
    add(postGeo, woodMat, s * postX, pierH + postH * 0.5, postZ);
  }

  // Front header tie beam + back ledger beam flush at z = 0
  add(new THREE.BoxGeometry(pw + 0.16, 0.11, 0.11), woodMat, 0, eaveY + 0.02, postZ);
  add(new THREE.BoxGeometry(pw + 0.08, 0.10, 0.08), woodMat, 0, eaveY + 0.34, 0.04);

  // Low sloped shingled porch canopy roof overhanging front and sides
  const roofW = pw + 0.36;
  const roofD = pd + 0.26;
  const rise = 0.36;
  const slopeLen = Math.hypot(roofD, rise);
  const angle = Math.atan2(rise, roofD);
  const slabT = 0.11;

  add(
    new THREE.BoxGeometry(roofW, slabT, slopeLen),
    roofMat,
    0,
    eaveY + rise * 0.5 + 0.10,
    roofD * 0.5,
    angle
  );

  // Crisp front fascia board under overhanging canopy edge
  add(new THREE.BoxGeometry(roofW + 0.02, 0.09, 0.04), woodMat, 0, eaveY + 0.07, roofD + 0.01);

  // Bucket by material + castShadow so draw calls drop while preserving exact shadow flags
  const matMeta = new Map([
    [stoneMat, 'porch_stone'],
    [deckMat, 'porch_deck'],
    [woodMat, 'porch_wood'],
    [roofMat, 'porch_roof'],
  ]);
  const buckets = new Map();
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const base = matMeta.get(it.mat) || 'porch_part';
    const key = `${base}:${it.cast ? 1 : 0}`;
    let b = buckets.get(key);
    if (!b) {
      b = { name: base, mat: it.mat, cast: it.cast, list: [] };
      buckets.set(key, b);
    }
    b.list.push(it);
  }

  let mergedOk = true;
  const merged = [];
  for (const b of buckets.values()) {
    const geo = mergeStaticGeos(THREE, b.list);
    if (!geo) {
      mergedOk = false;
      break;
    }
    merged.push({ name: b.name, mat: b.mat, cast: b.cast, geo });
  }

  const geos = [];
  if (mergedOk) {
    for (let i = 0; i < srcGeos.length; i++) srcGeos[i].dispose?.();
    for (let i = 0; i < merged.length; i++) {
      const part = merged[i];
      geos.push(part.geo);
      const m = new THREE.Mesh(part.geo, part.mat);
      m.name = part.name;
      m.castShadow = part.cast;
      m.receiveShadow = true;
      group.add(m);
    }
  } else {
    for (let i = 0; i < merged.length; i++) merged[i].geo.dispose?.();
    for (let i = 0; i < srcGeos.length; i++) geos.push(srcGeos[i]);
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const m = new THREE.Mesh(it.geo, it.mat);
      m.position.set(it.x, it.y, it.z);
      if (it.rx) m.rotation.x = it.rx;
      m.castShadow = it.cast;
      m.receiveShadow = true;
      group.add(m);
    }
  }

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < geos.length; i++) geos[i].dispose?.();
    stoneMat.dispose?.();
    deckMat.dispose?.();
    woodMat.dispose?.();
    roofMat.dispose?.();
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  return group;
}
