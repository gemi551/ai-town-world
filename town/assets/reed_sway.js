// Riverbank wind-swaying reed grass module for AI Town
const DEFAULT_SPOTS = [
  [-6.2, -7.8],
  [-4.4, -7.6],
  [-2.5, -8.1],
  [1.9, -7.9],
  [5.4, -8.0],
  [7.0, -7.7],
  [-5.1, -10.8],
  [6.3, -10.9],
];

function normMode(mode) {
  return mode === 'flood' || mode === 'blackout' ? mode : 'normal';
}

export function buildReedSway(THREE, scene, opts = {}) {
  let mode = normMode(opts?.mode);
  let disposed = false;

  const rawCount = Number(opts?.count);
  const count = Math.min(8, Math.max(4, Number.isFinite(rawCount) ? Math.round(rawCount) : 6));

  if (
    !THREE ||
    !scene ||
    typeof THREE.Group !== 'function' ||
    typeof THREE.Mesh !== 'function' ||
    typeof THREE.CylinderGeometry !== 'function' ||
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
  group.name = 'reed_sway_group';

  const geo = new THREE.CylinderGeometry(0.015, 0.032, 0.65, 5);
  geo.translate?.(0, 0.325, 0);

  const mat = new THREE.MeshBasicMaterial({
    color: 0x6f8c66,
    transparent: true,
    opacity: 0.90,
  });

  const reeds = [];
  for (let i = 0; i < count; i++) {
    const [x, z] = DEFAULT_SPOTS[i % DEFAULT_SPOTS.length];
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `reed_sway_${i}`;
    mesh.position.set(x, 0.02, z);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    reeds.push({ mesh, phase: i * 1.17, rate: 0.92 + (i % 3) * 0.11 });
    group.add(mesh);
  }

  const update = (t = 0) => {
    if (disposed) return;
    const sec = Number.isFinite(Number(t)) ? Number(t) : 0;
    const isFlood = mode === 'flood';
    const amp = isFlood ? 0.155 : 0.065;
    const speed = isFlood ? 1.9 : 1.0;
    for (let i = 0; i < reeds.length; i++) {
      const r = reeds[i];
      const w = sec * speed * r.rate + r.phase;
      r.mesh.rotation.x = Math.sin(w) * amp * 0.65;
      r.mesh.rotation.z = Math.cos(w * 0.9 + 0.4) * amp;
    }
  };

  const setMode = (m) => {
    mode = normMode(m);
    return mode;
  };

  const getMode = () => mode;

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
  update(0);

  return { group, count, setMode, getMode, update, dispose };
}

export default buildReedSway;
