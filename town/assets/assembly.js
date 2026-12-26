import * as anchors from './anchors.js';
import { PALETTE, RESIDENT_META, getResidentName } from './palette.js';
import * as skyMod from './sky_dome.js';
import * as lightMod from './lighting.js';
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
import { buildChimneySmoke } from './chimney_smoke.js';
import { buildRiverRipples } from './river_ripples.js';
import { createCharRig } from './char_rig.js';
import { createIdleSway } from './idle_sway.js';
import { createTreeSway } from './tree_sway.js';
import { buildFloodRain } from './flood_rain.js';
import { buildFireflies } from './fireflies.js';
import { buildRiverLeaves } from './river_leaves.js';
import { createLanternSway } from './lantern_sway.js';
import { createWalkBob } from './walk_bob.js';
import { buildWeatherFog } from './weather_fog.js';
import { buildSkyTint } from './sky_tint.js';
import { buildBirdGlide } from './bird_glide.js';
import { buildCloudDrift } from './cloud_drift.js';
import { buildWindowGlow } from './window_glow.js';
import { buildWaterGlint } from './water_glint.js';
import { buildStarField } from './star_field.js';
import { buildPuddleRipples } from './puddle_ripples.js';
import { buildMoonDisc } from './moon_disc.js';
import { buildReedSway } from './reed_sway.js';
import { buildBridgeMist } from './bridge_mist.js';
import { buildFlowerSway } from './flower_sway.js';
import { buildBridgeFoam } from './bridge_foam.js';
import { buildChimneyEmbers } from './chimney_embers.js';
import { buildPathPebbles } from './path_pebbles.js';
import { buildMothFlutter } from './moth_flutter.js';
import { buildDewSparkle } from './dew_sparkle.js';
import { buildWindStreaks } from './wind_streaks.js';
import { buildPondDragonfly } from './pond_dragonfly.js';
import { buildDustMotes } from './dust_motes.js';
import { buildButterflies } from './butterflies.js';
import { buildRainSplashes } from './rain_splashes.js';
import { buildAtmospherePack } from './atmosphere_pack.js';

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
];

const RESIDENT_SPAWNS = [
  { id: 'c_chen', x: 11.4, z: -13.0, rotY: -0.9 },
  { id: 'c_lin', x: -5.2, z: -3.1, rotY: 0.6 },
  { id: 'c_su', x: 0.6, z: -4.8, rotY: -0.3 },
  { id: 'c_ye', x: -2.2, z: -1.6, rotY: 0.1 },
  { id: 'c_zhou', x: 5.1, z: -2.4, rotY: -1.1 },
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
  const gy = anchors.sampleGroundY(cfg.x, cfg.z);
  g.position.set(cfg.x, gy, cfg.z);
  g.rotation.y = cfg.rotY || 0;

  const pH = 0.42;
  const roofH = Math.max(1.35, cfg.d * 0.45);
  const overhang = 0.42;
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

  // Register clearance so residents never clip inside cottages
  const r = Math.max(cfg.w, cfg.d) * 0.56 + 0.55;
  if (nodeClearance) nodeClearance[cfg.id] = r;
  if (typeof regClearance === 'function') {
    safeCall(regClearance, cfg.id, cfg.x, cfg.z, r);
  }
  return g;
}

