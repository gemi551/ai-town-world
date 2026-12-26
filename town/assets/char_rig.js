import { PALETTE, RESIDENT_META, getResidentName } from './palette.js';
import { resolveSafeStandPos, sampleGroundY } from './anchors.js';
import * as legsMod from './char_legs.js';
import * as torsoMod from './char_torso.js';
import { buildCharHead } from './char_head.js';
import * as eyesMod from './char_eyes.js';
import { buildCharBrows } from './char_brows.js';
import * as hatMod from './char_hat_hair.js';
import { buildCharProp } from './char_prop.js';

const NAMES = { c_chen: '陈工', c_lin: '林伯', c_su: '苏姨', c_ye: '阿野', c_zhou: '周账房' };
const pick = (m, ns) => ns.map((n) => m[n]).find((v) => typeof v === 'function') || Object.values(m).find((v) => typeof v === 'function');
const unwrap = (r) => r?.group || r?.root || (r?.isObject3D ? r : null);

function makeArm(T, side, coat, skin) {
  const p = new T.Group();
  p.name = side < 0 ? 'arm_left' : 'arm_right';
  p.position.set(side * 0.245, 0.52, 0);
  const cm = new T.MeshStandardMaterial({ color: coat, roughness: 0.78, metalness: 0.02 });
  const sm = new T.MeshStandardMaterial({ color: skin, roughness: 0.72, metalness: 0.02 });
  const cap = new T.Mesh(new T.SphereGeometry(0.064, 12, 10), cm);
  const slv = new T.Mesh(new T.CylinderGeometry(0.06, 0.048, 0.38, 12), cm);
  slv.position.set(side * 0.015, -0.19, 0.01);
  slv.rotation.z = side * 0.08;
  const hand = new T.Mesh(new T.SphereGeometry(0.05, 12, 10), sm);
  hand.position.set(side * 0.032, -0.4, 0.025);
  [cap, slv, hand].forEach((o) => { o.castShadow = o.receiveShadow = true; p.add(o); });
  return p;
}

