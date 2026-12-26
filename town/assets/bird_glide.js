// High-altitude clear-weather gliding birds module for AI Town
function normMode(mode) {
  return mode === 'flood' || mode === 'blackout' ? mode : 'normal';
}

function makeBirdGeo(THREE) {
  const pts = new Float32Array([
    -0.36, 0.08, -0.06,
     0.0,  0.0,   0.14,
     0.36, 0.08, -0.06,
  ]);
  const geo = new THREE.BufferGeometry();
  if (typeof THREE.Float32BufferAttribute === 'function') {
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  } else if (typeof THREE.BufferAttribute === 'function') {
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  }
  return geo;
}

export function buildBirdGlide(THREE, scene, opts = {}) {
  let mode = normMode(opts?.mode);
  const rawCount = Number(opts?.count);
  const count = Math.min(4, Math.max(2, Number.isFinite(rawCount) ? Math.round(rawCount) : 3));
  let disposed = false;

  if (!THREE || !scene || typeof THREE.Group !== 'function' || typeof THREE.Line !== 'function' || typeof THREE.BufferGeometry !== 'function' || typeof THREE.LineBasicMaterial !== 'function') {
    return {
      group: null,
      count: 0,
      setMode(m) { mode = normMode(m); return mode; },
      getMode() { return mode; },
      update() {},
      dispose() { disposed = true; },
    };
  }

  const group = new THREE.Group();
  group.name = 'bird_glide_group';
  group.visible = mode === 'normal';

  const mat = new THREE.LineBasicMaterial({
    color: 0x3b4852,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  const geo = makeBirdGeo(THREE);
  const birds = [];

  for (let i = 0; i < count; i++) {
    const line = new THREE.Line(geo, mat);
    line.name = `bird_glide_${i}`;
    line.castShadow = false;
    line.receiveShadow = false;
    const rx = 14 + i * 3.4;
    const rz = 9.5 + i * 2.2;
    const baseY = 10.9 + (i % 3) * 0.95;
    const speed = 0.14 + (i % 2) * 0.035;
    const phase = (i / count) * Math.PI * 2;
    const bobAmp = 0.35;
    birds.push({ line, rx, rz, baseY, speed, phase, bobAmp });
    group.add(line);
  }

  const update = (t = 0) => {
    if (disposed || mode !== 'normal') return;
    const sec = Number.isFinite(Number(t)) ? Number(t) : 0;
    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
      const ang = b.phase + sec * b.speed;
      const x = Math.cos(ang) * b.rx;
      const z = Math.sin(ang) * b.rz;
      const y = Math.min(13.5, Math.max(10.5, b.baseY + Math.sin(sec * 0.7 + b.phase) * b.bobAmp));
      b.line.position.set(x, y, z);
      const vx = -Math.sin(ang) * b.rx;
      const vz = Math.cos(ang) * b.rz;
      b.line.rotation.y = Math.atan2(vx, vz);
      b.line.rotation.z = Math.sin(sec * 2.4 + b.phase) * 0.12;
    }
  };

  const setMode = (m) => {
    mode = normMode(m);
    group.visible = mode === 'normal';
    return mode;
  };

  const getMode = () => mode;

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    scene.remove?.(group);
    geo.dispose?.();
    mat.dispose?.();
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  scene.add?.(group);
  update(0);

  return { group, count, setMode, getMode, update, dispose };
}

export default buildBirdGlide;
