// Atmospheric weather & dusk distance fog module for AI Town
const FOG_CFG = {
  normal: { density: 0.0065, day: 0xd8e6ec, dusk: 0xd6beaa },
  flood: { density: 0.0145, day: 0xa9bdc9, dusk: 0xa9bdc9 },
  blackout: { density: 0.011, day: 0x687685, dusk: 0x687685 },
};

function normMode(mode) {
  return mode === 'flood' || mode === 'blackout' ? mode : 'normal';
}

function setFogColor(fog, hex) {
  if (!fog) return;
  if (fog.color && typeof fog.color.setHex === 'function') fog.color.setHex(hex);
  else if (fog.color && typeof fog.color.set === 'function') fog.color.set(hex);
  else fog.color = hex;
}

export function buildWeatherFog(THREE, scene, opts = {}) {
  let mode = normMode(opts?.mode);
  let dusk = Boolean(opts?.dusk);
  let disposed = false;

  if (!THREE || !scene || typeof THREE.FogExp2 !== 'function') {
    const noop = {
      active: false,
      setMode(m) { mode = normMode(m); return mode; },
      getMode() { return mode; },
      setDusk(flag) { dusk = Boolean(flag); return dusk; },
      isDusk() { return dusk; },
      dispose() { disposed = true; },
    };
    return noop;
  }

  const prevFog = scene.fog ?? null;
  const fog = new THREE.FogExp2(0xd8e6ec, 0.0065);
  scene.fog = fog;

  const apply = () => {
    if (disposed) return;
    const cfg = FOG_CFG[mode];
    fog.density = cfg.density;
    setFogColor(fog, dusk ? cfg.dusk : cfg.day);
  };

  apply();

  const api = {
    active: true,
    fog,
    setMode(m) {
      mode = normMode(m);
      apply();
      return mode;
    },
    getMode() {
      return mode;
    },
    setDusk(flag) {
      dusk = Boolean(flag);
      apply();
      return dusk;
    },
    isDusk() {
      return dusk;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      scene.fog = prevFog;
    },
  };

  return api;
}

export default buildWeatherFog;
