// P0-05~09 + 37-A2 + 21-A5: Plaza notice board (merged static geos, owned texture lifecycle, hook lanterns)
import { sampleGroundY, registerBuildingClearance } from './anchors.js';
import { PALETTE } from './palette.js';
import { makeWoodTex, makeStoneTex, makeRoofTex } from './textures.js';
import { mergeStaticGeos } from './merge_geo.js';

const DEFAULT_NOTICE = {
  title: '溪谷村务栏',
  notes: [
    { head: '水位巡检', body: '每日早晚核对窄木桥与浅滩水尺。', x: 28, y: 78, w: 146, h: 196, rot: -0.035, bg: '#fff5dc', pin: '#c94a38' },
    { head: '值班表', body: '北岭发电机\n请陈工与林婶轮巡', x: 186, y: 90, w: 146, h: 184, rot: 0.025, bg: '#eef6e6', pin: '#46725a' },
    { head: '集市提醒', body: '傍晚广场点灯\n议事欢迎留言。', x: 344, y: 74, w: 142, h: 198, rot: -0.02, bg: '#fdeede', pin: '#b06d2c' },
  ],
};

function cloneTex(tex, rx = 1, ry = 1) {
  if (!tex) return undefined;
  const out = typeof tex.clone === 'function' ? tex.clone() : tex;
  if (out !== tex && out.repeat?.set) { out.repeat.set(rx, ry); out.needsUpdate = true; }
  return out;
}

