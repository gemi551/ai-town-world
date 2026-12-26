/**
 * ARC-02: Half-timbered stucco wall unit (arch_walls.js).
 * Anchored at bottom y = 0, top y = h, centered on X/Z.
 */
import { PALETTE } from './palette.js';
import { makePlasterTex, makeWoodTex } from './textures.js';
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

export function buildTimberWalls(THREE, w = 4.4, d = 3.8, h = 2.6, seed = 21) {
  const group = new THREE.Group();
  group.name = 'timber_walls';

  const W = Math.max(1.2, Number(w) || 4.4);
  const D = Math.max(1.2, Number(d) || 3.8);
  const H = Math.max(1.4, Number(h) || 2.6);

  const rawPlasterTex = makePlasterTex(THREE, seed);
  const plasterTex = cloneTexWithRepeat(
    rawPlasterTex,
    Math.max(1, Math.round(W / 2.2)),
    Math.max(1, Math.round(H / 2.2))
  );

  const rawWoodTex = makeWoodTex(THREE, seed + 17);
  const woodTex = cloneTexWithRepeat(rawWoodTex, 1, 2);

  const plasterMat = new THREE.MeshStandardMaterial({
    color: PALETTE.plaster,
    map: plasterTex || undefined,
    roughness: 0.92,
    metalness: 0.0,
  });

  const timberMat = new THREE.MeshStandardMaterial({
    color: PALETTE.wood,
    map: woodTex || undefined,
    roughness: 0.86,
    metalness: 0.02,
  });

  const geos = [];
  const plasterItems = [];
  const timberItems = [];
  const addBox = (name, bw, bh, bd, x, y, z, mat, rx = 0, rz = 0) => {
    const geo = new THREE.BoxGeometry(bw, bh, bd);
    geos.push(geo);
    const it = { name, geo, x, y, z, rx, rz, dispose: false };
    (mat === plasterMat ? plasterItems : timberItems).push(it);
    return it;
  };

  // Warm stucco core anchored strictly from y = 0 to y = H
  addBox('stucco_core', W, H, D, 0, H * 0.5, 0, plasterMat);

  // Timber framing relief (raised 0.06m proud of stucco faces)
  const p = 0.06;
  const sillH = Math.min(0.14, H * 0.08);
  const plateH = Math.min(0.14, H * 0.08);
  const railH = Math.min(0.10, H * 0.06);
  const waistY = H * 0.44;
  const postSize = 0.16;
  const postProud = p + 0.01; // +0.01m prevents corner z-fighting with horizontal rails

  // Bottom sill beam (bottom at y = 0)
  addBox('sill_beam', W + p * 2, sillH, D + p * 2, 0, sillH * 0.5, 0, timberMat);

  // Mid waist rail
  addBox('waist_rail', W + p * 2, railH, D + p * 2, 0, waistY, 0, timberMat);

  // Top wall plate (top at y = H)
  addBox('top_plate', W + p * 2, plateH, D + p * 2, 0, H - plateH * 0.5, 0, timberMat);

  // Four corner posts spanning y = 0 to y = H
  const postOffsetX = W * 0.5 + postProud - postSize * 0.5;
  const postOffsetZ = D * 0.5 + postProud - postSize * 0.5;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const label = `corner_post_${sx > 0 ? 'e' : 'w'}${sz > 0 ? 's' : 'n'}`;
      addBox(label, postSize, H, postSize, sx * postOffsetX, H * 0.5, sz * postOffsetZ, timberMat);
    }
  }

  // Subtle diagonal corner braces in upper bays (inset slightly from outer rail face)
  const braceDepth = 0.095;
  const braceThick = 0.065;
  const braceOffset = p - 0.008;
  const braceTopY = H - plateH * 0.85;
  const braceBotY = waistY + railH * 0.35;
  const bayH = Math.max(0.25, braceTopY - braceBotY);
  const braceRunMax = bayH * 0.62;

  const addBraceX = (name, x0, y0, x1, y1, zFace) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    addBox(name, Math.hypot(dx, dy), braceThick, braceDepth, (x0 + x1) * 0.5, (y0 + y1) * 0.5, zFace, timberMat, 0, Math.atan2(dy, dx));
  };

  const addBraceZ = (name, z0, y0, z1, y1, xFace) => {
    const dz = z1 - z0;
    const dy = y1 - y0;
    addBox(name, braceDepth, braceThick, Math.hypot(dz, dy), xFace, (y0 + y1) * 0.5, (z0 + z1) * 0.5, timberMat, -Math.atan2(dy, dz), 0);
  };

  const runX = Math.min(braceRunMax, W * 0.24);
  const edgeX = W * 0.5 - postSize * 0.55;
  const faceZ = D * 0.5 + braceOffset - braceDepth * 0.5;
  for (const sz of [-1, 1]) {
    const tag = sz > 0 ? 'front' : 'back';
    addBraceX(`brace_${tag}_l`, -edgeX, braceBotY, -edgeX + runX, braceTopY, sz * faceZ);
    addBraceX(`brace_${tag}_r`, edgeX, braceBotY, edgeX - runX, braceTopY, sz * faceZ);
  }

  const runZ = Math.min(braceRunMax, D * 0.24);
  const edgeZ = D * 0.5 - postSize * 0.55;
  const faceX = W * 0.5 + braceOffset - braceDepth * 0.5;
  for (const sx of [-1, 1]) {
    const tag = sx > 0 ? 'east' : 'west';
    addBraceZ(`brace_${tag}_n`, -edgeZ, braceBotY, -edgeZ + runZ, braceTopY, sx * faceX);
    addBraceZ(`brace_${tag}_s`, edgeZ, braceBotY, edgeZ - runZ, braceTopY, sx * faceX);
  }

  const mergedGeos = [];
  const buckets = [
    ['walls_plaster_merged', plasterItems, plasterMat],
    ['walls_timber_merged', timberItems, timberMat],
  ];
  const merged = buckets.map(([, items]) => mergeStaticGeos(THREE, items));
  if (merged.every(Boolean)) {
    for (let i = 0; i < buckets.length; i++) {
      const m = new THREE.Mesh(merged[i], buckets[i][2]);
      m.name = buckets[i][0];
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
      mergedGeos.push(merged[i]);
    }
  } else {
    for (let i = 0; i < merged.length; i++) merged[i]?.dispose?.();
    for (let i = 0; i < buckets.length; i++) {
      const [, items, mat] = buckets[i];
      for (const it of items) {
        const m = new THREE.Mesh(it.geo, mat);
        m.name = it.name;
        m.position.set(it.x, it.y, it.z);
        if (it.rx) m.rotation.x = it.rx;
        if (it.rz) m.rotation.z = it.rz;
        m.castShadow = true;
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
    plasterMat.dispose?.();
    timberMat.dispose?.();
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  return group;
}
