import { getRiverCenterZ, getRiverHalfWidth, WATER_BASE_Y, FLOOD_RISE } from './anchors.js';

const PADS = [
  [-6.5, 0.58, 1.05, 0.4, true, 0.0],
  [-5.7, 0.46, 0.88, 2.1, false, 1.5],
  [-4.6, 0.55, 1.0, 3.8, true, 3.1],
  [-3.8, 0.48, 0.92, 5.2, false, 4.6],
];

const PAL = {
  day: [0x558c5d, 0xebb3be, 0xd4b66a],
  dusk: [0x486e4c, 0xd49a96, 0xb89658],
  flood: [0x3f6346, 0xba8b95, 0x9c8650],
  blackout: [0x283a2f, 0x755962, 0x5c5238],
  floodBlackout: [0x1f2e26, 0x57424a, 0x453e2b],
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const normMode = (m) => (m === 'flood' || m === 'blackout' || m === 'flood_blackout' ? m : 'normal');
const setHex = (m, h) => { if (m.color?.setHex) m.color.setHex(h); else if (m.color?.set) m.color.set(h); else m.color = h; };

function buildBlossom(THREE, pGeo, cGeo, pMat, cMat) {
  const g = new THREE.Group();
  const ring = (n, off, r, y, rx, sc) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + off;
      const p = new THREE.Mesh(pGeo, pMat);
      p.castShadow = p.receiveShadow = false;
      p.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      p.rotation.y = -a + Math.PI / 2;
      p.rotation.x = rx;
      if (sc !== 1) p.scale?.set?.(sc, sc, sc);
      g.add(p);
    }
  };
  ring(5, 0, 0.052, 0.032, 0.52, 1);
  ring(4, 0.4, 0.03, 0.05, 0.92, 0.77);
  const core = new THREE.Mesh(cGeo, cMat);
  core.castShadow = core.receiveShadow = false;
  core.position.set(0, 0.04, 0);
  g.add(core);
  return g;
}

