/**
 * T57-03: Gentle wind sway for pine trees / canopies.
 * Only modulates rotation.x and rotation.z; never alters position or rotation.y.
 */

const MODE_PARAMS = {
  normal: { amp: 0.030, speed: 1.0 },
  blackout: { amp: 0.030, speed: 1.0 },
  flood: { amp: 0.061, speed: 1.65 },
};

export function createTreeSway(trees = []) {
  const entries = [];
  let mode = 'normal';
  let disposed = false;

  if (Array.isArray(trees)) {
    for (let i = 0; i < trees.length; i++) {
      const tree = trees[i];
      if (!tree || !tree.rotation) continue;
      const period = 3.8 + (i % 5) * 0.52; // 3.8s .. 5.88s
      entries.push({
        tree,
        phase: i * 1.618,
        w: (Math.PI * 2) / period,
        baseRotX: Number(tree.rotation.x) || 0,
        baseRotZ: Number(tree.rotation.z) || 0,
      });
    }
  }

  const count = entries.length;

  function setMode(nextMode) {
    if (disposed) return;
    mode = nextMode in MODE_PARAMS ? nextMode : 'normal';
  }

  function getMode() {
    return mode;
  }

  function update(t = 0) {
    if (disposed) return;
    const time = Number.isFinite(t) ? t : 0;
    const params = MODE_PARAMS[mode] || MODE_PARAMS.normal;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const { tree } = e;
      if (!tree || !tree.rotation || tree.userData?.disposed) continue;
      const arg = e.w * time * params.speed + e.phase;
      tree.rotation.x = e.baseRotX + Math.sin(arg * 0.79 + 0.8) * params.amp * 0.45;
      tree.rotation.z = e.baseRotZ + Math.sin(arg) * params.amp;
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      if (e.tree?.rotation) {
        e.tree.rotation.x = e.baseRotX;
        e.tree.rotation.z = e.baseRotZ;
      }
    }
    entries.length = 0;
  }

  return { count, setMode, getMode, update, dispose };
}

export default createTreeSway;
