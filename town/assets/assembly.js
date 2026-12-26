import * as anchors from './anchors.js';
import { WATER_BASE_Y, getNodeClearance, getBuildingClearance, getRiverCenterZ, getRiverHalfWidth, resolveSafeStandPos } from './anchors.js';
import { PALETTE, RESIDENT_META, getResidentName } from './palette.js';
import * as skyMod from './sky_dome.js';
import * as lightMod from './lighting.js';
import { applyDuskSun } from './lighting.js';
import { buildValleyTerrain } from './terrain.js';
import * as mtnMod from './mountains.js';
import * as waterMod from './river_water.js';
import { buildRiverBanks } from './river_banks.js';
import * as stoneMod from './river_stones.js';
import { buildRiverFoam } from './river_foam.js';
import * as plinthMod from './arch_plinth.js';
import * as wallsMod from './arch_walls.js';
import * as roofMod from './arch_roof.js';
import * as gableMod from './arch_gable.js';
import * as winMod from './arch_window.js';
import * as doorMod from './arch_door.js';
import * as porchMod from './arch_porch.js';
import * as chimMod from './arch_chimney.js';
import { buildRidgeGenerator } from './arch_generator.js';
import * as bDeckMod from './prop_bridge_deck.js';
import * as bRailMod from './prop_bridge_rail.js';
import * as pathMod from './prop_path.js';
import { scatterPines } from './prop_pine.js';
import * as bushMod from './prop_bush.js';
import { buildGrassTufts } from './prop_grass.js';
import * as lanternMod from './prop_lantern.js';
import { buildPlazaBoard } from './plaza_board.js';
import { buildChimneySmoke } from './chimney_smoke.js';
import { buildRiverRipples } from './river_ripples.js';
import { createCharRig } from './char_rig.js';
import { createIdleSway } from './idle_sway.js';
import { createTreeSway } from './tree_sway.js';
import { buildFloodRain } from './flood_rain.js';
import { buildRiverLeaves } from './river_leaves.js';
import { createLanternSway } from './lantern_sway.js';
import { createWalkBob } from './walk_bob.js';
import { buildAtmospherePack } from './atmosphere_pack.js';
import { createEnvIbl } from './env_ibl.js';
import { EXTRA_HOUSES, EXTRA_PLAZAS, EXTRA_LANTERNS, EXTRA_PATH_EDGES, EXTRA_ZONE_PROPS } from './expansion_specs.js';
import { buildZoneMarkers } from './prop_zone_markers.js';

const pick = (m, ns) => ns.map((n) => m[n]).find((v) => typeof v === 'function') || Object.values(m).find((v) => typeof v === 'function') || null;
const asObj = (r) => r?.group || r?.mesh || r?.root || (r?.isObject3D ? r : null);

function tryDispose(res, scene) {
  if (!res) return;
  const obj = asObj(res);
  if (obj && scene?.remove) scene.remove(obj);
  if (typeof res.dispose === 'function') { res.dispose(); return; }
  obj?.traverse?.((o) => {
    o.geometry?.dispose?.();
    if (Array.isArray(o.material)) o.material.forEach((m) => m?.dispose?.());
    else o.material?.dispose?.();
  });
}

function safeCall(fn, ...args) {
  try { return fn ? fn(...args) : null; }
  catch (e) { console.warn('[assembly] part mount fallback:', e?.message || e); return null; }
}

