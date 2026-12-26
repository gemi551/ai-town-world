import { buildFallingPetals } from './falling_petals.js';
import { buildShoreGrass } from './shore_grass.js';

function safeCall(fn, ...args) {
  try {
    return typeof fn === 'function' ? fn(...args) : null;
  } catch {
    return null;
  }
}

export function buildAtmospherePack(THREE, scene) {
  const group = typeof THREE?.Group === 'function' ? new THREE.Group() : { name: 'atmosphere_pack', userData: {} };
  group.name = 'atmosphere_pack';

  const petals = safeCall(buildFallingPetals, THREE, scene);
  const shoreGrass = safeCall(buildShoreGrass, THREE, scene);
  const items = [petals, shoreGrass].filter(Boolean);

  if (globalThis) {
    globalThis.AiTownPetals = petals;
    globalThis.AiTownShoreGrass = shoreGrass;
  }

  let disposed = false;

  function setMode(mode) {
    if (disposed) return;
    petals?.setMode?.(mode);
    shoreGrass?.setMode?.(mode);
  }

  function setDusk(flag) {
    if (disposed) return;
    const d = Boolean(flag);
    petals?.setDusk?.(d);
    shoreGrass?.setDusk?.(d);
  }

  function setLevel(lvl) {
    if (disposed) return;
    petals?.setLevel?.(lvl);
    shoreGrass?.setLevel?.(lvl);
  }

  function update(t = 0) {
    if (disposed) return;
    petals?.update?.(t);
    shoreGrass?.update?.(t);
  }

  if (globalThis?.__aiTownDusk) setDusk(true);

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < items.length; i++) {
      safeCall(() => items[i]?.dispose?.());
    }
    if (globalThis) {
      if (globalThis.AiTownPetals === petals) delete globalThis.AiTownPetals;
      if (globalThis.AiTownShoreGrass === shoreGrass) delete globalThis.AiTownShoreGrass;
    }
    items.length = 0;
  }

  group.dispose = dispose;
  group.userData = group.userData || {};
  group.userData.dispose = dispose;

  return { group, petals, shoreGrass, update, setMode, setDusk, setLevel, dispose };
}

export default buildAtmospherePack;
