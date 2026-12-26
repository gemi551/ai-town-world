// ARC-03: Pitched tiled roof with overhanging thick slabs and pale timber soffit
import { makeRoofTex, makeWoodTex } from './textures.js';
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

export function buildPitchedRoof(
  THREE,
  w = 4.4,
  d = 3.8,
  roofH = 1.65,
  overhang = 0.45,
  colorHex = PALETTE.roofMain,
  seed = 31
) {
  const group = new THREE.Group();
  group.name = 'arc03_pitched_roof';

  const totalW = w + overhang * 2;
  const halfSpan = d * 0.5 + overhang;
  const slopeLen = Math.hypot(halfSpan, roofH) + 0.08;
  const angle = Math.atan2(roofH, halfSpan);
  const slabT = 0.14;
  const ny = Math.cos(angle);
  const nz = Math.sin(angle);

  const roofTex = cloneTexWithRepeat(
    makeRoofTex(THREE, seed),
    Math.max(2, totalW / 1.8),
    Math.max(1.5, slopeLen / 1.4)
  );
  const woodTex = cloneTexWithRepeat(
    makeWoodTex(THREE, seed + 17),
    Math.max(2, totalW / 2.2),
    1
  );

  // Subtle tint preserving shingle detail from procedural texture
  const roofColor = new THREE.Color(colorHex || PALETTE.roofMain);
  const slabTint = roofColor.clone().lerp(new THREE.Color('#ffffff'), 0.26);
  const ridgeTint = roofColor.clone().lerp(new THREE.Color('#2b241f'), 0.25);

  const slabMat = new THREE.MeshStandardMaterial({
    map: roofTex || undefined,
    color: slabTint,
    roughness: 0.84,
    metalness: 0.04,
  });

  const ridgeMat = new THREE.MeshStandardMaterial({
    color: ridgeTint,
    roughness: 0.78,
    metalness: 0.06,
  });

  const soffitMat = new THREE.MeshStandardMaterial({
    map: woodTex || undefined,
    color: new THREE.Color('#e6dac4'),
    roughness: 0.86,
    metalness: 0.0,
  });

  const slabGeo = new THREE.BoxGeometry(totalW, slabT, slopeLen);
  const soffitGeo = new THREE.BoxGeometry(totalW - 0.04, 0.045, overhang + 0.08);
  const fasciaGeo = new THREE.BoxGeometry(totalW + 0.02, slabT + 0.02, 0.045);
  const bargeGeo = new THREE.BoxGeometry(0.05, slabT + 0.05, slopeLen);
  const ridgeGeo = new THREE.BoxGeometry(totalW + 0.06, 0.12, 0.22);

  const slabItems = [];
  const soffitItems = [];
  for (const s of [-1, 1]) {
    slabItems.push({
      name: s > 0 ? 'roof_slab_front' : 'roof_slab_back',
      geo: slabGeo,
      x: 0,
      y: roofH * 0.5 + ny * slabT * 0.5 - slabT * 0.25,
      z: s * (halfSpan * 0.5 + nz * slabT * 0.5),
      rx: s * angle,
      dispose: false,
    });
    soffitItems.push({
      name: s > 0 ? 'roof_soffit_front' : 'roof_soffit_back',
      geo: soffitGeo,
      x: 0,
      y: 0.03,
      z: s * (d * 0.5 + overhang * 0.5 - 0.02),
      rx: 0,
      dispose: false,
    });
    soffitItems.push({
      name: s > 0 ? 'roof_fascia_front' : 'roof_fascia_back',
      geo: fasciaGeo,
      x: 0,
      y: slabT * 0.32,
      z: s * (halfSpan + 0.01),
      rx: 0,
      dispose: false,
    });
    for (const ex of [-1, 1]) {
      soffitItems.push({
        name: `roof_barge_${ex > 0 ? 'e' : 'w'}_${s > 0 ? 'f' : 'b'}`,
        geo: bargeGeo,
        x: ex * (totalW * 0.5 + 0.01),
        y: roofH * 0.5 + ny * slabT * 0.45 - slabT * 0.25,
        z: s * (halfSpan * 0.5 + nz * slabT * 0.45),
        rx: s * angle,
        dispose: false,
      });
    }
  }
  const ridgeItems = [{
    name: 'roof_ridge_cap',
    geo: ridgeGeo,
    x: 0,
    y: roofH + slabT * 0.18,
    z: 0,
    rx: 0,
    dispose: false,
  }];

  const geos = [slabGeo, soffitGeo, fasciaGeo, bargeGeo, ridgeGeo];
  const mergedGeos = [];
  const buckets = [
    ['roof_slab_merged', slabItems, slabMat],
    ['roof_soffit_merged', soffitItems, soffitMat],
    ['roof_ridge_merged', ridgeItems, ridgeMat],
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
    slabMat.dispose?.();
    ridgeMat.dispose?.();
    soffitMat.dispose?.();
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  return group;
}
