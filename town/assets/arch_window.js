// ARC-05: Recessed warm glowing window with 4-sided timber frame, cross mullions & sloped sill
import { PALETTE } from "./palette.js";
import { makeWoodTex } from "./textures.js";
import { mergeStaticGeos } from "./merge_geo.js";

function palColor(key, fallback) {
  const v = PALETTE && PALETTE[key];
  if (typeof v === "string" || typeof v === "number") return v;
  if (v && typeof v === "object") return v.base ?? v.primary ?? v.hex ?? fallback;
  return fallback;
}

/**
 * Builds a warm window group facing +Z, mounted flush against a wall at z = 0.
 * Merges the 6 frame/mullion parts into 1 Mesh via mergeStaticGeos (3 total Meshes).
 * Keeps paneMat strictly independent for dusk window emissive control.
 * @param {object} THREE
 * @param {number} [winW=0.72]
 * @param {number} [winH=0.84]
 * @param {number} [glowIntensity=0.48]
 * @returns {object} THREE.Group
 */
export function buildWarmWindow(THREE, winW = 0.72, winH = 0.84, glowIntensity = 0.48) {
  const group = new THREE.Group();
  group.name = "arch_window";

  const frameT = 0.065;
  const frameD = 0.095;
  const sillD = 0.16;
  const sillH = 0.055;
  const mullionT = 0.032;
  const glowHex = palColor("windowGlow", "#ffcf70");

  const woodTex = makeWoodTex(THREE, 505);
  const frameMat = new THREE.MeshStandardMaterial({
    map: woodTex || undefined,
    color: palColor("darkWood", "#4a3220"),
    roughness: 0.82,
    metalness: 0.0,
  });
  const sillMat = new THREE.MeshStandardMaterial({
    map: woodTex || undefined,
    color: "#5c3e26",
    roughness: 0.8,
    metalness: 0.0,
  });
  const paneMat = new THREE.MeshStandardMaterial({
    color: glowHex,
    emissive: glowHex,
    emissiveIntensity: glowIntensity,
    roughness: 0.25,
    metalness: 0.08,
  });

  // Recessed warm glass pane sitting just proud of wall plane z=0 inside the frame pocket (never merged)
  const innerW = Math.max(0.1, winW - frameT * 2);
  const innerH = Math.max(0.1, winH - frameT * 2);
  const paneGeo = new THREE.BoxGeometry(innerW, innerH, 0.025);
  const pane = new THREE.Mesh(paneGeo, paneMat);
  pane.position.set(0, 0, 0.015);
  pane.name = "window_pane";
  group.add(pane);

  // Raised 4-sided dark wood frame + thin cross mullions (6 parts merged into 1 Mesh when possible)
  const fZ = frameD * 0.5;
  const barGeo = new THREE.BoxGeometry(winW, frameT, frameD);
  const sideGeo = new THREE.BoxGeometry(frameT, Math.max(0.05, winH - frameT * 2), frameD);
  const vMulGeo = new THREE.BoxGeometry(mullionT, innerH, 0.042);
  const hMulGeo = new THREE.BoxGeometry(innerW, mullionT, 0.042);

  const frameItems = [
    { geo: barGeo, x: 0, y: winH * 0.5 - frameT * 0.5, z: fZ, dispose: false },
    { geo: barGeo, x: 0, y: -winH * 0.5 + frameT * 0.5, z: fZ, dispose: false },
    { geo: sideGeo, x: -(winW * 0.5 - frameT * 0.5), y: 0, z: fZ, dispose: false },
    { geo: sideGeo, x: winW * 0.5 - frameT * 0.5, y: 0, z: fZ, dispose: false },
    { geo: vMulGeo, x: 0, y: 0, z: 0.052, dispose: false },
    { geo: hMulGeo, x: 0, y: 0.02, z: 0.052, dispose: false },
  ];

  const geos = [paneGeo];
  const mergedFrame = mergeStaticGeos(THREE, frameItems);
  if (mergedFrame) {
    barGeo.dispose?.();
    sideGeo.dispose?.();
    vMulGeo.dispose?.();
    hMulGeo.dispose?.();
    const frameMesh = new THREE.Mesh(mergedFrame, frameMat);
    frameMesh.castShadow = true;
    frameMesh.receiveShadow = true;
    frameMesh.name = "window_frame";
    group.add(frameMesh);
    geos.push(mergedFrame);
  } else {
    for (let i = 0; i < frameItems.length; i++) {
      const it = frameItems[i];
      const m = new THREE.Mesh(it.geo, frameMat);
      m.position.set(it.x, it.y, it.z);
      m.castShadow = true;
      if (i < 4) m.receiveShadow = true;
      group.add(m);
    }
    geos.push(barGeo, sideGeo, vMulGeo, hMulGeo);
  }

  // Slightly sloped projecting timber windowsill
  const sillGeo = new THREE.BoxGeometry(winW + 0.14, sillH, sillD);
  const sill = new THREE.Mesh(sillGeo, sillMat);
  sill.position.set(0, -winH * 0.5 - sillH * 0.35, sillD * 0.5);
  sill.rotation.x = 0.09;
  sill.castShadow = true;
  sill.receiveShadow = true;
  sill.name = "window_sill";
  group.add(sill);
  geos.push(sillGeo);

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < geos.length; i++) geos[i].dispose?.();
    frameMat.dispose?.();
    sillMat.dispose?.();
    paneMat.dispose?.();
  };

  group.dispose = dispose;
  group.userData = { winW, winH, glowIntensity, paneMat, dispose };
  return group;
}