function createNoticeCanvasTex(THREE, data) {
  if (typeof document === 'undefined' || !THREE?.CanvasTexture) return null;
  const W = 512, H = 320, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext?.('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#6f4e37'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#8b6344'; ctx.fillRect(10, 10, W - 20, H - 20);
  ctx.strokeStyle = 'rgba(54,34,18,0.22)'; ctx.lineWidth = 2;
  for (let y = 18; y < H - 14; y += 14) {
    ctx.beginPath(); ctx.moveTo(12, y); ctx.lineTo(W - 12, y + (y % 28 ? 2 : -2)); ctx.stroke();
  }
  ctx.fillStyle = '#c8ab82'; ctx.fillRect(16, 16, W - 32, H - 32);
  ctx.fillStyle = '#4a311e'; ctx.fillRect(16, 16, W - 32, 46);
  ctx.fillStyle = '#f8ebd2'; ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(data?.title || DEFAULT_NOTICE.title), W * 0.5, 40);

  const presets = DEFAULT_NOTICE.notes;
  const list = Array.isArray(data?.notes) && data.notes.length ? data.notes.slice(0, 3) : presets;
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  for (let i = 0; i < list.length; i++) {
    const base = presets[i % presets.length];
    const n = typeof list[i] === 'string' ? { ...base, head: `告示 ${i + 1}`, body: list[i] } : { ...base, ...list[i] };
    ctx.save(); ctx.translate(n.x + n.w * 0.5, n.y + n.h * 0.5); ctx.rotate(n.rot || 0);
    ctx.fillStyle = 'rgba(42,26,14,0.22)'; ctx.fillRect(-n.w * 0.5 + 4, -n.h * 0.5 + 5, n.w, n.h);
    ctx.fillStyle = n.bg; ctx.fillRect(-n.w * 0.5, -n.h * 0.5, n.w, n.h);
    ctx.strokeStyle = 'rgba(90,70,48,0.28)'; ctx.lineWidth = 1.5; ctx.strokeRect(-n.w * 0.5, -n.h * 0.5, n.w, n.h);
    ctx.fillStyle = n.pin; ctx.beginPath(); ctx.arc(0, -n.h * 0.5 + 11, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3c2a1b'; ctx.font = 'bold 16px sans-serif';
    ctx.fillText(String(n.head || '').slice(0, 10), -n.w * 0.5 + 12, -n.h * 0.5 + 28);
    ctx.fillStyle = '#534132'; ctx.font = '13px sans-serif';
    const lines = String(n.body || '').split('\n').flatMap((ln) => ln.match(/.{1,9}/g) || ['']).slice(0, 6);
    for (let li = 0; li < lines.length; li++) ctx.fillText(lines[li], -n.w * 0.5 + 12, -n.h * 0.5 + 58 + li * 20);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  if (tex.colorSpace !== undefined && THREE.SRGBColorSpace !== undefined) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildPlazaBoard(THREE, scene, opts = {}) {
  const id = opts.id ?? 'n_plaza_board', x = opts.x ?? -1.6, z = opts.z ?? -3.4;
  const rotY = opts.rotY ?? 0, seed = opts.seed ?? 61;
  const geos = [], mats = [], shadowCast = [], staticSrc = [];
  const tG = (g) => (geos.push(g), g), tM = (m) => (mats.push(m), m);
  const tS = (g) => { if (!staticSrc.includes(g)) staticSrc.push(g); return g; };

  const group = new THREE.Group();
  group.name = 'plazaBoardGroup';
  const groundY = sampleGroundY(x, z);
  group.position.set(x, groundY, z); group.rotation.y = rotY;

  const put = (p, geo, mat, px, py, pz, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    if (rx || ry || rz) {
      if (m.rotation?.set) m.rotation.set(rx, ry, rz);
      else if (m.rotation) { m.rotation.x = rx; m.rotation.y = ry; m.rotation.z = rz; }
    }
    m.castShadow = true; m.receiveShadow = true; p.add(m); shadowCast.push(m);
    return m;
  };

  const stoneMat = tM(new THREE.MeshStandardMaterial({ map: cloneTex(makeStoneTex(THREE, seed), 2.2, 0.6), color: PALETTE.stoneMid, roughness: 0.92, metalness: 0 }));
  const woodMat = tM(new THREE.MeshStandardMaterial({ map: cloneTex(makeWoodTex(THREE, seed + 1), 1, 2), color: PALETTE.wood, roughness: 0.78, metalness: 0.02 }));
  const woodDarkMat = tM(new THREE.MeshStandardMaterial({ color: PALETTE.woodDark, roughness: 0.82, metalness: 0.02 }));
  const roofMat = tM(new THREE.MeshStandardMaterial({ map: cloneTex(makeRoofTex(THREE, seed + 2), 2.4, 1.1), color: PALETTE.roofMain, roughness: 0.86, metalness: 0.04 }));
  const noticeMat = tM(new THREE.MeshStandardMaterial({ color: PALETTE.plaster, roughness: 0.88, metalness: 0 }));
  const ironMat = tM(new THREE.MeshStandardMaterial({ color: '#3a3d40', roughness: 0.48, metalness: 0.62 }));
  const lanternCoreMat = tM(new THREE.MeshStandardMaterial({ color: '#f5d796', emissive: '#ffb85c', emissiveIntensity: 0.08, roughness: 0.42, metalness: 0 }));

  const PLINTH_H = 0.22, SKIRT_D = 0.18, plinthH = PLINTH_H + SKIRT_D;
  const POST_X = 0.92, POST_W = 0.14, POST_TOP_Y = 2.28, postH = POST_TOP_Y - PLINTH_H;
  const SLOT_W = 1.68, SLOT_H = 1.1, SLOT_CY = 1.5;
  const roofW = 2.62, slopeLen = 0.64, slopeAng = 0.42;
  const drop = Math.sin(slopeAng) * (slopeLen * 0.5), eaveZ = Math.cos(slopeAng) * (slopeLen * 0.5);
  const peakY = POST_TOP_Y + 0.08 + drop;

  const plinthBaseGeo = tS(new THREE.BoxGeometry(2.36, plinthH, 0.78));
  const plinthCapGeo = tS(new THREE.BoxGeometry(2.44, 0.04, 0.84));
  const postGeo = tS(new THREE.BoxGeometry(POST_W, postH, POST_W));
  const collarGeo = tS(new THREE.BoxGeometry(POST_W + 0.06, 0.07, POST_W + 0.06));
  const slotBackGeo = tS(new THREE.BoxGeometry(SLOT_W, SLOT_H, 0.08));
  const railGeo = tS(new THREE.BoxGeometry(SLOT_W, 0.07, 0.11));
  const beamGeo = tS(new THREE.BoxGeometry(2.14, 0.09, 0.16));
  const slopeGeo = tS(new THREE.BoxGeometry(roofW, 0.06, slopeLen));
  const ridgeGeo = tS(new THREE.BoxGeometry(roofW + 0.04, 0.07, 0.09));

  // Shared geos (postGeo, collarGeo, railGeo, slopeGeo) MUST pass dispose: false
  const stoneItems = [
    { geo: plinthBaseGeo, x: 0, y: -SKIRT_D + plinthH * 0.5, z: 0, dispose: false },
    { geo: plinthCapGeo, x: 0, y: PLINTH_H - 0.02, z: 0, dispose: false },
    { geo: collarGeo, x: -POST_X, y: PLINTH_H + 0.035, z: 0, dispose: false },
    { geo: collarGeo, x: POST_X, y: PLINTH_H + 0.035, z: 0, dispose: false },
  ];
  const woodItems = [
    { geo: postGeo, x: -POST_X, y: PLINTH_H + postH * 0.5, z: 0, dispose: false },
    { geo: postGeo, x: POST_X, y: PLINTH_H + postH * 0.5, z: 0, dispose: false },
    { geo: railGeo, x: 0, y: 2.015, z: 0, dispose: false },
    { geo: railGeo, x: 0, y: 0.985, z: 0, dispose: false },
  ];
  const darkItems = [
    { geo: slotBackGeo, x: 0, y: SLOT_CY, z: 0, dispose: false },
    { geo: beamGeo, x: 0, y: POST_TOP_Y + 0.045, z: 0, dispose: false },
    { geo: ridgeGeo, x: 0, y: peakY + 0.015, z: 0, dispose: false },
  ];
  const roofItems = [
    { geo: slopeGeo, x: 0, y: peakY - drop * 0.5, z: eaveZ, rx: slopeAng, dispose: false },
    { geo: slopeGeo, x: 0, y: peakY - drop * 0.5, z: -eaveZ, rx: -slopeAng, dispose: false },
  ];

  const mStone = mergeStaticGeos(THREE, stoneItems);
  const mWood = mStone ? mergeStaticGeos(THREE, woodItems) : null;
  const mDark = mWood ? mergeStaticGeos(THREE, darkItems) : null;
  const mRoof = mDark ? mergeStaticGeos(THREE, roofItems) : null;

  const boardSlot = new THREE.Group(); boardSlot.name = 'board_slot';
  if (mStone && mWood && mDark && mRoof) {
    for (let i = 0; i < staticSrc.length; i++) staticSrc[i].dispose?.();
    const staticGrp = new THREE.Group(); staticGrp.name = 'board_static_merged';
    const addMerged = (name, geo, mat) => {
      geos.push(geo);
      const m = new THREE.Mesh(geo, mat);
      m.name = name; m.castShadow = true; m.receiveShadow = true;
      staticGrp.add(m); shadowCast.push(m);
    };
    addMerged('board_stone', mStone, stoneMat);
    addMerged('board_wood', mWood, woodMat);
    addMerged('board_wood_dark', mDark, woodDarkMat);
    addMerged('board_roof', mRoof, roofMat);
    group.add(staticGrp);
  } else {
    mStone?.dispose?.(); mWood?.dispose?.(); mDark?.dispose?.(); mRoof?.dispose?.();
    for (let i = 0; i < staticSrc.length; i++) geos.push(staticSrc[i]);

    const boardPlinth = new THREE.Group(); boardPlinth.name = 'board_plinth';
    put(boardPlinth, plinthBaseGeo, stoneMat, 0, -SKIRT_D + plinthH * 0.5, 0);
    put(boardPlinth, plinthCapGeo, stoneMat, 0, PLINTH_H - 0.02, 0);
    group.add(boardPlinth);

    const boardPosts = new THREE.Group(); boardPosts.name = 'board_posts';
    for (const s of [-1, 1]) {
      put(boardPosts, postGeo, woodMat, s * POST_X, PLINTH_H + postH * 0.5, 0);
      put(boardPosts, collarGeo, stoneMat, s * POST_X, PLINTH_H + 0.035, 0);
    }
    group.add(boardPosts);

    put(boardSlot, slotBackGeo, woodDarkMat, 0, SLOT_CY, 0);
    put(boardSlot, railGeo, woodMat, 0, 2.015, 0);
    put(boardSlot, railGeo, woodMat, 0, 0.985, 0);

    const boardRoof = new THREE.Group(); boardRoof.name = 'board_roof';
    put(boardRoof, beamGeo, woodDarkMat, 0, POST_TOP_Y + 0.045, 0);
    put(boardRoof, slopeGeo, roofMat, 0, peakY - drop * 0.5, eaveZ, slopeAng, 0, 0);
    put(boardRoof, slopeGeo, roofMat, 0, peakY - drop * 0.5, -eaveZ, -slopeAng, 0, 0);
    put(boardRoof, ridgeGeo, woodDarkMat, 0, peakY + 0.015, 0);
    group.add(boardRoof);
  }

  // Keep notice planes independent for live texture swap
  const faceGeo = tG(new THREE.PlaneGeometry(SLOT_W - 0.12, SLOT_H - 0.16));
  put(boardSlot, faceGeo, noticeMat, 0, SLOT_CY, 0.044);
  put(boardSlot, faceGeo, noticeMat, 0, SLOT_CY, -0.044, 0, Math.PI, 0);
  group.add(boardSlot);

  // Keep board_hooks & lanternCoreMat independent for swinging hook lanterns & dusk/infra glow
  const boardHooks = new THREE.Group(); boardHooks.name = 'board_hooks';
  const armGeo = tG(new THREE.BoxGeometry(0.16, 0.035, 0.035));
  const cordGeo = tG(new THREE.BoxGeometry(0.018, 0.09, 0.018));
  const capGeo = tG(new THREE.BoxGeometry(0.15, 0.035, 0.15));
  const bodyGeo = tG(new THREE.BoxGeometry(0.11, 0.14, 0.11));
  const baseGeo = tG(new THREE.BoxGeometry(0.13, 0.025, 0.13));
  const hookLeft = new THREE.Object3D(); hookLeft.name = 'hook_left'; hookLeft.position.set(-1.12, 1.98, 0);
  const hookRight = new THREE.Object3D(); hookRight.name = 'hook_right'; hookRight.position.set(1.12, 1.98, 0);
  const mountLantern = (hook, name) => {
    const l = new THREE.Group(); l.name = name;
    put(l, cordGeo, ironMat, 0, -0.045, 0);
    put(l, capGeo, ironMat, 0, -0.1, 0);
    put(l, bodyGeo, lanternCoreMat, 0, -0.185, 0).castShadow = false;
    put(l, baseGeo, ironMat, 0, -0.265, 0);
    hook.add(l);
  };
  mountLantern(hookLeft, 'board_lantern_left');
  mountLantern(hookRight, 'board_lantern_right');
  put(boardHooks, armGeo, ironMat, -1.04, 1.98, 0);
  put(boardHooks, armGeo, ironMat, 1.04, 1.98, 0);
  boardHooks.add(hookLeft); boardHooks.add(hookRight);
  group.add(boardHooks);

  let ownedNoticeTex = null, isDusk = false, infraOk = true, disposed = false;
  const setColor = (mat, hex) => { if (mat.color?.set) mat.color.set(hex); else mat.color = hex; };
  const releaseOwned = () => { if (ownedNoticeTex) { ownedNoticeTex.dispose?.(); ownedNoticeTex = null; } };
  const applyNoticeTex = (tex, isOwned) => {
    if (ownedNoticeTex && ownedNoticeTex !== tex) releaseOwned();
    ownedNoticeTex = isOwned ? tex : null;
    noticeMat.map = tex || undefined;
    setColor(noticeMat, tex ? '#ffffff' : PALETTE.plaster);
    noticeMat.needsUpdate = true;
  };
  const applyLanternState = () => {
    if (!infraOk) { lanternCoreMat.emissiveIntensity = 0; setColor(lanternCoreMat, '#6c665a'); return; }
    lanternCoreMat.emissiveIntensity = isDusk ? 0.92 : 0.08;
    setColor(lanternCoreMat, isDusk ? '#ffe0a0' : '#f5d796');
  };

  const setNoticeTexture = (tex) => { if (!disposed) applyNoticeTex(tex || null, false); };
  const setNoticeData = (data) => {
    if (disposed) return null;
    const tex = createNoticeCanvasTex(THREE, data);
    if (tex) applyNoticeTex(tex, true);
    return tex;
  };
  const setDusk = (flag) => { isDusk = Boolean(flag); applyLanternState(); };
  const setInfraOk = (ok) => { infraOk = Boolean(ok); applyLanternState(); };
  const setQuality = (tier = 'high') => {
    const cast = tier !== 'low';
    for (let i = 0; i < shadowCast.length; i++) shadowCast[i].castShadow = cast;
  };
  const init = () => {}, update = () => {};
  const dispose = () => {
    if (disposed) return; disposed = true; releaseOwned();
    scene?.remove?.(group);
    geos.forEach((g) => g.dispose?.()); mats.forEach((m) => m.dispose?.());
    geos.length = 0; mats.length = 0;
  };

  const initialTex = createNoticeCanvasTex(THREE, opts.noticeData || DEFAULT_NOTICE);
  if (initialTex) applyNoticeTex(initialTex, true);
  applyLanternState();
  registerBuildingClearance?.(id, x, z, 2.4, 0.9, 0.45);
  scene?.add?.(group);

  group.dispose = dispose;
  group.userData = { id, groundY, plinthH: PLINTH_H, postTopY: POST_TOP_Y, dispose };
  return { group, hooks: { left: hookLeft, right: hookRight }, init, update, setQuality, setNoticeTexture, setNoticeData, setDusk, setInfraOk, dispose };
}

export default buildPlazaBoard;
