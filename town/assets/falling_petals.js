// 6 tiny pale-pink falling petals in open village airspace (y in [0.8, 4.2])
const PETALS = [
  [-6.8, 3.9, -4.6, 0.34, 0.0],
  [-4.5, 2.7, -7.2, 0.29, 1.1],
  [-1.6, 3.4, -3.5, 0.32, 2.2],
  [5.8, 4.1, -6.4, 0.27, 3.3],
  [7.4, 2.3, -4.8, 0.35, 4.4],
  [-3.2, 1.8, -13.6, 0.30, 5.5],
];

const Y_MIN = 0.8, Y_MAX = 4.2, Y_SPAN = Y_MAX - Y_MIN;
const normMode = (m) => (m === 'flood' || m === 'blackout' ? m : 'normal');

export function buildFallingPetals(THREE, scene) {
  const group = new THREE.Group();
  group.name = 'falling_petals';
  const side = THREE.DoubleSide !== undefined ? THREE.DoubleSide : 2;

  const geo = new THREE.PlaneGeometry(0.08, 0.055);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xf8c8d4,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    side,
  });

  const useInstanced =
    typeof THREE.InstancedMesh === 'function' && typeof THREE.Matrix4 === 'function';
  const items = [];

  let im = null;
  let tmpMat = null;
  let tmpPos = null;
  let tmpQuat = null;
  let tmpEuler = null;
  let tmpScale = null;

  const writeMatrix = (i, x, y, z, rx, ry, rz) => {
    if (tmpPos && tmpQuat && tmpEuler && tmpScale && typeof tmpMat.compose === 'function') {
      tmpPos.set(x, y, z);
      tmpEuler.set(rx, ry, rz);
      tmpQuat.setFromEuler(tmpEuler);
      tmpMat.compose(tmpPos, tmpQuat, tmpScale);
    } else if (typeof tmpMat.makeRotationFromEuler === 'function' && tmpEuler) {
      tmpEuler.set(rx, ry, rz);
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
    im = new THREE.InstancedMesh(geo, mat, PETALS.length);
    im.name = 'falling_petals_instanced';
    im.castShadow = im.receiveShadow = false;

    tmpMat = new THREE.Matrix4();
    if (typeof THREE.Euler === 'function') tmpEuler = new THREE.Euler();
    if (typeof THREE.Vector3 === 'function' && typeof THREE.Quaternion === 'function' && tmpEuler) {
      tmpPos = new THREE.Vector3();
      tmpQuat = new THREE.Quaternion();
      tmpScale = new THREE.Vector3(1, 1, 1);
    }

    for (let i = 0; i < PETALS.length; i++) {
      const [x0, y0, z0, speed, phase] = PETALS[i];
      writeMatrix(i, x0, y0, z0, 0, 0, 0);
      items.push({ x0, y0, z0, speed, phase });
    }
    if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
    group.add(im);
  } else {
    for (let i = 0; i < PETALS.length; i++) {
      const [x0, y0, z0, speed, phase] = PETALS[i];
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = mesh.receiveShadow = false;
      mesh.position.set(x0, y0, z0);
      group.add(mesh);
      items.push({ mesh, x0, y0, z0, speed, phase });
    }
  }

  let mode = 'normal';
  let dusk = false;
  let disposed = false;

  function syncState() {
    if (disposed || mode === 'flood' || mode === 'blackout') {
      group.visible = false;
      return;
    }
    group.visible = true;
    mat.opacity = dusk ? 0.62 : 0.78;
  }

  syncState();
  if (scene?.add) scene.add(group);

  function setMode(next) { mode = normMode(next); syncState(); }
  function setDusk(flag) { dusk = Boolean(flag); syncState(); }

  function update(t = 0) {
    if (disposed || !group.visible) return;
    const time = Number.isFinite(t) ? t : 0;
    if (im) {
      for (let i = 0; i < items.length; i++) {
        const p = items[i];
        let u = (p.y0 - Y_MIN - time * p.speed) % Y_SPAN;
        if (u < 0) u += Y_SPAN;
        writeMatrix(
          i,
          p.x0 + Math.sin(time * 0.9 + p.phase) * 0.45,
          Y_MIN + u,
          p.z0 + Math.cos(time * 0.65 + p.phase * 1.2) * 0.32,
          time * 1.6 + p.phase,
          time * 1.1 + p.phase * 0.7,
          Math.sin(time * 1.3 + p.phase) * 0.65
        );
      }
      if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
      return;
    }

    for (let i = 0; i < items.length; i++) {
      const p = items[i];
      let u = (p.y0 - Y_MIN - time * p.speed) % Y_SPAN;
      if (u < 0) u += Y_SPAN;
      p.mesh.position.x = p.x0 + Math.sin(time * 0.9 + p.phase) * 0.45;
      p.mesh.position.y = Y_MIN + u;
      p.mesh.position.z = p.z0 + Math.cos(time * 0.65 + p.phase * 1.2) * 0.32;
      p.mesh.rotation.x = time * 1.6 + p.phase;
      p.mesh.rotation.y = time * 1.1 + p.phase * 0.7;
      p.mesh.rotation.z = Math.sin(time * 1.3 + p.phase) * 0.65;
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    group.visible = false;
    if (group.parent?.remove) group.parent.remove(group);
    else if (scene?.remove) scene.remove(group);
    im?.dispose?.();
    geo.dispose?.();
    mat.dispose?.();
    items.length = 0;
    im = null;
  }

  group.dispose = dispose;
  group.userData = group.userData || {};
  group.userData.dispose = dispose;
  return { group, count: PETALS.length, update, setMode, setDusk, dispose };
}

export default buildFallingPetals;
