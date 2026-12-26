import { getRiverCenterZ, getRiverHalfWidth, sampleGroundY } from './anchors.js';

// 10 flat pebbles along riverbank slopes & path edges
// Strictly clear of bridge (x=-2.2), n_ford (x=3.6), n_house_b, and c_chen (11.4, -13.0)
const SPOTS = [
  [-7.2, 1.0, 1.05, 0.42, 0.85, 0.3],
  [-5.8, 1.25, 0.9, 0.38, 0.78, 1.2],
  [-4.4, 1.15, 1.12, 0.4, 0.92, 2.1],
  [-0.5, 1.18, 0.88, 0.36, 0.82, 0.8],
  [0.9, 1.32, 1.0, 0.42, 0.88, 1.9],
  [6.1, 1.15, 1.08, 0.4, 0.9, 2.7],
  [7.6, 1.28, 0.92, 0.36, 0.8, 3.5],
  [-6.3, -1.22, 0.96, 0.38, 0.84, 4.1],
  [-3.9, -1.35, 1.04, 0.4, 0.86, 5.0],
  [1.4, -1.28, 0.9, 0.36, 0.78, 5.8],
];

const MODE_HEX = { normal: 0x9c958b, flood: 0x676b6e, blackout: 0x454b54 };
const normMode = (m) => (m === 'flood' || m === 'blackout' ? m : 'normal');

function setMatColor(mat, hex) {
  if (mat.color?.setHex) mat.color.setHex(hex);
  else if (mat.color?.set) mat.color.set(hex);
  else mat.color = hex;
}

export function buildPathPebbles(THREE, scene) {
  const group = new THREE.Group();
  group.name = 'path_pebbles';

  const geo = new THREE.DodecahedronGeometry(0.08, 0);
  const mat = typeof THREE.MeshStandardMaterial === 'function'
    ? new THREE.MeshStandardMaterial({ color: MODE_HEX.normal, roughness: 0.9, metalness: 0.0 })
    : new THREE.MeshBasicMaterial({ color: MODE_HEX.normal });

  let mode = 'normal';
  let disposed = false;
  let im = null;

  const useInstanced =
    typeof THREE.InstancedMesh === 'function' && typeof THREE.Matrix4 === 'function';

  if (useInstanced) {
    im = new THREE.InstancedMesh(geo, mat, SPOTS.length);
    im.name = 'path_pebbles_instanced';
    im.castShadow = false;
    im.receiveShadow = false;

    const tmpMat = new THREE.Matrix4();
    const canCompose =
      typeof tmpMat.compose === 'function' &&
      typeof THREE.Vector3 === 'function' &&
      typeof THREE.Quaternion === 'function' &&
      typeof THREE.Euler === 'function';
    const tmpPos = canCompose ? new THREE.Vector3() : null;
    const tmpQuat = canCompose ? new THREE.Quaternion() : null;
    const tmpEuler = typeof THREE.Euler === 'function' ? new THREE.Euler() : null;
    const tmpScale = canCompose ? new THREE.Vector3() : null;

    for (let i = 0; i < SPOTS.length; i++) {
      const [x, bankSign, sx, sy, sz, rotY] = SPOTS[i];
      const z = getRiverCenterZ(x) + bankSign * (getRiverHalfWidth(x) + 0.55);
      const y = sampleGroundY(x, z) + 0.015;
      if (canCompose) {
        tmpPos.set(x, y, z);
        tmpEuler.set(0, rotY, 0);
        tmpQuat.setFromEuler(tmpEuler);
        tmpScale.set(sx, sy, sz);
        tmpMat.compose(tmpPos, tmpQuat, tmpScale);
      } else if (typeof tmpMat.makeRotationFromEuler === 'function' && tmpEuler) {
        tmpEuler.set(0, rotY, 0);
        tmpMat.makeRotationFromEuler(tmpEuler);
        if (typeof THREE.Vector3 === 'function') tmpMat.scale?.(new THREE.Vector3(sx, sy, sz));
        tmpMat.setPosition?.(x, y, z);
      } else if (typeof tmpMat.makeTranslation === 'function') {
        tmpMat.makeTranslation(x, y, z);
      } else {
        tmpMat.setPosition?.(x, y, z);
      }
      im.setMatrixAt(i, tmpMat);
    }
    if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
    group.add(im);
  } else {
    for (let i = 0; i < SPOTS.length; i++) {
      const [x, bankSign, sx, sy, sz, rotY] = SPOTS[i];
      const z = getRiverCenterZ(x) + bankSign * (getRiverHalfWidth(x) + 0.55);
      const y = sampleGroundY(x, z) + 0.015;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.scale?.set?.(sx, sy, sz);
      mesh.rotation.y = rotY;
      mesh.position.set(x, y, z);
      group.add(mesh);
    }
  }

  if (scene?.add) scene.add(group);

  function setMode(next) {
    if (disposed) return;
    mode = normMode(next);
    setMatColor(mat, MODE_HEX[mode]);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (group.parent?.remove) group.parent.remove(group);
    else if (scene?.remove) scene.remove(group);
    im?.dispose?.();
    geo.dispose?.();
    mat.dispose?.();
    im = null;
  }

  group.dispose = dispose;
  group.userData = group.userData || {};
  group.userData.dispose = dispose;
  return { group, count: SPOTS.length, setMode, dispose };
}

export default buildPathPebbles;
