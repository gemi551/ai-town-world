// AI Town — Lightweight bridge pier & ford water ripples driven by cumulative time t
const RINGS_PER_SPOT = 2;
const MODES = {
  normal: { peak: 0.26, color: 0xf0f7ff, speed: 0.32, expand: 1.45, level: 0 },
  blackout: { peak: 0.11, color: 0xb8c4d0, speed: 0.24, expand: 1.3, level: 0 },
  flood: { peak: 0.18, color: 0xbfd0d6, speed: 0.62, expand: 1.75, level: 1 },
};

const clamp01 = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
};

export function buildRiverRipples(THREE, scene, spots = [], opts = {}) {
  const waterY = Number.isFinite(opts.waterY) ? opts.waterY : -0.18;
  const floodRise = Number.isFinite(opts.floodRise) ? opts.floodRise : 0.42;
  const lift = Number.isFinite(opts.lift) ? opts.lift : 0.025;

  const group = new THREE.Group();
  group.name = 'river_ripples';

  const list = Array.isArray(spots)
    ? spots.filter((s) => s && Number.isFinite(s.x) && Number.isFinite(s.z))
    : [];

  let mode = MODES[opts.mode] ? opts.mode : 'normal';
  let lastT = 0;
  let disposed = false;

  const geo = new THREE.RingGeometry(0.76, 1.0, 20);
  const mats = [];
  const rings = [];
  const totalRings = list.length * RINGS_PER_SPOT;
  const useInstanced =
    totalRings > 0 &&
    typeof THREE.InstancedMesh === 'function' &&
    typeof THREE.Matrix4 === 'function';

  let im = null;
  let sharedMat = null;
  let useColorAt = false;
  let tmpMat = null;
  let tmpPos = null;
  let tmpQuat = null;
  let tmpEuler = null;
  let tmpScale = null;
  let tmpColor = null;

  const writeMatrix = (k, x, z, s) => {
    if (tmpPos && tmpQuat && tmpScale && typeof tmpMat.compose === 'function') {
      tmpPos.set(x, 0, z);
      tmpScale.set(s, s, 1);
      tmpMat.compose(tmpPos, tmpQuat, tmpScale);
    } else if (typeof tmpMat.makeRotationFromEuler === 'function' && tmpEuler) {
      tmpMat.makeRotationFromEuler(tmpEuler);
      tmpMat.setPosition?.(x, 0, z);
    } else if (typeof tmpMat.makeTranslation === 'function') {
      tmpMat.makeTranslation(x, 0, z);
    } else {
      tmpMat.setPosition?.(x, 0, z);
    }
    im.setMatrixAt(k, tmpMat);
  };

  if (useInstanced) {
    sharedMat = new THREE.MeshBasicMaterial({
      color: MODES[mode].color,
      transparent: true,
      opacity: MODES[mode].peak,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    mats.push(sharedMat);
    im = new THREE.InstancedMesh(geo, sharedMat, totalRings);
    im.name = 'river_ripples_instanced';
    im.castShadow = false;
    im.receiveShadow = false;

    tmpMat = new THREE.Matrix4();
    if (typeof THREE.Euler === 'function') tmpEuler = new THREE.Euler(-Math.PI * 0.5, 0, 0);
    if (typeof THREE.Vector3 === 'function' && typeof THREE.Quaternion === 'function' && tmpEuler) {
      tmpPos = new THREE.Vector3();
      tmpQuat = new THREE.Quaternion().setFromEuler(tmpEuler);
      tmpScale = new THREE.Vector3(1, 1, 1);
    }
    tmpColor = typeof THREE.Color === 'function' ? new THREE.Color() : null;
    useColorAt = typeof im.setColorAt === 'function' && tmpColor !== null;

    let idx = 0;
    for (let si = 0; si < list.length; si++) {
      const sp = list[si];
      const baseR = Number.isFinite(sp.r) && sp.r > 0 ? sp.r : 0.85;
      for (let i = 0; i < RINGS_PER_SPOT; i++) {
        writeMatrix(idx, sp.x, sp.z, baseR);
        if (useColorAt) {
          tmpColor.setRGB?.(1, 1, 1);
          im.setColorAt(idx, tmpColor);
        }
        rings.push({ x: sp.x, z: sp.z, baseR, i });
        idx++;
      }
    }
    if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
    if (useColorAt && im.instanceColor) im.instanceColor.needsUpdate = true;
    group.add(im);
  } else {
    for (let si = 0; si < list.length; si++) {
      const sp = list[si];
      const baseR = Number.isFinite(sp.r) && sp.r > 0 ? sp.r : 0.85;
      for (let i = 0; i < RINGS_PER_SPOT; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: MODES[mode].color,
          transparent: true,
          opacity: MODES[mode].peak,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        mats.push(mat);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.x = -Math.PI * 0.5;
        mesh.position.set(sp.x, 0, sp.z);
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        group.add(mesh);
        rings.push({ mesh, mat, baseR, i });
      }
    }
  }

  scene?.add?.(group);

  const setLevel = (level = 0) => {
    group.position.y = waterY + clamp01(level) * floodRise + lift;
    return group.position.y;
  };

  const applyTime = (t = 0) => {
    const time = Number.isFinite(t) ? t : 0;
    lastT = time;
    const cfg = MODES[mode];
    if (im) {
      let sum = 0;
      for (let k = 0; k < rings.length; k++) {
        const rg = rings[k];
        const raw = time * cfg.speed + rg.i / RINGS_PER_SPOT;
        const phase = ((raw % 1) + 1) % 1;
        const s = rg.baseR * (0.55 + phase * cfg.expand);
        writeMatrix(k, rg.x, rg.z, s);
        const b = Math.max(0.05, Math.sin(phase * Math.PI));
        if (useColorAt) {
          tmpColor.setRGB?.(b, b, b);
          im.setColorAt(k, tmpColor);
        } else {
          sum += cfg.peak * b;
        }
      }
      if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
      if (useColorAt) {
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
      } else if (sharedMat && rings.length) {
        sharedMat.opacity = sum / rings.length;
      }
      return;
    }

    for (let k = 0; k < rings.length; k++) {
      const rg = rings[k];
      const raw = time * cfg.speed + rg.i / RINGS_PER_SPOT;
      const phase = ((raw % 1) + 1) % 1;
      const s = rg.baseR * (0.55 + phase * cfg.expand);
      rg.mesh.scale?.set?.(s, s, 1);
      rg.mat.opacity = cfg.peak * Math.max(0.05, Math.sin(phase * Math.PI));
    }
  };

  const update = (t = 0) => {
    if (!disposed) applyTime(t);
  };

  const setMode = (nextMode) => {
    if (!MODES[nextMode]) return mode;
    mode = nextMode;
    const cfg = MODES[mode];
    for (let k = 0; k < mats.length; k++) {
      const m = mats[k];
      if (m.color && typeof m.color.setHex === 'function') m.color.setHex(cfg.color);
      else m.color = cfg.color;
      if (im) m.opacity = cfg.peak;
    }
    setLevel(cfg.level);
    if (!disposed) applyTime(lastT);
    return mode;
  };

  const getMode = () => mode;

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    scene?.remove?.(group);
    im?.dispose?.();
    geo?.dispose?.();
    for (let k = 0; k < mats.length; k++) mats[k]?.dispose?.();
    mats.length = 0;
    rings.length = 0;
    im = null;
    sharedMat = null;
  };

  setLevel(MODES[mode].level);
  applyTime(0);
  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  return { group, spots: list.length, setMode, getMode, setLevel, update, dispose };
}