const SMOKE_HOUSE_IDS = new Set(['n_house_a', 'n_house_b']);
const HOUSE_SPECS = [
  { id: 'n_house_a', label: '树影小屋', x: -7.8, z: -4.8, w: 4.2, d: 3.4, h: 2.35, rotY: 0.42, roof: '#8f4f3c', chimney: true },
  { id: 'n_house_b', label: '溪边民居', x: 2.0, z: -7.2, w: 4.4, d: 3.6, h: 2.45, rotY: 0.08, roof: '#7c5340', chimney: true },
  { id: 'n_house_c', label: '南坡小筑', x: 7.4, z: -4.2, w: 4.0, d: 3.3, h: 2.3, rotY: -0.45, roof: '#985c42', chimney: false },
  { id: 'n_granary', label: '北岭粮仓', x: -8.6, z: 7.4, w: 4.8, d: 3.8, h: 2.7, rotY: 2.85, roof: '#6f5c43', chimney: false },
  { id: 'n_mill', label: '水车作坊', x: 5.8, z: 7.8, w: 4.6, d: 3.5, h: 2.6, rotY: -2.65, roof: '#5e564a', chimney: true },
  { id: 'n_pump', label: '抽水泵房', x: -1.8, z: 8.6, w: 3.4, d: 2.8, h: 2.1, rotY: 3.1, roof: '#4e6369', chimney: false },
  ...EXTRA_HOUSES,
];
const RESIDENT_SPAWNS = [
  { id: 'c_chen', x: 11.4, z: -13.0, rotY: -0.9 },
  { id: 'c_lin', x: -5.2, z: -3.1, rotY: 0.6 },
  { id: 'c_su', x: 0.6, z: -4.8, rotY: -0.3 },
  { id: 'c_ye', x: -2.2, z: -1.6, rotY: 0.1 },
  { id: 'c_zhou', x: 5.1, z: -2.4, rotY: -1.1 },
];

const _brZ = getRiverCenterZ(-2.2), _brHW = getRiverHalfWidth(-2.2) + 0.25;
const _fdZ = getRiverCenterZ(3.6), _fdHW = getRiverHalfWidth(3.6) + 0.25;
export const PATH_EDGES = [
  { from: 'n_plaza', to: 'n_house_a', bank: 'plus_z', points: [[0, 3.4], [-3.8, -0.4], [-7.8, -4.8]] },
  { from: 'n_plaza', to: 'n_house_c', bank: 'plus_z', points: [[0, 3.4], [3.6, -0.2], [7.4, -4.2]] },
  { from: 'n_plaza', to: 'n_granary', bank: 'plus_z', points: [[0, 3.4], [-4.4, 5.4], [-8.6, 7.4]] },
  { from: 'n_plaza', to: 'n_mill', bank: 'plus_z', points: [[0, 3.4], [3.2, 5.6], [5.8, 7.8]] },
  { from: 'n_plaza', to: 'n_pump', bank: 'plus_z', points: [[0, 3.4], [-0.9, 6.0], [-1.8, 8.6]] },
  { from: 'n_plaza', to: 'bridge_south', bank: 'plus_z', points: [[0, 3.4], [-1.2, -1.6], [-2.2, _brZ + _brHW]] },
  { from: 'n_plaza', to: 'ford_south', bank: 'plus_z', points: [[0, 3.4], [2.0, -1.4], [3.6, _fdZ + _fdHW]] },
  { from: 'bridge_north', to: 'n_gen', bank: 'minus_z', points: [[-2.2, _brZ - _brHW], [5.4, _brZ - _brHW - 0.8], [13.5, -11.5]] },
  { from: 'ford_north', to: 'n_gen', bank: 'minus_z', points: [[3.6, _fdZ - _fdHW], [8.8, _fdZ - _fdHW - 0.6], [13.5, -11.5]] },
  ...EXTRA_PATH_EDGES,
];


function collectWinMats(obj, out) {
  obj?.traverse?.((c) => {
    const m = c?.material;
    if (m && 'emissiveIntensity' in m && !out.includes(m)) out.push(m);
  });
}

