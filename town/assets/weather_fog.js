// Atmospheric weather & dusk distance fog module for AI Town
const FOG_CFG = {
  normal: { density: 0.0075, day: 0xcfe0ea, dusk: 0xb99f93 },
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

  const prevFog = scene?.fog ?? null;
  const canReuse = Boolean(prevFog && prevFog.color && typeof prevFog.color.setHex === 'function');

  if (!THREE || !scene || (!canReuse && typeof THREE.FogExp2 !== 'function')) {
    return {
      active: false,
      ownsFog: false,
      setMode(m) { mode = normMode(m); return mode; },
      getMode() { return mode; },
      setDusk(flag) { dusk = Boolean(flag); return dusk; },
      isDusk() { return dusk; },
      setState(s) { if (s?.mode !== undefined) mode = normMode(s.mode); if (s?.dusk !== undefined) dusk = Boolean(s.dusk); },
      dispose() { disposed = true; },
    };
  }

  const ownsFog = !canReuse;
  const fog = canReuse ? prevFog : new THREE.FogExp2(FOG_CFG.normal.day, FOG_CFG.normal.density);
  if (ownsFog) scene.fog = fog;

  const apply = () => {
    if (disposed) return;
    const cfg = FOG_CFG[mode];
    fog.density = cfg.density;
    setFogColor(fog, dusk ? cfg.dusk : cfg.day);
  };

  apply();

  return {
    active: true,
    ownsFog,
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
    setState(s) {
      if (s?.mode !== undefined) mode = normMode(s.mode);
      if (s?.dusk !== undefined) dusk = Boolean(s.dusk);
      apply();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (ownsFog) scene.fog = prevFog;
    },
  };
}

export default buildWeatherFog;
