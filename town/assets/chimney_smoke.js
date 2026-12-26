// AI Town — Lightweight low-poly chimney smoke driven by cumulative time t
const PUFFS = 5;
const MODES = {
  normal: { opacity: 0.28, rise: 1.85, driftX: 0.55, driftZ: 0.22, speed: 0.22 },
  blackout: { opacity: 0.12, rise: 1.15, driftX: 0.35, driftZ: 0.15, speed: 0.16 },
  flood: { opacity: 0.22, rise: 0.95, driftX: 1.65, driftZ: 0.65, speed: 0.36 },
};

export function buildChimneySmoke(THREE, scene, emitters = [], opts = {}) {
  const group = new THREE.Group();
  group.name = 'chimney_smoke';

  const list = Array.isArray(emitters)
    ? emitters.filter((e) => e && Number.isFinite(e.x) && Number.isFinite(e.y) && Number.isFinite(e.z))
    : [];

  let mode = MODES[opts.mode] ? opts.mode : 'normal';
  let lastT = 0;

  const geo = new THREE.SphereGeometry(0.24, 6, 5);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xf4f6f8,
    transparent: true,
    opacity: MODES[mode].opacity,
    depthWrite: false,
  });

  const puffs = [];
  for (let ei = 0; ei < list.length; ei++) {
    const em = list[ei];
    for (let i = 0; i < PUFFS; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = false;
      m.receiveShadow = false;
      m.userData = { emitterId: em.id || `em_${ei}`, ei, i };
      group.add(m);
      puffs.push({ mesh: m, em, ei, i });
    }
  }

  scene?.add?.(group);

  const applyTime = (t = 0) => {
    const time = Number.isFinite(t) ? t : 0;
    lastT = time;
    const cfg = MODES[mode];
    for (let k = 0; k < puffs.length; k++) {
      const p = puffs[k];
      const raw = time * cfg.speed + p.i / PUFFS;
      const phase = ((raw % 1) + 1) % 1;
      const swayX = Math.sin(time * 0.9 + p.i * 1.3 + p.ei) * 0.08 * (0.4 + phase);
      const swayZ = Math.cos(time * 0.7 + p.i * 1.1 + p.ei) * 0.06 * (0.4 + phase);
      const x = p.em.x + phase * cfg.driftX + swayX;
      const y = p.em.y + phase * cfg.rise;
      const z = p.em.z + phase * cfg.driftZ + swayZ;
      p.mesh.position.set(x, y, z);
      const s = 0.65 + phase * 1.15;
      p.mesh.scale?.set?.(s, s * 0.85, s);
    }
  };

  const update = (t = 0) => {
    if (!disposed) applyTime(t);
  };

  const setMode = (nextMode) => {
    if (!MODES[nextMode]) return mode;
    mode = nextMode;
    mat.opacity = MODES[mode].opacity;
    if (!disposed) applyTime(lastT);
    return mode;
  };

  const getMode = () => mode;

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    scene?.remove?.(group);
    geo?.dispose?.();
    mat?.dispose?.();
    puffs.length = 0;
  };

  applyTime(0);
  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  return { group, emitters: list, update, setMode, getMode, dispose };
}
