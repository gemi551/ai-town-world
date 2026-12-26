/**
 * POL-01: Dual-state morning / dusk gradient sky dome aligned with lighting sun vectors.
 */

import { PALETTE } from './palette.js';
import * as lighting from './lighting.js';

const DEFAULT_SUN_POS = [38, 18, 14];
const DEFAULT_DUSK_SUN_POS = [42, 9.5, 16];

const SUN_POS = Array.isArray(lighting.SUN_POS) ? lighting.SUN_POS : DEFAULT_SUN_POS;
const DUSK_SUN_POS = Array.isArray(lighting.DUSK_SUN_POS) ? lighting.DUSK_SUN_POS : DEFAULT_DUSK_SUN_POS;

const MORNING_SKY = {
  stops: [
    [0.0, '#78b4e8'],
    [0.16, PALETTE.skyTop],
    [0.32, '#b7d9f2'],
    [0.45, '#f9dbc8'],
    [0.51, '#fde8c4'],
    [0.55, PALETTE.skyHorizon],
    [0.68, '#cfd8de'],
    [1.0, PALETTE.fog],
  ],
  fallbackColor: '#b7d9f2',
  outer: [
    [0.0, 'rgba(255, 248, 224, 0.72)'],
    [0.22, 'rgba(255, 232, 186, 0.36)'],
    [0.55, 'rgba(253, 214, 178, 0.12)'],
    [1.0, 'rgba(253, 214, 178, 0.0)'],
  ],
  disc: [
    [0.0, 'rgba(255, 252, 238, 0.9)'],
    [0.45, 'rgba(255, 242, 208, 0.45)'],
    [1.0, 'rgba(255, 232, 186, 0.0)'],
  ],
};

const DUSK_SKY = {
  stops: [
    [0.0, '#2c314a'],
    [0.18, '#4a4463'],
    [0.34, '#7d5f6d'],
    [0.46, '#c2835f'],
    [0.51, '#d89b6a'],
    [0.56, '#6e524b'],
    [0.7, '#3b333a'],
    [1.0, '#25232b'],
  ],
  fallbackColor: '#5a4d63',
  outer: [
    [0.0, 'rgba(255, 196, 138, 0.68)'],
    [0.24, 'rgba(232, 146, 98, 0.32)'],
    [0.58, 'rgba(148, 92, 92, 0.10)'],
    [1.0, 'rgba(120, 74, 82, 0.0)'],
  ],
  disc: [
    [0.0, 'rgba(255, 224, 176, 0.88)'],
    [0.45, 'rgba(242, 158, 98, 0.42)'],
    [1.0, 'rgba(218, 128, 86, 0.0)'],
  ],
};

export function sunPosToEquirectUV(pos) {
  const x = Number(pos && pos[0]) || 0;
  const y = Number(pos && pos[1]) || 0;
  const z = Number(pos && pos[2]) || 0;
  const len = Math.hypot(x, y, z) || 1;
  const dx = x / len;
  const dy = Math.max(-1, Math.min(1, y / len));
  const dz = z / len;
  const phi = Math.atan2(dz, -dx);
  const theta = Math.acos(dy);
  const u = ((phi / (Math.PI * 2)) % 1 + 1) % 1;
  const v = theta / Math.PI;
  return { u, v };
}

function createSkyCanvas(isDusk) {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return null;
  }

  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const preset = isDusk ? DUSK_SKY : MORNING_SKY;
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  for (let i = 0; i < preset.stops.length; i++) {
    grad.addColorStop(preset.stops[i][0], preset.stops[i][1]);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const uv = sunPosToEquirectUV(isDusk ? DUSK_SUN_POS : SUN_POS);
  const sunX = width * uv.u;
  const sunY = height * uv.v;

  const outerGlow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 96);
  for (let i = 0; i < preset.outer.length; i++) {
    outerGlow.addColorStop(preset.outer[i][0], preset.outer[i][1]);
  }
  ctx.fillStyle = outerGlow;
  ctx.fillRect(0, 0, width, height);

  const discGlow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 18);
  for (let i = 0; i < preset.disc.length; i++) {
    discGlow.addColorStop(preset.disc[i][0], preset.disc[i][1]);
  }
  ctx.fillStyle = discGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 18, 0, Math.PI * 2);
  ctx.fill();

  return canvas;
}

