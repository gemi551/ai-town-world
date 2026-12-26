// Unified atmosphere registry & lifecycle manager for AI Town
import { buildFallingPetals } from './falling_petals.js';
import { buildShoreGrass } from './shore_grass.js';
import { buildWaterLilies } from './water_lilies.js';
import { buildBankMoss } from './bank_moss.js';
import { buildFireflies } from './fireflies.js';
import { buildWeatherFog } from './weather_fog.js';
import { buildSkyTint } from './sky_tint.js';
import { buildBirdGlide } from './bird_glide.js';
import { buildCloudDrift } from './cloud_drift.js';
import { buildWindowGlow } from './window_glow.js';
import { buildWaterGlint } from './water_glint.js';
import { buildStarField } from './star_field.js';
import { buildPuddleRipples } from './puddle_ripples.js';
import { buildMoonDisc } from './moon_disc.js';
import { buildReedSway } from './reed_sway.js';
import { buildBridgeMist } from './bridge_mist.js';
import { buildFlowerSway } from './flower_sway.js';
import { buildBridgeFoam } from './bridge_foam.js';
import { buildChimneyEmbers } from './chimney_embers.js';
import { buildPathPebbles } from './path_pebbles.js';
import { buildMothFlutter } from './moth_flutter.js';
import { buildDewSparkle } from './dew_sparkle.js';
import { buildWindStreaks } from './wind_streaks.js';
import { buildPondDragonfly } from './pond_dragonfly.js';
import { buildDustMotes } from './dust_motes.js';
import { buildButterflies } from './butterflies.js';
import { buildRainSplashes } from './rain_splashes.js';

function safeCall(fn, ...args) {
  try {
    return typeof fn === 'function' ? fn(...args) : null;
  } catch {
    return null;
  }
}

export const ATMOS_REGISTRY = [
  { key: 'petals', globalName: 'AiTownPetals', build: buildFallingPetals, hasDusk: true, hasLevel: true, hasUpdate: true },
  { key: 'shoreGrass', globalName: 'AiTownShoreGrass', build: buildShoreGrass, hasDusk: true, hasLevel: true, hasUpdate: true },
  { key: 'waterLilies', globalName: 'AiTownWaterLilies', build: buildWaterLilies, hasDusk: true, hasLevel: true, hasUpdate: true },
  { key: 'bankMoss', globalName: 'AiTownBankMoss', build: buildBankMoss, hasDusk: true, hasLevel: true, hasUpdate: true },
  { key: 'fireflies', globalName: 'AiTownFireflies', build: buildFireflies, hasDusk: true, hasLevel: false, hasUpdate: true },
  { key: 'weatherFog', globalName: 'AiTownFog', build: buildWeatherFog, hasDusk: true, hasLevel: false, hasUpdate: false },
  { key: 'skyTint', globalName: 'AiTownSky', build: buildSkyTint, hasDusk: true, hasLevel: false, hasUpdate: false },
  { key: 'birds', globalName: 'AiTownBirds', build: buildBirdGlide, hasDusk: false, hasLevel: false, hasUpdate: true },
  { key: 'clouds', globalName: 'AiTownClouds', build: buildCloudDrift, hasDusk: true, hasLevel: false, hasUpdate: true },
  { key: 'windowGlow', globalName: 'AiTownWinGlow', build: buildWindowGlow, hasDusk: true, hasLevel: false, hasUpdate: false },
  { key: 'waterGlint', globalName: 'AiTownGlint', build: buildWaterGlint, hasDusk: true, hasLevel: true, hasUpdate: true },
  { key: 'stars', globalName: 'AiTownStars', build: buildStarField, hasDusk: true, hasLevel: false, hasUpdate: true },
  { key: 'puddles', globalName: 'AiTownPuddles', build: buildPuddleRipples, hasDusk: false, hasLevel: false, hasUpdate: true },
  { key: 'moon', globalName: 'AiTownMoon', build: buildMoonDisc, hasDusk: true, hasLevel: false, hasUpdate: false },
  { key: 'reeds', globalName: 'AiTownReeds', build: buildReedSway, hasDusk: false, hasLevel: false, hasUpdate: true },
  { key: 'bridgeMist', globalName: 'AiTownBridgeMist', build: buildBridgeMist, hasDusk: true, hasLevel: true, hasUpdate: true },
  { key: 'flowers', globalName: 'AiTownFlowers', build: buildFlowerSway, hasDusk: false, hasLevel: false, hasUpdate: true },
  { key: 'bridgeFoam', globalName: 'AiTownBridgeFoam', build: buildBridgeFoam, hasDusk: false, hasLevel: true, hasUpdate: true },
  { key: 'embers', globalName: 'AiTownEmbers', build: buildChimneyEmbers, hasDusk: true, hasLevel: false, hasUpdate: true },
  { key: 'pebbles', globalName: 'AiTownPebbles', build: buildPathPebbles, hasDusk: false, hasLevel: false, hasUpdate: false },
  { key: 'moths', globalName: 'AiTownMoths', build: buildMothFlutter, hasDusk: true, hasLevel: false, hasUpdate: true },
  { key: 'dew', globalName: 'AiTownDew', build: buildDewSparkle, hasDusk: true, hasLevel: false, hasUpdate: true },
  { key: 'windStreaks', globalName: 'AiTownWindStreaks', build: buildWindStreaks, hasDusk: false, hasLevel: false, hasUpdate: true },
  { key: 'dragonflies', globalName: 'AiTownDragonflies', build: buildPondDragonfly, hasDusk: true, hasLevel: false, hasUpdate: true },
  { key: 'dustMotes', globalName: 'AiTownDustMotes', build: buildDustMotes, hasDusk: true, hasLevel: false, hasUpdate: true },
  { key: 'butterflies', globalName: 'AiTownButterflies', build: buildButterflies, hasDusk: true, hasLevel: false, hasUpdate: true },
  { key: 'rainSplashes', globalName: 'AiTownRainSplashes', build: buildRainSplashes, hasDusk: false, hasLevel: false, hasUpdate: true },
];

