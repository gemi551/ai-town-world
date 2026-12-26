import { buildFallingPetals } from './falling_petals.js';
import { buildShoreGrass } from './shore_grass.js';
import { buildWaterLilies } from './water_lilies.js';
import { buildBankMoss } from './bank_moss.js';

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
  const waterLilies = safeCall(buildWaterLilies, THREE, scene);
  const bankMoss = safeCall(buildBankMoss, THREE, scene);
  const items = [petals, shoreGrass, waterLilies, bankMoss].filter(Boolean);

  if (globalThis) {
    globalThis.AiTownPetals = petals;
    globalThis.AiTownShoreGrass = shoreGrass;
    globalThis.AiTownWaterLilies = waterLilies;
    globalThis.AiTownBankMoss = bankMoss;
  }

  let disposed = false;

  function setMode(mode) {
    if (disposed) return;
    petals?.setMode?.(mode);
    shoreGrass?.setMode?.(mode);
    waterLilies?.setMode?.(mode);
    bankMoss?.setMode?.(mode);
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
    waterLilies?.setLevel?.(lvl);
  }

  function update(t = 0) {
    if (disposed) return;
    petals?.update?.(t);
    shoreGrass?.update?.(t);
    waterLilies?.update?.(t);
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
      if (globalThis.AiTownWaterLilies === waterLilies) delete globalThis.AiTownWaterLilies;
      if (globalThis.AiTownBankMoss === bankMoss) delete globalThis.AiTownBankMoss;
    }
    items.length = 0;
  }

  group.dispose = dispose;
  group.userData = group.userData || {};
  group.userData.dispose = dispose;

  return { group, petals, shoreGrass, waterLilies, bankMoss, update, setMode, setDusk, setLevel, dispose };
}

export default buildAtmospherePack;
