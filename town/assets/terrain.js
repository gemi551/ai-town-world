import { makeGrassTex } from './textures.js';
import { sampleGroundY, getRiverCenterZ, getRiverHalfWidth } from './anchors.js';

const TERRAIN_SIZE = 160;
const TERRAIN_SEGMENTS = 96;

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function patchNoise(x, z) {
  return (
    Math.sin(x * 0.085 + z * 0.062) * 0.5 +
    Math.cos(x * 0.041 - z * 0.097) * 0.35 +
    Math.sin((x - z) * 0.17) * 0.15
  );
}

export function buildValleyTerrain(THREE, scene) {
  const geo = new THREE.PlaneGeometry(
    TERRAIN_SIZE,
    TERRAIN_SIZE,
    TERRAIN_SEGMENTS,
    TERRAIN_SEGMENTS
  );
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const count = pos.count;

  // Pass 1: Displace every vertex onto the sampled valley & riverbed heightfield
  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, sampleGroundY(x, z));
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();

  const norm = geo.attributes.normal;
  const colors = new Float32Array(count * 3);

  const colMeadow = new THREE.Color('#789652');
  const colMeadowLight = new THREE.Color('#88a65d');
  const colSlope = new THREE.Color('#5a7342');
  const colRidge = new THREE.Color('#4d633b');
  const colBank = new THREE.Color('#978c62');
  const colRiverbed = new THREE.Color('#8c7a5b');
  const tmp = new THREE.Color();

  // Pass 2: Blend vertex colors by elevation, surface slope, and river proximity
  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = patchNoise(x, z);
    const slope = Math.max(0, 1 - Math.abs(norm.getY(i)));

    // Base meadow floor with subtle sunlit patch variation
    tmp.copy(colMeadow).lerp(colMeadowLight, smoothstep(-0.35, 0.55, n) * 0.45);

    // Deeper olive hillsides blended by elevation and slope steepness
    const elevBlend = smoothstep(0.65, 5.4, y + n * 0.55);
    const slopeBlend = smoothstep(0.06, 0.28, slope);
    const hillsideWeight = Math.min(1, Math.max(elevBlend, slopeBlend * 0.85));
    tmp.lerp(colSlope, hillsideWeight);

    // Subtle shaded moss tint on high outer basin ridges
    const ridgeWeight = smoothstep(5.5, 13.5, y + n * 0.6);
    tmp.lerp(colRidge, ridgeWeight * 0.55);

    // River channel proximity: warm damp shore transitioning to sandy riverbed
    const riverZ = getRiverCenterZ(x);
    const halfW = Math.max(0.5, getRiverHalfWidth(x));
    const dist = Math.abs(z - riverZ);
    const jitter = n * 0.35;

    const bankWeight =
      1 - smoothstep(halfW * 0.9, halfW * 1.65, dist + jitter);
    const bedWeight =
      1 - smoothstep(halfW * 0.55, halfW * 1.08, dist + jitter * 0.5);
    const lowWaterMask = 1 - smoothstep(-0.1, 0.45, y);

    tmp.lerp(colBank, bankWeight * 0.55);
    tmp.lerp(colRiverbed, Math.max(bedWeight, lowWaterMask * 0.85));

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  let grassTex = null;
  if (typeof makeGrassTex === 'function') {
    grassTex = makeGrassTex(THREE);
    if (grassTex) {
      if (THREE.RepeatWrapping !== undefined) {
        grassTex.wrapS = THREE.RepeatWrapping;
        grassTex.wrapT = THREE.RepeatWrapping;
      }
      if (grassTex.repeat && typeof grassTex.repeat.set === 'function') {
        grassTex.repeat.set(18, 18);
      }
    }
  }

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: grassTex || undefined,
    roughness: 0.92,
    metalness: 0.02,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'valley_terrain';
  mesh.receiveShadow = true;
  mesh.castShadow = false;

  if (scene && typeof scene.add === 'function') {
    scene.add(mesh);
  }

  const dispose = () => {
    if (scene && typeof scene.remove === 'function') {
      scene.remove(mesh);
    }
    geo.dispose();
    mat.dispose();
    if (grassTex && typeof grassTex.dispose === 'function') {
      grassTex.dispose();
    }
  };

  return { mesh, dispose };
}