export function buildAtmospherePack(THREE, scene, opts = {}) {
  const group = typeof THREE?.Group === 'function' ? new THREE.Group() : { name: 'atmosphere_pack', userData: {} };
  group.name = 'atmosphere_pack';

  const mounted = [];
  const modules = {};
  const g = typeof globalThis !== 'undefined' ? globalThis : null;

  for (let i = 0; i < ATMOS_REGISTRY.length; i++) {
    const spec = ATMOS_REGISTRY[i];
    const inst = safeCall(spec.build, THREE, scene, opts);
    modules[spec.key] = inst;
    if (inst) {
      mounted.push({ spec, inst });
      if (g && spec.globalName) g[spec.globalName] = inst;
    }
  }

  let disposed = false;
  const state = {
    flood: Boolean(opts?.flood),
    blackout: Boolean(opts?.blackout),
    dusk: Boolean(opts?.dusk ?? g?.__aiTownDusk),
  };

  const toLegacyMode = () => (state.flood ? 'flood' : (state.blackout ? 'blackout' : 'normal'));

  const syncStateToChild = (spec, inst) => {
    if (typeof inst?.setState === 'function') {
      safeCall(() => inst.setState({ ...state }));
      return;
    }
    const legacyMode = toLegacyMode();
    safeCall(() => inst?.setMode?.(legacyMode));
    if (spec.hasDusk) safeCall(() => inst?.setDusk?.(state.dusk));
  };

  function setState(patch = {}) {
    if (disposed || !patch || typeof patch !== 'object') return { ...state };
    if ('flood' in patch) state.flood = Boolean(patch.flood);
    if ('blackout' in patch) state.blackout = Boolean(patch.blackout);
    if ('dusk' in patch) state.dusk = Boolean(patch.dusk);
    for (let i = 0; i < mounted.length; i++) {
      syncStateToChild(mounted[i].spec, mounted[i].inst);
    }
    return { ...state };
  }

  function setMode(mode) {
    if (disposed) return;
    if (mode === 'flood') {
      state.flood = true;
      state.blackout = false;
    } else if (mode === 'blackout') {
      state.flood = false;
      state.blackout = true;
    } else {
      state.flood = false;
      state.blackout = false;
    }
    for (let i = 0; i < mounted.length; i++) {
      const { inst } = mounted[i];
      if (typeof inst?.setMode === 'function') safeCall(() => inst.setMode(mode));
      else if (typeof inst?.setState === 'function') safeCall(() => inst.setState({ ...state }));
    }
  }

  function setDusk(flag) {
    if (disposed) return;
    state.dusk = Boolean(flag);
    for (let i = 0; i < mounted.length; i++) {
      const { spec, inst } = mounted[i];
      if (spec.hasDusk) safeCall(() => inst?.setDusk?.(state.dusk));
      else if (typeof inst?.setState === 'function') safeCall(() => inst.setState({ ...state }));
    }
  }

  function setLevel(lvl) {
    if (disposed) return;
    for (let i = 0; i < mounted.length; i++) {
      const { spec, inst } = mounted[i];
      if (spec.hasLevel) safeCall(() => inst?.setLevel?.(lvl));
    }
  }

  function update(t = 0) {
    if (disposed) return;
    for (let i = 0; i < mounted.length; i++) {
      const { spec, inst } = mounted[i];
      if (spec.hasUpdate) safeCall(() => inst?.update?.(t));
    }
  }

  const onDusk = (e) => setDusk(e?.detail?.dusk);
  if (g?.addEventListener) g.addEventListener('aitown:dusk', onDusk);

  if (state.dusk || state.flood || state.blackout) {
    setState(state);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (g?.removeEventListener) g.removeEventListener('aitown:dusk', onDusk);
    for (let i = mounted.length - 1; i >= 0; i--) {
      const { spec, inst } = mounted[i];
      safeCall(() => inst?.dispose?.());
      if (g && spec.globalName && g[spec.globalName] === inst) {
        delete g[spec.globalName];
      }
    }
    mounted.length = 0;
  }

  group.dispose = dispose;
  group.userData = group.userData || {};
  group.userData.dispose = dispose;

  return {
    group,
    ...modules,
    registry: ATMOS_REGISTRY,
    getState: () => ({ ...state }),
    setState,
    setMode,
    setDusk,
    setLevel,
    update,
    dispose,
  };
}

export const initAtmosphere = buildAtmospherePack;
export default buildAtmospherePack;
