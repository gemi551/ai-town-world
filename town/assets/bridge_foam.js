import { getRiverCenterZ } from './anchors.js';

const PATCHES = [
  [-5.2, 0.34, 0.95, 0.0],
  [-3.4, 0.38, 1.05, 1.6],
  [-2.0, 0.36, 1.12, 3.1],
  [-0.4, 0.32, 0.9, 4.7],
];
const X_MIN = -6.6, SPAN = 7.6;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const normMode = (m) => (m === 'flood' || m === 'blackout' ? m : 'normal');
const modeCfg = (m) => (m === 'flood' ? [2.0, 0.38] : m === 'blackout' ? [0.8, 0.10] : [1.0, 0.24]);

function makeFoamTex(THREE) {
  if (typeof document === 'undefined' || !document?.createElement || typeof THREE?.CanvasTexture !== 'function') return null;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const ctx = c.getContext?.('2d');
  if (!ctx?.createRadialGradient) return null;
  const g = ctx.createRadialGradient(64, 32, 4, 64, 32, 58);
  g.addColorStop(0, 'rgba(246,251,255,0.95)');
  g.addColorStop(0.55, 'rgba(246,251,255,0.42)');
  g.addColorStop(1, 'rgba(246,251,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 64);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

export function buildBridgeFoam(THREE, scene) {
  const group = new THREE.Group();
  group.name = 'bridge_foam';
  const side = THREE.DoubleSide !== undefined ? THREE.DoubleSide : 2;
  const geo = new THREE.PlaneGeometry(1.5, 0.72);
  const tex = makeFoamTex(THREE);
  const matCfg = { color: 0xf4f9fd, transparent: true, opacity: 0.24, depthWrite: false, side };
  if (tex) matCfg.map = tex;
  const mat = new THREE.MeshBasicMaterial(matCfg);

  let mode = 'normal', level = 0, lastT = null, travel = 0, disposed = false;
  const baseY = () => 0.09 + level * 0.48;
  const patches = [];

  const useInstanced =
    typeof THREE.InstancedMesh === 'function' && typeof THREE.Matrix4 === 'function';
  let im = null;
  let tmpMat = null;
  let tmpPos = null;
  let tmpQuat = null;
  let tmpEuler = null;
  let tmpScale = null;

  const writeMatrix = (i, x, y, z, s) => {
    if (tmpPos && tmpQuat && tmpScale && typeof tmpMat.compose === 'function') {
      tmpPos.set(x, y, z);
      tmpScale.set(s, s, 1);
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
    im = new THREE.InstancedMesh(geo, mat, PATCHES.length);
    im.name = 'bridge_foam_instanced';
    im.castShadow = im.receiveShadow = false;

    tmpMat = new THREE.Matrix4();
    if (typeof THREE.Euler === 'function') tmpEuler = new THREE.Euler(-Math.PI / 2, 0, 0);
    if (typeof THREE.Vector3 === 'function' && typeof THREE.Quaternion === 'function' && tmpEuler) {
      tmpPos = new THREE.Vector3();
      tmpQuat = new THREE.Quaternion().setFromEuler(tmpEuler);
      tmpScale = new THREE.Vector3(1, 1, 1);
    }

    const by = baseY();
    for (let i = 0; i < PATCHES.length; i++) {
      const [x0, speed, s, phase] = PATCHES[i];
      const z = getRiverCenterZ(x0);
      writeMatrix(i, x0, by, z, s);
      patches.push({ x: x0, z, x0, speed, s, phase });
    }
    if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
    group.add(im);
  } else {
    for (let i = 0; i < PATCHES.length; i++) {
      const [x0, speed, s, phase] = PATCHES[i];
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = mesh.receiveShadow = false;
      mesh.rotation.x = -Math.PI / 2;
      mesh.scale?.set?.(s, s, 1);
      mesh.position.set(x0, baseY(), getRiverCenterZ(x0));
      group.add(mesh);
      patches.push({ mesh, x0, speed, s, phase });
    }
  }

  function applyMode() {
    if (disposed) return;
    const [, op] = modeCfg(mode);
    mat.opacity = op;
  }

  applyMode();
  if (scene?.add) scene.add(group);

  function setMode(next) { mode = normMode(next); applyMode(); }
  function setLevel(lvl) {
    if (!Number.isFinite(lvl)) return;
    level = clamp(lvl, 0, 1);
    const by = baseY();
    if (im) {
      for (let i = 0; i < patches.length; i++) {
        const p = patches[i];
        writeMatrix(i, p.x, by, p.z, p.s);
      }
      if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
      return;
    }
    for (let i = 0; i < patches.length; i++) patches[i].mesh.position.y = by;
  }

  function update(t = 0) {
    if (disposed) return;
    const time = Number.isFinite(t) ? t : 0;
    const dt = lastT === null ? 0 : Math.max(0, time - lastT);
    lastT = time;
    const [mult] = modeCfg(mode);
    travel += dt * mult;
    const by = baseY();
    if (im) {
      for (let i = 0; i < patches.length; i++) {
        const p = patches[i];
        let u = (p.x0 - X_MIN + travel * p.speed) % SPAN;
        if (u < 0) u += SPAN;
        const x = X_MIN + u;
        const z = getRiverCenterZ(x) + Math.sin(time * 0.9 + p.phase) * 0.14;
        p.x = x;
        p.z = z;
        writeMatrix(i, x, by, z, p.s);
      }
      if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
      return;
    }
    for (let i = 0; i < patches.length; i++) {
      const p = patches[i];
      let u = (p.x0 - X_MIN + travel * p.speed) % SPAN;
      if (u < 0) u += SPAN;
      const x = X_MIN + u;
      p.mesh.position.x = x;
      p.mesh.position.y = by;
      p.mesh.position.z = getRiverCenterZ(x) + Math.sin(time * 0.9 + p.phase) * 0.14;
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (group.parent?.remove) group.parent.remove(group);
    else if (scene?.remove) scene.remove(group);
    im?.dispose?.();
    geo.dispose?.();
    mat.dispose?.();
    tex?.dispose?.();
    patches.length = 0;
    im = null;
  }

  group.dispose = dispose;
  group.userData = group.userData || {};
  group.userData.dispose = dispose;
  return { group, count: patches.length, update, setMode, setLevel, dispose };
}

export default buildBridgeFoam;
