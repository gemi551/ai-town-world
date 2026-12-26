// FND-04: Authoritative terrain height, river centerline & building clearance registry
import { fbm2 } from "./noise.js";

const VALLEY_HALF = 24;
const RIVER_BASE_Z = -10.5;
const RIVER_DEPTH = 0.85;
const RIVER_HALF_WIDTH_MIN = 2.1;
const RIVER_HALF_WIDTH_MAX = 3.2;
const TERRAIN_SEED = 4201;
export const WATER_BASE_Y = -0.18;
export const FLOOD_RISE = 0.42;

const buildingClearances = new Map();

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Gentle S-curve river centerline across the valley (x in [-80, 80]).
 * Runs smoothly between the village houses (south/center) and north ridge/mill.
 * @param {number} x
 * @returns {number} world Z coordinate of river centerline
 */
export function getRiverCenterZ(x) {
  const nx = Number.isFinite(x) ? clamp(x, -80, 80) : 0;
  return (
    RIVER_BASE_Z +
    3.2 * Math.sin(nx * 0.048) +
    1.1 * Math.sin(nx * 0.021 + 0.6)
  );
}

/**
 * Gentle river half-width variation strictly in [2.1, 3.2] meters
 * (total river width 4.2m ~ 6.4m).
 * @param {number} x
 * @returns {number} half-width in meters
 */
export function getRiverHalfWidth(x) {
  const nx = Number.isFinite(x) ? x : 0;
  const wave =
    0.5 +
    0.35 * Math.sin(nx * 0.075 + 0.4) +
    0.15 * Math.cos(nx * 0.13 - 0.8);
  const t = clamp(wave, 0, 1);
  return RIVER_HALF_WIDTH_MIN + t * (RIVER_HALF_WIDTH_MAX - RIVER_HALF_WIDTH_MIN);
}

/**
 * Single authoritative deterministic terrain height query.
 * - Flat valley floor near center (|x|, |z| <= 18)
 * - Shallow carved channel along the river centerline
 * - Gently rising foothills beyond |x| or |z| > 18
 * @param {number} x
 * @param {number} z
 * @returns {number} ground elevation Y in meters
 */
export function sampleGroundY(x, z) {
  const px = Number.isFinite(x) ? x : 0;
  const pz = Number.isFinite(z) ? z : 0;

  // Foothill rise strictly outside |x|, |z| > 18
  const dxEdge = Math.max(Math.abs(px) - VALLEY_HALF, 0);
  const dzEdge = Math.max(Math.abs(pz) - VALLEY_HALF, 0);
  const edgeDist = Math.hypot(dxEdge, dzEdge);

  let y = 0;
  if (edgeDist > 0) {
    const hillMask = smoothstep(0, 26, edgeDist);
    const n = fbm2(px * 0.042, pz * 0.042, 4, TERRAIN_SEED);
    const ridge = 0.65 + 0.7 * n;
    y += hillMask * Math.pow(edgeDist, 1.18) * 0.16 * ridge;
  }

  // Slight north-side shelf bias for gentle backdrop framing
  if (pz < -VALLEY_HALF) {
    y += smoothstep(-VALLEY_HALF, -48, pz) * 1.4;
  }

  // Shallow carved river channel along centerline
  const rz = getRiverCenterZ(px);
  const hw = getRiverHalfWidth(px);
  const distToRiver = Math.abs(pz - rz);
  const bankOuter = hw * 1.4;

  if (distToRiver < bankOuter) {
    // 1.0 across flat submerged bed, smoothly tapering to 0.0 at outer bank
    const carve = 1 - smoothstep(hw * 0.55, bankOuter, distToRiver);
    const bedDetail = (fbm2(px * 0.18, pz * 0.18, 2, TERRAIN_SEED + 17) - 0.5) * 0.06;
    y = y * (1 - carve * 0.85) - carve * (RIVER_DEPTH + bedDetail);
  }

  return y;
}

