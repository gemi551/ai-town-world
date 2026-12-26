/**
 * POL-02: Morning three-point valley lighting, clean aerial haze, and tone mapping.
 */

import { PALETTE } from './palette.js';

export const SUN_POS = [38, 18, 14];
export const DUSK_SUN_POS = [42, 9.5, 16];
const RIM_POS = [-30, 14, -18];
const SHADOW_EXTENT = 32;

const MORNING_LIGHT = {
  sunColor: '#ffe4b5', sunIntensity: 2.2, sunPos: SUN_POS,
  hemiSky: '#a8d4ff', hemiGround: '#6b7a4a', hemiIntensity: 0.95,
  rimColor: '#cfe6ff', rimIntensity: 0.38,
  targetWinEmissive: 0.45,
  fogColor: PALETTE.fog || '#cfe0ea',
};

const DUSK_LIGHT = {
  sunColor: '#ff9c5c', sunIntensity: 1.28, sunPos: DUSK_SUN_POS,
  hemiSky: '#6e7ea8', hemiGround: '#5a4236', hemiIntensity: 0.62,
  rimColor: '#8da8d8', rimIntensity: 0.48,
  targetWinEmissive: 1.15,
  fogColor: '#b99f93',
};

function setLightColor(colorObj, owner, key, hex) {
  if (colorObj && typeof colorObj.set === 'function') colorObj.set(hex);
  else if (owner) owner[key] = hex;
}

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
  const sun = new T.DirectionalLight(MORNING_LIGHT.sunColor, MORNING_LIGHT.sunIntensity);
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
  const hemi = new T.HemisphereLight(MORNING_LIGHT.hemiSky, MORNING_LIGHT.hemiGround, MORNING_LIGHT.hemiIntensity);
  hemi.name = 'morning_hemi_fill';
  hemi.position?.set?.(0, 40, 0);

  // Opposite-side cool rim light for crisp silhouettes without extra shadow passes.
  const rim = new T.DirectionalLight(MORNING_LIGHT.rimColor, MORNING_LIGHT.rimIntensity);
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

  return { sun, hemi, rim, fog: scene?.fog, dispose };
}

/**
 * Switch valley three-point lighting between morning day and warm sunset dusk.
 * Safely guards missing light references and returns the target window emissive intensity.
 * @param {{ sun?: object, hemi?: object, rim?: object }} [lights]
 * @param {boolean} [isDusk=false]
 * @returns {{ targetWinEmissive: number }}
 */
export function applyDuskSun(lights, isDusk = false, sceneArg = null) {
  const dusk = Boolean(isDusk);
  const preset = dusk ? DUSK_LIGHT : MORNING_LIGHT;
  if (!lights?.sun) {
    return { targetWinEmissive: preset.targetWinEmissive };
  }

  setLightColor(lights.sun.color, lights.sun, 'color', preset.sunColor);
  lights.sun.intensity = preset.sunIntensity;
  lights.sun.position?.set?.(preset.sunPos[0], preset.sunPos[1], preset.sunPos[2]);

  if (lights.hemi) {
    setLightColor(lights.hemi.color, lights.hemi, 'color', preset.hemiSky);
    setLightColor(lights.hemi.groundColor, lights.hemi, 'groundColor', preset.hemiGround);
    lights.hemi.intensity = preset.hemiIntensity;
  }

  if (lights.rim) {
    setLightColor(lights.rim.color, lights.rim, 'color', preset.rimColor);
    lights.rim.intensity = preset.rimIntensity;
  }

  const fog = sceneArg?.fog || lights?.fog || lights?.scene?.fog;
  if (fog?.color && typeof fog.color.set === 'function') {
    fog.color.set(preset.fogColor);
  }

  return { targetWinEmissive: preset.targetWinEmissive };
}
