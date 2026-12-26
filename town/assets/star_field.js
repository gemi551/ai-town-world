const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const normMode = (m) => (m === 'flood' || m === 'blackout' ? m : 'normal');

function makeRng(seed = 20261226) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

export function buildStarField(THREE, scene, opts = {}) {
  const count = clamp(Number.isFinite(opts?.count) ? Math.round(opts.count) : 36, 24, 48);
  const group = new THREE.Group();
  group.name = 'star_field';

  const rng = makeRng(Number.isFinite(opts?.seed) ? opts.seed : 20261226);
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const theta = rng() * Math.PI * 2;
    const r = 22 + rng() * 16;
    const y = 18 + rng() * 10;
    pos[i * 3] = Math.cos(theta) * r;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = Math.sin(theta) * r;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xfff5db,
    size: 0.18,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.castShadow = false;
  points.receiveShadow = false;
  group.add(points);

  let mode = normMode(opts?.mode);
  let dusk = Boolean(opts?.dusk);
  let baseOpacity = 0;
  let disposed = false;

  function syncState() {
    if (disposed) {
      points.visible = false;
      group.visible = false;
      baseOpacity = 0;
      mat.opacity = 0;
      return;
    }
    if (mode === 'blackout') {
      baseOpacity = 0.72;
      points.visible = true;
    } else if (mode === 'normal' && dusk) {
      baseOpacity = 0.34;
      points.visible = true;
    } else {
      baseOpacity = 0;
      points.visible = false;
    }
    group.visible = points.visible;
    mat.opacity = baseOpacity;
  }

  syncState();
  if (scene?.add) scene.add(group);

  function setMode(next) { mode = normMode(next); syncState(); }
  function getMode() { return mode; }
  function setDusk(flag) { dusk = Boolean(flag); syncState(); }
  function isDusk() { return dusk; }

  function update(t = 0) {
    if (disposed || !points.visible) return;
    const time = Number.isFinite(t) ? t : 0;
    mat.opacity = clamp(baseOpacity + Math.sin(time * 1.15) * 0.08, 0, 1);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    points.visible = false;
    group.visible = false;
    if (group.parent?.remove) group.parent.remove(group);
    else if (scene?.remove) scene.remove(group);
    geo.dispose?.();
    mat.dispose?.();
  }

  group.dispose = dispose;
  group.userData = group.userData || {};
  group.userData.dispose = dispose;
  return { group, count, setMode, getMode, setDusk, isDusk, update, dispose };
}

export default buildStarField;