function buildVillageHouse(THREE, cfg, regClearance, winMats, nodeClearance) {
  const g = new THREE.Group();
  g.name = `house_${cfg.id}`;
  g.position.set(cfg.x, anchors.sampleGroundY(cfg.x, cfg.z), cfg.z);
  g.rotation.y = cfg.rotY || 0;
  const pH = 0.42, roofH = Math.max(1.35, cfg.d * 0.45), overhang = 0.42;
  const seed = [...String(cfg.id)].reduce((a, c) => a + c.charCodeAt(0), 17);
  const plinth = asObj(safeCall(pick(plinthMod, ['buildPlinth', 'buildArchPlinth']), THREE, cfg.w, cfg.d, pH, seed));
  const walls = asObj(safeCall(pick(wallsMod, ['buildTimberWalls', 'buildArchWalls', 'buildWalls']), THREE, cfg.w, cfg.d, cfg.h, seed + 10));
  const roof = asObj(safeCall(pick(roofMod, ['buildPitchedRoof', 'buildArchRoof', 'buildRoof']), THREE, cfg.w, cfg.d, roofH, overhang, cfg.roof, seed + 20));
  const gable = asObj(safeCall(pick(gableMod, ['buildGableTrim', 'buildArchGable', 'buildGable']), THREE, cfg.w, cfg.d, roofH, overhang));
  const door = asObj(safeCall(pick(doorMod, ['buildTimberDoor', 'buildArchDoor', 'buildDoor']), THREE, 0.92, 1.82));
  const porch = asObj(safeCall(pick(porchMod, ['buildEntryPorch', 'buildArchPorch', 'buildPorch']), THREE, 2.0, 0.95, pH));
  if (plinth) g.add(plinth);
  if (walls) { walls.position.y = pH; g.add(walls); }
  if (roof) { roof.position.y = pH + cfg.h; g.add(roof); }
  if (gable) { gable.position.y = pH + cfg.h; g.add(gable); }
  if (door) { door.position.set(0, pH, cfg.d * 0.5 + 0.02); g.add(door); }
  if (porch) { porch.position.set(0, 0, cfg.d * 0.5); g.add(porch); }
  const winFn = pick(winMod, ['buildWarmWindow', 'buildArchWindow', 'buildWindow']);
  if (winFn) {
    for (const sx of [-1, 1]) {
      const wF = asObj(safeCall(winFn, THREE, 0.72, 0.84, 0.48));
      if (wF) { wF.position.set(sx * cfg.w * 0.3, pH + cfg.h * 0.54, cfg.d * 0.5 + 0.02); if (winMats) collectWinMats(wF, winMats); g.add(wF); }
      const wS = asObj(safeCall(winFn, THREE, 0.72, 0.84, 0.48));
      if (wS) { wS.position.set(sx * (cfg.w * 0.5 + 0.02), pH + cfg.h * 0.54, 0); wS.rotation.y = sx * Math.PI * 0.5; if (winMats) collectWinMats(wS, winMats); g.add(wS); }
    }
  }
  if (cfg.chimney) {
    const chim = asObj(safeCall(pick(chimMod, ['buildChimney', 'buildArchChimney']), THREE, 2.1, seed + 40));
    if (chim) { chim.position.set(cfg.w * 0.28, pH + cfg.h + 0.15, -cfg.d * 0.2); g.add(chim); }
  }
  const r = Math.max(cfg.w, cfg.d) * 0.56 + 0.55;
  if (nodeClearance) nodeClearance[cfg.id] = r;
  if (typeof regClearance === 'function') safeCall(regClearance, cfg.id, cfg.x, cfg.z, cfg.w, cfg.d, 0.55);
  return g;
}

