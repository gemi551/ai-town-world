// P0-05~09: Village plaza notice board (5 nested sub-groups + local hook anchors)
import { sampleGroundY, registerBuildingClearance } from './anchors.js';
import { PALETTE } from './palette.js';
import { makeWoodTex, makeStoneTex, makeRoofTex } from './textures.js';

function cloneTex(tex, rx = 1, ry = 1) {
  if (!tex) return undefined;
  const out = typeof tex.clone === 'function' ? tex.clone() : tex;
  if (out !== tex && out.repeat?.set) {
    out.repeat.set(rx, ry);
    out.needsUpdate = true;
  }
  return out;
}

export function buildPlazaBoard(THREE, scene, opts = {}) {
  const id = opts.id ?? 'n_plaza_board';
  const x = opts.x ?? -1.6;
  const z = opts.z ?? -3.4;
  const rotY = opts.rotY ?? 0;
  const seed = opts.seed ?? 61;

  const geos = [];
  const mats = [];
  const shadowCast = [];
  const tG = (g) => (geos.push(g), g);
  const tM = (m) => (mats.push(m), m);

  const group = new THREE.Group();
  group.name = 'plazaBoardGroup';
  const groundY = sampleGroundY(x, z);
  group.position.set(x, groundY, z);
  group.rotation.y = rotY;

  const put = (parent, geo, mat, px, py, pz, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    if (rx || ry || rz) {
      if (m.rotation?.set) m.rotation.set(rx, ry, rz);
      else if (m.rotation) { m.rotation.x = rx; m.rotation.y = ry; m.rotation.z = rz; }
    }
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    shadowCast.push(m);
    return m;
  };

  const stoneMat = tM(new THREE.MeshStandardMaterial({
    map: cloneTex(makeStoneTex(THREE, seed), 2.2, 0.6),
    color: PALETTE.stoneMid,
    roughness: 0.92,
    metalness: 0,
  }));
  const woodMat = tM(new THREE.MeshStandardMaterial({
    map: cloneTex(makeWoodTex(THREE, seed + 1), 1, 2),
    color: PALETTE.wood,
    roughness: 0.78,
    metalness: 0.02,
  }));
  const woodDarkMat = tM(new THREE.MeshStandardMaterial({
    color: PALETTE.woodDark,
    roughness: 0.82,
    metalness: 0.02,
  }));
  const roofMat = tM(new THREE.MeshStandardMaterial({
    map: cloneTex(makeRoofTex(THREE, seed + 2), 2.4, 1.1),
    color: PALETTE.roofMain,
    roughness: 0.86,
    metalness: 0.04,
  }));
  const noticeMat = tM(new THREE.MeshStandardMaterial({
    color: PALETTE.plaster,
    roughness: 0.88,
    metalness: 0,
  }));
  const ironMat = tM(new THREE.MeshStandardMaterial({
    color: '#3a3d40',
    roughness: 0.48,
    metalness: 0.62,
  }));

  // 1. board_plinth: top at y = 0.22m, buried -0.18m below sampleGroundY(x, z)
  const PLINTH_H = 0.22;
  const SKIRT_D = 0.18;
  const plinthH = PLINTH_H + SKIRT_D;
  const boardPlinth = new THREE.Group();
  boardPlinth.name = 'board_plinth';
  put(boardPlinth, tG(new THREE.BoxGeometry(2.36, plinthH, 0.78)), stoneMat, 0, -SKIRT_D + plinthH * 0.5, 0);
  put(boardPlinth, tG(new THREE.BoxGeometry(2.44, 0.04, 0.84)), stoneMat, 0, PLINTH_H - 0.02, 0);
  group.add(boardPlinth);

  // 2. board_posts: twin timber posts at x = ±0.92m
  const POST_X = 0.92;
  const POST_W = 0.14;
  const POST_TOP_Y = 2.28;
  const postH = POST_TOP_Y - PLINTH_H;
  const boardPosts = new THREE.Group();
  boardPosts.name = 'board_posts';
  const postGeo = tG(new THREE.BoxGeometry(POST_W, postH, POST_W));
  const collarGeo = tG(new THREE.BoxGeometry(POST_W + 0.06, 0.07, POST_W + 0.06));
  for (const s of [-1, 1]) {
    put(boardPosts, postGeo, woodMat, s * POST_X, PLINTH_H + postH * 0.5, 0);
    put(boardPosts, collarGeo, stoneMat, s * POST_X, PLINTH_H + 0.035, 0);
  }
  group.add(boardPosts);

  // 3. board_slot: strictly inside posts (inner span 1.70m), y = 0.95..2.05m
  const SLOT_W = 1.68;
  const SLOT_H = 1.1;
  const SLOT_CY = 1.5;
  const boardSlot = new THREE.Group();
  boardSlot.name = 'board_slot';
  put(boardSlot, tG(new THREE.BoxGeometry(SLOT_W, SLOT_H, 0.08)), woodDarkMat, 0, SLOT_CY, 0);
  const railGeo = tG(new THREE.BoxGeometry(SLOT_W, 0.07, 0.11));
  put(boardSlot, railGeo, woodMat, 0, 2.015, 0);
  put(boardSlot, railGeo, woodMat, 0, 0.985, 0);
  const faceGeo = tG(new THREE.PlaneGeometry(SLOT_W - 0.12, SLOT_H - 0.16));
  put(boardSlot, faceGeo, noticeMat, 0, SLOT_CY, 0.044);
  put(boardSlot, faceGeo, noticeMat, 0, SLOT_CY, -0.044, 0, Math.PI, 0);
  group.add(boardSlot);

  // 4. board_roof: overhanging pitched rain hood seated at POST_TOP_Y
  const boardRoof = new THREE.Group();
  boardRoof.name = 'board_roof';
  const roofW = 2.62;
  const slopeLen = 0.64;
  const slopeAng = 0.42;
  const drop = Math.sin(slopeAng) * (slopeLen * 0.5);
  const eaveZ = Math.cos(slopeAng) * (slopeLen * 0.5);
  const peakY = POST_TOP_Y + 0.08 + drop;
  put(boardRoof, tG(new THREE.BoxGeometry(2.14, 0.09, 0.16)), woodDarkMat, 0, POST_TOP_Y + 0.045, 0);
  const slopeGeo = tG(new THREE.BoxGeometry(roofW, 0.06, slopeLen));
  put(boardRoof, slopeGeo, roofMat, 0, peakY - drop * 0.5, eaveZ, slopeAng, 0, 0);
  put(boardRoof, slopeGeo, roofMat, 0, peakY - drop * 0.5, -eaveZ, -slopeAng, 0, 0);
  put(boardRoof, tG(new THREE.BoxGeometry(roofW + 0.04, 0.07, 0.09)), woodDarkMat, 0, peakY + 0.015, 0);
  group.add(boardRoof);

  // 5. board_hooks: local Object3D anchors at x = ±1.12m (no world Vector3)
  const boardHooks = new THREE.Group();
  boardHooks.name = 'board_hooks';
  const armGeo = tG(new THREE.BoxGeometry(0.16, 0.035, 0.035));
  const hookLeft = new THREE.Object3D();
  hookLeft.name = 'hook_left';
  hookLeft.position.set(-1.12, 1.98, 0);
  const hookRight = new THREE.Object3D();
  hookRight.name = 'hook_right';
  hookRight.position.set(1.12, 1.98, 0);
  put(boardHooks, armGeo, ironMat, -1.04, 1.98, 0);
  put(boardHooks, armGeo, ironMat, 1.04, 1.98, 0);
  boardHooks.add(hookLeft);
  boardHooks.add(hookRight);
  group.add(boardHooks);

  registerBuildingClearance?.(id, x, z, 2.4, 0.9, 0.45);
  scene?.add?.(group);

  let disposed = false;
  const setNoticeTexture = (tex) => {
    noticeMat.map = tex || undefined;
    const c = tex ? '#ffffff' : PALETTE.plaster;
    if (noticeMat.color?.set) noticeMat.color.set(c);
    else noticeMat.color = c;
    noticeMat.needsUpdate = true;
  };
  const setQuality = (tier = 'high') => {
    const cast = tier !== 'low';
    for (let i = 0; i < shadowCast.length; i++) shadowCast[i].castShadow = cast;
  };
  const init = () => {};
  const update = () => {};
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    scene?.remove?.(group);
    geos.forEach((g) => g.dispose?.());
    mats.forEach((m) => m.dispose?.());
    geos.length = 0;
    mats.length = 0;
  };

  group.dispose = dispose;
  group.userData = { id, groundY, plinthH: PLINTH_H, postTopY: POST_TOP_Y, dispose };
  return { group, hooks: { left: hookLeft, right: hookRight }, init, update, setQuality, setNoticeTexture, dispose };
}

export default buildPlazaBoard;
