// Flood/rain bouncing droplet splashes near bridge ends & stone paths for AI Town
const SPLASH_SPOTS = [
  { x: -1.35, y: 0.08, z: -7.25, dx: -0.14, dz: 0.08, h: 0.24, phase: 0.0, speed: 1.85 },
  { x: 1.15, y: 0.08, z: -7.35, dx: 0.12, dz: 0.1, h: 0.21, phase: 0.28, speed: 2.05 },
  { x: -2.15, y: 0.06, z: -11.35, dx: -0.1, dz: -0.12, h: 0.19, phase: 0.56, speed: 1.95 },
  { x: 1.65, y: 0.06, z: 2.65, dx: 0.11, dz: 0.09, h: 0.22, phase: 0.82, speed: 1.75 },
];

function normMode(mode) {
  return mode === 'flood' || mode === 'blackout' ? mode : 'normal';
}

export function buildRainSplashes(THREE, scene, opts = {}) {
  let mode = normMode(opts?.mode);
  let disposed = false;

  if (
    !THREE ||
    !scene ||
    typeof THREE.Group !== 'function' ||
    typeof THREE.Mesh !== 'function' ||
    typeof THREE.SphereGeometry !== 'function' ||
    typeof THREE.MeshBasicMaterial !== 'function'
  ) {
    return {
      group: null,
      count: 0,
      update() {},
      setMode(m) { mode = normMode(m); return mode; },
      dispose() { disposed = true; },
    };
  }

  const group = new THREE.Group();
  group.name = 'rain_splashes_group';

  const geo = new THREE.SphereGeometry(0.032, 5, 4);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xecf6fc,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  const useInstanced =
    typeof THREE.InstancedMesh === 'function' && typeof THREE.Matrix4 === 'function';
  const splashes = [];
  let im = null;
  let tmpMat = null;

  const writeMatrix = (i, x, y, z) => {
    if (typeof tmpMat.makeTranslation === 'function') {
      tmpMat.makeTranslation(x, y, z);
    } else {
      tmpMat.setPosition?.(x, y, z);
    }
    im.setMatrixAt(i, tmpMat);
  };

  if (useInstanced) {
    im = new THREE.InstancedMesh(geo, mat, SPLASH_SPOTS.length);
    im.name = 'rain_splashes_instanced';
    im.castShadow = false;
    im.receiveShadow = false;
    tmpMat = new THREE.Matrix4();

    for (let i = 0; i < SPLASH_SPOTS.length; i++) {
      const s = SPLASH_SPOTS[i];
      writeMatrix(i, s.x, s.y, s.z);
      splashes.push({ spot: s });
    }
    if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
    group.add(im);
  } else {
    for (let i = 0; i < SPLASH_SPOTS.length; i++) {
      const s = SPLASH_SPOTS[i];
      const m = new THREE.Mesh(geo, mat);
      m.name = `rain_splash_${i}`;
      m.castShadow = false;
      m.receiveShadow = false;
      m.position.set(s.x, s.y, s.z);
      group.add(m);
      splashes.push({ mesh: m, spot: s });
    }
  }

  const applyVis = () => {
    if (disposed) return;
    if (mode === 'flood') {
      mat.opacity = 0.55;
      group.visible = true;
    } else {
      mat.opacity = 0;
      group.visible = false;
    }
  };

  const update = (t = 0) => {
    if (disposed || !group.visible) return;
    const sec = Number.isFinite(Number(t)) ? Number(t) : 0;
    if (im) {
      for (let i = 0; i < splashes.length; i++) {
        const { spot } = splashes[i];
        const u = ((sec * spot.speed + spot.phase) % 1 + 1) % 1;
        const arc = 4 * u * (1 - u);
        writeMatrix(i, spot.x + spot.dx * u, spot.y + arc * spot.h, spot.z + spot.dz * u);
      }
      if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
      return;
    }

    for (let i = 0; i < splashes.length; i++) {
      const { mesh, spot } = splashes[i];
      const u = ((sec * spot.speed + spot.phase) % 1 + 1) % 1;
      const arc = 4 * u * (1 - u);
      mesh.position.set(spot.x + spot.dx * u, spot.y + arc * spot.h, spot.z + spot.dz * u);
    }
  };

  const setMode = (m) => {
    mode = normMode(m);
    applyVis();
    return mode;
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    scene.remove?.(group);
    im?.dispose?.();
    geo.dispose?.();
    mat.dispose?.();
    im = null;
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  scene.add?.(group);
  applyVis();
  update(0);

  return { group, count: splashes.length, update, setMode, dispose };
}

export default buildRainSplashes;
