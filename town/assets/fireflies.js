const DEFAULT_SPOTS = [
  [-6.8, 0.62, 2.4],
  [-4.2, 0.88, -1.8],
  [-1.9, 0.54, 4.1],
  [1.6, 1.12, -3.6],
  [4.8, 0.74, 2.9],
  [7.4, 1.32, -0.8],
  [9.2, 0.68, 3.7],
  [-9.1, 1.24, -2.5],
];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function normMode(m) {
  return m === 'flood' || m === 'blackout' ? m : 'normal';
}

export function buildFireflies(THREE, scene, opts = {}) {
  const raw = Number.isFinite(opts?.count) ? Math.round(opts.count) : 7;
  const count = clamp(raw, 6, 8);
  const group = new THREE.Group();
  group.name = 'fireflies';

  const geo = new THREE.SphereGeometry(0.06, 6, 4);
  const dots = [];
  const mats = [];

  for (let i = 0; i < count; i++) {
    const spot = DEFAULT_SPOTS[i % DEFAULT_SPOTS.length];
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffe48a,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    const baseX = spot[0];
    const baseY = clamp(spot[1], 0.45, 1.45);
    const baseZ = spot[2];
    mesh.position.set(baseX, baseY, baseZ);
    group.add(mesh);
    mats.push(mat);
    dots.push({
      mesh,
      mat,
      baseX,
      baseY,
      baseZ,
      phase: i * 1.13 + 0.4,
      wPos: 0.55 + (i % 3) * 0.14,
      wBlink: 0.85 + (i % 4) * 0.19,
    });
  }

  let mode = 'normal';
  let dusk = false;
  let disposed = false;

  function syncVisible() {
    group.visible = !disposed && (mode === 'blackout' || (dusk && mode !== 'flood'));
  }

  syncVisible();
  if (scene && typeof scene.add === 'function') scene.add(group);

  function setMode(next) {
    mode = normMode(next);
    syncVisible();
  }

  function getMode() {
    return mode;
  }

  function setDusk(flag) {
    dusk = Boolean(flag);
    syncVisible();
  }

  function isDusk() {
    return dusk;
  }

  function update(t = 0) {
    if (disposed || !group.visible) return;
    const time = Number.isFinite(t) ? t : 0;
    for (let i = 0; i < dots.length; i++) {
      const d = dots[i];
      const p = d.phase;
      const x = d.baseX + Math.sin(time * d.wPos + p) * 0.28;
      const y = clamp(d.baseY + Math.sin(time * (d.wPos * 1.3) + p * 1.7) * 0.18, 0.45, 1.45);
      const z = d.baseZ + Math.cos(time * (d.wPos * 0.9) + p * 0.6) * 0.28;
      d.mesh.position.set(x, y, z);
      const wave = 0.5 + 0.5 * Math.sin(time * d.wBlink + p * 2.1);
      d.mat.opacity = clamp(0.08 + wave * 0.47, 0.08, 0.55);
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    group.visible = false;
    if (group.parent && typeof group.parent.remove === 'function') {
      group.parent.remove(group);
    } else if (scene && typeof scene.remove === 'function') {
      scene.remove(group);
    }
    if (typeof geo.dispose === 'function') geo.dispose();
    for (let i = 0; i < mats.length; i++) {
      if (mats[i] && typeof mats[i].dispose === 'function') mats[i].dispose();
    }
    dots.length = 0;
    mats.length = 0;
  }

  group.dispose = dispose;
  group.userData = group.userData || {};
  group.userData.dispose = dispose;

  return { group, count, setMode, getMode, setDusk, isDusk, update, dispose };
}

export default buildFireflies;
