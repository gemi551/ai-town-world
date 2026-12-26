/**
 * ATM-03: Discrete IBL / PMREM environment baker with lazy Map cache.
 * Capped at 3 presets ('day' | 'dusk' | 'night'); never re-bakes per frame.
 */

const PRESETS = new Set(['day', 'dusk', 'night']);
const QUALITIES = new Set(['high', 'med', 'low', 'off']);
const SIGMA = { high: 0.02, med: 0.04, low: 0.06, off: 0 };
const BG = { day: 0xaad4f5, dusk: 0xe89968, night: 0x162038 };

const normPreset = (p) => (PRESETS.has(p) ? p : 'day');
const normQuality = (q) => (QUALITIES.has(q) ? q : 'med');

function hasWebGL(renderer, THREE) {
  if (!renderer || !THREE || typeof THREE.PMREMGenerator !== 'function') return false;
  if (typeof renderer.getContext === 'function') {
    try {
      const gl = renderer.getContext();
      if (!gl || gl.isContextLost?.()) return false;
    } catch {
      return false;
    }
  }
  return true;
}

export function createIblBaker(THREE) {
  const cache = new Map();
  let scene = null;
  let renderer = null;
  let skyMesh = null;
  let pmrem = null;
  let qualityTier = 'med';
  let activePreset = null;
  let disposed = false;

  const clearEnv = () => {
    if (scene && 'environment' in scene) scene.environment = null;
  };

  const applyRT = (rt) => {
    if (scene && rt) scene.environment = rt.texture !== undefined ? rt.texture : rt;
  };

  function ensurePmrem() {
    if (disposed || qualityTier === 'off') return null;
    if (pmrem) return pmrem;
    if (!hasWebGL(renderer, THREE)) return null;
    try {
      pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader?.();
      return pmrem;
    } catch {
      pmrem = null;
      return null;
    }
  }

  function withBakeScene(preset, fn) {
    if (typeof THREE?.Scene !== 'function') return fn(scene || {});
    const origParent = skyMesh?.parent || null;
    const temp = new THREE.Scene();
    if (THREE.Color && BG[preset] !== undefined) temp.background = new THREE.Color(BG[preset]);
    if (skyMesh && typeof temp.add === 'function') temp.add(skyMesh);
    try {
      return fn(temp);
    } finally {
      if (skyMesh && typeof origParent?.add === 'function') origParent.add(skyMesh);
      else if (skyMesh && typeof temp.remove === 'function') temp.remove(skyMesh);
    }
  }

  function init(ctx = {}) {
    disposed = false;
    scene = ctx.scene || null;
    renderer = ctx.renderer || null;
    skyMesh = ctx.skyMesh || null;
    if (ctx.qualityTier !== undefined) qualityTier = normQuality(ctx.qualityTier);
    if (qualityTier === 'off' || !hasWebGL(renderer, THREE)) {
      clearEnv();
      return api;
    }
    ensurePmrem();
    if (ctx.preset) bakePreset(ctx.preset);
    return api;
  }

  function bakePreset(preset = 'day') {
    if (disposed || qualityTier === 'off') return null;
    const key = normPreset(preset);
    if (cache.has(key)) {
      const hit = cache.get(key);
      activePreset = key;
      applyRT(hit);
      return hit;
    }
    const gen = ensurePmrem();
    if (!gen || typeof gen.fromScene !== 'function') {
      clearEnv();
      return null;
    }
    let rt = null;
    try {
      rt = withBakeScene(key, (s) => gen.fromScene(s, SIGMA[qualityTier] ?? 0.04));
    } catch {
      clearEnv();
      return null;
    }
    if (!rt) {
      clearEnv();
      return null;
    }
    if (cache.size >= PRESETS.size && !cache.has(key)) {
      const oldest = cache.keys().next().value;
      cache.get(oldest)?.dispose?.();
      cache.delete(oldest);
    }
    cache.set(key, rt);
    activePreset = key;
    applyRT(rt);
    return rt;
  }

  function update(_dt, state) {
    if (disposed || qualityTier === 'off') return;
    const next = state?.sunTier;
    if (!PRESETS.has(next) || next === activePreset) return;
    bakePreset(next);
  }

  function setQuality(tier) {
    qualityTier = normQuality(tier);
    if (qualityTier === 'off' || !hasWebGL(renderer, THREE)) {
      clearEnv();
      return;
    }
    ensurePmrem();
    if (activePreset && cache.has(activePreset)) applyRT(cache.get(activePreset));
  }

  function dispose() {
    for (const rt of cache.values()) rt?.dispose?.();
    cache.clear();
    pmrem?.dispose?.();
    pmrem = null;
    clearEnv();
    activePreset = null;
    disposed = true;
  }

  const api = {
    init,
    bakePreset,
    update,
    setQuality,
    dispose,
    get cache() { return cache; },
    get activePreset() { return activePreset; },
    get qualityTier() { return qualityTier; },
  };
  return api;
}

export default createIblBaker;