export function mountRichValleyScene(THREE, scene, renderer, opts = {}) {
  const disposables = [];
  const waterY = opts.waterY ?? -0.18;

  // 1. Environment
  const sky = safeCall(pick(skyMod, ['buildMorningSkyDome']), THREE, scene);
  if (sky) disposables.push(sky);

  const lights = safeCall(pick(lightMod, ['applyMorningLighting']), THREE, scene, renderer);
  if (lights) disposables.push(lights);

  const terrain = buildValleyTerrain(THREE, scene);
  disposables.push(terrain);

  const mountains = safeCall(pick(mtnMod, ['buildRidgeMountains']), THREE, scene);
  if (mountains) disposables.push(mountains);

  const water = safeCall(pick(waterMod, ['buildRiverWater']), THREE, scene, waterY);
  if (water) disposables.push(water);

  const banks = buildRiverBanks(THREE, scene, 404);
  disposables.push(banks);

  const stones = safeCall(pick(stoneMod, ['buildSteppingStones']), THREE, scene, 6.5, waterY, 505);
  if (stones) disposables.push(stones);

  const foam = buildRiverFoam(THREE, scene, waterY, 606);
  disposables.push(foam);

  // 2. Architecture & village nodes
  const nodes = {};
  const winMats = [];
  const nodeClearance = {};
  const housesGroup = new THREE.Group();
  housesGroup.name = 'village_houses';
  const regClearance = anchors.registerBuildingClearance;

  const smokeEmitters = [];
  for (const cfg of HOUSE_SPECS) {
    const h = buildVillageHouse(THREE, cfg, regClearance, winMats, nodeClearance);
    housesGroup.add(h);
    nodes[cfg.id] = { id: cfg.id, label: cfg.label, group: h, position: h.position };
    if (SMOKE_HOUSE_IDS.has(cfg.id)) {
      const rotY = cfg.rotY || 0;
      const lx = cfg.w * 0.28, ly = 0.42 + cfg.h + 0.15 + 2.1, lz = -cfg.d * 0.2;
      const gy = anchors.sampleGroundY(cfg.x, cfg.z);
      smokeEmitters.push({
        id: cfg.id,
        x: cfg.x + lx * Math.cos(rotY) + lz * Math.sin(rotY),
        y: gy + ly,
        z: cfg.z - lx * Math.sin(rotY) + lz * Math.cos(rotY),
      });
    }
  }
  scene?.add?.(housesGroup);
  const smoke = safeCall(buildChimneySmoke, THREE, scene, smokeEmitters);
  if (smoke) disposables.push(smoke);

  const gx = 13.5, gz = -11.5;
  const generator = buildRidgeGenerator(THREE, scene, { x: gx, y: anchors.sampleGroundY(gx, gz), z: gz });
  nodeClearance.n_gen = 2.5;
  if (typeof regClearance === 'function') safeCall(regClearance, 'n_gen', gx, gz, nodeClearance.n_gen);
  nodes.n_gen = { id: 'n_gen', label: '山脊发电机', group: generator.group, position: generator.group.position };
  disposables.push(generator);

  const fx = 3.6;
  const fz = anchors.getRiverCenterZ(fx);
  nodes.n_ford = { id: 'n_ford', label: '易淹浅滩渡口', position: { x: fx, y: waterY, z: fz } };

  // 3. Bridge spanning the curved river at x = -2.2
  const bx = -2.2;
  const bz = anchors.getRiverCenterZ(bx);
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

  const rippleSpots = [
    { x: bx, z: bz - bw * 0.28 },
    { x: bx, z: bz + bw * 0.28 },
    ...(Array.isArray(stones?.positions)
      ? stones.positions.filter((_, i) => i % 2 === 0).slice(0, 3).map((p) => ({ x: p.x, z: p.z }))
      : []),
  ];
  const ripples = safeCall(buildRiverRipples, THREE, scene, rippleSpots, { waterY, floodRise: 0.42 });
  if (ripples) disposables.push(ripples);

  // Stone paths connecting plaza, bridge approaches, and cottages (routed around n_house_b footprint)
  const path = safeCall(pick(pathMod, ['buildStonePath']), THREE, [
    { x: -7.2, z: -2.4 }, { x: -4.8, z: -3.6 }, { x: -4.8, z: -8.6 },
    { x: bx, z: bz - bw * 0.52 }, { x: bx - 2.6, z: bz + bw * 0.52 },
    { x: -4.6, z: -4.0 }, { x: -1.8, z: -3.2 }, { x: -1.8, z: 6.4 },
    { x: 4.8, z: 5.6 },
  ], 1.15, 606);
  const pathObj = asObj(path);
  if (pathObj && !pathObj.parent && scene?.add) scene.add(pathObj);
  if (path) disposables.push(path);

  const pines = scatterPines(THREE, scene, 28, 707);
  disposables.push(pines);
  const treeSway = safeCall(createTreeSway, pines?.group?.children || []);
  if (treeSway) disposables.push(treeSway);

  const rain = safeCall(buildFloodRain, THREE, scene);
  if (rain) disposables.push(rain);

  const fireflies = safeCall(buildFireflies, THREE, scene);
  if (fireflies) disposables.push(fireflies);
  const weatherFog = safeCall(buildWeatherFog, THREE, scene);
  if (weatherFog) disposables.push(weatherFog);
  const skyTint = safeCall(buildSkyTint, THREE, scene);
  if (skyTint) disposables.push(skyTint);
  const birds = safeCall(buildBirdGlide, THREE, scene);
  if (birds) disposables.push(birds);
  const clouds = safeCall(buildCloudDrift, THREE, scene);
  if (clouds) disposables.push(clouds);
  const windowGlow = safeCall(buildWindowGlow, THREE, scene);
  if (windowGlow) disposables.push(windowGlow);
  const waterGlint = safeCall(buildWaterGlint, THREE, scene);
  if (waterGlint) disposables.push(waterGlint);
  const stars = safeCall(buildStarField, THREE, scene);
  if (stars) disposables.push(stars);
  const puddles = safeCall(buildPuddleRipples, THREE, scene);
  if (puddles) disposables.push(puddles);
  const moon = safeCall(buildMoonDisc, THREE, scene);
  if (moon) disposables.push(moon);
  const reeds = safeCall(buildReedSway, THREE, scene);
  if (reeds) disposables.push(reeds);
  const bridgeMist = safeCall(buildBridgeMist, THREE, scene);
  if (bridgeMist) disposables.push(bridgeMist);
  const flowers = safeCall(buildFlowerSway, THREE, scene);
  if (flowers) disposables.push(flowers);
  const bridgeFoam = safeCall(buildBridgeFoam, THREE, scene);
  if (bridgeFoam) disposables.push(bridgeFoam);
  const embers = safeCall(buildChimneyEmbers, THREE, scene);
  if (embers) disposables.push(embers);
  const pebbles = safeCall(buildPathPebbles, THREE, scene);
  if (pebbles) disposables.push(pebbles);
  const moths = safeCall(buildMothFlutter, THREE, scene);
  if (moths) disposables.push(moths);
  const dew = safeCall(buildDewSparkle, THREE, scene);
  if (dew) disposables.push(dew);
  const windStreaks = safeCall(buildWindStreaks, THREE, scene);
  if (windStreaks) disposables.push(windStreaks);
  const dragonflies = safeCall(buildPondDragonfly, THREE, scene);
  if (dragonflies) disposables.push(dragonflies);
  const dustMotes = safeCall(buildDustMotes, THREE, scene);
  if (dustMotes) disposables.push(dustMotes);
  const butterflies = safeCall(buildButterflies, THREE, scene);
  if (butterflies) disposables.push(butterflies);
  const rainSplashes = safeCall(buildRainSplashes, THREE, scene);
  if (rainSplashes) disposables.push(rainSplashes);
  const atmoPack = safeCall(buildAtmospherePack, THREE, scene);
  if (atmoPack) disposables.push(atmoPack);
  const setDusk = (f) => {
    const flag = Boolean(f);
    fireflies?.setDusk?.(flag);
    weatherFog?.setDusk?.(flag);
    skyTint?.setDusk?.(flag);
    clouds?.setDusk?.(flag);
    windowGlow?.setDusk?.(flag);
    waterGlint?.setDusk?.(flag);
    stars?.setDusk?.(flag);
    moon?.setDusk?.(flag);
    bridgeMist?.setDusk?.(flag);
    embers?.setDusk?.(flag);
    moths?.setDusk?.(flag);
    dew?.setDusk?.(flag);
    dragonflies?.setDusk?.(flag);
    dustMotes?.setDusk?.(flag);
    butterflies?.setDusk?.(flag);
    atmoPack?.setDusk?.(flag);
  };
  const onDusk = (e) => setDusk(e?.detail?.dusk);
  if (typeof globalThis !== 'undefined') {
    if (fireflies) globalThis.AiTownFireflies = fireflies;
    if (weatherFog) globalThis.AiTownFog = weatherFog;
    if (skyTint) globalThis.AiTownSky = skyTint;
    if (clouds) globalThis.AiTownClouds = clouds;
    if (windowGlow) globalThis.AiTownWinGlow = windowGlow;
    if (waterGlint) globalThis.AiTownGlint = waterGlint;
    if (stars) globalThis.AiTownStars = stars;
    if (puddles) globalThis.AiTownPuddles = puddles;
    if (moon) globalThis.AiTownMoon = moon;
    if (reeds) globalThis.AiTownReeds = reeds;
    if (bridgeMist) globalThis.AiTownBridgeMist = bridgeMist;
    if (flowers) globalThis.AiTownFlowers = flowers;
    if (bridgeFoam) globalThis.AiTownBridgeFoam = bridgeFoam;
    if (embers) globalThis.AiTownEmbers = embers;
    if (pebbles) globalThis.AiTownPebbles = pebbles;
    if (moths) globalThis.AiTownMoths = moths;
    if (dew) globalThis.AiTownDew = dew;
    if (windStreaks) globalThis.AiTownWindStreaks = windStreaks;
    if (dragonflies) globalThis.AiTownDragonflies = dragonflies;
    if (dustMotes) globalThis.AiTownDustMotes = dustMotes;
    if (butterflies) globalThis.AiTownButterflies = butterflies;
    if (rainSplashes) globalThis.AiTownRainSplashes = rainSplashes;
    if (globalThis.__aiTownDusk) setDusk(true);
    if (typeof globalThis.addEventListener === 'function') globalThis.addEventListener('aitown:dusk', onDusk);
  }

  const leaves = safeCall(buildRiverLeaves, THREE, scene);
  if (leaves) disposables.push(leaves);

  const bushes = safeCall(pick(bushMod, ['scatterBushes']), THREE, scene, 26, 505);
  if (bushes) disposables.push(bushes);

  const grass = buildGrassTufts(THREE, scene, 420, 909);
  disposables.push(grass);

  // Lantern posts (strictly max 2 with real point lights)
  const lanternFn = pick(lanternMod, ['buildLanternPost']);
  const lanternCoords = [
    { x: bx - 1.4, z: bz - bw * 0.52, light: true },
    { x: bx + 1.4, z: bz + bw * 0.52, light: true },
    { x: -4.4, z: -3.0, light: false },
    { x: 4.6, z: -2.8, light: false },
  ];
  const lanterns = [];
  if (lanternFn) {
    for (const lc of lanternCoords) {
      const lp = safeCall(lanternFn, THREE, 2.7, lc.light);
      const lObj = asObj(lp);
      if (lObj && !lObj.parent && scene?.add) {
        lObj.position.set(lc.x, anchors.sampleGroundY(lc.x, lc.z), lc.z);
        scene.add(lObj);
      }
      if (lp) { lanterns.push(lp); disposables.push(lp); }
    }
  }
  const lanternSway = safeCall(createLanternSway, lanterns);
  if (lanternSway) disposables.push(lanternSway);

  // 4. Residents
  const residents = {};
  for (const sp of RESIDENT_SPAWNS) {
    const rig = createCharRig(THREE, sp.id);
    rig.placeAt(sp.x, sp.z);
    rig.root.rotation.y = sp.rotY || 0;
    scene?.add?.(rig.root);
    residents[sp.id] = rig;
  }
  const idleSway = safeCall(createIdleSway, residents);
  if (idleSway) disposables.push(idleSway);
  const walkBob = safeCall(createWalkBob, Object.values(residents).map((r) => r?.root || r));
  if (walkBob) disposables.push(walkBob);

  const update = (t = 0) => {
    water?.update?.(t);
    foam?.update?.(t);
    generator?.update?.(t);
    grass?.update?.(t);
    sky?.update?.(t);
    for (let i = 0; i < lanterns.length; i++) lanterns[i]?.update?.(t);
    smoke?.update?.(t);
    ripples?.update?.(t);
    const rList = Object.values(residents);
    for (let i = 0; i < rList.length; i++) rList[i].update(t, rList[i].root.userData.speed || 0);
    idleSway?.update?.(t);
    treeSway?.update?.(t);
    rain?.update?.(t);
    fireflies?.update?.(t);
    leaves?.update?.(t);
    lanternSway?.update?.(t);
    walkBob?.update?.(t);
    birds?.update?.(t);
    clouds?.update?.(t);
    waterGlint?.update?.(t);
    stars?.update?.(t);
    puddles?.update?.(t);
    reeds?.update?.(t);
    bridgeMist?.update?.(t);
    flowers?.update?.(t);
    bridgeFoam?.update?.(t);
    embers?.update?.(t);
    moths?.update?.(t);
    dew?.update?.(t);
    windStreaks?.update?.(t);
    dragonflies?.update?.(t);
    dustMotes?.update?.(t);
    butterflies?.update?.(t);
    rainSplashes?.update?.(t);
    atmoPack?.update?.(t);
  };

  let infraOk = true;
  let riverLvl = 0;
  const syncSmokeMode = () => {
    const mode = riverLvl > 0.5 ? 'flood' : (!infraOk ? 'blackout' : 'normal');
    smoke?.setMode?.(mode);
    ripples?.setMode?.(mode);
    treeSway?.setMode?.(mode);
    rain?.setMode?.(mode);
    fireflies?.setMode?.(mode);
    leaves?.setMode?.(mode);
    lanternSway?.setMode?.(mode);
    weatherFog?.setMode?.(mode);
    skyTint?.setMode?.(mode);
    birds?.setMode?.(mode);
    clouds?.setMode?.(mode);
    windowGlow?.setMode?.(mode);
    waterGlint?.setMode?.(mode);
    stars?.setMode?.(mode);
    puddles?.setMode?.(mode);
    moon?.setMode?.(mode);
    reeds?.setMode?.(mode);
    bridgeMist?.setMode?.(mode);
    flowers?.setMode?.(mode);
    bridgeFoam?.setMode?.(mode);
    embers?.setMode?.(mode);
    pebbles?.setMode?.(mode);
    moths?.setMode?.(mode);
    dew?.setMode?.(mode);
    windStreaks?.setMode?.(mode);
    dragonflies?.setMode?.(mode);
    dustMotes?.setMode?.(mode);
    butterflies?.setMode?.(mode);
    rainSplashes?.setMode?.(mode);
    atmoPack?.setMode?.(mode);
  };

  const setRiverLevel = (level = 0) => {
    riverLvl = Number(level) || 0;
    water?.setLevel?.(level);
    foam?.setLevel?.(level);
    syncSmokeMode();
    ripples?.setLevel?.(level);
    leaves?.setLevel?.(level);
    waterGlint?.setLevel?.(level);
    bridgeMist?.setLevel?.(level);
    bridgeFoam?.setLevel?.(level);
    atmoPack?.setLevel?.(level);
  };

  const setInfraOk = (ok = true) => {
    infraOk = Boolean(ok);
    generator?.setStatus?.(ok);
    for (let i = 0; i < lanterns.length; i++) lanterns[i]?.setLit?.(infraOk);
    syncSmokeMode();
  };

  const setWindowEmissive = (intensity = 0.48) => {
    const n = Number(intensity);
    const v = Math.max(0, Math.min(1.5, Number.isFinite(n) ? n : 0));
    for (let i = 0; i < winMats.length; i++) {
      const m = winMats[i];
      if (!m || m.disposed || m.userData?.disposed) continue;
      if ('emissiveIntensity' in m) m.emissiveIntensity = v;
    }
  };

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (typeof globalThis !== 'undefined') {
      if (typeof globalThis.removeEventListener === 'function') globalThis.removeEventListener('aitown:dusk', onDusk);
      if (fireflies && globalThis.AiTownFireflies === fireflies) globalThis.AiTownFireflies = undefined;
      if (weatherFog && globalThis.AiTownFog === weatherFog) globalThis.AiTownFog = undefined;
      if (skyTint && globalThis.AiTownSky === skyTint) globalThis.AiTownSky = undefined;
      if (clouds && globalThis.AiTownClouds === clouds) globalThis.AiTownClouds = undefined;
      if (windowGlow && globalThis.AiTownWinGlow === windowGlow) globalThis.AiTownWinGlow = undefined;
      if (waterGlint && globalThis.AiTownGlint === waterGlint) globalThis.AiTownGlint = undefined;
      if (stars && globalThis.AiTownStars === stars) globalThis.AiTownStars = undefined;
      if (puddles && globalThis.AiTownPuddles === puddles) globalThis.AiTownPuddles = undefined;
      if (moon && globalThis.AiTownMoon === moon) globalThis.AiTownMoon = undefined;
      if (reeds && globalThis.AiTownReeds === reeds) globalThis.AiTownReeds = undefined;
      if (bridgeMist && globalThis.AiTownBridgeMist === bridgeMist) globalThis.AiTownBridgeMist = undefined;
      if (flowers && globalThis.AiTownFlowers === flowers) globalThis.AiTownFlowers = undefined;
      if (bridgeFoam && globalThis.AiTownBridgeFoam === bridgeFoam) globalThis.AiTownBridgeFoam = undefined;
      if (embers && globalThis.AiTownEmbers === embers) globalThis.AiTownEmbers = undefined;
      if (pebbles && globalThis.AiTownPebbles === pebbles) globalThis.AiTownPebbles = undefined;
      if (moths && globalThis.AiTownMoths === moths) globalThis.AiTownMoths = undefined;
      if (dew && globalThis.AiTownDew === dew) globalThis.AiTownDew = undefined;
      if (windStreaks && globalThis.AiTownWindStreaks === windStreaks) globalThis.AiTownWindStreaks = undefined;
      if (dragonflies && globalThis.AiTownDragonflies === dragonflies) globalThis.AiTownDragonflies = undefined;
      if (dustMotes && globalThis.AiTownDustMotes === dustMotes) globalThis.AiTownDustMotes = undefined;
      if (butterflies && globalThis.AiTownButterflies === butterflies) globalThis.AiTownButterflies = undefined;
      if (rainSplashes && globalThis.AiTownRainSplashes === rainSplashes) globalThis.AiTownRainSplashes = undefined;
    }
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

  // Expose PALETTE/RESIDENT_META helper sanity check
  void PALETTE; void RESIDENT_META; void getResidentName;

  return { residents, idleSway, walkBob, treeSway, rain, fireflies, leaves, lanternSway, weatherFog, skyTint, birds, clouds, windowGlow, waterGlint, stars, puddles, moon, reeds, bridgeMist, flowers, bridgeFoam, embers, pebbles, moths, dew, windStreaks, dragonflies, dustMotes, butterflies, rainSplashes, atmoPack, setDusk, nodes, bridge, water, foam, generator, grass, lights, smoke, ripples, nodeClearance, sampleGroundY: anchors.sampleGroundY, setWindowEmissive, update, setRiverLevel, setInfraOk, dispose };
}
