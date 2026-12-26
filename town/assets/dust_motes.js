// Plaza sunlit warm-gold drifting dust motes module for AI Town
const MOTE_SEEDS = [
  { x: -1.8, y: 1.35, z: 1.4, phase: 0.0, speed: 0.52 },
  { x: 1.2, y: 1.75, z: 2.3, phase: 1.1, speed: 0.44 },
  { x: -0.6, y: 2.15, z: 0.8, phase: 2.2, speed: 0.49 },
  { x: 2.1, y: 2.55, z: 1.7, phase: 3.3, speed: 0.41 },
  { x: -2.4, y: 2.85, z: 2.5, phase: 4.4, speed: 0.47 },
  { x: 0.4, y: 3.05, z: 3.1, phase: 5.5, speed: 0.39 },
];

function normMode(mode) {
  return mode === 'flood' || mode === 'blackout' ? mode : 'normal';
}

export function buildDustMotes(THREE, scene, opts = {}) {
  let mode = normMode(opts?.mode);
  let dusk = Boolean(opts?.dusk);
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
      setDusk(flag) { dusk = Boolean(flag); return dusk; },
      dispose() { disposed = true; },
    };
  }

  const group = new THREE.Group();
  group.name = 'dust_motes_group';

  const geo = new THREE.SphereGeometry(0.03, 5, 4);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffe49e,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  const useInstanced =
    typeof THREE.InstancedMesh === 'function' && typeof THREE.Matrix4 === 'function';
  const motes = [];

  let im = null;
  let tmpMat = null;
  let tmpPos = null;
  let tmpQuat = null;
  let tmpScale = null;

  const writeMatrix = (i, x, y, z, s) => {
    if (tmpPos && tmpQuat && tmpScale && typeof tmpMat.compose === 'function') {
      tmpPos.set(x, y, z);
      tmpScale.set(s, s, s);
      tmpMat.compose(tmpPos, tmpQuat, tmpScale);
    } else if (typeof tmpMat.makeTranslation === 'function') {
      tmpMat.makeTranslation(x, y, z);
    } else {
      tmpMat.setPosition?.(x, y, z);
    }
    im.setMatrixAt(i, tmpMat);
  };

  if (useInstanced) {
    im = new THREE.InstancedMesh(geo, mat, MOTE_SEEDS.length);
    im.name = 'dust_motes_instanced';
    im.castShadow = false;
    im.receiveShadow = false;

    tmpMat = new THREE.Matrix4();
    if (typeof THREE.Vector3 === 'function' && typeof THREE.Quaternion === 'function') {
      tmpPos = new THREE.Vector3();
      tmpQuat = new THREE.Quaternion();
      tmpScale = new THREE.Vector3(1, 1, 1);
    }

    for (let i = 0; i < MOTE_SEEDS.length; i++) {
      const s = MOTE_SEEDS[i];
      writeMatrix(i, s.x, s.y, s.z, 1);
      motes.push({ seed: s });
    }
    if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
    group.add(im);
  } else {
    for (let i = 0; i < MOTE_SEEDS.length; i++) {
      const s = MOTE_SEEDS[i];
      const m = new THREE.Mesh(geo, mat);
      m.name = `dust_mote_${i}`;
      m.castShadow = false;
      m.receiveShadow = false;
      m.position.set(s.x, s.y, s.z);
      group.add(m);
      motes.push({ mesh: m, seed: s });
    }
  }

  const applyVis = () => {
    if (disposed) return;
    if (mode === 'normal') {
      mat.opacity = dusk ? 0.52 : 0.36;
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
      for (let i = 0; i < motes.length; i++) {
        const { seed } = motes[i];
        const w = sec * seed.speed + seed.phase;
        const x = seed.x + Math.sin(w * 0.9) * 0.28;
        const y = Math.min(3.2, Math.max(1.1, seed.y + Math.sin(w * 0.7 + 0.6) * 0.14));
        const z = seed.z + Math.cos(w * 0.8) * 0.22;
        const sc = 0.8 + 0.35 * (0.5 + 0.5 * Math.sin(sec * 1.4 + seed.phase));
        writeMatrix(i, x, y, z, sc);
      }
      if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
      return;
    }

    for (let i = 0; i < motes.length; i++) {
      const { mesh, seed } = motes[i];
      const w = sec * seed.speed + seed.phase;
      const x = seed.x + Math.sin(w * 0.9) * 0.28;
      const y = Math.min(3.2, Math.max(1.1, seed.y + Math.sin(w * 0.7 + 0.6) * 0.14));
      const z = seed.z + Math.cos(w * 0.8) * 0.22;
      mesh.position.set(x, y, z);
      const sc = 0.8 + 0.35 * (0.5 + 0.5 * Math.sin(sec * 1.4 + seed.phase));
      mesh.scale?.set?.(sc, sc, sc);
    }
  };

  const setMode = (m) => {
    mode = normMode(m);
    applyVis();
    return mode;
  };

  const setDusk = (flag) => {
    dusk = Boolean(flag);
    applyVis();
    return dusk;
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

  return { group, count: motes.length, update, setMode, setDusk, dispose };
}

export default buildDustMotes;