export function buildWaterLilies(THREE, scene) {
  const group = new THREE.Group();
  group.name = 'water_lilies';
  const side = THREE.DoubleSide !== undefined ? THREE.DoubleSide : 2;

  const padGeo = new THREE.CircleGeometry(0.22, 10, 0, Math.PI * 1.85);
  const petalGeo = new THREE.PlaneGeometry(0.055, 0.095);
  const coreGeo = new THREE.CylinderGeometry(0.022, 0.018, 0.028, 6);

  const padMat = new THREE.MeshStandardMaterial({ color: PAL.day[0], roughness: 0.72, metalness: 0.02, side });
  const petalMat = new THREE.MeshStandardMaterial({ color: PAL.day[1], roughness: 0.68, metalness: 0.0, side });
  const coreMat = new THREE.MeshStandardMaterial({ color: PAL.day[2], roughness: 0.85, metalness: 0.0 });

  let mode = 'normal', dusk = false, flood = false, blackout = false, level = 0, disposed = false;
  const baseY = () => WATER_BASE_Y + 0.015 + level * FLOOD_RISE;
  const canInstance = Boolean(
    THREE.InstancedMesh && THREE.Matrix4 && THREE.Vector3 && THREE.Quaternion && THREE.Euler
  );

  const nodes = [];
  let padIM = null, petalIM = null, coreIM = null;
  let padSpecs = null, petalSpecs = null, coreSpecs = null;
  let rigMtx = null, outMtx = null, tmpPos = null, tmpQuat = null, tmpEuler = null, tmpScale = null;
  let rigMatrices = null;

  const syncInstanced = (time = 0) => {
    const by = baseY();
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      tmpPos.set(n.x, by + (time === null ? 0 : Math.sin(time * 1.1 + n.phase) * 0.012), n.z);
      tmpEuler.set(0, time === null ? 0 : Math.sin(time * 0.45 + n.phase) * 0.08, 0);
      tmpQuat.setFromEuler(tmpEuler);
      tmpScale.set(1, 1, 1);
      rigMatrices[i].compose(tmpPos, tmpQuat, tmpScale);
    }
    for (let i = 0; i < padSpecs.length; i++) {
      const sp = padSpecs[i];
      outMtx.multiplyMatrices(rigMatrices[sp.nodeIdx], sp.local);
      padIM.setMatrixAt(i, outMtx);
    }
    for (let i = 0; i < petalSpecs.length; i++) {
      const sp = petalSpecs[i];
      outMtx.multiplyMatrices(rigMatrices[sp.nodeIdx], sp.local);
      petalIM.setMatrixAt(i, outMtx);
    }
    for (let i = 0; i < coreSpecs.length; i++) {
      const sp = coreSpecs[i];
      outMtx.multiplyMatrices(rigMatrices[sp.nodeIdx], sp.local);
      coreIM.setMatrixAt(i, outMtx);
    }
    if (padIM.instanceMatrix) padIM.instanceMatrix.needsUpdate = true;
    if (petalIM.instanceMatrix) petalIM.instanceMatrix.needsUpdate = true;
    if (coreIM.instanceMatrix) coreIM.instanceMatrix.needsUpdate = true;
  };

  if (canInstance) {
    rigMtx = new THREE.Matrix4();
    outMtx = new THREE.Matrix4();
    tmpPos = new THREE.Vector3();
    tmpQuat = new THREE.Quaternion();
    tmpEuler = new THREE.Euler();
    tmpScale = new THREE.Vector3();
    rigMatrices = [];
    padSpecs = [];
    petalSpecs = [];
    coreSpecs = [];

    const makeLocal = (x, y, z, rx, ry, rz, sx, sy, sz) => {
      const m = new THREE.Matrix4();
      tmpPos.set(x, y, z);
      tmpEuler.set(rx, ry, rz);
      tmpQuat.setFromEuler(tmpEuler);
      tmpScale.set(sx, sy, sz);
      m.compose(tmpPos, tmpQuat, tmpScale);
      return m;
    };

    for (let i = 0; i < PADS.length; i++) {
      const [x, frac, s, rot, hasFl, phase] = PADS[i];
      const z = getRiverCenterZ(x) + getRiverHalfWidth(x) * frac;
      nodes.push({ x, z, phase });
      rigMatrices.push(new THREE.Matrix4());
      padSpecs.push({ nodeIdx: i, local: makeLocal(0, 0, 0, -Math.PI / 2, 0, rot, s, s, 1) });
      if (hasFl) {
        const fx = 0.02, fy = 0.008, fz = 0.02;
        const addRing = (n, off, r, y, rx, sc) => {
          for (let j = 0; j < n; j++) {
            const a = (j / n) * Math.PI * 2 + off;
            petalSpecs.push({
              nodeIdx: i,
              local: makeLocal(fx + Math.cos(a) * r, fy + y, fz + Math.sin(a) * r, rx, -a + Math.PI / 2, 0, sc, sc, sc),
            });
          }
        };
        addRing(5, 0, 0.052, 0.032, 0.52, 1);
        addRing(4, 0.4, 0.03, 0.05, 0.92, 0.77);
        coreSpecs.push({ nodeIdx: i, local: makeLocal(fx, fy + 0.04, fz, 0, 0, 0, 1, 1, 1) });
      }
    }

    padIM = new THREE.InstancedMesh(padGeo, padMat, padSpecs.length);
    petalIM = new THREE.InstancedMesh(petalGeo, petalMat, petalSpecs.length);
    coreIM = new THREE.InstancedMesh(coreGeo, coreMat, coreSpecs.length);
    padIM.name = 'water_lily_pads';
    petalIM.name = 'water_lily_petals';
    coreIM.name = 'water_lily_cores';
    padIM.castShadow = padIM.receiveShadow = false;
    petalIM.castShadow = petalIM.receiveShadow = false;
    coreIM.castShadow = coreIM.receiveShadow = false;
    group.add(padIM);
    group.add(petalIM);
    group.add(coreIM);
    syncInstanced(null);
  } else {
    for (let i = 0; i < PADS.length; i++) {
      const [x, frac, s, rot, hasFl, phase] = PADS[i];
      const rig = new THREE.Group();
      rig.position.set(x, baseY(), getRiverCenterZ(x) + getRiverHalfWidth(x) * frac);

      const pad = new THREE.Mesh(padGeo, padMat);
      pad.castShadow = pad.receiveShadow = false;
      pad.rotation.x = -Math.PI / 2;
      pad.rotation.z = rot;
      pad.scale?.set?.(s, s, 1);
      rig.add(pad);

      if (hasFl) {
        const fl = buildBlossom(THREE, petalGeo, coreGeo, petalMat, coreMat);
        fl.position.set(0.02, 0.008, 0.02);
        rig.add(fl);
      }
      group.add(rig);
      nodes.push({ rig, phase });
    }
  }

  if (scene?.add) scene.add(group);

  const applyPal = () => {
    if (disposed) return;
    const k = flood && blackout ? 'floodBlackout' : blackout ? 'blackout' : flood ? 'flood' : dusk ? 'dusk' : 'day';
    const [pc, fc, cc] = PAL[k];
    setHex(padMat, pc); setHex(petalMat, fc); setHex(coreMat, cc);
  };
  const syncY = () => {
    if (canInstance) { syncInstanced(null); return; }
    const by = baseY();
    for (let i = 0; i < nodes.length; i++) nodes[i].rig.position.y = by;
  };

  function setLevel(lvl) { if (!disposed && Number.isFinite(lvl)) { level = clamp(lvl, 0, 1); syncY(); } }
  function setDusk(isDusk) { dusk = Boolean(isDusk); applyPal(); }
  function setMode(next) {
    mode = normMode(next);
    flood = mode === 'flood' || mode === 'flood_blackout';
    blackout = mode === 'blackout' || mode === 'flood_blackout';
    applyPal();
  }
  function setState(st = {}) {
    if (!st || typeof st !== 'object') return;
    if (st.mode !== undefined) setMode(st.mode);
    if (st.dusk !== undefined) dusk = Boolean(st.dusk);
    if (st.flood !== undefined) flood = Boolean(st.flood);
    if (st.blackout !== undefined) blackout = Boolean(st.blackout);
    if (Number.isFinite(st.level)) level = clamp(st.level, 0, 1);
    applyPal(); syncY();
  }
  function update(t = 0) {
    if (disposed) return;
    const time = Number.isFinite(t) ? t : 0;
    if (canInstance) { syncInstanced(time); return; }
    const by = baseY();
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      n.rig.position.y = by + Math.sin(time * 1.1 + n.phase) * 0.012;
      n.rig.rotation.y = Math.sin(time * 0.45 + n.phase) * 0.08;
    }
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    if (group.parent?.remove) group.parent.remove(group);
    else if (scene?.remove) scene.remove(group);
    padIM?.dispose?.(); petalIM?.dispose?.(); coreIM?.dispose?.();
    padGeo.dispose?.(); petalGeo.dispose?.(); coreGeo.dispose?.();
    padMat.dispose?.(); petalMat.dispose?.(); coreMat.dispose?.();
    nodes.length = 0;
  }

  group.dispose = dispose;
  group.userData = group.userData || {};
  group.userData.dispose = dispose;
  return { group, count: PADS.length, setDusk, setLevel, setMode, setState, update, dispose };
}

export default buildWaterLilies;
