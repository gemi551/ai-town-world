// Flood/rain stone-path puddle ripple rings module for AI Town
const DEFAULT_SPOTS = [
  [-2.6, 2.2],
  [2.4, 3.1],
  [-4.1, -5.8],
  [3.9, -6.4],
  [-1.2, 4.4],
];

function normMode(mode) {
  return mode === 'flood' || mode === 'blackout' ? mode : 'normal';
}

export function buildPuddleRipples(THREE, scene, opts = {}) {
  let mode = normMode(opts?.mode);
  let disposed = false;

  const rawCount = Number(opts?.count);
  const count = Math.min(5, Math.max(3, Number.isFinite(rawCount) ? Math.round(rawCount) : 4));

  if (
    !THREE ||
    !scene ||
    typeof THREE.Group !== 'function' ||
    typeof THREE.Mesh !== 'function' ||
    typeof THREE.RingGeometry !== 'function' ||
    typeof THREE.MeshBasicMaterial !== 'function'
  ) {
    return {
      group: null,
      count: 0,
      setMode(m) { mode = normMode(m); return mode; },
      getMode() { return mode; },
      update() {},
      dispose() { disposed = true; },
    };
  }

  const group = new THREE.Group();
  group.name = 'puddle_ripples_group';
  group.visible = mode === 'flood';

  const geo = new THREE.RingGeometry(0.10, 0.14, 16);
  const mats = [];
  const ripples = [];

  for (let i = 0; i < count; i++) {
    const [x, z] = DEFAULT_SPOTS[i % DEFAULT_SPOTS.length];
    const mat = new THREE.MeshBasicMaterial({
      color: 0xd0e4f0,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `puddle_ripple_${i}`;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.06, z);
    mesh.scale.set(0.35, 0.35, 1);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mats.push(mat);
    ripples.push({ mesh, mat, phase: i * 0.27, speed: 0.65 + (i % 2) * 0.18 });
    group.add(mesh);
  }

  const update = (t = 0) => {
    if (disposed || mode !== 'flood') return;
    const sec = Number.isFinite(Number(t)) ? Number(t) : 0;
    for (let i = 0; i < ripples.length; i++) {
      const r = ripples[i];
      const u = ((sec * r.speed + r.phase) % 1 + 1) % 1;
      const s = 0.35 + u * 1.0;
      r.mesh.scale.set(s, s, 1);
      r.mat.opacity = (1 - u) * 0.34;
    }
  };

  const setMode = (m) => {
    mode = normMode(m);
    group.visible = mode === 'flood';
    return mode;
  };

  const getMode = () => mode;

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    scene.remove?.(group);
    geo.dispose?.();
    for (let i = 0; i < mats.length; i++) mats[i].dispose?.();
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  scene.add?.(group);
  update(0);

  return { group, count, setMode, getMode, update, dispose };
}

export default buildPuddleRipples;
