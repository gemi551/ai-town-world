/**
 * POL-01: Morning gradient sky dome with soft eastern horizon sun glow.
 */

import { PALETTE } from './palette.js';

const ZENITH_COLOR = '#78b4e8';
const MID_SKY_COLOR = '#b7d9f2';
const HORIZON_BLUSH = '#f9dbc8';
const HORIZON_COLOR = '#fde8c4';
const LOWER_MIST_COLOR = '#e9edf0';

function createMorningSkyCanvas() {
  if (typeof document === 'undefined') return null;

  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Vertical equirectangular gradient: zenith -> mid sky -> golden-pink horizon -> bright mist
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0.0, ZENITH_COLOR);
  grad.addColorStop(0.16, PALETTE.skyTop);
  grad.addColorStop(0.32, MID_SKY_COLOR);
  grad.addColorStop(0.45, HORIZON_BLUSH);
  grad.addColorStop(0.51, HORIZON_COLOR);
  grad.addColorStop(0.55, PALETTE.skyHorizon);
  grad.addColorStop(0.68, LOWER_MIST_COLOR);
  grad.addColorStop(1.0, PALETTE.fog);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Soft low-contrast morning sun glow on the eastern horizon (+X => u = 0.5 in SphereGeometry)
  const sunX = width * 0.5;
  const sunY = height * 0.455;
  const outerGlow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 96);
  outerGlow.addColorStop(0.0, 'rgba(255, 248, 224, 0.72)');
  outerGlow.addColorStop(0.22, 'rgba(255, 232, 186, 0.36)');
  outerGlow.addColorStop(0.55, 'rgba(253, 214, 178, 0.12)');
  outerGlow.addColorStop(1.0, 'rgba(253, 214, 178, 0.0)');
  ctx.fillStyle = outerGlow;
  ctx.fillRect(0, 0, width, height);

  // Gentle diffused sun disc (intentionally low-contrast, no harsh glare)
  const discGlow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 18);
  discGlow.addColorStop(0.0, 'rgba(255, 252, 238, 0.9)');
  discGlow.addColorStop(0.45, 'rgba(255, 242, 208, 0.45)');
  discGlow.addColorStop(1.0, 'rgba(255, 232, 186, 0.0)');
  ctx.fillStyle = discGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 18, 0, Math.PI * 2);
  ctx.fill();

  return canvas;
}

/**
 * Build and optionally mount a morning gradient sky dome.
 *
 * @param {object} [THREE] - Three.js module (falls back to window.THREE).
 * @param {object} [scene] - Optional Three.js Scene to attach the dome to.
 * @param {number} [radius=120] - Sphere radius in world units.
 * @returns {{ mesh: object, dispose: () => void }}
 */
export function buildMorningSkyDome(THREE, scene, radius = 120) {
  const T = THREE || (typeof window !== 'undefined' ? window.THREE : undefined);
  if (!T) {
    throw new Error('buildMorningSkyDome requires Three.js (argument or window.THREE).');
  }

  const safeRadius = Number.isFinite(radius) && radius > 0 ? radius : 120;
  const geometry = new T.SphereGeometry(safeRadius, 32, 20);

  const canvas = createMorningSkyCanvas();
  let texture = null;
  if (canvas) {
    texture = new T.CanvasTexture(canvas);
    texture.wrapS = T.RepeatWrapping;
    texture.wrapT = T.ClampToEdgeWrapping;
    if ('colorSpace' in texture && T.SRGBColorSpace) {
      texture.colorSpace = T.SRGBColorSpace;
    }
    texture.needsUpdate = true;
  }

  const material = new T.MeshBasicMaterial({
    map: texture,
    color: texture ? 0xffffff : new T.Color(MID_SKY_COLOR),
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
    if (texture) {
      texture.dispose();
    }
  }

  mesh.dispose = dispose;
  mesh.userData = { ...(mesh.userData || {}), dispose };

  return { mesh, dispose };
}
