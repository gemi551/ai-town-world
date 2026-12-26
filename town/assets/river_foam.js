import { createRng } from './noise.js';
import { getRiverCenterZ, getRiverHalfWidth } from './anchors.js';

function makeFoamTex(T, rng) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, 256, 64);
  for (let i = 0; i < 42; i++) {
    const x = rng() * 256, y = 10 + rng() * 44, rx = 14 + rng() * 34, ry = 4 + rng() * 10;
    const g = ctx.createRadialGradient(x, y, 1, x, y, rx);
    g.addColorStop(0, `rgba(255,255,255,${0.32 + rng() * 0.38})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new T.CanvasTexture(c);
  if (T.RepeatWrapping !== undefined) {
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.ClampToEdgeWrapping ?? T.RepeatWrapping;
  }
  tex.repeat?.set?.(10, 1);
  return tex;
}

function buildRibbon(T, side, inOff, outOff, rng, xMin = -38, xMax = 38, segs = 88) {
  const pos = [], uvs = [], idx = [], ph = rng() * Math.PI * 2;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs, x = xMin + (xMax - xMin) * u;
    const rz = getRiverCenterZ(x), hw = Math.max(0.6, getRiverHalfWidth(x));
    const w = Math.sin(u * Math.PI * 10 + ph) * 0.14;
    pos.push(x, 0, rz + side * (hw - inOff + w), x, 0, rz + side * (hw + outOff + w * 0.5));
    uvs.push(u, 0, u, 1);
    if (i < segs) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export function buildRiverFoam(THREE, scene, waterY = -0.18, seed = 606) {
  const rng = createRng(seed);
  const group = new THREE.Group();
  group.name = 'river_foam';
  const baseY = waterY + 0.025;
  group.position.y = baseY;

  const tex = makeFoamTex(THREE, rng);
  const mat = (opacity) => new THREE.MeshBasicMaterial({
    color: '#eef7fb', map: tex || undefined, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide,
  });
  const bankMat = mat(0.42), innerMat = mat(0.24);
  const geos = [], ribbons = [];

  const useInstanced =
    typeof THREE.InstancedMesh === 'function' && typeof THREE.Matrix4 === 'function';
  let bankIM = null;
  let innerIM = null;
  let tmpMat = null;
  let disposed = false;

  if (useInstanced) {
    const bankGeo = buildRibbon(THREE, 1, 0.58, 0.16, rng);
    const innerGeo = buildRibbon(THREE, 1, 1.35, -0.78, rng);
    geos.push(bankGeo, innerGeo);

    bankIM = new THREE.InstancedMesh(bankGeo, bankMat, 2);
    bankIM.name = 'river_foam_bank_instanced';
    innerIM = new THREE.InstancedMesh(innerGeo, innerMat, 2);
    innerIM.name = 'river_foam_inner_instanced';

    tmpMat = new THREE.Matrix4();
    const avgHw = Math.max(0.6, getRiverHalfWidth(0));
    const bankShiftN = -2 * (avgHw - 0.21);
    const innerShiftN = -2 * (avgHw - 1.065);

    const setMat = (im, i, y, z) => {
      if (typeof tmpMat.makeTranslation === 'function') tmpMat.makeTranslation(0, y, z);
      else tmpMat.setPosition?.(0, y, z);
      im.setMatrixAt(i, tmpMat);
    };

    const specs = [
      { im: bankIM, i: 0, baseY: 0, baseZ: bankShiftN, phase: -0.9, amp: 0.06 },
      { im: bankIM, i: 1, baseY: 0, baseZ: 0, phase: 0.9, amp: 0.06 },
      { im: innerIM, i: 0, baseY: -0.004, baseZ: innerShiftN, phase: -0.5, amp: 0.04 },
      { im: innerIM, i: 1, baseY: -0.004, baseZ: 0, phase: 2.9, amp: 0.04 },
    ];
    for (let k = 0; k < specs.length; k++) {
      const s = specs[k];
      setMat(s.im, s.i, s.baseY, s.baseZ);
      ribbons.push(s);
    }
    if (bankIM.instanceMatrix) bankIM.instanceMatrix.needsUpdate = true;
    if (innerIM.instanceMatrix) innerIM.instanceMatrix.needsUpdate = true;
    group.add(bankIM);
    group.add(innerIM);
  } else {
    for (const side of [-1, 1]) {
      const bg = buildRibbon(THREE, side, 0.58, 0.16, rng);
      const bm = new THREE.Mesh(bg, bankMat);
      bm.name = side < 0 ? 'river_foam_bank_n' : 'river_foam_bank_s';
      group.add(bm); geos.push(bg);
      ribbons.push({ mesh: bm, phase: side * 0.9, amp: 0.06 });

      const ig = buildRibbon(THREE, side, 1.35, -0.78, rng);
      const im = new THREE.Mesh(ig, innerMat);
      im.position.y = -0.004;
      group.add(im); geos.push(ig);
      ribbons.push({ mesh: im, phase: side * 1.7 + 1.2, amp: 0.04 });
    }
  }

  let level = 0, targetY = baseY;
  const setLevel = (lv = 0) => {
    level = Math.max(0, Math.min(1, Number(lv) || 0));
    targetY = baseY + level * 0.42;
    group.position.y = targetY;
    group.userData.level = level;
  };
  const update = (t = 0) => {
    if (disposed) return;
    if (tex?.offset) tex.offset.x = (t * 0.055) % 1;
    bankMat.opacity = 0.36 + Math.sin(t * 1.8) * 0.08 + level * 0.06;
    innerMat.opacity = 0.18 + Math.cos(t * 1.35) * 0.06 + level * 0.05;
    if (bankIM && innerIM) {
      for (let i = 0; i < ribbons.length; i++) {
        const r = ribbons[i];
        const z = r.baseZ + Math.sin(t * 1.15 + r.phase) * r.amp;
        if (typeof tmpMat.makeTranslation === 'function') tmpMat.makeTranslation(0, r.baseY, z);
        else tmpMat.setPosition?.(0, r.baseY, z);
        r.im.setMatrixAt(r.i, tmpMat);
      }
      if (bankIM.instanceMatrix) bankIM.instanceMatrix.needsUpdate = true;
      if (innerIM.instanceMatrix) innerIM.instanceMatrix.needsUpdate = true;
    } else {
      for (let i = 0; i < ribbons.length; i++) {
        ribbons[i].mesh.position.z = Math.sin(t * 1.15 + ribbons[i].phase) * ribbons[i].amp;
      }
    }
    group.position.y += (targetY - group.position.y) * 0.15;
  };
  if (scene?.add) scene.add(group);
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (scene?.remove) scene.remove(group);
    bankIM?.dispose?.();
    innerIM?.dispose?.();
    geos.forEach((g) => g.dispose?.());
    geos.length = 0;
    bankMat.dispose?.(); innerMat.dispose?.(); tex?.dispose?.();
    bankIM = null;
    innerIM = null;
  };
  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  return { group, update, setLevel, dispose };
}
