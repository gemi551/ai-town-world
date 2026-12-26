/**
 * T56-03: Gentle slanted rain streaks for 'flood' mode only.
 * Single draw-call LineSegments; zero per-frame work when not in flood mode.
 */

function createRng(seed = 5603) {
  let s = (Number(seed) || 5603) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function wrap(v, min, span) {
  return min + ((((v - min) % span) + span) % span);
}

export function buildFloodRain(THREE, scene, opts = {}) {
  const rawCount = Number(opts.count);
  const count = Math.max(60, Math.min(80, Number.isFinite(rawCount) ? Math.round(rawCount) : 72));
  const rng = createRng(opts.seed ?? 5603);

  const area = 36; // [-18, 18]
  const half = area * 0.5;
  const maxY = 14;
  const slantX = 0.24;
  const streakLen = 0.85;
  const fallSpeed = 9.5;
  const driftX = 2.6;

  const baseX = new Float32Array(count);
  const baseY = new Float32Array(count);
  const baseZ = new Float32Array(count);
  const speedMul = new Float32Array(count);
  const positions = new Float32Array(count * 6);

  for (let i = 0; i < count; i++) {
    const x = -half + rng() * area;
    const y = rng() * maxY;
    const z = -half + rng() * area;
    baseX[i] = x;
    baseY[i] = y;
    baseZ[i] = z;
    speedMul[i] = 0.82 + rng() * 0.36;
    const o = i * 6;
    positions[o] = x;
    positions[o + 1] = y;
    positions[o + 2] = z;
    positions[o + 3] = x + slantX;
    positions[o + 4] = y + streakLen;
    positions[o + 5] = z;
  }

  const geometry = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  geometry.setAttribute('position', posAttr);

  const material = new THREE.LineBasicMaterial({
    color: 0xb8d4e0,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });

  const lines = new THREE.LineSegments(geometry, material);
  lines.name = 'flood_rain_lines';
  lines.castShadow = false;
  lines.receiveShadow = false;
  lines.frustumCulled = false;

  const group = new THREE.Group();
  group.name = 'flood_rain';
  group.visible = false;
  group.add(lines);

  if (scene && typeof scene.add === 'function') {
    scene.add(group);
  }

  let mode = 'normal';
  let disposed = false;

  function setMode(nextMode) {
    if (disposed) return;
    mode = nextMode === 'flood' || nextMode === 'blackout' || nextMode === 'normal' ? nextMode : 'normal';
    group.visible = mode === 'flood';
  }

  function getMode() {
    return mode;
  }

  function update(t = 0) {
    if (disposed || mode !== 'flood') return;
    const time = Number.isFinite(t) ? t : 0;
    for (let i = 0; i < count; i++) {
      const mul = speedMul[i];
      const y = wrap(baseY[i] - fallSpeed * mul * time, 0, maxY);
      const x = wrap(baseX[i] - driftX * mul * time, -half, area);
      const z = baseZ[i];
      const o = i * 6;
      positions[o] = x;
      positions[o + 1] = y;
      positions[o + 2] = z;
      positions[o + 3] = x + slantX;
      positions[o + 4] = y + streakLen;
      positions[o + 5] = z;
    }
    posAttr.needsUpdate = true;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (group.parent && typeof group.parent.remove === 'function') {
      group.parent.remove(group);
    } else if (scene && typeof scene.remove === 'function') {
      scene.remove(group);
    }
    geometry.dispose?.();
    material.dispose?.();
    group.visible = false;
  }

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };

  return { group, count, setMode, getMode, update, dispose };
}

export default buildFloodRain;
