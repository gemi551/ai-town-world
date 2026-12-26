/**
 * TYN-01~06: Tyndall god-ray beams (dual 60-deg crossed frustum sheets,
 * single-source sun dir, gap backface cull, GLSL edge/axial/elev/near fade).
 */

const MIN_SUN_SIN = Math.sin((5 * Math.PI) / 180);
const CROSS_ANGLE = Math.PI / 3;
const MAX_ALPHA = 0.22;
const TIER_LIMITS = { high: 5, med: 3, low: 2, off: 0 };

const DEFAULT_GAPS = [
  { id: 'gap_ridge_w', worldPos: [-28, 18, -22], openNormal: [0.65, 0.55, 0.52], coneRadiusTop: 2.2, coneRadiusBottom: 7.5, maxLength: 38, dotThreshold: 0.25 },
  { id: 'gap_ridge_e', worldPos: [26, 17, -19], openNormal: [-0.62, 0.58, 0.52], coneRadiusTop: 2.0, coneRadiusBottom: 7.0, maxLength: 36, dotThreshold: 0.25 },
  { id: 'gap_mill', worldPos: [-12, 13, -4], openNormal: [0.32, 0.85, 0.42], coneRadiusTop: 1.4, coneRadiusBottom: 5.2, maxLength: 28, dotThreshold: 0.25 },
  { id: 'gap_plaza', worldPos: [2, 12, 6], openNormal: [0.15, 0.94, 0.31], coneRadiusTop: 1.8, coneRadiusBottom: 6.4, maxLength: 26, dotThreshold: 0.25 },
  { id: 'gap_bridge', worldPos: [14, 11, 10], openNormal: [-0.28, 0.88, 0.38], coneRadiusTop: 1.5, coneRadiusBottom: 5.6, maxLength: 25, dotThreshold: 0.25 },
];

