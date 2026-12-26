import { HEAD_ANCHORS } from './char_head.js';

const EYE_OFFSET_X = 0.068;
const EYE_OFFSET_Z = -0.002;
const EYE_YAW = 0.28;
const EYE_PITCH = -0.09;

const SCLERA_COLOR = 0xfaf6f0;
const IRIS_COLOR = 0x231b16;
const CATCHLIGHT_COLOR = 0xffffff;

const BLINK_PERIOD = 3.6;
const BLINK_DURATION = 0.19;
const MIN_SCALE_Y = 0.1;

const MOOD_PRESETS = {
  neutral: { scaleY: 1.0, tiltZ: 0 },
  happy: { scaleY: 0.82, tiltZ: 0 },
  curious: { scaleY: 1.05, tiltZ: 0.04 },
  stern: { scaleY: 0.86, tiltZ: -0.05 },
  angry: { scaleY: 0.72, tiltZ: -0.09 },
  anxious: { scaleY: 1.08, tiltZ: 0.06 },
  alert: { scaleY: 0.94, tiltZ: 0 },
};

export function buildCharEyes(THREE) {
  const group = new THREE.Group();
  group.name = 'char_eyes';
  group.position.set(0, HEAD_ANCHORS.eyesY, HEAD_ANCHORS.frontZ);

  const scleraGeo = new THREE.SphereGeometry(0.029, 16, 14);
  const irisGeo = new THREE.CircleGeometry(0.0175, 18);
  const catchlightGeo = new THREE.CircleGeometry(0.0052, 12);

  const scleraMat = new THREE.MeshStandardMaterial({
    color: SCLERA_COLOR,
    roughness: 0.36,
    metalness: 0.0,
  });

  const irisMat = new THREE.MeshStandardMaterial({
    color: IRIS_COLOR,
    roughness: 0.22,
    metalness: 0.04,
  });

  const catchlightMat = new THREE.MeshBasicMaterial({
    color: CATCHLIGHT_COLOR,
  });

  const eyeSockets = [];

  for (const side of [-1, 1]) {
    const label = side < 0 ? 'left' : 'right';
    const socket = new THREE.Group();
    socket.name = `char_eye_${label}`;
    socket.position.set(side * EYE_OFFSET_X, 0, EYE_OFFSET_Z);
    socket.rotation.set(EYE_PITCH, side * EYE_YAW, 0);

    // Flattened sclera oval hugging the curved head surface
    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.name = `char_eye_sclera_${label}`;
    sclera.scale.set(0.92, 1.08, 0.28);
    socket.add(sclera);

    // Dark espresso iris disc seated just in front of sclera front face
    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.name = `char_eye_iris_${label}`;
    iris.position.set(0, -0.001, 0.0092);
    iris.scale.set(0.94, 1.08, 1);
    socket.add(iris);

    // Upper-right specular catchlight dot for lively expression
    const catchlight = new THREE.Mesh(catchlightGeo, catchlightMat);
    catchlight.name = `char_eye_catchlight_${label}`;
    catchlight.position.set(0.0062, 0.0068, 0.0102);
    socket.add(catchlight);

    group.add(socket);
    eyeSockets.push(socket);
  }

  let moodScaleY = 1;
  let moodTiltZ = 0;

  function setMood(m = 'neutral') {
    const key = typeof m === 'string' ? m.trim().toLowerCase() : 'neutral';
    const preset = Object.prototype.hasOwnProperty.call(MOOD_PRESETS, key)
      ? MOOD_PRESETS[key]
      : MOOD_PRESETS.neutral;
    moodScaleY = Math.max(MIN_SCALE_Y, preset.scaleY);
    moodTiltZ = preset.tiltZ;
    return moodScaleY;
  }

  function blink(t, seed = 0) {
    const period = BLINK_PERIOD + (((seed * 1.37) % 1 + 1) % 1) * 0.7;
    const phase = ((t + seed * 1.91) % period + period) % period;
    let blinkScaleY = 1;

    if (phase < BLINK_DURATION) {
      const u = phase / BLINK_DURATION;
      const closeAmount = Math.sin(u * Math.PI);
      blinkScaleY = 1 - closeAmount * closeAmount * (1 - MIN_SCALE_Y);
    }

    const finalScaleY = Math.max(MIN_SCALE_Y, blinkScaleY * moodScaleY);
    for (let i = 0; i < eyeSockets.length; i++) {
      const socket = eyeSockets[i];
      const side = i === 0 ? -1 : 1;
      socket.scale.y = finalScaleY;
      socket.rotation.z = side * moodTiltZ;
    }
    return finalScaleY;
  }

  const geos = [scleraGeo, irisGeo, catchlightGeo];
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < geos.length; i++) geos[i].dispose?.();
    scleraMat.dispose?.();
    irisMat.dispose?.();
    catchlightMat.dispose?.();
  };

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };
  return { group, blink, setMood, dispose };
}
