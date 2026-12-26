import { createRng } from './noise.js';
import { PALETTE } from './palette.js';
import { sampleGroundY, getRiverCenterZ, getRiverHalfWidth } from './anchors.js';

function makeTier(T, tR, bR, h, lb, sg, rng) {
  const geo = new T.CylinderGeometry(tR, bR, h, sg, 3, false), p = geo.attributes.position;
  const p1 = rng() * Math.PI * 2, p2 = rng() * Math.PI * 2;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (Math.hypot(x, z) < 1e-4) continue;
    const t = Math.max(0, Math.min(1, (h * 0.5 - y) / h)), a = Math.atan2(z, x), w = Math.sin(a * lb + p1);
    const rs = 1 + w * 0.16 * t * t + Math.sin(a * 2 + p2) * 0.06 * t;
    p.setXYZ(i, x * rs, y - Math.max(0, w) * 0.14 * h * t ** 2.2, z * rs);
  }
  p.needsUpdate = true; geo.computeVertexNormals(); return geo;
}

const getCols = (T) => [
  new T.Color(PALETTE.woodDark ?? 0x4e3726),
  new T.Color(PALETTE.pineDark ?? '#2f4f33'),
  new T.Color(PALETTE.pineMid ?? '#3d5c3a'),
  new T.Color(PALETTE.pineLight ?? '#4c7246'),
];

function genSpec(T, seed, [cB, cD, cM, cL]) {
  const r = createRng(seed), tiers = r() > 0.35 ? 5 : 4, trunkH = 1.35 + r() * 0.35;
  const hS = (r() - 0.5) * 0.03, lS = (r() - 0.5) * 0.04, bR = 1.18 + r() * 0.24;
  const px = (r() - 0.5) * 0.09, py = r() * Math.PI * 2, pz = (r() - 0.5) * 0.09;
  const tCol = new T.Color().copy(cB).offsetHSL(hS * 0.5, 0, lS * 0.5), parts = [];
  let y = trunkH * 0.62;
  for (let i = 0; i < tiers; i++) {
    const f = i / (tiers - 1), tH = (1.12 - f * 0.16) * (0.94 + r() * 0.14);
    const botR = bR * (1 - f * 0.58) * (0.95 + r() * 0.1), col = new T.Color();
    if (f < 0.5) col.copy(cD).lerp(cM, f * 2); else col.copy(cM).lerp(cL, (f - 0.5) * 2);
    col.offsetHSL(hS, 0.02 * (f - 0.5), lS);
    parts.push({ f, cap: i === tiers - 1, lb: 6 + (i % 2 === 0 ? 1 : 0), col, tR: i === tiers - 1 ? 0.02 : botR * 0.26, botR, tH, lx: (r() - 0.5) * 0.05 * (1 - f), ly: y + tH * 0.5, lz: (r() - 0.5) * 0.05 * (1 - f), ry: r() * Math.PI * 2 });
    y += tH * 0.56;
  }
  return { r, trunkH, tCol, px, py, pz, parts };
}

export function buildPineTree(T, seed = 1, scale = 1.0) {
  const g = new T.Group(), sp = genSpec(T, seed, getCols(T)), geos = [], mats = [];
  g.name = `pine_tree_${seed}`;
  const piv = new T.Group(); piv.rotation.set(sp.px, sp.py, sp.pz); g.add(piv);
  const bm = new T.MeshStandardMaterial({ color: sp.tCol, roughness: 0.92, metalness: 0.02 });
  const tg = new T.CylinderGeometry(0.11, 0.21, sp.trunkH, 7);
  geos.push(tg); mats.push(bm);
  const tr = new T.Mesh(tg, bm);
  tr.position.y = sp.trunkH * 0.5 - 0.02; tr.castShadow = tr.receiveShadow = true; piv.add(tr);
  for (const pt of sp.parts) {
    const m0 = new T.MeshStandardMaterial({ color: pt.col, roughness: 0.84 - pt.f * 0.06, metalness: 0.01, flatShading: true });
    const g0 = makeTier(T, pt.tR, pt.botR, pt.tH, pt.lb, pt.lb * 3, sp.r);
    geos.push(g0); mats.push(m0);
    const ms = new T.Mesh(g0, m0);
    ms.position.set(pt.lx, pt.ly, pt.lz); ms.rotation.y = pt.ry; ms.castShadow = ms.receiveShadow = true; piv.add(ms);
  }
  let d = false;
  const dispose = () => { if (d) return; d = true; g.userData = { ...(g.userData || {}), disposed: true }; geos.forEach((x) => x.dispose?.()); mats.forEach((x) => x.dispose?.()); };
  g.dispose = dispose; g.userData = { ...(g.userData || {}), dispose, disposed: false }; g.scale.setScalar(scale);
  return g;
}

