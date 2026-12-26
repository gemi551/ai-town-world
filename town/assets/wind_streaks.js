// Flood/storm translucent horizontal wind streaks module for AI Town
const STREAK_LANES = [
  { y: 3.45, z: -5.2, speed: 6.2, phase: 0.05 },
  { y: 4.35, z: -1.8, speed: 7.4, phase: 0.34 },
  { y: 5.15, z: 2.1, speed: 6.8, phase: 0.62 },
  { y: 5.95, z: -7.4, speed: 8.1, phase: 0.85 },
];

const SPAN = 28;

function normMode(mode) {
  return mode === 'flood' || mode === 'blackout' ? mode : 'normal';
}

export function buildWindStreaks(THREE, scene, opts = {}) {
  let mode = normMode(opts?.mode);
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
      update() {},
      setMode(m) { mode = normMode(m); return mode; },
      dispose() { disposed = true; },
    };
  }

  const group = new THREE.Group();
  group.name = 'wind_streaks_group';

  const geo = new THREE.PlaneGeometry(2.6, 0.06);
  const matOpts = {
    color: 0xeaf4fa,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  };
  if (THREE.DoubleSide !== undefined) matOpts.side = THREE.DoubleSide;
  const mat = new THREE.MeshBasicMaterial(matOpts);

  const useInstanced =
    typeof THREE.InstancedMesh === 'function' && typeof THREE.Matrix4 === 'function';
  const streaks = [];

  let im = null;
  let tmpMat = null;
  let tmpPos = null;
  let tmpQuat = null;
  let tmpEuler = null;
  let tmpScale = null;

  const writeMatrix = (i, x, y, z) => {
    if (tmpPos && tmpQuat && tmpScale && typeof tmpMat.compose === 'function') {
      tmpPos.set(x, y, z);
      tmpMat.compose(tmpPos, tmpQuat, tmpScale);
    } else if (typeof tmpMat.makeRotationFromEuler === 'function' && tmpEuler) {
      tmpMat.makeRotationFromEuler(tmpEuler);
      tmpMat.setPosition?.(x, y, z);
    } else if (typeof tmpMat.makeTranslation === 'function') {
      tmpMat.makeTranslation(x, y, z);
    } else {
      tmpMat.setPosition?.(x, y, z);
    }
    im.setMatrixAt(i, tmpMat);
  };

  if (useInstanced) {
    im = new THREE.InstancedMesh(geo, mat, STREAK_LANES.length);
    im.name = 'wind_streaks_instanced';
    im.castShadow = false;
    im.receiveShadow = false;

    tmpMat = new THREE.Matrix4();
    if (typeof THREE.Euler === 'function') tmpEuler = new THREE.Euler(0, 0, -0.14);
    if (typeof THREE.Vector3 === 'function' && typeof THREE.Quaternion === 'function' && tmpEuler) {
      tmpPos = new THREE.Vector3();
      tmpQuat = new THREE.Quaternion().setFromEuler(tmpEuler);
      tmpScale = new THREE.Vector3(1, 1, 1);
    }

    for (let i = 0; i < STREAK_LANES.length; i++) {
      const lane = STREAK_LANES[i];
      writeMatrix(i, 0, lane.y, lane.z);
      streaks.push({ lane });
    }
    if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
    group.add(im);
  } else {
    for (let i = 0; i < STREAK_LANES.length; i++) {
      const lane = STREAK_LANES[i];
      const m = new THREE.Mesh(geo, mat);
      m.name = `wind_streak_${i}`;
      m.rotation.z = -0.14;
      m.castShadow = false;
      m.receiveShadow = false;
      m.position.set(0, lane.y, lane.z);
      group.add(m);
      streaks.push({ mesh: m, lane });
    }
  }

  const applyVis = () => {
    if (disposed) return;
    if (mode === 'flood') {
      mat.opacity = 0.22;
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
      for (let i = 0; i < streaks.length; i++) {
        const { lane } = streaks[i];
        const u = ((sec * (lane.speed / SPAN) + lane.phase) % 1 + 1) % 1;
        const x = -SPAN * 0.5 + u * SPAN;
        const y = lane.y + (0.5 - u) * 0.55;
        writeMatrix(i, x, y, lane.z);
      }
      if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
      return;
    }

    for (let i = 0; i < streaks.length; i++) {
      const { mesh, lane } = streaks[i];
      const u = ((sec * (lane.speed / SPAN) + lane.phase) % 1 + 1) % 1;
      const x = -SPAN * 0.5 + u * SPAN;
      const y = lane.y + (0.5 - u) * 0.55;
      mesh.position.set(x, y, lane.z);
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

  return { group, count: streaks.length, update, setMode, dispose };
}

export default buildWindStreaks;
