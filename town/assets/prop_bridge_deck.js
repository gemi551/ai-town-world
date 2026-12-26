// PRP-01: Arched 15-plank weathered timber footbridge deck with twin curved stringer beams
import { makeWoodTex } from "./textures.js";
import { PALETTE } from "./palette.js";

function palColor(key, fallback) {
  const v = PALETTE && PALETTE[key];
  if (typeof v === "string" || typeof v === "number") return v;
  if (v && typeof v === "object") return v.base ?? v.primary ?? v.hex ?? fallback;
  return fallback;
}

function jitter(i, salt = 1) {
  const s = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Builds an arched timber bridge deck running along the Z axis from -len/2 to +len/2.
 * @param {object} THREE
 * @param {number} [len=6.4]
 * @param {number} [w=2.2]
 * @param {number} [archH=0.36]
 * @returns {{ group: object, getDeckY: (z: number) => number, deckHalfW: number, deckHalfLen: number, dispose: () => void }}
 */
export function buildBridgeDeck(THREE, len = 6.4, w = 2.2, archH = 0.36) {
  const group = new THREE.Group();
  group.name = "prop_bridge_deck";

  const deckHalfLen = len * 0.5;
  const deckHalfW = w * 0.5;
  const plankCount = 15;
  const plankH = 0.085;
  const stepZ = len / plankCount;
  const plankD = stepZ * 0.87;

  const getDeckY = (localZ) => {
    const t = Math.max(-1, Math.min(1, localZ / deckHalfLen));
    return archH * (1 - t * t);
  };
  const getSlope = (localZ) => {
    const t = Math.max(-1, Math.min(1, localZ / deckHalfLen));
    return (-2 * archH * t) / deckHalfLen;
  };

  const geos = [];
  const mats = [];

  const woodTex = makeWoodTex(THREE, 601);
  const basePlankHex = "#85603e";
  const stringerMat = new THREE.MeshStandardMaterial({
    map: woodTex || undefined,
    color: palColor("woodDark", "#4b3220"),
    roughness: 0.88,
    metalness: 0.0,
  });
  mats.push(stringerMat);

  // 15 weathered deck planks with narrow gaps and subtle deterministic jitter
  const baseGeo = new THREE.BoxGeometry(w, plankH, plankD);
  geos.push(baseGeo);
  for (let i = 0; i < plankCount; i++) {
    const z = -deckHalfLen + stepZ * (i + 0.5);
    const y = getDeckY(z);
    const slope = getSlope(z);
    const shade = 0.88 + jitter(i, 1) * 0.24;
    const baseNum = parseInt(basePlankHex.slice(1), 16);
    const r = Math.min(255, Math.round(((baseNum >> 16) & 255) * shade));
    const g = Math.min(255, Math.round(((baseNum >> 8) & 255) * shade));
    const b = Math.min(255, Math.round((baseNum & 255) * shade));

    const mat = new THREE.MeshStandardMaterial({
      map: woodTex || undefined,
      color: (r << 16) | (g << 8) | b,
      roughness: 0.84 + jitter(i, 2) * 0.08,
      metalness: 0.0,
    });
    mats.push(mat);

    const plank = new THREE.Mesh(baseGeo, mat);
    plank.position.set((jitter(i, 3) - 0.5) * 0.04, y - plankH * 0.5, z);
    plank.rotation.x = Math.atan(-slope) + (jitter(i, 4) - 0.5) * 0.025;
    plank.rotation.z = (jitter(i, 5) - 0.5) * 0.018;
    plank.castShadow = true;
    plank.receiveShadow = true;
    group.add(plank);
  }

  // 2 continuous longitudinal curved stringer beams underneath the deck
  const segs = 12;
  const beamW = 0.16;
  const beamH = 0.22;
  const beamOffX = Math.max(0.25, deckHalfW - 0.34);
  for (const sx of [-1, 1]) {
    for (let s = 0; s < segs; s++) {
      const z0 = -deckHalfLen + (len / segs) * s;
      const z1 = -deckHalfLen + (len / segs) * (s + 1);
      const y0 = getDeckY(z0) - plankH - beamH * 0.42;
      const y1 = getDeckY(z1) - plankH - beamH * 0.42;
      const dz = z1 - z0;
      const dy = y1 - y0;
      const segLen = Math.hypot(dz, dy) + 0.04;
      const beamGeo = new THREE.BoxGeometry(beamW, beamH, segLen);
      geos.push(beamGeo);
      const beam = new THREE.Mesh(beamGeo, stringerMat);
      beam.position.set(sx * beamOffX, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
      beam.rotation.x = Math.atan2(-dy, dz);
      beam.castShadow = true;
      beam.receiveShadow = true;
      group.add(beam);
    }
  }

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < geos.length; i++) geos[i].dispose?.();
    for (let i = 0; i < mats.length; i++) mats[i].dispose?.();
  };

  group.dispose = dispose;
  group.userData = { len, w, archH, plankCount, dispose };
  return { group, getDeckY, deckHalfW, deckHalfLen, dispose };
}
