// Dusk & rainy-weather warm cottage window glow module for AI Town
const DEFAULT_ANCHORS = [
  { x: -5.4, y: 1.45, z: -2.6, ry: 0.35 },
  { x: 5.2, y: 1.4, z: 2.8, ry: -0.42 },
];

function normMode(mode) {
  return mode === 'flood' || mode === 'blackout' ? mode : 'normal';
}

function normAnchors(raw) {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_ANCHORS;
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i];
    if (Array.isArray(a) && a.length >= 3) {
      out.push({ x: Number(a[0]) || 0, y: Number(a[1]) || 0, z: Number(a[2]) || 0, ry: Number(a[3]) || 0 });
    } else if (a && typeof a === 'object') {
      out.push({ x: Number(a.x) || 0, y: Number(a.y) || 0, z: Number(a.z) || 0, ry: Number(a.ry) || 0 });
    }
  }
  return out.length ? out : DEFAULT_ANCHORS;
}

export function buildWindowGlow(THREE, scene, opts = {}) {
  let mode = normMode(opts?.mode);
  let dusk = Boolean(opts?.dusk);
  let disposed = false;

  if (
    !THREE ||
    !scene ||
    typeof THREE.Group !== 'function' ||
    typeof THREE.Mesh !== 'function' ||
    typeof THREE.PlaneGeometry !== 'function' ||
    typeof THREE.MeshBasicMaterial !== 'function'
  ) {
    return {
      group: null,
      count: 0,
      setMode(m) { mode = normMode(m); return mode; },
      getMode() { return mode; },
      setDusk(flag) { dusk = Boolean(flag); return dusk; },
      isDusk() { return dusk; },
      dispose() { disposed = true; },
    };
  }

  const anchors = normAnchors(opts?.anchors);
  const group = new THREE.Group();
  group.name = 'window_glow_group';

  const geo = new THREE.PlaneGeometry(0.32, 0.28);
  const matOpts = {
    color: 0xffd27a,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  };
  if (THREE.DoubleSide !== undefined) matOpts.side = THREE.DoubleSide;
  const mat = new THREE.MeshBasicMaterial(matOpts);

  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    const m = new THREE.Mesh(geo, mat);
    m.name = `window_glow_${i}`;
    m.position.set(a.x, a.y, a.z);
    if (a.ry) m.rotation.y = a.ry;
    m.castShadow = false;
    m.receiveShadow = false;
    group.add(m);
  }

  const apply = () => {
    if (disposed) return;
    if (mode === 'blackout') {
      mat.opacity = 0;
      group.visible = false;
    } else if (mode === 'flood') {
      mat.opacity = 0.45;
      group.visible = true;
    } else if (dusk) {
      mat.opacity = 0.62;
      group.visible = true;
    } else {
      mat.opacity = 0;
      group.visible = false;
    }
  };

  const setMode = (m) => {
    mode = normMode(m);
    apply();
    return mode;
  };

  const getMode = () => mode;

  const setDusk = (flag) => {
    dusk = Boolean(flag);
    apply();
    return dusk;
  };

  const isDusk = () => dusk;

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    scene.remove?.(group);
    geo.dispose?.();
    mat.dispose?.();
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  scene.add?.(group);
  apply();

  return { group, count: anchors.length, setMode, getMode, setDusk, isDusk, dispose };
}

export default buildWindowGlow;
