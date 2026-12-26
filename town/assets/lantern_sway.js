const TWO_PI = Math.PI * 2;
const MODES = {
  normal: { amp: 0.044, speed: 1.0 },
  flood: { amp: 0.096, speed: 1.8 },
  blackout: { amp: 0.012, speed: 0.6 },
};

function resolveObj(item) {
  if (!item || typeof item !== 'object') return null;
  if (item.rotation && typeof item.rotation === 'object') return item;
  if (item.group?.rotation && typeof item.group.rotation === 'object') return item.group;
  if (item.mesh?.rotation && typeof item.mesh.rotation === 'object') return item.mesh;
  return null;
}

function normMode(m) {
  return m === 'flood' || m === 'blackout' ? m : 'normal';
}

export function createLanternSway(lanterns = []) {
  const list = Array.isArray(lanterns) ? lanterns : [];
  const entries = [];

  for (let i = 0; i < list.length; i++) {
    const obj = resolveObj(list[i]);
    if (!obj) continue;
    const period = 2.4 + (i % 5) * 0.3;
    entries.push({
      obj,
      baseRotX: Number.isFinite(obj.rotation.x) ? obj.rotation.x : 0,
      baseRotZ: Number.isFinite(obj.rotation.z) ? obj.rotation.z : 0,
      w: TWO_PI / period,
      phase: i * 1.47 + 0.35,
    });
  }

  let mode = 'normal';
  let disposed = false;

  function setMode(next) {
    mode = normMode(next);
  }

  function getMode() {
    return mode;
  }

  function update(t = 0) {
    if (disposed || entries.length === 0) return;
    const time = Number.isFinite(t) ? t : 0;
    const { amp, speed } = MODES[mode];
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const a = time * e.w * speed + e.phase;
      e.obj.rotation.z = e.baseRotZ + Math.sin(a) * amp;
      e.obj.rotation.x = e.baseRotX + Math.cos(a * 0.72 + e.phase * 0.35) * (amp * 0.55);
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      e.obj.rotation.x = e.baseRotX;
      e.obj.rotation.z = e.baseRotZ;
    }
    entries.length = 0;
  }

  return { count: entries.length, setMode, getMode, update, dispose };
}

export default createLanternSway;
