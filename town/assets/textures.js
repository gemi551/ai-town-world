// FND-03: Procedural 256x256 CanvasTexture factory (zero external assets)
import { createRng, fbm2 } from "./noise.js";
import { PALETTE } from "./palette.js";

const S = 256;
const TEX_CACHE = new Map();

function toHex(v, fb) {
  if (typeof v === "string" && /^#[0-9a-f]{3,8}$/i.test(v)) return v;
  if (typeof v === "number" && Number.isFinite(v)) return "#" + (v >>> 0).toString(16).padStart(6, "0").slice(-6);
  if (v && typeof v === "object") return toHex(v.base ?? v.primary ?? v.main ?? v.hex ?? v.light, fb);
  return fb;
}
function pal(k, fb) { return PALETTE && k in PALETTE ? toHex(PALETTE[k], fb) : fb; }
function rgb(hex) {
  const h = String(hex).replace("#", "");
  const f = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.padEnd(6, "0").slice(0, 6);
  const n = parseInt(f, 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgba(r, g, b, a = 1) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return a < 1 ? `rgba(${c(r)},${c(g)},${c(b)},${a})` : `rgb(${c(r)},${c(g)},${c(b)})`;
}
function cl(v) { return v < 0 ? 0 : v > 255 ? 255 : v; }
function mkCanvas() {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = S; canvas.height = S;
  return { canvas, ctx: canvas.getContext("2d") };
}
function finish(THREE, canvas, rx = 1, ry = 1, key = null) {
  const tex = new THREE.CanvasTexture(canvas);
  if (THREE.SRGBColorSpace !== undefined) tex.colorSpace = THREE.SRGBColorSpace;
  else if (THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
  if (THREE.RepeatWrapping !== undefined) { tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; }
  if (tex.repeat && typeof tex.repeat.set === "function") tex.repeat.set(rx, ry);
  tex.needsUpdate = true;
  if (key !== null) TEX_CACHE.set(key, tex);
  return tex;
}

export function makeWoodTex(THREE, seed = 101) {
  const key = `wood:${seed}`;
  if (TEX_CACHE.has(key)) return TEX_CACHE.get(key);
  const c = mkCanvas();
  if (!c) return null;
  const { canvas, ctx } = c;
  const [br, bg, bb] = rgb(pal("wood", "#8c603e"));
  const rng = createRng(seed), img = ctx.createImageData(S, S), d = img.data;
  const knots = [0, 1].map(() => ({ x: 48 + rng() * 160, y: 40 + rng() * 176, r: 9 + rng() * 10 }));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let w = (fbm2(x * 0.02, y * 0.008, 3, seed) - 0.5) * 14;
    for (const k of knots) {
      const dist = Math.hypot(x - k.x, (y - k.y) * 0.6);
      if (dist < k.r * 2.4) w += (1 - dist / (k.r * 2.4)) * k.r * 0.7;
    }
    const sh = 0.76 + (Math.sin((x + w) * 0.24) * 0.5 + 0.5) * 0.28 + fbm2(x * 0.14, y * 0.03, 2, seed + 7) * 0.18;
    const i = (y * S + x) * 4;
    d[i] = cl(br * sh); d[i + 1] = cl(bg * sh * 0.96); d[i + 2] = cl(bb * sh * 0.92); d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.strokeStyle = rgba(br * 0.42, bg * 0.4, bb * 0.38, 0.55); ctx.lineWidth = 2;
  for (let px = 64; px < S; px += 64) { ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, S); ctx.stroke(); }
  return finish(THREE, canvas, 1, 1, key);
}

export function makePlasterTex(THREE, seed = 202) {
  const key = `plaster:${seed}`;
  if (TEX_CACHE.has(key)) return TEX_CACHE.get(key);
  const c = mkCanvas();
  if (!c) return null;
  const { canvas, ctx } = c;
  const [br, bg, bb] = rgb(pal("plaster", pal("wall", "#dfd2bc")));
  const img = ctx.createImageData(S, S), d = img.data;
  for (let y = 0; y < S; y++) {
    const dt = Math.max(0, (y - S * 0.62) / (S * 0.38));
    for (let x = 0; x < S; x++) {
      const g = (fbm2(x * 0.075, y * 0.075, 4, seed) - 0.5) * 26 + (fbm2(x * 0.25, y * 0.25, 2, seed + 13) - 0.5) * 10;
      const damp = dt * dt * (14 + fbm2(x * 0.05, y * 0.03, 3, seed + 29) * 18);
      const i = (y * S + x) * 4;
      d[i] = cl(br + g - damp); d[i + 1] = cl(bg + g - damp * 0.92); d[i + 2] = cl(bb + g - damp * 1.12); d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finish(THREE, canvas, 1, 1, key);
}

export function makeStoneTex(THREE, seed = 303) {
  const key = `stone:${seed}`;
  if (TEX_CACHE.has(key)) return TEX_CACHE.get(key);
  const c = mkCanvas();
  if (!c) return null;
  const { canvas, ctx } = c;
  const [br, bg, bb] = rgb(pal("stone", "#8e9094"));
  const rng = createRng(seed);
  ctx.fillStyle = rgba(br * 0.56, bg * 0.55, bb * 0.53); ctx.fillRect(0, 0, S, S);
  const rh = S / 8;
  for (let r = 0; r < 8; r++) {
    const y = r * rh; let x = (r % 2) * -(20 + rng() * 14);
    while (x < S) {
      const w = 36 + rng() * 30, t = 0.8 + fbm2((x + w * 0.5) * 0.03, y * 0.03, 3, seed + r * 11) * 0.34, wm = (rng() - 0.5) * 14;
      ctx.fillStyle = rgba(br * t + wm, bg * t + wm * 0.4, bb * t - wm * 0.3); ctx.fillRect(x + 2, y + 2, w - 4, rh - 4);
      ctx.fillStyle = rgba(255, 250, 238, 0.14); ctx.fillRect(x + 2, y + 2, w - 4, 2);
      ctx.fillStyle = rgba(20, 20, 24, 0.16); ctx.fillRect(x + 2, y + rh - 4, w - 4, 2);
      x += w;
    }
  }
  return finish(THREE, canvas, 1, 1, key);
}

export function makeGrassTex(THREE, seed = 404) {
  const key = `grass:${seed}`;
  if (TEX_CACHE.has(key)) return TEX_CACHE.get(key);
  const c = mkCanvas();
  if (!c) return null;
  const { canvas, ctx } = c;
  const [br, bg, bb] = rgb(pal("grass", "#4f7a44"));
  const rng = createRng(seed), img = ctx.createImageData(S, S), d = img.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const wm = (fbm2(x * 0.03, y * 0.03, 4, seed) - 0.5) * 28, gr = fbm2(x * 0.18, y * 0.18, 2, seed + 17) * 0.16;
    const i = (y * S + x) * 4;
    d[i] = cl(br + wm + gr * 42); d[i + 1] = cl(bg + wm * 0.75 + gr * 54); d[i + 2] = cl(bb - wm * 0.4 + gr * 26); d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.lineWidth = 1;
  for (let k = 0; k < 180; k++) {
    const gx = rng() * S, gy = rng() * S;
    ctx.strokeStyle = k % 2 ? rgba(br + 34, bg + 42, bb + 12, 0.35) : rgba(br - 18, bg - 16, bb - 10, 0.3);
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + (rng() - 0.5) * 5, gy - (4 + rng() * 5)); ctx.stroke();
  }
  return finish(THREE, canvas, 2, 2, key);
}

export function makeRoofTex(THREE, seed = 505) {
  const key = `roof:${seed}`;
  if (TEX_CACHE.has(key)) return TEX_CACHE.get(key);
  const c = mkCanvas();
  if (!c) return null;
  const { canvas, ctx } = c;
  const [br, bg, bb] = rgb(pal("roof", "#9e4c36"));
  const rng = createRng(seed), tw = S / 8, th = S / 10;
  ctx.fillStyle = rgba(br * 0.52, bg * 0.5, bb * 0.48); ctx.fillRect(0, 0, S, S);
  for (let r = -1; r <= 10; r++) {
    const off = (r % 2) * (tw * 0.5), y = r * th;
    for (let c = -1; c <= 9; c++) {
      const x = c * tw + off, sh = 0.8 + (rng() - 0.5) * 0.24 + (fbm2(x * 0.04, y * 0.04, 2, seed) - 0.5) * 0.2;
      ctx.fillStyle = rgba(br * sh, bg * sh, bb * sh);
      ctx.beginPath(); ctx.moveTo(x + 1, y); ctx.lineTo(x + tw - 1, y); ctx.lineTo(x + tw - 1, y + th * 0.72);
      ctx.quadraticCurveTo(x + tw * 0.5, y + th * 1.18, x + 1, y + th * 0.72); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = rgba(br * 0.36, bg * 0.34, bb * 0.32, 0.55); ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = rgba(255, 228, 200, 0.12); ctx.fillRect(x + 3, y + 2, tw - 6, 2);
    }
  }
  return finish(THREE, canvas, 1, 1, key);
}
