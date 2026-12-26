const CLOUDS = [
  [-11.5, 22.8, -9.5, 0.34, 1.05],
  [2.8, 24.4, -12.8, 0.28, 0.92],
  [12.4, 22.5, -6.2, 0.38, 1.12],
  [-4.6, 25.1, -15.4, 0.31, 0.98],
];
const PUFFS = [
  [-1.35, -0.05, 0.0, 1.45, 0.44, 0.92],
  [0.05, 0.22, 0.08, 1.95, 0.58, 1.12],
  [1.45, -0.08, -0.05, 1.35, 0.42, 0.88],
];
const TEX_PUFFS = [
  [40, 38, 24, 0.82],
  [64, 30, 26, 0.94],
  [88, 38, 24, 0.78],
];
const SPAN = 52, HALF = 26;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const normMode = (m) => (m === 'flood' || m === 'blackout' ? m : 'normal');

function styleFor(mode, dusk) {
  if (mode === 'flood') return [0x8ea2b0, 0.22];
  if (mode === 'blackout') return [0x3b4959, 0.12];
  return dusk ? [0xf7d8c0, 0.16] : [0xffffff, 0.13];
}

function setMatColor(mat, hex) {
  if (typeof mat.color?.setHex === 'function') mat.color.setHex(hex);
  else if (typeof mat.color?.set === 'function') mat.color.set(hex);
  else mat.color = hex;
}

function makeCloudTex(THREE) {
  if (typeof document === 'undefined' || typeof THREE.CanvasTexture !== 'function') return null;
  if (typeof THREE.PlaneGeometry !== 'function') return null;
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 64;
  const ctx = cv.getContext?.('2d');
  if (ctx) {
    ctx.clearRect?.(0, 0, 128, 64);
    for (let i = 0; i < TEX_PUFFS.length; i++) {
      const [cx, cy, r, a] = TEX_PUFFS[i];
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0.0, `rgba(255,255,255,${a})`);
      g.addColorStop(0.45, `rgba(255,255,255,${(a * 0.48).toFixed(3)})`);
      g.addColorStop(0.76, `rgba(255,255,255,${(a * 0.1).toFixed(3)})`);
      g.addColorStop(0.92, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
  }
  return new THREE.CanvasTexture(cv);
}

export function buildCloudDrift(THREE, scene, opts = {}) {
  const count = clamp(Number.isFinite(opts?.count) ? Math.round(opts.count) : 3, 2, 4);
  const group = new THREE.Group();
  group.name = 'cloud_drift';
  const side = THREE.DoubleSide !== undefined ? THREE.DoubleSide : 2;
  const cloudTex = makeCloudTex(THREE);
  const geo = cloudTex
    ? new THREE.PlaneGeometry(7.2, 3.6)
    : new THREE.SphereGeometry(1, 16, 12);
  const mat = new THREE.MeshBasicMaterial(cloudTex
    ? { map: cloudTex, color: 0xffffff, transparent: true, opacity: 0.13, depthWrite: false, side }
    : { color: 0xffffff, transparent: true, opacity: 0.13, depthWrite: false });

  let mode = normMode(opts?.mode);
  let dusk = Boolean(opts?.dusk);
  let lastT = null, travel = 0, disposed = false;
  const clouds = [];

  for (let i = 0; i < count; i++) {
    const [x0, y0, z0, speed, s] = CLOUDS[i % CLOUDS.length];
    const cg = new THREE.Group();
    const y = clamp(y0, 22, 26);
    cg.position.set(x0, y, z0);
    if (cloudTex) {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = false;
      m.receiveShadow = false;
      m.scale?.set?.(s, s, 1);
      if (m.rotation) m.rotation.x = -0.22;
      cg.add(m);
    } else {
      const nPuffs = i === 1 ? 2 : 3;
      for (let j = 0; j < nPuffs; j++) {
        const [px, py, pz, sx, sy, sz] = PUFFS[j];
        const m = new THREE.Mesh(geo, mat);
        m.castShadow = false;
        m.receiveShadow = false;
        m.position.set(px * s, py * s, pz * s);
        m.scale.set(sx * s, sy * s, sz * s);
        cg.add(m);
      }
    }
    group.add(cg);
    clouds.push({ cg, x0, y0: y, speed, phase: i * 1.41 + 0.3 });
  }

  function applyStyle() {
    if (disposed) return;
    const [hex, op] = styleFor(mode, dusk);
    setMatColor(mat, hex);
    mat.opacity = op;
  }

  applyStyle();
  if (scene?.add) scene.add(group);

  function setMode(next) { mode = normMode(next); applyStyle(); }
  function getMode() { return mode; }
  function setDusk(flag) { dusk = Boolean(flag); applyStyle(); }
  function isDusk() { return dusk; }

  function update(t = 0) {
    if (disposed) return;
    const time = Number.isFinite(t) ? t : 0;
    const dt = lastT === null ? 0 : Math.max(0, time - lastT);
    lastT = time;
    travel += dt * (mode === 'flood' ? 1.9 : mode === 'blackout' ? 0.45 : 1.0);
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      let x = (c.x0 + HALF + travel * c.speed) % SPAN;
      if (x < 0) x += SPAN;
      c.cg.position.x = x - HALF;
      c.cg.position.y = clamp(c.y0 + Math.sin(time * 0.22 + c.phase) * 0.14, 22, 26);
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (group.parent?.remove) group.parent.remove(group);
    else if (scene?.remove) scene.remove(group);
    geo.dispose?.();
    mat.dispose?.();
    cloudTex?.dispose?.();
    clouds.length = 0;
  }

  group.dispose = dispose;
  group.userData = group.userData || {};
  group.userData.dispose = dispose;
  return { group, count, setMode, getMode, setDusk, isDusk, update, dispose };
}

export default buildCloudDrift;
