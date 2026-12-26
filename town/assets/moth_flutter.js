// Lantern-orbiting pale-yellow fluttering moths module for AI Town
const DEFAULT_ANCHORS = [
  { x: -1.8, y: 2.18, z: 1.6 },
  { x: 2.1, y: 2.14, z: -6.8 },
];

const COUNT = 4;

function normMode(mode) {
  return mode === 'flood' || mode === 'blackout' ? mode : 'normal';
}

export function buildMothFlutter(THREE, scene, opts = {}) {
  let mode = normMode(opts?.mode);
  let dusk = Boolean(opts?.dusk);
  let disposed = false;

  if (
    !THREE ||
    !scene ||
    typeof THREE.Group !== 'function' ||
    typeof THREE.Mesh !== 'function' ||
    typeof THREE.MeshBasicMaterial !== 'function' ||
    (typeof THREE.PlaneGeometry !== 'function' && typeof THREE.SphereGeometry !== 'function')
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

  const rawAnchors = Array.isArray(opts?.anchors)
    ? opts.anchors.filter((a) => a && Number.isFinite(a.x) && Number.isFinite(a.y) && Number.isFinite(a.z))
    : [];
  const anchors = rawAnchors.length ? rawAnchors : DEFAULT_ANCHORS;

  const group = new THREE.Group();
  group.name = 'moth_flutter_group';

  const geo = typeof THREE.PlaneGeometry === 'function'
    ? new THREE.PlaneGeometry(0.07, 0.04)
    : new THREE.SphereGeometry(0.028, 5, 4);

  const matOpts = {
    color: 0xfbf2c9,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  };
  if (THREE.DoubleSide !== undefined) matOpts.side = THREE.DoubleSide;
  const mat = new THREE.MeshBasicMaterial(matOpts);

  const useInstanced =
    typeof THREE.InstancedMesh === 'function' && typeof THREE.Matrix4 === 'function';
  let im = null;
  let tmpMat = null;
  let tmpPos = null;
  let tmpQuat = null;
  let tmpEuler = null;
  let tmpScale = null;
  const moths = [];

  const setInstanceTransform = (i, x, y, z, ry = 0, rz = 0) => {
    if (tmpPos && tmpQuat && tmpEuler && tmpScale && typeof tmpMat.compose === 'function') {
      tmpPos.set(x, y, z);
      tmpEuler.set(0, ry, rz);
      tmpQuat.setFromEuler(tmpEuler);
      tmpMat.compose(tmpPos, tmpQuat, tmpScale);
    } else if (typeof tmpMat.makeRotationFromEuler === 'function' && typeof THREE.Euler === 'function') {
      tmpMat.makeRotationFromEuler(new THREE.Euler(0, ry, rz));
      tmpMat.setPosition?.(x, y, z);
    } else if (typeof tmpMat.makeTranslation === 'function') {
      tmpMat.makeTranslation(x, y, z);
    } else {
      tmpMat.setPosition?.(x, y, z);
    }
    im.setMatrixAt(i, tmpMat);
  };

  if (useInstanced) {
    im = new THREE.InstancedMesh(geo, mat, COUNT);
    im.name = 'moth_flutter_instanced';
    im.castShadow = false;
    im.receiveShadow = false;
    tmpMat = new THREE.Matrix4();
    if (
      typeof THREE.Vector3 === 'function' &&
      typeof THREE.Quaternion === 'function' &&
      typeof THREE.Euler === 'function'
    ) {
      tmpPos = new THREE.Vector3();
      tmpQuat = new THREE.Quaternion();
      tmpEuler = new THREE.Euler();
      tmpScale = new THREE.Vector3(1, 1, 1);
    }
    for (let i = 0; i < COUNT; i++) {
      const a = anchors[i % anchors.length];
      setInstanceTransform(i, a.x, a.y, a.z, 0, 0);
      moths.push({
        anchor: a,
        radius: 0.24 + (i % 2) * 0.09,
        speed: 2.1 + (i % 3) * 0.45,
        phase: (i / COUNT) * Math.PI * 2,
        bobFreq: 3.1 + (i % 2) * 0.7,
      });
    }
    if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
    group.add(im);
  } else {
    for (let i = 0; i < COUNT; i++) {
      const a = anchors[i % anchors.length];
      const m = new THREE.Mesh(geo, mat);
      m.name = `moth_${i}`;
      m.castShadow = false;
      m.receiveShadow = false;
      m.position.set(a.x, a.y, a.z);
      group.add(m);
      moths.push({
        mesh: m,
        anchor: a,
        radius: 0.24 + (i % 2) * 0.09,
        speed: 2.1 + (i % 3) * 0.45,
        phase: (i / COUNT) * Math.PI * 2,
        bobFreq: 3.1 + (i % 2) * 0.7,
      });
    }
  }

  const applyVis = () => {
    if (disposed) return;
    if (mode === 'blackout') {
      mat.opacity = 0.55;
      group.visible = true;
    } else if (mode === 'normal' && dusk) {
      mat.opacity = 0.72;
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
      for (let i = 0; i < moths.length; i++) {
        const m = moths[i];
        const ang = sec * m.speed + m.phase;
        const r = m.radius + Math.sin(sec * 1.9 + m.phase) * 0.05;
        const x = m.anchor.x + Math.cos(ang) * r;
        const z = m.anchor.z + Math.sin(ang) * r;
        const y = m.anchor.y + Math.sin(sec * m.bobFreq + m.phase) * 0.12;
        setInstanceTransform(i, x, y, z, -ang, Math.sin(sec * 18 + m.phase) * 0.45);
      }
      if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
      return;
    }

    for (let i = 0; i < moths.length; i++) {
      const m = moths[i];
      const ang = sec * m.speed + m.phase;
      const r = m.radius + Math.sin(sec * 1.9 + m.phase) * 0.05;
      const x = m.anchor.x + Math.cos(ang) * r;
      const z = m.anchor.z + Math.sin(ang) * r;
      const y = m.anchor.y + Math.sin(sec * m.bobFreq + m.phase) * 0.12;
      m.mesh.position.set(x, y, z);
      m.mesh.rotation.y = -ang;
      m.mesh.rotation.z = Math.sin(sec * 18 + m.phase) * 0.45;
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

  return { group, count: moths.length, update, setMode, setDusk, dispose };
}

export default buildMothFlutter;
