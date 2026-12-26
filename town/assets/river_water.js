// TER-03: Curved river water ribbon with scrolling ripples & flood level
import { PALETTE } from "./palette.js";
import { getRiverCenterZ, getRiverHalfWidth } from "./anchors.js";

const X_MIN = -80;
const X_MAX = 80;
const SEGMENTS = 96;
const FLOOD_RISE = 0.42;
const FLOOD_COLOR = 0x2c6b78;

function createRippleTexture(THREE) {
  if (typeof document === "undefined" || !THREE.CanvasTexture) return null;
  const w = 256, h = 128;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Bright cyan base keeps tinted material rich PALETTE.riverDeep
  ctx.fillStyle = "#cde6f0";
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 24; i++) {
    const y = (i / 24) * h;
    const bh = 3 + (i % 3) * 1.6;
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.22)" : "rgba(42,102,130,0.14)";
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= w; x += 16) {
      ctx.lineTo(x, y + Math.sin((x / w) * Math.PI * 2 + i * 0.9) * 3.2);
    }
    ctx.lineTo(w, y + bh);
    ctx.lineTo(0, y + bh);
    ctx.closePath();
    ctx.fill();
  }

  let s = 1973;
  const next = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  ctx.lineCap = "round";
  for (let i = 0; i < 42; i++) {
    const x = next() * w, y = 8 + next() * (h - 16), len = 10 + next() * 24;
    ctx.strokeStyle = `rgba(255,255,255,${(0.28 + next() * 0.42).toFixed(2)})`;
    ctx.lineWidth = 1 + next() * 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo((x + len) % w, y + (next() - 0.5) * 2.5);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 1);
  if ("colorSpace" in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildRibbonGeometry(THREE) {
  const count = SEGMENTS + 1;
  const positions = new Float32Array(count * 6);
  const uvs = new Float32Array(count * 4);
  const indices = new Uint16Array(SEGMENTS * 6);
  const dx = 0.5;

  for (let i = 0; i <= SEGMENTS; i++) {
    const u = i / SEGMENTS;
    const x = X_MIN + u * (X_MAX - X_MIN);
    const cz = getRiverCenterZ(x);
    const hw = getRiverHalfWidth(x);
    const dzdx = (getRiverCenterZ(x + dx) - getRiverCenterZ(x - dx)) / (2 * dx);
    const inv = 1 / Math.hypot(1, dzdx);
    const nx = -dzdx * inv, nz = inv;

    const vi = i * 6;
    positions[vi] = x - nx * hw;
    positions[vi + 1] = 0;
    positions[vi + 2] = cz - nz * hw;
    positions[vi + 3] = x + nx * hw;
    positions[vi + 4] = 0;
    positions[vi + 5] = cz + nz * hw;

    const ui = i * 4;
    uvs[ui] = u;
    uvs[ui + 1] = 0;
    uvs[ui + 2] = u;
    uvs[ui + 3] = 1;

    if (i < SEGMENTS) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3, ii = i * 6;
      indices[ii] = a;
      indices[ii + 1] = c;
      indices[ii + 2] = b;
      indices[ii + 3] = b;
      indices[ii + 4] = c;
      indices[ii + 5] = d;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  return geo;
}

export function buildRiverWater(THREE, scene, waterY = -0.18) {
  const baseY = Number.isFinite(waterY) ? waterY : -0.18;
  const geometry = buildRibbonGeometry(THREE);
  const rippleTex = createRippleTexture(THREE);

  const opts = {
    color: PALETTE.riverDeep,
    transparent: true,
    opacity: 0.86,
    roughness: 0.14,
    metalness: 0.08,
    side: THREE.DoubleSide ?? 2,
    depthWrite: false,
  };
  if (rippleTex) {
    opts.map = rippleTex;
    opts.bumpMap = rippleTex;
    opts.bumpScale = 0.035;
  }

  const MatCtor = THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial;
  const material = new MatCtor(
    THREE.MeshPhysicalMaterial ? { ...opts, clearcoat: 0.45, clearcoatRoughness: 0.18 } : opts
  );

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "river_water";
  mesh.position.y = baseY;
  mesh.receiveShadow = true;
  if (scene && typeof scene.add === "function") scene.add(mesh);

  let targetY = baseY, currentY = baseY, lastT = null, curLv = 0, flowPhase = 0;
  const baseHex = typeof PALETTE.riverDeep === "string" ? parseInt(PALETTE.riverDeep.slice(1), 16) : (Number(PALETTE.riverDeep) || 0x2f7fa3);
  const lerpHex = (a, b, t) => {
    const ch = (s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
    return (ch(16) << 16) | (ch(8) << 8) | ch(0);
  };

  function setLevel(level) {
    curLv = Math.max(0, Math.min(1, Number(level) || 0));
    targetY = currentY = baseY + curLv * FLOOD_RISE;
    mesh.position.y = currentY;
    material.color?.setHex?.(lerpHex(baseHex, FLOOD_COLOR, curLv));
    if ("bumpScale" in material) material.bumpScale = 0.035 + curLv * 0.025;
  }

  function update(t) {
    const time = Number.isFinite(t) ? t : 0;
    const dt = lastT === null ? 0.016 : Math.max(0, Math.min(0.1, time - lastT));
    lastT = time;
    currentY += (targetY - currentY) * (1 - Math.exp(-3.2 * dt));
    const amp = 0.012 + curLv * 0.014;
    mesh.position.y = currentY + Math.sin(time * 1.1) * amp;
    flowPhase += dt * (0.14 + curLv * 0.18);
    if (rippleTex) {
      rippleTex.offset.x = -flowPhase;
      rippleTex.offset.y = Math.sin(time * 0.35) * 0.035;
    }
  }

  function dispose() {
    if (scene && typeof scene.remove === "function") scene.remove(mesh);
    geometry.dispose?.();
    material.dispose?.();
    rippleTex?.dispose?.();
  }

  return { mesh, update, setLevel, dispose };
}
