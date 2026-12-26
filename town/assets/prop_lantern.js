// PRP-07: Village wooden lantern post with warm glowing hexagonal shade
import { PALETTE } from './palette.js';
import { makeWoodTex, makeStoneTex } from './textures.js';
import { mergeStaticGeos } from './merge_geo.js';

export function buildLanternPost(THREE, h = 2.7, withLight = false) {
  const group = new THREE.Group();
  group.name = 'prp07_lantern_post';
  const woodTex = makeWoodTex(THREE, 707);
  const stoneTex = makeStoneTex(THREE, 709);
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex || undefined, color: PALETTE.stoneMid || '#827d73', roughness: 0.92, metalness: 0.02 });
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex || undefined, color: PALETTE.woodDark || '#4e3623', roughness: 0.86, metalness: 0.04 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#2e3136', roughness: 0.48, metalness: 0.72 });
  const glowHex = PALETTE.windowGlow || '#ffcf6e';
  const glowMat = new THREE.MeshStandardMaterial({ color: glowHex, emissive: glowHex, emissiveIntensity: 1.05, roughness: 0.35, metalness: 0 });

  const geos = [];
  const mergedGeos = [];
  const buckets = [
    { mat: stoneMat, items: [], cast: true, receive: true },
    { mat: woodMat, items: [], cast: true, receive: true },
    { mat: ironMat, items: [], cast: true, receive: true },
  ];
  const trackGeo = (geo) => { if (!geos.includes(geo)) geos.push(geo); return geo; };
  const addDirect = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, cast = true) => {
    trackGeo(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) { m.rotation.x = rx; m.rotation.y = ry; m.rotation.z = rz; }
    m.castShadow = cast;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  const queue = (bucketIdx, geo, x, y, z, rx = 0, ry = 0, rz = 0, cast = true) => {
    trackGeo(geo);
    // dispose: false guards shared geometries (e.g. mullGeo) from premature disposal
    buckets[bucketIdx].items.push({ geo, x, y, z, rx, ry, rz, cast, dispose: false });
  };

  const baseH = 0.24;
  queue(0, new THREE.BoxGeometry(0.42, baseH, 0.42), 0, baseH * 0.5, 0);
  queue(0, new THREE.BoxGeometry(0.32, 0.09, 0.32), 0, baseH + 0.045, 0);
  const postBot = baseH + 0.09;
  const postH = Math.max(1.2, h - postBot);
  queue(1, new THREE.BoxGeometry(0.14, postH, 0.14), 0, postBot + postH * 0.5, 0);
  queue(2, new THREE.BoxGeometry(0.20, 0.06, 0.20), 0, h + 0.03, 0);
  const armY = h - 0.18;
  const armLen = 0.78;
  queue(1, new THREE.BoxGeometry(armLen, 0.10, 0.10), armLen * 0.5 - 0.06, armY, 0);
  queue(1, new THREE.BoxGeometry(0.54, 0.07, 0.07), 0.21, armY - 0.20, 0, 0, 0, Math.PI * 0.25);
  const hangX = armLen - 0.16;
  queue(2, new THREE.CylinderGeometry(0.018, 0.018, 0.18, 6), hangX, armY - 0.13, 0, 0, 0, 0, false);
  queue(2, new THREE.BoxGeometry(0.09, 0.04, 0.12), hangX, armY, 0);
  const lanY = armY - 0.38;
  const shadeH = 0.32;
  const shadeR = 0.145;
  addDirect(new THREE.CylinderGeometry(shadeR, shadeR * 0.86, shadeH, 6), glowMat, hangX, lanY, 0, 0, 0, 0, false);
  queue(1, new THREE.CylinderGeometry(shadeR + 0.025, shadeR + 0.025, 0.036, 6), hangX, lanY + shadeH * 0.5 + 0.01, 0);
  queue(1, new THREE.CylinderGeometry(shadeR * 0.88 + 0.02, shadeR * 0.82, 0.04, 6), hangX, lanY - shadeH * 0.5 - 0.01, 0);
  const mullGeo = new THREE.BoxGeometry(0.02, shadeH + 0.02, 0.02);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const mr = shadeR * 0.98;
    queue(1, mullGeo, hangX + Math.cos(a) * mr, lanY, Math.sin(a) * mr, 0, -a, 0, false);
  }
  queue(2, new THREE.ConeGeometry(shadeR + 0.085, 0.14, 6), hangX, lanY + shadeH * 0.5 + 0.095, 0);
  queue(2, new THREE.CylinderGeometry(0.02, 0.03, 0.04, 6), hangX, lanY + shadeH * 0.5 + 0.18, 0, 0, 0, 0, false);

  const mergedResults = buckets.map((b) => mergeStaticGeos(THREE, b.items));
  if (mergedResults.every(Boolean)) {
    for (let i = 0; i < buckets.length; i++) {
      const mg = mergedResults[i];
      mergedGeos.push(mg);
      const m = new THREE.Mesh(mg, buckets[i].mat);
      m.castShadow = buckets[i].cast;
      m.receiveShadow = buckets[i].receive;
      group.add(m);
    }
  } else {
    for (const mg of mergedResults) mg?.dispose?.();
    for (const b of buckets) {
      for (const it of b.items) {
        addDirect(it.geo, b.mat, it.x, it.y, it.z, it.rx, it.ry, it.rz, it.cast);
      }
    }
  }

  let haloTex = null, haloMat, halo, isLit = true, isDusk = Boolean(globalThis?.__aiTownDusk);
  const useSpr = typeof document !== 'undefined' && typeof THREE.CanvasTexture === 'function' && typeof THREE.Sprite === 'function' && typeof THREE.SpriteMaterial === 'function';
  if (useSpr) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const cx = cv.getContext?.('2d');
    if (cx) { const g = cx.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,215,138,0.42)'); g.addColorStop(1, 'rgba(255,215,138,0)'); cx.fillStyle = g; cx.fillRect(0, 0, 64, 64); }
    haloTex = new THREE.CanvasTexture(cv);
    haloMat = new THREE.SpriteMaterial({ map: haloTex, transparent: true, opacity: 1, depthWrite: false });
    halo = new THREE.Sprite(haloMat);
    halo.scale?.set?.(shadeR * 4.4, shadeR * 4.4, 1);
  } else {
    const hg = new THREE.SphereGeometry(shadeR * 2.1, 10, 8);
    haloMat = new THREE.MeshBasicMaterial({ color: 0xffd78a, transparent: true, opacity: 0.10, depthWrite: false });
    halo = new THREE.Mesh(hg, haloMat); halo.castShadow = halo.receiveShadow = false; geos.push(hg);
  }
  halo.name = 'prp07_lantern_halo'; halo.position.set(hangX, lanY, 0); halo.visible = true; group.add(halo);
  let light = null;
  if (withLight === true && typeof THREE.PointLight === 'function') {
    light = new THREE.PointLight('#ffcf6e', 1.1, 7.5, 2);
    light.position.set(hangX, lanY, 0);
    group.add(light);
  }
  const syncHalo = () => { const op = useSpr ? (isDusk ? 0.95 : 0.22) : (isDusk ? 0.10 : 0.03); haloMat.opacity = isLit ? op : 0; halo.visible = isLit && op > 0.01; };
  const setLit = (lit = true) => { isLit = Boolean(lit); glowMat.emissiveIntensity = isLit ? 1.05 : 0.08; if (light) light.intensity = isLit ? 1.1 : 0; syncHalo(); };
  const setDusk = (d = false) => { isDusk = Boolean(d); syncHalo(); };
  const update = () => { syncHalo(); };
  syncHalo();
  let disposed = false;
  const dispose = () => {
    if (disposed) return; disposed = true;
    for (let i = 0; i < mergedGeos.length; i++) mergedGeos[i].dispose?.();
    for (let i = 0; i < geos.length; i++) geos[i].dispose?.();
    stoneMat.dispose?.(); woodMat.dispose?.(); ironMat.dispose?.(); glowMat.dispose?.(); haloMat.dispose?.(); haloTex?.dispose?.();
  };
  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  return { group, light, halo, setLit, setDusk, update, dispose };
}