export function createCharRig(THREE, residentId = 'c_ye', opts = {}) {
  const meta = RESIDENT_META?.[residentId] || {};
  const coat = opts.coatColor ?? meta.coat ?? meta.coatColor ?? meta.color ?? PALETTE.clothBlue ?? '#567085';
  const accent = opts.accentColor ?? meta.accent ?? '#d4c39a';
  const pants = opts.pantsColor ?? meta.pants ?? '#3f4b56';
  const boot = opts.bootColor ?? meta.boot ?? PALETTE.boot ?? '#3d2e24';
  const brow = opts.browColor ?? meta.brow ?? residentId;
  const skin = opts.skinColor ?? meta.skin ?? PALETTE.skin ?? '#e8c4a6';
  const displayName = (typeof getResidentName === 'function' ? getResidentName(residentId) : null) || meta.name || NAMES[residentId] || '居民';

  const root = new THREE.Group();
  root.name = `char_rig_${residentId}`;
  root.userData = { residentId, displayName };

  const hipY = 0.56;
  const body = new THREE.Group();
  body.name = 'char_body';
  body.position.y = hipY;
  root.add(body);

  const lFn = pick(legsMod, ['buildCharLegs', 'createCharLegs']);
  const lRes = lFn ? lFn(THREE, pants, boot) : null;
  const lGrp = new THREE.Group();
  lGrp.name = 'char_legs';
  lGrp.position.y = hipY;
  const legL = lRes?.legL || null;
  const legR = lRes?.legR || null;
  if (legL && legR) lGrp.add(legL, legR);
  else {
    if (legL) lGrp.add(legL);
    if (legR) lGrp.add(legR);
  }
  root.add(lGrp);

  const tFn = pick(torsoMod, ['buildCharTorso', 'createCharTorso']);
  const tGrp = unwrap(tFn ? tFn(THREE, coat, accent) : null);
  if (tGrp) body.add(tGrp);

  const armL = makeArm(THREE, -1, coat, skin);
  const armR = makeArm(THREE, 1, coat, skin);
  const armGeos = new Set();
  const armMats = new Set();
  const collectArm = (o) => {
    if (o.geometry) armGeos.add(o.geometry);
    if (Array.isArray(o.material)) o.material.forEach((m) => { if (m) armMats.add(m); });
    else if (o.material) armMats.add(o.material);
  };
  armL.traverse(collectArm);
  armR.traverse(collectArm);
  body.add(armL, armR);

  const handPropSocket = new THREE.Group();
  handPropSocket.name = 'handPropSocket';
  handPropSocket.position.set(0.036, -0.41, 0.055);
  armR.add(handPropSocket);
  const prop = buildCharProp(THREE, residentId);
  handPropSocket.add(prop);

  const head = buildCharHead(THREE, skin);
  head.position.y = 0.78;
  body.add(head);

  const eFn = pick(eyesMod, ['buildCharEyes', 'createCharEyes']);
  const eyes = eFn ? eFn(THREE) : null;
  const eGrp = unwrap(eyes);
  if (eGrp) head.add(eGrp);

  const brows = buildCharBrows(THREE, brow, opts.mood ?? 'neutral');
  head.add(brows.group);

  const hFn = pick(hatMod, ['buildCharHeadgear', 'buildCharHatHair', 'buildHatHair', 'createCharHatHair']);
  const hGrp = unwrap(hFn ? hFn(THREE, residentId) : null);
  if (hGrp) head.add(hGrp);

  const phase = opts.phase ?? [...String(residentId)].reduce((a, c) => a + c.charCodeAt(0), 0) * 0.37;

  root.userData.mood = typeof opts.mood === 'string' && opts.mood.trim() ? opts.mood.trim().toLowerCase() : 'neutral';

  const setMood = (m = 'neutral') => {
    const next = typeof m === 'string' && m.trim() ? m.trim().toLowerCase() : 'neutral';
    if (root.userData.mood === next) return next;
    brows?.setMood?.(next);
    eyes?.setMood?.(next);
    root.userData.mood = next;
    return next;
  };

  const update = (t = 0, speed = 0) => {
    const amp = Math.min(1, Math.max(0, speed / 1.4));
    const mood = root.userData.mood || 'neutral';
    let breathFreq = 2.1, bodyLeanX = 0, bodySwayZ = 0, headPitchBias = 0, headYawExtra = 0;
    if (mood === 'happy') {
      breathFreq = 2.3; bodySwayZ = Math.sin(t * 2.4 + phase) * 0.032; headPitchBias = -0.055;
    } else if (mood === 'anxious') {
      breathFreq = 3.2; bodyLeanX = 0.05; headPitchBias = 0.03; headYawExtra = Math.sin(t * 1.9 + phase) * 0.03;
    } else if (mood === 'alert') {
      breathFreq = 2.4; bodyLeanX = -0.035; headPitchBias = -0.045; headYawExtra = Math.sin(t * 0.75 + phase) * 0.09;
    } else if (mood === 'angry') {
      breathFreq = 2.8; bodyLeanX = 0.065; headPitchBias = 0.05;
    }
    body.position.y = hipY + Math.sin(t * breathFreq + phase) * 0.012 + Math.abs(Math.sin(t * 6.4 + phase)) * 0.026 * amp;
    body.rotation.x = bodyLeanX;
    body.rotation.z = bodySwayZ;
    head.rotation.y = Math.sin(t * 0.9 + phase) * 0.045 + headYawExtra;
    head.rotation.x = Math.sin(t * 1.4 + phase) * 0.02 + headPitchBias;

    const swing = Math.sin(t * 6.4 + phase) * 0.42 * amp;
    if (legL) legL.rotation.x = swing;
    if (legR) legR.rotation.x = -swing;
    armL.rotation.x = -swing * 0.85 + Math.sin(t * 1.8 + phase) * 0.03;
    armR.rotation.x = swing * 0.45 - 0.12 * amp;

    if (eyes?.blink) eyes.blink(t, phase);
    else if (eyes?.update) eyes.update(t);
    else if (eGrp) eGrp.scale.y = ((t + phase) % 3.8) > 3.66 ? 0.14 : 1.0;
  };

  const placeAt = (x, z) => {
    const p = resolveSafeStandPos(x, z, 0.55);
    const sx = Array.isArray(p) ? p[0] : (p?.x ?? x);
    const sz = Array.isArray(p) ? p[1] : (p?.z ?? z);
    root.position.set(sx, sampleGroundY(sx, sz), sz);
  };

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    const parts = [lRes, tGrp, prop, head, eyes, brows, hGrp];
    for (let i = 0; i < parts.length; i++) parts[i]?.dispose?.();
    for (const geo of armGeos) geo.dispose?.();
    for (const mat of armMats) mat.dispose?.();
  };

  root.dispose = dispose;
  root.userData = { ...(root.userData || {}), dispose };

  return { root, body, head, armL, armR, legL, legR, handPropSocket, eyes, brows, setMood, update, placeAt, displayName, dispose };
}