const VERT = `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorldPos;
varying vec3 vViewDir;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const FRAG = `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uCamElevationDeg;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorldPos;
varying vec3 vViewDir;
void main() {
  float edge = pow(clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0), 2.5);
  float axial = smoothstep(0.0, 0.15, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));
  float elevFade = 1.0 - smoothstep(55.0, 78.0, uCamElevationDeg);
  float fadeNear = smoothstep(1.5, 4.5, length(vWorldPos - cameraPosition));
  float alpha = min(uOpacity * edge * axial * elevFade * fadeNear, 0.22);
  if (alpha <= 0.001) discard;
  gl_FragColor = vec4(uColor, alpha);
}`;

const smoothstep = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0 || 1e-6)));
  return t * t * (3 - 2 * t);
};

function normVec3(v, fb = [0, 1, 0]) {
  const x = v?.x ?? v?.[0] ?? fb[0];
  const y = v?.y ?? v?.[1] ?? fb[1];
  const z = v?.z ?? v?.[2] ?? fb[2];
  const l = Math.hypot(x, y, z) || 1;
  return { x: x / l, y: y / l, z: z / l };
}

function detectLowEnd() {
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  const win = typeof window !== 'undefined' ? window : null;
  return (nav?.deviceMemory <= 4) || (nav?.hardwareConcurrency <= 4) || (win?.innerWidth < 768);
}

function buildCrossedFrustum(THREE, rTop, rBot, len) {
  const geom = new THREE.BufferGeometry();
  const pos = [], norm = [], uv = [], idx = [];
  for (let p = 0, off = 0; p < 2; p++, off += 4) {
    const a = p === 0 ? -CROSS_ANGLE * 0.5 : CROSS_ANGLE * 0.5;
    const c = Math.cos(a), s = Math.sin(a);
    for (const [lx, ly, u, v] of [[-rTop, 0, 0, 0], [rTop, 0, 1, 0], [-rBot, -len, 0, 1], [rBot, -len, 1, 1]]) {
      pos.push(lx * c, ly, lx * s);
      norm.push(-s, 0, c);
      uv.push(u, v);
    }
    idx.push(off, off + 1, off + 2, off + 1, off + 3, off + 2);
  }
  geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geom.setIndex(idx);
  return geom;
}

export function createTyndallBeams(THREE) {
  const group = typeof THREE?.Group === 'function'
    ? new THREE.Group()
    : { name: 'tyndall_beams', visible: true, renderOrder: 6, children: [], add(o) { this.children.push(o); } };
  group.name = 'tyndall_beams';
  group.renderOrder = 6;

  let qualityTier = detectLowEnd() ? 'low' : 'high';
  let getSunDirFn = () => ({ x: 0.4, y: 0.65, z: 0.64 });
  let sampleGroundYFn = null;
  let camera = null;
  let disposed = false;
  const beams = [];

  function makeMaterial() {
    const color = typeof THREE?.Color === 'function' ? new THREE.Color(1.0, 0.93, 0.78) : { r: 1.0, g: 0.93, b: 0.78 };
    const uniforms = { uColor: { value: color }, uOpacity: { value: 0.16 }, uCamElevationDeg: { value: 25.0 } };
    const opts = {
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms,
      blending: THREE?.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      transparent: true,
      side: THREE?.DoubleSide,
    };
    return typeof THREE?.ShaderMaterial === 'function'
      ? new THREE.ShaderMaterial(opts)
      : { ...opts, dispose() { this._disposed = true; } };
  }

  function clearBeams() {
    for (const b of beams) { b.geometry?.dispose?.(); b.material?.dispose?.(); }
    beams.length = 0;
    if (Array.isArray(group.children)) group.children.length = 0;
  }

  function init(ctx = {}) {
    disposed = false;
    clearBeams();
    if (typeof ctx.getSunDir === 'function') getSunDirFn = ctx.getSunDir;
    if (typeof ctx.sampleGroundY === 'function') sampleGroundYFn = ctx.sampleGroundY;
    if (ctx.camera) camera = ctx.camera;
    const anchors = Array.isArray(ctx.gaps) && ctx.gaps.length ? ctx.gaps.slice(0, 5) : DEFAULT_GAPS;
    const canMesh = typeof THREE?.BufferGeometry === 'function' && typeof THREE?.Float32BufferAttribute === 'function' && typeof THREE?.Mesh === 'function';

    for (const gap of anchors) {
      const material = makeMaterial();
      const geometry = canMesh ? buildCrossedFrustum(THREE, gap.coneRadiusTop, gap.coneRadiusBottom, gap.maxLength) : null;
      const mesh = canMesh
        ? new THREE.Mesh(geometry, material)
        : { name: gap.id, visible: false, position: { set() {} }, quaternion: { setFromUnitVectors() {} }, scale: { set() {} }, material, geometry: null };
      mesh.name = gap.id;
      mesh.renderOrder = 6;
      mesh.frustumCulled = false;
      mesh.position?.set?.(gap.worldPos[0], gap.worldPos[1], gap.worldPos[2]);
      group.add?.(mesh);
      beams.push({ gap, mesh, geometry, material });
    }
    setQuality(ctx.qualityTier !== undefined ? ctx.qualityTier : qualityTier);
    return api;
  }

  function setQuality(tier) {
    qualityTier = tier in TIER_LIMITS ? tier : detectLowEnd() ? 'low' : 'high';
    const limit = TIER_LIMITS[qualityTier];
    group.visible = limit > 0;
    for (let i = 0; i < beams.length; i++) beams[i].mesh.visible = i < limit;
  }

  function update(_dt, state = {}) {
    if (disposed) return;
    const limit = TIER_LIMITS[qualityTier] ?? 0;
    if (limit <= 0) { group.visible = false; return; }
    const sunDir = normVec3(state.sunDir || getSunDirFn());
    if (sunDir.y <= MIN_SUN_SIN) { group.visible = false; return; }
    group.visible = true;

    const p = (state.camera || camera)?.position;
    const camElevDeg = state.camElevationDeg ?? (p ? (Math.atan2(Math.max(0, p.y || 0), Math.hypot(p.x || 0, p.z || 0) || 1e-4) * 180) / Math.PI : 25);
    const V3 = typeof THREE?.Vector3 === 'function' ? THREE.Vector3 : null;
    const down = V3 ? new V3(0, -1, 0) : { x: 0, y: -1, z: 0 };
    const ray = V3 ? new V3(-sunDir.x, -sunDir.y, -sunDir.z) : { x: -sunDir.x, y: -sunDir.y, z: -sunDir.z };

    for (let i = 0; i < beams.length; i++) {
      const b = beams[i];
      if (i >= limit) { b.mesh.visible = false; continue; }
      const n = normVec3(b.gap.openNormal);
      const thr = b.gap.dotThreshold ?? 0.25;
      const dotFade = smoothstep(thr, thr + 0.35, sunDir.x * n.x + sunDir.y * n.y + sunDir.z * n.z);
      if (dotFade <= 0.001) { b.mesh.visible = false; continue; }
      b.mesh.visible = true;

      let len = b.gap.maxLength;
      if (typeof sampleGroundYFn === 'function' && sunDir.y > 0.01) {
        const gy = sampleGroundYFn(b.gap.worldPos[0] + ray.x * len, b.gap.worldPos[2] + ray.z * len);
        if (typeof gy === 'number' && Number.isFinite(gy)) {
          const hit = (b.gap.worldPos[1] - gy) / sunDir.y;
          if (hit > 1 && hit < len) len = hit;
        }
      }
      b.mesh.scale?.set?.(1, len / (b.gap.maxLength || 1), 1);
      b.mesh.quaternion?.setFromUnitVectors?.(down, ray);
      b.material.uniforms.uCamElevationDeg.value = camElevDeg;
      b.material.uniforms.uOpacity.value = Math.min(MAX_ALPHA * dotFade, MAX_ALPHA);
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    clearBeams();
    group.visible = false;
  }

  group.dispose = dispose;
  group.userData = { ...(group.userData || {}), dispose };

  const api = { group, init, update, setQuality, dispose, get qualityTier() { return qualityTier; }, get beams() { return beams; } };
  return api;
}

export default createTyndallBeams;
