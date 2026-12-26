/**
 * POL-02: Morning three-point valley lighting, clean aerial haze, and tone mapping.
 */

import { PALETTE } from './palette.js';

const SUN_POS = [38, 18, 14];
const RIM_POS = [-30, 14, -18];
const SHADOW_EXTENT = 32;

/**
 * Apply warm/cool morning three-point lighting, light aerial fog, and ACES tone mapping.
 * @param {object} [THREE] - Three.js module (falls back to window.THREE).
 * @param {object} [scene] - Optional Three.js Scene to receive lights and fog.
 * @param {object} [renderer] - Optional Three.js WebGLRenderer to configure.
 * @returns {{ sun: object, hemi: object, rim: object, dispose: () => void }}
 */
export function applyMorningLighting(THREE, scene, renderer) {
  const T = THREE || (typeof window !== 'undefined' ? window.THREE : undefined);
  if (!T) {
    throw new Error('applyMorningLighting requires Three.js (argument or window.THREE).');
  }

  // Primary key light: warm golden morning sun from a low eastern angle (+X).
  const sun = new T.DirectionalLight('#ffe4b5', 2.2);
  sun.name = 'morning_sun_key';
  sun.position.set(SUN_POS[0], SUN_POS[1], SUN_POS[2]);
  sun.castShadow = true;

  if (sun.shadow) {
    if (sun.shadow.mapSize?.set) {
      sun.shadow.mapSize.set(2048, 2048);
    } else if (sun.shadow.mapSize) {
      sun.shadow.mapSize.width = 2048;
      sun.shadow.mapSize.height = 2048;
    }
    const cam = sun.shadow.camera;
    if (cam) {
      cam.left = -SHADOW_EXTENT;
      cam.right = SHADOW_EXTENT;
      cam.top = SHADOW_EXTENT;
      cam.bottom = -SHADOW_EXTENT;
      cam.near = 1;
      cam.far = 120;
      cam.updateProjectionMatrix?.();
    }
    sun.shadow.bias = -0.0004;
  }
  sun.target?.position?.set?.(0, 0, 0);

  // Ambient bounce: cool sky dome paired with warm meadow ground fill.
  const hemi = new T.HemisphereLight('#a8d4ff', '#6b7a4a', 0.95);
  hemi.name = 'morning_hemi_fill';
  hemi.position?.set?.(0, 40, 0);

  // Opposite-side cool rim light for crisp silhouettes without extra shadow passes.
  const rim = new T.DirectionalLight('#cfe6ff', 0.38);
  rim.name = 'morning_cool_rim';
  rim.position.set(RIM_POS[0], RIM_POS[1], RIM_POS[2]);
  rim.castShadow = false;

  const prevFog = scene?.fog;
  const prevToneMapping = renderer?.toneMapping;
  const prevExposure = renderer?.toneMappingExposure;

  if (scene) {
    if (typeof scene.add === 'function') {
      scene.add(sun);
      if (sun.target) scene.add(sun.target);
      scene.add(hemi);
      scene.add(rim);
    }
    if (typeof T.FogExp2 === 'function') {
      scene.fog = new T.FogExp2(PALETTE.fog || '#cfe0ea', 0.0085);
    }
  }

  if (renderer) {
    if (T.ACESFilmicToneMapping !== undefined) {
      renderer.toneMapping = T.ACESFilmicToneMapping;
    }
    renderer.toneMappingExposure = 1.08;
    if (renderer.shadowMap) {
      renderer.shadowMap.enabled = true;
      if (T.PCFSoftShadowMap !== undefined) {
        renderer.shadowMap.type = T.PCFSoftShadowMap;
      }
    }
  }

  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    if (scene && typeof scene.remove === 'function') {
      scene.remove(sun);
      if (sun.target) scene.remove(sun.target);
      scene.remove(hemi);
      scene.remove(rim);
      scene.fog = prevFog;
    }
    if (renderer) {
      if (prevToneMapping !== undefined) renderer.toneMapping = prevToneMapping;
      if (prevExposure !== undefined) renderer.toneMappingExposure = prevExposure;
    }
    sun.shadow?.map?.dispose?.();
  }

  return { sun, hemi, rim, dispose };
}