export function mountRichValleyScene(THREE, scene, renderer, opts = {}) {
  const disposables = [];
  const waterY = opts.waterY ?? anchors.WATER_BASE_Y;
  const reg = (x) => { if (x) disposables.push(x); return x; };

  // 1. Environment
  const sky = reg(safeCall(pick(skyMod, ['buildMorningSkyDome']), THREE, scene));
  const envIbl = reg(safeCall(createEnvIbl, THREE, renderer, scene, sky?.textures));
  const lights = reg(safeCall(pick(lightMod, ['applyMorningLighting']), THREE, scene, renderer));
  const terrain = reg(buildValleyTerrain(THREE, scene));
  reg(safeCall(pick(mtnMod, ['buildRidgeMountains']), THREE, scene));
  const water = reg(safeCall(pick(waterMod, ['buildRiverWater']), THREE, scene, waterY));
  reg(buildRiverBanks(THREE, scene, 404));
  const stones = reg(safeCall(pick(stoneMod, ['buildSteppingStones']), THREE, scene, 6.5, waterY, 505));
  const foam = reg(buildRiverFoam(THREE, scene, waterY, 606));

  // 2. Architecture & village nodes
  const nodes = {}, winMats = [], nodeClearance = {};
  const housesGroup = new THREE.Group();
  housesGroup.name = 'village_houses';
  const regClearance = anchors.registerBuildingClearance;
  const smokeEmitters = [];
  for (const cfg of HOUSE_SPECS) {
    const h = buildVillageHouse(THREE, cfg, regClearance, winMats, nodeClearance);
    housesGroup.add(h);
    nodes[cfg.id] = { id: cfg.id, label: cfg.label, group: h, position: h.position };
    if (SMOKE_HOUSE_IDS.has(cfg.id)) {
      const rotY = cfg.rotY || 0, lx = cfg.w * 0.28, ly = 2.67 + cfg.h, lz = -cfg.d * 0.2;
      smokeEmitters.push({
        id: cfg.id,
        x: cfg.x + lx * Math.cos(rotY) + lz * Math.sin(rotY),
        y: anchors.sampleGroundY(cfg.x, cfg.z) + ly,
        z: cfg.z - lx * Math.sin(rotY) + lz * Math.cos(rotY),
      });
    }
  }
  scene?.add?.(housesGroup);
  const smoke = reg(safeCall(buildChimneySmoke, THREE, scene, smokeEmitters));

  const gx = 13.5, gz = -11.5;
  const generator = reg(buildRidgeGenerator(THREE, scene, { x: gx, y: anchors.sampleGroundY(gx, gz), z: gz }));
  if (typeof regClearance === 'function') safeCall(regClearance, 'n_gen', gx, gz, 2.5, 2.5, 0.5, 2.5);
  nodeClearance.n_gen = getNodeClearance('n_gen')?.radius ?? 2.5;
  nodes.n_gen = { id: 'n_gen', label: '山脊发电机', group: generator.group, position: generator.group.position };

  const fx = 3.6, fz = anchors.getRiverCenterZ(fx);
  const fordGroup = new THREE.Group();
  fordGroup.name = 'ford_pick_group';
  fordGroup.position.set(fx, waterY, fz);
  if (typeof THREE.Mesh === 'function' && typeof THREE.MeshStandardMaterial === 'function') {
    if (typeof THREE.PlaneGeometry === 'function') {
      const fPlaneG = new THREE.PlaneGeometry(2.6, 2.2);
      const fPlaneM = new THREE.MeshStandardMaterial({ color: '#8aa2a8', transparent: true, opacity: 0.01, depthWrite: false, roughness: 1, metalness: 0 });
      const fPlane = new THREE.Mesh(fPlaneG, fPlaneM);
      fPlane.rotation.x = -Math.PI * 0.5;
      fPlane.position.y = 0.04;
      fordGroup.add(fPlane);
      disposables.push(fPlaneG, fPlaneM);
    }
    if (typeof THREE.BoxGeometry === 'function') {
      const px = fx + 0.95, pz = fz + 0.85;
      const bedY = anchors.sampleGroundY(px, pz);
      const localBedY = bedY - waterY;
      const fBottomY = localBedY - 0.18;
      const fPostH = Math.max(0.85, 0.58 - fBottomY);
      const fPostG = new THREE.BoxGeometry(0.12, fPostH, 0.12);
      const fPostM = new THREE.MeshStandardMaterial({ color: '#7d5a3b', roughness: 0.85, metalness: 0 });
      const fPost = new THREE.Mesh(fPostG, fPostM);
      fPost.name = 'ford_marker_post';
      fPost.position.set(0.95, fBottomY + fPostH * 0.5, 0.85);
      fordGroup.add(fPost);
      disposables.push(fPostG, fPostM);
      if (typeof THREE.CylinderGeometry === 'function') {
        const fBaseG = new THREE.CylinderGeometry(0.18, 0.24, 0.26, 8);
        const fBaseM = new THREE.MeshStandardMaterial({ color: '#7b7870', roughness: 0.92, metalness: 0 });
        const fBase = new THREE.Mesh(fBaseG, fBaseM);
        fBase.name = 'ford_marker_base';
        fBase.position.set(0.95, localBedY + 0.02, 0.85);
        fordGroup.add(fBase);
        disposables.push(fBaseG, fBaseM);
      }
    }
  }
  scene?.add?.(fordGroup);
  disposables.push(fordGroup);
  nodes.n_ford = { id: 'n_ford', label: '易淹浅滩渡口', group: fordGroup, position: fordGroup.position };

  // Plaza notice board anchored explicitly on south bank matching NODE_POS.n_plaza (0, 3.4)
  const plazaBoard = reg(safeCall(buildPlazaBoard, THREE, scene, { id: 'n_plaza', x: 0, z: 3.4 }));
  if (plazaBoard?.group) {
    nodes.n_plaza = { id: 'n_plaza', label: '公告广场', group: plazaBoard.group, position: plazaBoard.group.position };
  }
  if (Array.isArray(EXTRA_PLAZAS)) {
    for (const pz of EXTRA_PLAZAS) {
      const pw = pz.w || 2.6, pd = pz.d || 2.6;
      const pzG = new THREE.Group();
      pzG.name = `plaza_${pz.id}`;
      pzG.position.set(pz.x, anchors.sampleGroundY(pz.x, pz.z), pz.z);
      if (THREE.Mesh && THREE.BoxGeometry && THREE.MeshStandardMaterial) {
        const bG = new THREE.BoxGeometry(pw, 0.14, pd);
        const bM = new THREE.MeshStandardMaterial({ color: '#807c72', roughness: 0.94, metalness: 0 });
        const bMesh = new THREE.Mesh(bG, bM);
        bMesh.position.y = 0.03;
        bMesh.receiveShadow = true;
        const tG = new THREE.BoxGeometry(Math.max(1, pw - 0.52), 0.08, Math.max(1, pd - 0.52));
        const tM = new THREE.MeshStandardMaterial({ color: '#9f9a8d', roughness: 0.88, metalness: 0 });
        const tMesh = new THREE.Mesh(tG, tM);
        tMesh.position.y = 0.1;
        tMesh.receiveShadow = true;
        pzG.add(bMesh, tMesh);
        disposables.push(bG, bM, tG, tM);
      }
      scene?.add?.(pzG);
      disposables.push(pzG);
      nodeClearance[pz.id] = Math.max(pw, pd) * 0.5 + 0.4;
      nodes[pz.id] = { id: pz.id, label: pz.label || pz.id, group: pzG, position: pzG.position };
    }
  }
  const setNoticeTexture = (texOrCanvas) => plazaBoard?.setNoticeTexture?.(texOrCanvas);
  const setNoticeData = (data) => plazaBoard?.setNoticeData?.(data);

  // 3. Bridge spanning curved river at x = -2.2
  const bx = -2.2, bz = anchors.getRiverCenterZ(bx);
  const bw = Math.max(2.4, anchors.getRiverHalfWidth(bx) * 2 + 1.8);
  const bridge = new THREE.Group();
  bridge.name = 'valley_bridge';
  bridge.position.set(bx, waterY + 0.72, bz);
  const deckRes = safeCall(pick(bDeckMod, ['buildBridgeDeck']), THREE, bw, 2.2, 0.36);
  const deck = asObj(deckRes);
  if (deck) { bridge.add(deck); disposables.push(deckRes); }
  if (deckRes && typeof deckRes.getDeckY === 'function') {
    const railRes = safeCall(pick(bRailMod, ['buildBridgeHandrail']), THREE, deckRes, 0.85);
    const rail = asObj(railRes);
    if (rail) { bridge.add(rail); disposables.push(railRes); }
  }
  scene?.add?.(bridge);
  nodes.n_bridge = { id: 'n_bridge', label: '窄木桥', group: bridge, position: bridge.position };

  const rippleSpots = [
    { x: bx, z: bz - bw * 0.28 },
    { x: bx, z: bz + bw * 0.28 },
    ...(Array.isArray(stones?.positions) ? stones.positions.filter((_, i) => i % 2 === 0).slice(0, 3).map((p) => ({ x: p.x, z: p.z })) : []),
  ];
  const ripples = reg(safeCall(buildRiverRipples, THREE, scene, rippleSpots, { waterY, floodRise: anchors.FLOOD_RISE }));

  const bldgIds = [...HOUSE_SPECS.map((h) => h.id), 'n_gen'];
  const isPathBlocked = (px, pz) => bldgIds.some((id) => {
    const b = getBuildingClearance(id);
    return b && px > b.x - b.w * 0.5 && px < b.x + b.w * 0.5 && pz > b.z - b.d * 0.5 && pz < b.z + b.d * 0.5;
  });
  const path = safeCall(pick(pathMod, ['buildStonePath']), THREE, PATH_EDGES, 1.15, 606, { waterBaseY: WATER_BASE_Y, isBlocked: isPathBlocked });
  const pathObj = asObj(path);
  if (pathObj && !pathObj.parent && scene?.add) scene.add(pathObj);
  reg(path);

  const pines = reg(scatterPines(THREE, scene, 28, 707));
  const treeSway = reg(safeCall(createTreeSway, pines?.swayTargets || pines?.group?.children || []));
  const rain = reg(safeCall(buildFloodRain, THREE, scene));
  const leaves = reg(safeCall(buildRiverLeaves, THREE, scene));
  reg(safeCall(pick(bushMod, ['scatterBushes']), THREE, scene, 26, 505));
  const grass = reg(buildGrassTufts(THREE, scene, 420, 909));

  // Single-point atmosphere registry (all 27 modules, globalThis aliases & aitown:dusk owned by atmoPack)
  const atmoPack = reg(safeCall(buildAtmospherePack, THREE, scene));

  // Orthogonal overlay atmosphere state (flood / blackout / dusk never overwrite each other)
  const atmoState = { flood: false, blackout: false, dusk: Boolean(typeof globalThis !== 'undefined' && globalThis.__aiTownDusk) };
  let riverLvl = 0;
  const legacyMode = () => (atmoState.flood ? 'flood' : (atmoState.blackout ? 'blackout' : 'normal'));

  const syncMode = () => {
    const mode = legacyMode();
    smoke?.setMode?.(mode);
    ripples?.setMode?.(mode);
    treeSway?.setMode?.(mode);
    rain?.setMode?.(mode);
    leaves?.setMode?.(mode);
    lanternSway?.setMode?.(mode);
    atmoPack?.setState?.(atmoState);
  };

  const setDusk = (f) => {
    atmoState.dusk = Boolean(f);
    const dRes = safeCall(applyDuskSun, lights, atmoState.dusk, scene);
    if (dRes && Number.isFinite(dRes.targetWinEmissive)) setWindowEmissive(dRes.targetWinEmissive);
    plazaBoard?.setDusk?.(atmoState.dusk);
    sky?.setDusk?.(atmoState.dusk);
    envIbl?.setDusk?.(atmoState.dusk);
    for (let i = 0; i < lanterns.length; i++) { lanterns[i]?.setDusk?.(atmoState.dusk); lanterns[i]?.setLit?.(!atmoState.blackout); }
    atmoPack?.setState?.(atmoState);
  };

  // Lantern posts (max 2 real point lights)
  const lanternFn = pick(lanternMod, ['buildLanternPost']);
  const lanterns = [];
  if (lanternFn) {
    for (const lc of [
      { x: bx - 1.4, z: bz - bw * 0.52, light: true },
      { x: bx + 1.4, z: bz + bw * 0.52, light: true },
      { x: -4.4, z: -3.0, light: false },
      { x: 4.6, z: -2.8, light: false },
      ...(Array.isArray(EXTRA_LANTERNS) ? EXTRA_LANTERNS.map((l) => ({ x: l.x, z: l.z, light: false })) : []),
    ]) {
      const lp = safeCall(lanternFn, THREE, 2.7, lc.light);
      const lObj = asObj(lp);
      if (lObj && !lObj.parent && scene?.add) { const sp = resolveSafeStandPos(lc.x, lc.z, 0.45); lObj.position.set(sp.x, anchors.sampleGroundY(sp.x, sp.z), sp.z); scene.add(lObj); }
      if (lp) { lanterns.push(lp); disposables.push(lp); }
    }
  }
  const lanternSway = reg(safeCall(createLanternSway, lanterns));
  const zoneMarkers = reg(safeCall(buildZoneMarkers, THREE, scene, EXTRA_ZONE_PROPS, anchors.sampleGroundY));

  // 4. Residents
  const residents = {};
  for (const sp of RESIDENT_SPAWNS) {
    const rig = createCharRig(THREE, sp.id);
    rig.placeAt(sp.x, sp.z);
    rig.root.rotation.y = sp.rotY || 0;
    scene?.add?.(rig.root);
    residents[sp.id] = rig;
  }
  const idleSway = reg(safeCall(createIdleSway, residents));
  const walkBob = reg(safeCall(createWalkBob, Object.values(residents).map((r) => r?.root || r)));

  const update = (t = 0) => {
    water?.update?.(t); foam?.update?.(t); generator?.update?.(t); grass?.update?.(t); sky?.update?.(t);
    for (let i = 0; i < lanterns.length; i++) lanterns[i]?.update?.(t);
    smoke?.update?.(t); ripples?.update?.(t); plazaBoard?.update?.(t);
    const rList = Object.values(residents);
    for (let i = 0; i < rList.length; i++) rList[i].update(t, rList[i].root.userData.speed || 0);
    idleSway?.update?.(t); treeSway?.update?.(t); pines?.syncSway?.(); rain?.update?.(t); leaves?.update?.(t);
    lanternSway?.update?.(t); walkBob?.update?.(t);
    atmoPack?.update?.(t);
  };

  const setRiverLevel = (level = 0) => {
    riverLvl = Number(level) || 0;
    atmoState.flood = riverLvl > 0.5;
    water?.setLevel?.(level); foam?.setLevel?.(level);
    syncMode();
    ripples?.setLevel?.(level); leaves?.setLevel?.(level);
    atmoPack?.setLevel?.(level);
  };

  const setInfraOk = (ok = true) => {
    atmoState.blackout = !ok;
    generator?.setStatus?.(Boolean(ok));
    plazaBoard?.setInfraOk?.(Boolean(ok));
    for (let i = 0; i < lanterns.length; i++) lanterns[i]?.setLit?.(!atmoState.blackout);
    syncMode();
  };

  const setWindowEmissive = (intensity = 0.48) => {
    const n = Number(intensity), v = Math.max(0, Math.min(1.5, Number.isFinite(n) ? n : 0));
    for (let i = 0; i < winMats.length; i++) {
      const m = winMats[i];
      if (m && !m.disposed && !m.userData?.disposed && 'emissiveIntensity' in m) m.emissiveIntensity = v;
    }
  };

  const getAtmoState = () => ({ ...atmoState });
  const atmoApi = {
    getState: getAtmoState,
    setState: (p = {}) => { for (const k of ['flood', 'blackout', 'dusk']) if (p && k in p) atmoState[k] = Boolean(p[k]); syncMode(); return getAtmoState(); },
    setMode: (m) => { atmoState.flood = m === 'flood'; atmoState.blackout = m === 'blackout'; syncMode(); },
    setDusk, setLevel: setRiverLevel,
  };
  if (typeof globalThis !== 'undefined') globalThis.AiTownAtmo = atmoApi;

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (typeof globalThis !== 'undefined' && globalThis.AiTownAtmo === atmoApi) delete globalThis.AiTownAtmo;
    disposables.forEach((d) => tryDispose(d, scene));
    tryDispose(housesGroup, scene);
    scene?.remove?.(bridge);
    Object.values(residents).forEach((r) => {
      if (r?.root && scene?.remove) scene.remove(r.root);
      if (typeof r?.dispose === 'function') r.dispose();
      else if (typeof r?.root?.dispose === 'function') r.root.dispose();
      else if (r?.root) tryDispose(r.root, null);
    });
    for (const m of winMats) if (m) m.disposed = true;
    winMats.length = 0;
  };

  void PALETTE; void RESIDENT_META; void getResidentName;
  return {
    residents, idleSway, walkBob, treeSway, rain, leaves, lanternSway,
    atmoPack, plazaBoard, setNoticeTexture, setNoticeData, setDusk, getAtmoState,
    nodes, bridge, water, foam, generator, grass, lights, smoke, ripples,
    nodeClearance, PATH_EDGES, path, sampleGroundY: anchors.sampleGroundY, resolveSafeStandPos,
    setWindowEmissive, update, setRiverLevel, setInfraOk, dispose,
  };
}
