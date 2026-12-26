// PRP-07: Village wooden lantern post with warm glowing hexagonal shade
import { PALETTE } from './palette.js';
import { makeWoodTex, makeStoneTex } from './textures.js';

export function buildLanternPost(THREE, h = 2.7, withLight = false) {
  const group = new THREE.Group();
  group.name = 'prp07_lantern_post';

  const woodTex = makeWoodTex(THREE, 707);
  const stoneTex = makeStoneTex(THREE, 709);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex || undefined,
    color: PALETTE.stoneMid || '#827d73',
    roughness: 0.92,
    metalness: 0.02,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex || undefined,
    color: PALETTE.woodDark || '#4e3623',
    roughness: 0.86,
    metalness: 0.04,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#2e3136',
    roughness: 0.48,
    metalness: 0.72,
  });
  const glowHex = PALETTE.windowGlow || '#ffcf6e';
  const glowMat = new THREE.MeshStandardMaterial({
    color: glowHex,
    emissive: glowHex,
    emissiveIntensity: 1.05,
    roughness: 0.35,
    metalness: 0.0,
  });

  const geos = [];
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, cast = true) => {
    if (!geos.includes(geo)) geos.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) { m.rotation.x = rx; m.rotation.y = ry; m.rotation.z = rz; }
    m.castShadow = cast;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // Stone plinth foot seated cleanly at y = 0
  const baseH = 0.24;
  add(new THREE.BoxGeometry(0.42, baseH, 0.42), stoneMat, 0, baseH * 0.5, 0);
  add(new THREE.BoxGeometry(0.32, 0.09, 0.32), stoneMat, 0, baseH + 0.045, 0);

  // Dark timber vertical post + cap
  const postBot = baseH + 0.09;
  const postH = Math.max(1.2, h - postBot);
  add(new THREE.BoxGeometry(0.14, postH, 0.14), woodMat, 0, postBot + postH * 0.5, 0);
  add(new THREE.BoxGeometry(0.20, 0.06, 0.20), ironMat, 0, h + 0.03, 0);

  // Projecting crossbar arm (+X) + angled knee brace
  const armY = h - 0.18;
  const armLen = 0.78;
  add(new THREE.BoxGeometry(armLen, 0.10, 0.10), woodMat, armLen * 0.5 - 0.06, armY, 0);
  add(new THREE.BoxGeometry(0.54, 0.07, 0.07), woodMat, 0.21, armY - 0.20, 0, 0, 0, Math.PI * 0.25);

  // Hanging iron hook & rod
  const hangX = armLen - 0.16;
  add(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 6), ironMat, hangX, armY - 0.13, 0, 0, 0, 0, false);
  add(new THREE.BoxGeometry(0.09, 0.04, 0.12), ironMat, hangX, armY, 0);

  // Hexagonal wood-framed warm glowing lantern
  const lanY = armY - 0.38;
  const shadeH = 0.32;
  const shadeR = 0.145;
  add(new THREE.CylinderGeometry(shadeR, shadeR * 0.86, shadeH, 6), glowMat, hangX, lanY, 0, 0, 0, 0, false);

  // Top & bottom hexagonal timber collar rings
  add(new THREE.CylinderGeometry(shadeR + 0.025, shadeR + 0.025, 0.036, 6), woodMat, hangX, lanY + shadeH * 0.5 + 0.01, 0);
  add(new THREE.CylinderGeometry(shadeR * 0.88 + 0.02, shadeR * 0.82, 0.04, 6), woodMat, hangX, lanY - shadeH * 0.5 - 0.01, 0);

  // 6 slim corner wooden mullions framing the glass
  const mullGeo = new THREE.BoxGeometry(0.02, shadeH + 0.02, 0.02);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const mr = shadeR * 0.98;
    add(mullGeo, woodMat, hangX + Math.cos(a) * mr, lanY, Math.sin(a) * mr, 0, -a, 0, false);
  }

  // Peaked dark iron rain cap + finial ring
  add(new THREE.ConeGeometry(shadeR + 0.085, 0.14, 6), ironMat, hangX, lanY + shadeH * 0.5 + 0.095, 0);
  add(new THREE.CylinderGeometry(0.02, 0.03, 0.04, 6), ironMat, hangX, lanY + shadeH * 0.5 + 0.18, 0, 0, 0, 0, false);

  const haloGeo = new THREE.SphereGeometry(shadeR * 2.1, 10, 8);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xffd78a,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.name = 'prp07_lantern_halo';
  halo.position.set(hangX, lanY, 0);
  halo.castShadow = false;
  halo.receiveShadow = false;
  halo.visible = true;
  geos.push(haloGeo);
  group.add(halo);

  let light = null;
  if (withLight === true && typeof THREE.PointLight === 'function') {
    light = new THREE.PointLight('#ffcf6e', 1.1, 7.5, 2);
    light.position.set(hangX, lanY, 0);
    group.add(light);
  }

  const setLit = (lit = true) => {
    const on = Boolean(lit);
    glowMat.emissiveIntensity = on ? 1.05 : 0.08;
    if (light) light.intensity = on ? 1.1 : 0;
    haloMat.opacity = on ? 0.24 : 0;
    halo.visible = on;
  };

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < geos.length; i++) geos[i].dispose?.();
    stoneMat.dispose?.();
    woodMat.dispose?.();
    ironMat.dispose?.();
    glowMat.dispose?.();
    haloMat.dispose?.();
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  return { group, light, halo, setLit, dispose };
}
