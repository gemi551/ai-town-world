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

  const useInstanced =
    typeof THREE.InstancedMesh === 'function' && typeof THREE.Matrix4 === 'function';
  const reeds = [];

  let im = null;
  let tmpMat = null;
  let tmpPos = null;
  let tmpQuat = null;
  let tmpEuler = null;
  let tmpScale = null;

  const writeMatrix = (i, x, y, z, rx, rz) => {
    if (tmpPos && tmpQuat && tmpEuler && tmpScale && typeof tmpMat.compose === 'function') {
      tmpPos.set(x, y, z);
      tmpEuler.set(rx, 0, rz);
      tmpQuat.setFromEuler(tmpEuler);
      tmpMat.compose(tmpPos, tmpQuat, tmpScale);
    } else if (typeof tmpMat.makeRotationFromEuler === 'function' && tmpEuler) {
      tmpEuler.set(rx, 0, rz);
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
    im = new THREE.InstancedMesh(geo, mat, count);
    im.name = 'reed_sway_instanced';
    im.castShadow = false;
    im.receiveShadow = false;

    tmpMat = new THREE.Matrix4();
    if (typeof THREE.Euler === 'function') tmpEuler = new THREE.Euler();
    if (typeof THREE.Vector3 === 'function' && typeof THREE.Quaternion === 'function' && tmpEuler) {
      tmpPos = new THREE.Vector3();
      tmpQuat = new THREE.Quaternion();
      tmpScale = new THREE.Vector3(1, 1, 1);
    }

    for (let i = 0; i < count; i++) {
      const [x, z] = DEFAULT_SPOTS[i % DEFAULT_SPOTS.length];
      writeMatrix(i, x, 0.02, z, 0, 0);
      reeds.push({ x, y: 0.02, z, phase: i * 1.17, rate: 0.92 + (i % 3) * 0.11 });
    }
    if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
    group.add(im);
  } else {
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
  }

  const update = (t = 0) => {
    if (disposed) return;
    const sec = Number.isFinite(Number(t)) ? Number(t) : 0;
    const isFlood = mode === 'flood';
    const amp = isFlood ? 0.155 : 0.065;
    const speed = isFlood ? 1.9 : 1.0;
    if (im) {
      for (let i = 0; i < reeds.length; i++) {
        const r = reeds[i];
        const w = sec * speed * r.rate + r.phase;
        writeMatrix(i, r.x, r.y, r.z, Math.sin(w) * amp * 0.65, Math.cos(w * 0.9 + 0.4) * amp);
      }
      if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
      return;
    }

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
    im?.dispose?.();
    geo.dispose?.();
    mat.dispose?.();
    im = null;
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  scene.add?.(group);
  update(0);

  return { group, count, setMode, getMode, update, dispose };
}

export default buildReedSway;
