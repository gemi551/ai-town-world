// Roadside & meadow wildflower wind-sway module for AI Town
const FLOWER_SPOTS = [
  [-5.8, 3.6],
  [-4.2, 4.9],
  [-2.8, 5.4],
  [2.7, 5.1],
  [4.8, 4.2],
  [6.1, 2.9],
  [-6.9, -2.4],
  [7.2, -3.1],
];

const MODE_CFG = {
  normal: { amp: 0.06, speed: 1.0 },
  blackout: { amp: 0.03, speed: 1.0 },
  flood: { amp: 0.16, speed: 1.9 },
};

function normMode(mode) {
  return mode === 'flood' || mode === 'blackout' ? mode : 'normal';
}

export function buildFlowerSway(THREE, scene) {
  let mode = 'normal';
  let disposed = false;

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
      update() {},
      setMode(m) { mode = normMode(m); return mode; },
      dispose() { disposed = true; },
    };
  }

  const group = new THREE.Group();
  group.name = 'flower_sway_group';

  const stemGeo = new THREE.CylinderGeometry(0.012, 0.02, 0.28, 5);
  stemGeo.translate?.(0, 0.14, 0);

  const headGeo = typeof THREE.DodecahedronGeometry === 'function'
    ? new THREE.DodecahedronGeometry(0.055, 0)
    : new THREE.CylinderGeometry(0.055, 0.03, 0.06, 6);
  headGeo.translate?.(0, 0.29, 0);

  const stemMat = new THREE.MeshBasicMaterial({ color: 0x5d8252 });
  const petalMat = new THREE.MeshBasicMaterial({ color: 0xf4d37e });

  const useInstanced =
    typeof THREE.InstancedMesh === 'function' && typeof THREE.Matrix4 === 'function';
  const count = FLOWER_SPOTS.length;
  const tufts = [];

  let stemIM = null;
  let headIM = null;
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
    stemIM.setMatrixAt(i, tmpMat);
    headIM.setMatrixAt(i, tmpMat);
  };

  if (useInstanced) {
    stemIM = new THREE.InstancedMesh(stemGeo, stemMat, count);
    stemIM.name = 'flower_sway_stems';
    stemIM.castShadow = false;
    stemIM.receiveShadow = false;

    headIM = new THREE.InstancedMesh(headGeo, petalMat, count);
    headIM.name = 'flower_sway_heads';
    headIM.castShadow = false;
    headIM.receiveShadow = false;

    tmpMat = new THREE.Matrix4();
    if (typeof THREE.Euler === 'function') tmpEuler = new THREE.Euler();
    if (typeof THREE.Vector3 === 'function' && typeof THREE.Quaternion === 'function' && tmpEuler) {
      tmpPos = new THREE.Vector3();
      tmpQuat = new THREE.Quaternion();
      tmpScale = new THREE.Vector3(1, 1, 1);
    }

    for (let i = 0; i < count; i++) {
      const [x, z] = FLOWER_SPOTS[i];
      writeMatrix(i, x, 0.02, z, 0, 0);
      tufts.push({ x, y: 0.02, z, phase: i * 0.94, rate: 0.9 + (i % 3) * 0.12 });
    }
    if (stemIM.instanceMatrix) stemIM.instanceMatrix.needsUpdate = true;
    if (headIM.instanceMatrix) headIM.instanceMatrix.needsUpdate = true;
    group.add(stemIM);
    group.add(headIM);
  } else {
    for (let i = 0; i < count; i++) {
      const [x, z] = FLOWER_SPOTS[i];
      const tuft = new THREE.Group();
      tuft.name = `flower_tuft_${i}`;
      tuft.position.set(x, 0.02, z);

      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.castShadow = false;
      stem.receiveShadow = false;
      const head = new THREE.Mesh(headGeo, petalMat);
      head.castShadow = false;
      head.receiveShadow = false;
      tuft.add(stem);
      tuft.add(head);

      tufts.push({ tuft, phase: i * 0.94, rate: 0.9 + (i % 3) * 0.12 });
      group.add(tuft);
    }
  }

  const update = (t = 0) => {
    if (disposed) return;
    const sec = Number.isFinite(Number(t)) ? Number(t) : 0;
    const { amp, speed } = MODE_CFG[mode];
    if (stemIM && headIM) {
      for (let i = 0; i < tufts.length; i++) {
        const f = tufts[i];
        const w = sec * speed * f.rate + f.phase;
        writeMatrix(i, f.x, f.y, f.z, Math.sin(w * 0.85) * amp * 0.65, Math.cos(w) * amp);
      }
      if (stemIM.instanceMatrix) stemIM.instanceMatrix.needsUpdate = true;
      if (headIM.instanceMatrix) headIM.instanceMatrix.needsUpdate = true;
      return;
    }

    for (let i = 0; i < tufts.length; i++) {
      const f = tufts[i];
      const w = sec * speed * f.rate + f.phase;
      f.tuft.rotation.x = Math.sin(w * 0.85) * amp * 0.65;
      f.tuft.rotation.z = Math.cos(w) * amp;
    }
  };

  const setMode = (m) => {
    mode = normMode(m);
    return mode;
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    scene.remove?.(group);
    stemIM?.dispose?.();
    headIM?.dispose?.();
    stemGeo.dispose?.();
    headGeo.dispose?.();
    stemMat.dispose?.();
    petalMat.dispose?.();
    stemIM = null;
    headIM = null;
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  scene.add?.(group);
  update(0);

  return { group, count: tufts.length, update, setMode, dispose };
}

export default buildFlowerSway;
