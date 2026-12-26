// Clear & dusk river-surface sunlight glint speckles module for AI Town
const DEFAULT_SPOTS = [
  [-6.8, -8.9],
  [-4.6, -9.4],
  [-2.9, -8.7],
  [-1.6, -9.5],
  [1.7, -9.1],
  [3.4, -9.6],
  [5.3, -8.9],
  [7.1, -9.3],
  [-5.8, -9.7],
  [6.2, -9.5],
];

function normMode(mode) {
  return mode === 'flood' || mode === 'blackout' ? mode : 'normal';
}

function setMatColor(mat, hex) {
  if (!mat) return;
  if (mat.color && typeof mat.color.setHex === 'function') mat.color.setHex(hex);
  else if (mat.color && typeof mat.color.set === 'function') mat.color.set(hex);
  else mat.color = hex;
}

export function buildWaterGlint(THREE, scene, opts = {}) {
  let mode = normMode(opts?.mode);
  let dusk = Boolean(opts?.dusk);
  let level = Number.isFinite(Number(opts?.level)) ? Number(opts.level) : 0;
  let disposed = false;

  const rawCount = Number(opts?.count);
  const count = Math.min(10, Math.max(6, Number.isFinite(rawCount) ? Math.round(rawCount) : 8));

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
      setLevel(lv) { level = Number.isFinite(Number(lv)) ? Number(lv) : 0; return level; },
      update() {},
      dispose() { disposed = true; },
    };
  }

  const group = new THREE.Group();
  group.name = 'water_glint_group';
  group.visible = mode === 'normal';

  const geo = new THREE.PlaneGeometry(0.14, 0.05);
  const mats = [];
  const glints = [];
  const useInstanced =
    typeof THREE.InstancedMesh === 'function' && typeof THREE.Matrix4 === 'function';

  let im = null;
  let sharedMat = null;
  let useColorAt = false;
  let tmpMat = null;
  let tmpPos = null;
  let tmpQuat = null;
  let tmpEuler = null;
  let tmpScale = null;
  let tmpColor = null;

  const writeMatrix = (i, x, y, z) => {
    if (tmpPos && tmpQuat && tmpEuler && tmpScale && typeof tmpMat.compose === 'function') {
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
    sharedMat = new THREE.MeshBasicMaterial({
      color: dusk ? 0xffe2a8 : 0xffffff,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    mats.push(sharedMat);
    im = new THREE.InstancedMesh(geo, sharedMat, count);
    im.name = 'water_glint_instanced';
    im.castShadow = false;
    im.receiveShadow = false;

    tmpMat = new THREE.Matrix4();
    if (typeof THREE.Euler === 'function') tmpEuler = new THREE.Euler(-Math.PI / 2, 0, 0);
    if (typeof THREE.Vector3 === 'function' && typeof THREE.Quaternion === 'function' && tmpEuler) {
      tmpPos = new THREE.Vector3();
      tmpQuat = new THREE.Quaternion().setFromEuler(tmpEuler);
      tmpScale = new THREE.Vector3(1, 1, 1);
    }
    tmpColor = typeof THREE.Color === 'function' ? new THREE.Color() : null;
    useColorAt = typeof im.setColorAt === 'function' && tmpColor !== null;

    const y = 0.075 + level * 0.48;
    for (let i = 0; i < count; i++) {
      const [x, z] = DEFAULT_SPOTS[i % DEFAULT_SPOTS.length];
      writeMatrix(i, x, y, z);
      if (useColorAt) {
        tmpColor.setRGB?.(0.5, 0.5, 0.5);
        im.setColorAt(i, tmpColor);
      }
      glints.push({ x, z, phase: i * 1.13, speed: 1.45 + (i % 3) * 0.42 });
    }
    if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
    if (useColorAt && im.instanceColor) im.instanceColor.needsUpdate = true;
    group.add(im);
  } else {
    for (let i = 0; i < count; i++) {
      const [x, z] = DEFAULT_SPOTS[i % DEFAULT_SPOTS.length];
      const mat = new THREE.MeshBasicMaterial({
        color: dusk ? 0xffe2a8 : 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = `water_glint_${i}`;
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, 0.075 + level * 0.48, z);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mats.push(mat);
      glints.push({ mesh, mat, phase: i * 1.13, speed: 1.45 + (i % 3) * 0.42 });
      group.add(mesh);
    }
  }

  const applyColor = () => {
    const hex = dusk ? 0xffe2a8 : 0xffffff;
    for (let i = 0; i < mats.length; i++) setMatColor(mats[i], hex);
  };

  const applyLevel = () => {
    const y = 0.075 + level * 0.48;
    if (im) {
      for (let i = 0; i < glints.length; i++) {
        writeMatrix(i, glints[i].x, y, glints[i].z);
      }
      if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
      return;
    }
    for (let i = 0; i < glints.length; i++) glints[i].mesh.position.y = y;
  };

  const update = (t = 0) => {
    if (disposed || mode !== 'normal') return;
    const sec = Number.isFinite(Number(t)) ? Number(t) : 0;
    if (im) {
      let sum = 0;
      for (let i = 0; i < glints.length; i++) {
        const g = glints[i];
        const wave = 0.5 + 0.5 * Math.sin(sec * g.speed + g.phase);
        const op = 0.05 + wave * 0.43;
        if (useColorAt) {
          const b = op / 0.48;
          tmpColor.setRGB?.(b, b, b);
          im.setColorAt(i, tmpColor);
        } else {
          sum += op;
        }
      }
      if (useColorAt) {
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
      } else if (sharedMat && glints.length) {
        sharedMat.opacity = sum / glints.length;
      }
      return;
    }

    for (let i = 0; i < glints.length; i++) {
      const g = glints[i];
      const wave = 0.5 + 0.5 * Math.sin(sec * g.speed + g.phase);
      g.mat.opacity = 0.05 + wave * 0.43;
    }
  };

  const setMode = (m) => {
    mode = normMode(m);
    group.visible = mode === 'normal';
    return mode;
  };

  const getMode = () => mode;

  const setDusk = (flag) => {
    dusk = Boolean(flag);
    applyColor();
    return dusk;
  };

  const isDusk = () => dusk;

  const setLevel = (lv) => {
    level = Number.isFinite(Number(lv)) ? Number(lv) : 0;
    applyLevel();
    return level;
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    scene.remove?.(group);
    im?.dispose?.();
    geo.dispose?.();
    for (let i = 0; i < mats.length; i++) mats[i].dispose?.();
    glints.length = 0;
    mats.length = 0;
    im = null;
    sharedMat = null;
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  scene.add?.(group);
  update(0);

  return { group, count, setMode, getMode, setDusk, isDusk, setLevel, update, dispose };
}

export default buildWaterGlint;
