// Roadside & meadow wildflower wind-sway module for AI Town
const FLOWER_SPOTS = [
  [-5.8, 3.6],
  [-4.2, 4.9],
  [-2.8, 5.4],
  [2.7, 5.1],
  [4.8, 4.2],
  [6.1, 2.9],
  [-6.9, -2.4],
  [7.2, -3.1],
];

const MODE_CFG = {
  normal: { amp: 0.06, speed: 1.0 },
  blackout: { amp: 0.03, speed: 1.0 },
  flood: { amp: 0.16, speed: 1.9 },
};

function normMode(mode) {
  return mode === 'flood' || mode === 'blackout' ? mode : 'normal';
}

export function buildFlowerSway(THREE, scene) {
  let mode = 'normal';
  let disposed = false;

  if (
    !THREE ||
    !scene ||
    typeof THREE.Group !== 'function' ||
    typeof THREE.Mesh !== 'function' ||
    typeof THREE.CylinderGeometry !== 'function' ||
    typeof THREE.MeshBasicMaterial !== 'function'
  ) {
    return {
      group: null,
      count: 0,
      update() {},
      setMode(m) { mode = normMode(m); return mode; },
      dispose() { disposed = true; },
    };
  }

  const group = new THREE.Group();
  group.name = 'flower_sway_group';

  const stemGeo = new THREE.CylinderGeometry(0.012, 0.02, 0.28, 5);
  stemGeo.translate?.(0, 0.14, 0);

  const headGeo = typeof THREE.DodecahedronGeometry === 'function'
    ? new THREE.DodecahedronGeometry(0.055, 0)
    : new THREE.CylinderGeometry(0.055, 0.03, 0.06, 6);
  headGeo.translate?.(0, 0.29, 0);

  const stemMat = new THREE.MeshBasicMaterial({ color: 0x5d8252 });
  const petalMat = new THREE.MeshBasicMaterial({ color: 0xf4d37e });

  const tufts = [];
  for (let i = 0; i < FLOWER_SPOTS.length; i++) {
    const [x, z] = FLOWER_SPOTS[i];
    const tuft = new THREE.Group();
    tuft.name = `flower_tuft_${i}`;
    tuft.position.set(x, 0.02, z);

    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.castShadow = false;
    stem.receiveShadow = false;
    const head = new THREE.Mesh(headGeo, petalMat);
    head.castShadow = false;
    head.receiveShadow = false;
    tuft.add(stem);
    tuft.add(head);

    tufts.push({ tuft, phase: i * 0.94, rate: 0.9 + (i % 3) * 0.12 });
    group.add(tuft);
  }

  const update = (t = 0) => {
    if (disposed) return;
    const sec = Number.isFinite(Number(t)) ? Number(t) : 0;
    const { amp, speed } = MODE_CFG[mode];
    for (let i = 0; i < tufts.length; i++) {
      const f = tufts[i];
      const w = sec * speed * f.rate + f.phase;
      f.tuft.rotation.x = Math.sin(w * 0.85) * amp * 0.65;
      f.tuft.rotation.z = Math.cos(w) * amp;
    }
  };

  const setMode = (m) => {
    mode = normMode(m);
    return mode;
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    scene.remove?.(group);
    stemGeo.dispose?.();
    headGeo.dispose?.();
    stemMat.dispose?.();
    petalMat.dispose?.();
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  scene.add?.(group);
  update(0);

  return { group, count: tufts.length, update, setMode, dispose };
}

export default buildFlowerSway;
