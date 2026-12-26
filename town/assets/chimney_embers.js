// Rising warm-orange chimney ember particles module for AI Town
const DEFAULT_EMITTERS = [
  { x: -6.4, y: 3.65, z: -2.9 },
  { x: 5.8, y: 3.5, z: 2.3 },
];

const COUNT = 5;

function normMode(mode) {
  return mode === 'flood' || mode === 'blackout' ? mode : 'normal';
}

export function buildChimneyEmbers(THREE, scene, opts = {}) {
  let mode = normMode(opts?.mode);
  let dusk = Boolean(opts?.dusk);
  let disposed = false;

  if (
    !THREE ||
    !scene ||
    typeof THREE.Group !== 'function' ||
    typeof THREE.Mesh !== 'function' ||
    typeof THREE.SphereGeometry !== 'function' ||
    typeof THREE.MeshBasicMaterial !== 'function'
  ) {
    return {
      group: null,
      count: 0,
      update() {},
      setMode(m) { mode = normMode(m); return mode; },
      setDusk(flag) { dusk = Boolean(flag); return dusk; },
      dispose() { disposed = true; },
    };
  }

  const rawEmitters = Array.isArray(opts?.emitters)
    ? opts.emitters.filter((e) => e && Number.isFinite(e.x) && Number.isFinite(e.y) && Number.isFinite(e.z))
    : [];
  const emitters = rawEmitters.length ? rawEmitters : DEFAULT_EMITTERS;

  const group = new THREE.Group();
  group.name = 'chimney_embers_group';

  const geo = new THREE.SphereGeometry(0.032, 6, 4);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xff8c3a,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  const useInstanced =
    typeof THREE.InstancedMesh === 'function' && typeof THREE.Matrix4 === 'function';
  let im = null;
  let tmpMat = null;
  const embers = [];

  if (useInstanced) {
    im = new THREE.InstancedMesh(geo, mat, COUNT);
    im.name = 'chimney_embers_instanced';
    im.castShadow = false;
    im.receiveShadow = false;
    tmpMat = new THREE.Matrix4();
    for (let i = 0; i < COUNT; i++) {
      const em = emitters[i % emitters.length];
      if (typeof tmpMat.makeTranslation === 'function') {
        tmpMat.makeTranslation(em.x, em.y, em.z);
      } else {
        tmpMat.setPosition?.(em.x, em.y, em.z);
      }
      im.setMatrixAt(i, tmpMat);
      embers.push({
        em,
        phase: i / COUNT,
        speed: 0.24 + (i % 3) * 0.05,
        rise: 1.5 + (i % 2) * 0.35,
        swayAmp: 0.09 + (i % 2) * 0.03,
        seed: i * 1.37,
      });
    }
    if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
    group.add(im);
  } else {
    for (let i = 0; i < COUNT; i++) {
      const em = emitters[i % emitters.length];
      const m = new THREE.Mesh(geo, mat);
      m.name = `chimney_ember_${i}`;
      m.castShadow = false;
      m.receiveShadow = false;
      m.position.set(em.x, em.y, em.z);
      group.add(m);
      embers.push({
        mesh: m,
        em,
        phase: i / COUNT,
        speed: 0.24 + (i % 3) * 0.05,
        rise: 1.5 + (i % 2) * 0.35,
        swayAmp: 0.09 + (i % 2) * 0.03,
        seed: i * 1.37,
      });
    }
  }

  const applyVis = () => {
    if (disposed) return;
    if (mode === 'blackout') {
      mat.opacity = 0.85;
      group.visible = true;
    } else if (mode === 'normal' && dusk) {
      mat.opacity = 0.65;
      group.visible = true;
    } else {
      mat.opacity = 0;
      group.visible = false;
    }
  };

  const update = (t = 0) => {
    if (disposed || !group.visible) return;
    const sec = Number.isFinite(Number(t)) ? Number(t) : 0;
    if (im) {
      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        const u = ((sec * e.speed + e.phase) % 1 + 1) % 1;
        const swayX = Math.sin(sec * 1.8 + e.seed) * e.swayAmp * (0.4 + u);
        const swayZ = Math.cos(sec * 1.3 + e.seed) * e.swayAmp * 0.6 * (0.4 + u);
        const x = e.em.x + swayX;
        const y = e.em.y + u * e.rise;
        const z = e.em.z + swayZ;
        if (typeof tmpMat.makeTranslation === 'function') {
          tmpMat.makeTranslation(x, y, z);
        } else {
          tmpMat.setPosition?.(x, y, z);
        }
        im.setMatrixAt(i, tmpMat);
      }
      if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;
      return;
    }

    for (let i = 0; i < embers.length; i++) {
      const e = embers[i];
      const u = ((sec * e.speed + e.phase) % 1 + 1) % 1;
      const swayX = Math.sin(sec * 1.8 + e.seed) * e.swayAmp * (0.4 + u);
      const swayZ = Math.cos(sec * 1.3 + e.seed) * e.swayAmp * 0.6 * (0.4 + u);
      e.mesh.position.set(e.em.x + swayX, e.em.y + u * e.rise, e.em.z + swayZ);
    }
  };

  const setMode = (m) => {
    mode = normMode(m);
    applyVis();
    return mode;
  };

  const setDusk = (flag) => {
    dusk = Boolean(flag);
    applyVis();
    return dusk;
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    scene.remove?.(group);
    im?.dispose?.();
    geo.dispose?.();
    mat.dispose?.();
    im = null;
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  scene.add?.(group);
  applyVis();
  update(0);

  return { group, count: embers.length, update, setMode, setDusk, dispose };
}

export default buildChimneyEmbers;
