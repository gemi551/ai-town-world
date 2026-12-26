const normMode = (m) => (m === 'flood' || m === 'blackout' ? m : 'normal');

function makeMoonHaloTex(THREE) {
  if (typeof document === 'undefined' || typeof THREE.CanvasTexture !== 'function') return null;
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const ctx = cv.getContext?.('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0.0, 'rgba(255,244,214,0.95)');
    g.addColorStop(0.18, 'rgba(255,242,208,0.78)');
    g.addColorStop(0.28, 'rgba(232,238,255,0.34)');
    g.addColorStop(0.5, 'rgba(218,230,255,0.12)');
    g.addColorStop(0.76, 'rgba(218,230,255,0.025)');
    g.addColorStop(0.94, 'rgba(218,230,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(cv);
}

export function buildMoonDisc(THREE, scene, opts = {}) {
  const group = new THREE.Group();
  group.name = 'moon_disc';
  const side = THREE.DoubleSide !== undefined ? THREE.DoubleSide : 2;

  const coreGeo = new THREE.CircleGeometry(1.15, 24);
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfff3d1,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.castShadow = false;
  coreMesh.receiveShadow = false;

  const haloTex = makeMoonHaloTex(THREE);
  const haloGeo = haloTex && typeof THREE.PlaneGeometry === 'function'
    ? new THREE.PlaneGeometry(6.4, 6.4)
    : new THREE.CircleGeometry(2.35, 24);
  const haloMat = new THREE.MeshBasicMaterial(haloTex
    ? { map: haloTex, transparent: true, opacity: 0, depthWrite: false, side }
    : { color: 0xdce8ff, transparent: true, opacity: 0, depthWrite: false, side });
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.castShadow = false;
  haloMesh.receiveShadow = false;
  haloMesh.position?.set?.(0, 0, -0.05);

  group.add(haloMesh);
  group.add(coreMesh);
  group.position?.set?.(-16, 20.5, -24);
  group.lookAt?.(0, 0, 0);

  let mode = normMode(opts?.mode);
  let dusk = Boolean(opts?.dusk);
  let disposed = false;

  function syncState() {
    if (disposed) {
      group.visible = false;
      coreMat.opacity = 0;
      coreMesh.visible = false;
      haloMat.opacity = 0;
      haloMesh.visible = false;
      return;
    }
    if (mode === 'blackout') {
      group.visible = true;
      coreMesh.visible = !haloTex;
      coreMat.opacity = haloTex ? 0 : 0.88;
      haloMat.opacity = haloTex ? 0.95 : 0.22;
      haloMesh.visible = true;
    } else if (mode === 'normal' && dusk) {
      group.visible = true;
      coreMesh.visible = !haloTex;
      coreMat.opacity = haloTex ? 0 : 0.42;
      haloMat.opacity = haloTex ? 0.72 : 0;
      haloMesh.visible = Boolean(haloTex);
    } else {
      group.visible = false;
      coreMesh.visible = false;
      coreMat.opacity = 0;
      haloMat.opacity = 0;
      haloMesh.visible = false;
    }
  }

  syncState();
  if (scene?.add) scene.add(group);

  function setMode(next) { mode = normMode(next); syncState(); }
  function getMode() { return mode; }
  function setDusk(flag) { dusk = Boolean(flag); syncState(); }
  function isDusk() { return dusk; }

  function dispose() {
    if (disposed) return;
    disposed = true;
    group.visible = false;
    if (group.parent?.remove) group.parent.remove(group);
    else if (scene?.remove) scene.remove(group);
    coreGeo.dispose?.();
    haloGeo.dispose?.();
    coreMat.dispose?.();
    haloMat.dispose?.();
    haloTex?.dispose?.();
  }

  group.dispose = dispose;
  group.userData = group.userData || {};
  group.userData.dispose = dispose;
  return { group, setMode, getMode, setDusk, isDusk, dispose };
}

export default buildMoonDisc;
