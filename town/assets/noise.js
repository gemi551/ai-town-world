// FND-01: Deterministic Mulberry32 PRNG and smooth 2D value-noise FBM (zero deps)

function toUint32Seed(seed) {
  if (typeof seed === "number" && Number.isFinite(seed)) return seed >>> 0;
  const s = String(seed == null ? 1337 : seed);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Mulberry32 deterministic PRNG.
 * @param {number|string} [seed=1337]
 * @returns {() => number} values in [0, 1)
 */
export function createRng(seed = 1337) {
  let state = toUint32Seed(seed);
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2i(ix, iz, seed) {
  let h = (Math.imul(ix | 0, 374761393) + Math.imul(iz | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function fade(t) {
  return t * t * (3 - 2 * t);
}

function valueNoise2(x, z, seed) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = fade(x - ix);
  const fz = fade(z - iz);

  const v00 = hash2i(ix, iz, seed);
  const v10 = hash2i(ix + 1, iz, seed);
  const v01 = hash2i(ix, iz + 1, seed);
  const v11 = hash2i(ix + 1, iz + 1, seed);

  const nx0 = v00 + (v10 - v00) * fx;
  const nx1 = v01 + (v11 - v01) * fx;
  return nx0 + (nx1 - nx0) * fz;
}

/**
 * Smooth 2D value-noise fractal Brownian motion (FBM).
 * @param {number} x
 * @param {number} z
 * @param {number} [octaves=4]
 * @param {number|string} [seed=1337]
 * @returns {number} normalized value in [0, 1]
 */
export function fbm2(x, z, octaves = 4, seed = 1337) {
  const nOct = Math.max(1, Math.min(12, Math.floor(octaves || 4)));
  const s = toUint32Seed(seed);
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;

  for (let i = 0; i < nOct; i++) {
    sum += valueNoise2(x * freq, z * freq, (s + Math.imul(i, 1013904223)) >>> 0) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }

  const out = norm > 0 ? sum / norm : 0;
  return out < 0 ? 0 : out > 1 ? 1 : out;
}