/**
 * Build and optionally mount a morning/dusk gradient sky dome.
 *
 * @param {object} [THREE] - Three.js module (falls back to window.THREE).
 * @param {object} [scene] - Optional Three.js Scene to attach the dome to.
 * @param {number} [radius=120] - Sphere radius in world units.
 * @returns {{ mesh: object, setDusk: (isDusk: boolean) => boolean, dispose: () => void }}
 */
export function buildMorningSkyDome(THREE, scene, radius = 120) {
  const T = THREE || (typeof window !== 'undefined' ? window.THREE : undefined);
  if (!T) {
    throw new Error('buildMorningSkyDome requires Three.js (argument or window.THREE).');
  }

  const safeRadius = Number.isFinite(radius) && radius > 0 ? radius : 120;
  const geometry = new T.SphereGeometry(safeRadius, 32, 20);
  const canTex = typeof document !== 'undefined' && typeof T.CanvasTexture === 'function';
  const textures = { morning: null, dusk: null };

  function getTexture(isDusk) {
    if (!canTex) return null;
    const key = isDusk ? 'dusk' : 'morning';
    if (textures[key]) return textures[key];
    const canvas = createSkyCanvas(isDusk);
    if (!canvas) return null;
    const tex = new T.CanvasTexture(canvas);
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.ClampToEdgeWrapping;
    if ('colorSpace' in tex && T.SRGBColorSpace) {
      tex.colorSpace = T.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    textures[key] = tex;
    return tex;
  }

  let currentDusk = false;
  const initialTex = getTexture(false);

  const material = new T.MeshBasicMaterial({
    map: initialTex,
    color: initialTex ? 0xffffff : new T.Color(MORNING_SKY.fallbackColor),
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });

  const mesh = new T.Mesh(geometry, material);
  mesh.name = 'morning_sky_dome';
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;

  if (scene && typeof scene.add === 'function') {
    scene.add(mesh);
  }

  let disposed = false;

  function setDusk(isDusk) {
    const next = Boolean(isDusk);
    if (disposed || next === currentDusk) return currentDusk;
    currentDusk = next;
    const tex = getTexture(next);
    if (tex) {
      material.map = tex;
      if (material.color && typeof material.color.setHex === 'function') {
        material.color.setHex(0xffffff);
      } else {
        material.color = 0xffffff;
      }
    } else {
      const fb = next ? DUSK_SKY.fallbackColor : MORNING_SKY.fallbackColor;
      if (material.color && typeof material.color.set === 'function') {
        material.color.set(fb);
      } else {
        material.color = new T.Color(fb);
      }
    }
    material.needsUpdate = true;
    return currentDusk;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (mesh.parent && typeof mesh.parent.remove === 'function') {
      mesh.parent.remove(mesh);
    } else if (scene && typeof scene.remove === 'function') {
      scene.remove(mesh);
    }
    geometry.dispose();
    material.dispose();
    if (textures.morning && typeof textures.morning.dispose === 'function') {
      textures.morning.dispose();
    }
    if (textures.dusk && typeof textures.dusk.dispose === 'function') {
      textures.dusk.dispose();
    }
    textures.morning = null;
    textures.dusk = null;
  }

  mesh.dispose = dispose;
  mesh.userData = { ...(mesh.userData || {}), dispose, setDusk };

  const morningTex = getTexture(false) || null;
  const duskTex = getTexture(true) || null;
  return {
    mesh,
    setDusk,
    dispose,
    textures: Object.freeze({ morning: morningTex, dusk: duskTex }),
  };
}