export function scatterPines(T, scene, count = 28, seed = 707) {
  const rng = createRng(seed), group = new T.Group(), placed = [];
  group.name = 'pine_forest_scatter';
  for (let att = 0; placed.length < count && att < count * 28; att++) {
    const a = rng() * Math.PI * 2, r = 12.5 + rng() ** 0.72 * 44, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if ((Math.abs(x) < 11 && Math.abs(z) < 10) || Math.abs(z - getRiverCenterZ(x)) < Math.max(0.5, getRiverHalfWidth(x)) + 3.2) continue;
    const md2 = (3.6 + rng() * 1.4) ** 2;
    if (placed.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < md2)) continue;
    placed.push({ x, z, y: sampleGroundY(x, z) - 0.14, sc: 0.8 + rng() * 0.62, yaw: rng() * Math.PI * 2, seed: seed + placed.length * 17 });
  }
  if (typeof T.InstancedMesh !== 'function') {
    const trees = placed.map((p) => { const t = buildPineTree(T, p.seed, p.sc); t.position.set(p.x, p.y, p.z); t.rotation.y = p.yaw; group.add(t); return t; });
    scene?.add?.(group);
    let d = false;
    const dispose = () => { if (d) return; d = true; group.parent?.remove?.(group); scene?.remove?.(group); trees.forEach((t) => t.dispose?.()); };
    group.dispose = dispose; group.userData = { ...(group.userData || {}), dispose };
    return { group, swayTargets: trees, syncSway: () => {}, dispose };
  }

  const cols = getCols(T), swayTargets = [], metas = [], tC = [], bC = [], cC = [];
  for (const p of placed) {
    const sp = genSpec(T, p.seed, cols), bodies = []; let cap = null;
    tC.push(sp.tCol);
    for (const pt of sp.parts) {
      const it = { lx: pt.lx, ly: pt.ly, lz: pt.lz, sx: pt.botR, sy: pt.tH, sz: pt.botR, ry: pt.ry };
      if (pt.cap) { it.i = cC.length; cap = it; cC.push(pt.col); } else { it.i = bC.length; bodies.push(it); bC.push(pt.col); }
    }
    const proxy = { rotation: { x: 0, y: p.yaw, z: 0 }, userData: { disposed: false } };
    swayTargets.push(proxy);
    metas.push({ ...p, trunkH: sp.trunkH, px: sp.px, py: sp.py, pz: sp.pz, bodies, cap, proxy, rx: NaN, rz: NaN });
  }

  const mkIM = (g, m, arr, name) => {
    const im = new T.InstancedMesh(g, m, arr.length);
    im.name = name; im.castShadow = im.receiveShadow = true;
    arr.forEach((c, i) => im.setColorAt?.(i, c));
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    return im;
  };
  const tG = new T.CylinderGeometry(0.11, 0.21, 1, 7), bG = makeTier(T, 0.26, 1, 1, 7, 21, createRng(101)), cG = makeTier(T, 0.02, 1, 1, 6, 18, createRng(202));
  const tM = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.02 });
  const bM = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0.01, flatShading: true });
  const cM = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0.01, flatShading: true });
  const trunkIM = mkIM(tG, tM, tC, 'pine_trunks_im'), bodyTierIM = mkIM(bG, bM, bC, 'pine_body_tiers_im'), capTierIM = mkIM(cG, cM, cC, 'pine_cap_tiers_im');

  const mT = new T.Matrix4(), mP = new T.Matrix4(), mB = new T.Matrix4(), mL = new T.Matrix4(), mO = new T.Matrix4();
  const vP = new T.Vector3(), vS = new T.Vector3(), qR = new T.Quaternion(), eR = new T.Euler();
  const setM = (im, i, x, y, z, ry, sx, sy, sz) => { mL.compose(vP.set(x, y, z), qR.setFromEuler(eR.set(0, ry, 0)), vS.set(sx, sy, sz)); im.setMatrixAt(i, mO.multiplyMatrices(mB, mL)); };

  let disposed = false;
  function syncSway(force = false) {
    if (disposed) return;
    let dirty = false;
    for (let i = 0; i < metas.length; i++) {
      const m = metas[i], rx = Number(m.proxy.rotation.x) || 0, rz = Number(m.proxy.rotation.z) || 0;
      if (!force && rx === m.rx && rz === m.rz) continue;
      m.rx = rx; m.rz = rz; dirty = true;
      mT.compose(vP.set(m.x, m.y, m.z), qR.setFromEuler(eR.set(rx, m.yaw, rz)), vS.set(m.sc, m.sc, m.sc));
      mP.compose(vP.set(0, 0, 0), qR.setFromEuler(eR.set(m.px, m.py, m.pz)), vS.set(1, 1, 1));
      mB.multiplyMatrices(mT, mP);
      setM(trunkIM, i, 0, m.trunkH * 0.5 - 0.02, 0, 0, 1, m.trunkH, 1);
      for (const b of m.bodies) setM(bodyTierIM, b.i, b.lx, b.ly, b.lz, b.ry, b.sx, b.sy, b.sz);
      if (m.cap) setM(capTierIM, m.cap.i, m.cap.lx, m.cap.ly, m.cap.lz, m.cap.ry, m.cap.sx, m.cap.sy, m.cap.sz);
    }
    if (dirty) {
      if (trunkIM.instanceMatrix) trunkIM.instanceMatrix.needsUpdate = true;
      if (bodyTierIM.instanceMatrix) bodyTierIM.instanceMatrix.needsUpdate = true;
      if (capTierIM.instanceMatrix) capTierIM.instanceMatrix.needsUpdate = true;
    }
  }
  syncSway(true);
  group.add(trunkIM); group.add(bodyTierIM); group.add(capTierIM); scene?.add?.(group);
  const dispose = () => {
    if (disposed) return; disposed = true;
    swayTargets.forEach((t) => { t.userData.disposed = true; });
    group.parent?.remove?.(group); scene?.remove?.(group);
    [trunkIM, bodyTierIM, capTierIM, tG, bG, cG, tM, bM, cM].forEach((x) => x.dispose?.());
  };
  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose, counts: { trunks: tC.length, bodies: bC.length, caps: cC.length } };
  return { group, swayTargets, syncSway, dispose };
}
