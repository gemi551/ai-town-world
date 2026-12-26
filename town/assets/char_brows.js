import { HEAD_ANCHORS } from './char_head.js';
import { RESIDENT_META } from './palette.js';

const MOOD_PRESETS = Object.freeze({
  neutral: { ly: 0.0, ry: 0.0, lz: 0.04, rz: -0.04 },
  happy: { ly: 0.012, ry: 0.012, lz: 0.12, rz: -0.12 },
  curious: { ly: 0.016, ry: -0.006, lz: 0.18, rz: 0.04 },
  stern: { ly: -0.012, ry: -0.012, lz: -0.18, rz: 0.18 },
  angry: { ly: -0.018, ry: -0.018, lz: -0.34, rz: 0.34 },
  anxious: { ly: 0.008, ry: 0.008, lz: 0.28, rz: -0.28 },
  alert: { ly: -0.008, ry: -0.008, lz: -0.1, rz: 0.1 },
});

function resolveBrowColor(input) {
  if (typeof input === 'string' && RESIDENT_META && RESIDENT_META[input]) {
    const meta = RESIDENT_META[input];
    return meta.brow ?? meta.browColor ?? meta.hair ?? meta.hairColor ?? '#3a2e26';
  }
  if (typeof input === 'string' && input.startsWith('c_')) return '#3a2e26';
  return input ?? '#3a2e26';
}

function makeTaperedBrowGeometry(THREE, side) {
  const halfW = 0.034; // total brow width ~0.068m
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-halfW, -0.003, -0.003),
    new THREE.Vector3(0, 0.0085, 0.003),
    new THREE.Vector3(halfW, -0.004, -0.01),
  ]);

  const segs = 14;
  const radialSegs = 8;
  const geo = new THREE.TubeGeometry(curve, segs, 0.009, radialSegs, false);
  const pos = geo.attributes.position;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    // Flip taper direction for left brow so inner end is fuller and outer tip tapers cleanly
    const fromInner = side < 0 ? 1 - u : u;
    const taper = 1.0 - Math.pow(fromInner, 1.35) * 0.56;
    curve.getPointAt(u, center);

    for (let j = 0; j <= radialSegs; j++) {
      const idx = i * (radialSegs + 1) + j;
      v.fromBufferAttribute(pos, idx).sub(center);
      v.x *= 1.0;
      v.y *= taper * 0.95;
      v.z *= taper * 0.72;
      v.add(center);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export function buildCharBrows(THREE, browColor = '#3a2e26', mood = 'neutral') {
  const group = new THREE.Group();
  group.name = 'char_brows';

  const color = resolveBrowColor(browColor);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.78,
    metalness: 0.02,
  });

  const baseY = HEAD_ANCHORS.browsY;
  // Slightly behind frontZ at the lateral brow positions to follow forehead curve while staying lifted
  const baseZ = HEAD_ANCHORS.frontZ - 0.008;
  const browX = 0.068;

  const leftGeo = makeTaperedBrowGeometry(THREE, -1);
  const rightGeo = makeTaperedBrowGeometry(THREE, 1);

  const leftBrow = new THREE.Mesh(leftGeo, mat);
  leftBrow.name = 'char_brow_left';
  leftBrow.position.set(-browX, baseY, baseZ);
  leftBrow.rotation.y = -0.26;
  leftBrow.castShadow = false;
  leftBrow.receiveShadow = true;

  const rightBrow = new THREE.Mesh(rightGeo, mat);
  rightBrow.name = 'char_brow_right';
  rightBrow.position.set(browX, baseY, baseZ);
  rightBrow.rotation.y = 0.26;
  rightBrow.castShadow = false;
  rightBrow.receiveShadow = true;

  group.add(leftBrow, rightBrow);

  const setMood = (moodName = 'neutral') => {
    const key = typeof moodName === 'string' ? moodName.trim().toLowerCase() : '';
    const resolved = Object.prototype.hasOwnProperty.call(MOOD_PRESETS, key) ? key : 'neutral';
    const preset = MOOD_PRESETS[resolved];
    leftBrow.position.y = baseY + preset.ly;
    rightBrow.position.y = baseY + preset.ry;
    leftBrow.rotation.z = preset.lz;
    rightBrow.rotation.z = preset.rz;
    group.userData.mood = resolved;
  };

  setMood(mood);

  const geos = [leftGeo, rightGeo];
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < geos.length; i++) geos[i].dispose?.();
    mat.dispose?.();
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };

  return { group, setMood, dispose };
}
