/**
 * T58-02: Subtle standing idle sway for town residents.
 * Only modulates root.scale.y (breathing, ground-anchored at y=0)
 * and root.rotation.y (gentle turn). Never alters position or pick anchors.
 */

export function createIdleSway(residents = {}) {
  const entries = [];
  let disposed = false;

  if (residents && typeof residents === 'object') {
    const list = Object.entries(residents);
    for (let i = 0; i < list.length; i++) {
      const [, rig] = list[i];
      const root = rig?.root;
      if (!root) continue;
      const period = 4.2 + (i % 4) * 0.55;
      const entry = {
        root,
        phase: i * 1.37,
        w: (Math.PI * 2) / period,
        baseRotY: root.rotation?.y || 0,
      };
      entries.push(entry);
    }
  }

  const count = entries.length;

  function update(t = 0) {
    if (disposed) return;
    const time = Number.isFinite(t) ? t : 0;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const { root } = e;
      if (!root || root.userData?.disposed) continue;
      if ((root.userData?.speed || 0) > 0) continue;

      const phase = e.phase;
      const arg = e.w * time + phase;
      const rotArg = e.w * time * 0.5 + phase;

      if (root.scale && typeof root.scale.y === 'number') {
        root.scale.y = 1 + Math.sin(arg) * 0.015;
      }
      if (root.rotation && typeof root.rotation.y === 'number') {
        root.rotation.y = e.baseRotY + Math.sin(rotArg) * 0.055;
      }
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const { root } = e;
      if (root) {
        if (root.scale && typeof root.scale.y === 'number') root.scale.y = 1;
        if (root.rotation && typeof root.rotation.y === 'number') root.rotation.y = e.baseRotY;
      }
    }
    entries.length = 0;
  }

  return { count, update, dispose };
}

export default createIdleSway;