/**
 * Register (or overwrite) a building footprint clearance AABB.
 * @param {string} id unique building identifier
 * @param {number} x center X
 * @param {number} z center Z
 * @param {number} w building width along X
 * @param {number} d building depth along Z
 * @param {number} [margin=0.9] extra clearance margin around footprint
 * @param {number} [radius] optional explicit bounding radius (defaults to hypot(halfW, halfD))
 * @returns {{id:string,shape:'aabb',x:number,z:number,w:number,d:number,margin:number,halfW:number,halfD:number,radius:number,minX:number,maxX:number,minZ:number,maxZ:number}}
 */
export function registerBuildingClearance(id, x, z, w, d, margin = 0.9, radius) {
  if (!id || typeof id !== "string") {
    throw new TypeError("Building clearance id must be a non-empty string");
  }
  const cx = Number(x) || 0;
  const cz = Number(z) || 0;
  const bw = Math.max(0, Number(w) || 0);
  const bd = Math.max(0, Number(d) || 0);
  const m = Math.max(0, Number.isFinite(margin) ? margin : 0.9);
  const halfW = bw * 0.5 + m;
  const halfD = bd * 0.5 + m;
  const r = Number.isFinite(radius) ? radius : Math.hypot(halfW, halfD);

  const entry = {
    id,
    shape: "aabb",
    x: cx,
    z: cz,
    w: bw,
    d: bd,
    margin: m,
    halfW,
    halfD,
    radius: r,
    minX: cx - halfW,
    maxX: cx + halfW,
    minZ: cz - halfD,
    maxZ: cz + halfD,
  };
  buildingClearances.set(id, entry);
  return { ...entry };
}

/**
 * Retrieve a registered building clearance record by id.
 * @param {string} id
 * @returns {{id:string,shape:'aabb',x:number,z:number,w:number,d:number,margin:number,halfW:number,halfD:number,radius:number,minX:number,maxX:number,minZ:number,maxZ:number}|null}
 */
export function getBuildingClearance(id) {
  const entry = buildingClearances.get(id);
  return entry ? { ...entry } : null;
}

/**
 * Retrieve a registered node clearance record shallow copy by id, or null if absent.
 * @param {string} id
 * @returns {{id:string,shape:'aabb',x:number,z:number,w:number,d:number,margin:number,halfW:number,halfD:number,radius:number,minX:number,maxX:number,minZ:number,maxZ:number}|null}
 */
export function getNodeClearance(id) {
  const entry = buildingClearances.get(id);
  return entry ? { ...entry } : null;
}

/**
 * Push a standing coordinate outside all registered building AABB clearances
 * inflated by `radius`, then attach authoritative ground height Y.
 * @param {number} x
 * @param {number} z
 * @param {number} [radius=0.55]
 * @returns {{x:number,y:number,z:number}}
 */
export function resolveSafeStandPos(x, z, radius = 0.55) {
  let px = Number.isFinite(x) ? x : 0;
  let pz = Number.isFinite(z) ? z : 0;
  const r = Math.max(0, Number.isFinite(radius) ? radius : 0.55);

  for (let iter = 0; iter < 6; iter++) {
    let moved = false;
    for (const box of buildingClearances.values()) {
      const minX = box.minX - r;
      const maxX = box.maxX + r;
      const minZ = box.minZ - r;
      const maxZ = box.maxZ + r;

      if (px > minX && px < maxX && pz > minZ && pz < maxZ) {
        const penLeft = px - minX;
        const penRight = maxX - px;
        const penBack = pz - minZ;
        const penFront = maxZ - pz;

        const minPen = Math.min(penLeft, penRight, penBack, penFront);
        if (minPen === penLeft) {
          px = minX;
        } else if (minPen === penRight) {
          px = maxX;
        } else if (minPen === penBack) {
          pz = minZ;
        } else {
          pz = maxZ;
        }
        moved = true;
      }
    }
    if (!moved) break;
  }

  return { x: px, y: sampleGroundY(px, pz), z: pz };
}
