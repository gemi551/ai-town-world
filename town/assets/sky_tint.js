function normMode(m) {
  return m === 'flood' || m === 'blackout' ? m : 'normal';
}

function pickHex(mode, dusk) {
  if (mode === 'flood') return 0x9eb2bf;
  if (mode === 'blackout') return 0x223042;
  return dusk ? 0xe8c3a0 : 0xdceaf2;
}

export function buildSkyTint(THREE, scene, opts = {}) {
  let mode = normMode(opts?.mode);
  let dusk = Boolean(opts?.dusk);
  let disposed = false;

  if (!THREE || !scene || typeof THREE.Color !== 'function') {
    return {
      active: false,
      setMode(next) { mode = normMode(next); },
      getMode() { return mode; },
      setDusk(flag) { dusk = Boolean(flag); },
      isDusk() { return dusk; },
      dispose() { disposed = true; },
    };
  }

  const prevBg = scene.background ?? null;
  const color = new THREE.Color(pickHex(mode, dusk));
  scene.background = color;

  function apply() {
    if (disposed) return;
    const hex = pickHex(mode, dusk);
    if (typeof color.setHex === 'function') {
      color.setHex(hex);
    } else if (typeof color.set === 'function') {
      color.set(hex);
    } else {
      color.hex = hex;
    }
    scene.background = color;
  }

  function setMode(next) {
    mode = normMode(next);
    apply();
  }

  function getMode() {
    return mode;
  }

  function setDusk(flag) {
    dusk = Boolean(flag);
    apply();
  }

  function isDusk() {
    return dusk;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    scene.background = prevBg;
  }

  return { active: true, color, setMode, getMode, setDusk, isDusk, dispose };
}

export default buildSkyTint;
