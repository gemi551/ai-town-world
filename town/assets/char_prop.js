import { PALETTE, RESIDENT_META } from './palette.js';

function mat(T, color, r = 0.72, m = 0.04) {
  return new T.MeshStandardMaterial({ color, roughness: r, metalness: m });
}
function add(T, p, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sh = true) {
  const o = new T.Mesh(geo, m);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  o.castShadow = o.receiveShadow = sh;
  p.add(o);
  return o;
}

function buildWrench(T, g) {
  const m = mat(T, '#8f9ba4', 0.32, 0.78);
  add(T, g, new T.BoxGeometry(0.028, 0.25, 0.012), m, 0, 0.075);
  const jaw = new T.Group();
  jaw.position.set(0, 0.215, 0); jaw.rotation.z = -0.35;
  add(T, jaw, new T.BoxGeometry(0.072, 0.028, 0.014), m, 0, -0.012);
  const pg = new T.BoxGeometry(0.02, 0.056, 0.014);
  add(T, jaw, pg, m, -0.026, 0.018, 0, 0, 0, 0.14);
  add(T, jaw, pg, m, 0.026, 0.018, 0, 0, 0, -0.14);
  g.add(jaw);
  add(T, g, new T.TorusGeometry(0.022, 0.008, 8, 14), m, 0, -0.058);
}

function buildBambooCane(T, g) {
  const c = mat(T, '#b49a5d', 0.68, 0.02);
  const n = mat(T, '#876f3d', 0.78, 0.02);
  const t = mat(T, '#3a342f', 0.85, 0.04);
  add(T, g, new T.TorusGeometry(0.044, 0.013, 8, 16, Math.PI), c, 0.044, 0);
  add(T, g, new T.CylinderGeometry(0.012, 0.01, 0.56, 10), c, 0, -0.28);
  const ng = new T.TorusGeometry(0.013, 0.004, 6, 10);
  for (let i = 1; i <= 4; i++) add(T, g, ng, n, 0, -i * 0.115, 0, Math.PI / 2, 0, 0, false);
  add(T, g, new T.CylinderGeometry(0.012, 0.011, 0.036, 10), t, 0, -0.574, 0, 0, 0, 0, false);
}

function buildWickerBasket(T, g) {
  const w = mat(T, '#b68952', 0.86, 0.01);
  const r = mat(T, '#8f6739', 0.88, 0.01);
  const l = mat(T, '#f1e8d6', 0.9, 0.0);
  add(T, g, new T.TorusGeometry(0.092, 0.011, 8, 18, Math.PI), r, 0, -0.092);
  add(T, g, new T.CylinderGeometry(0.112, 0.08, 0.125, 14), w, 0, -0.155);
  add(T, g, new T.TorusGeometry(0.11, 0.011, 8, 16), r, 0, -0.094, 0, Math.PI / 2);
  const bg = new T.TorusGeometry(0.096, 0.006, 6, 16);
  add(T, g, bg, r, 0, -0.145, 0, Math.PI / 2, 0, 0, false).scale.setScalar(1.03);
  add(T, g, bg, r, 0, -0.185, 0, Math.PI / 2, 0, 0, false).scale.setScalar(0.92);
  add(T, g, new T.CylinderGeometry(0.094, 0.088, 0.016, 12), l, 0, -0.098, 0, 0, 0, 0, false);
}

function buildSketchbook(T, g) {
  const cv = mat(T, '#f1e8d6', 0.84, 0.01);
  const pg = mat(T, '#faf6ec', 0.88, 0.0);
  const sp = mat(T, '#3b302a', 0.78, 0.04);
  const pc = mat(T, '#d6a34a', 0.65, 0.02);
  const b = new T.Group();
  b.position.set(0.06, 0.05, 0.02); b.rotation.set(-0.22, -0.18, 0.08);
  add(T, b, new T.BoxGeometry(0.175, 0.22, 0.024), cv);
  add(T, b, new T.BoxGeometry(0.165, 0.208, 0.018), pg, 0.008, 0, 0, 0, 0, 0, false);
  add(T, b, new T.BoxGeometry(0.024, 0.224, 0.028), sp, -0.08);
  add(T, b, new T.BoxGeometry(0.014, 0.226, 0.029), sp, 0.056, 0, 0, 0, 0, 0, false);
  add(T, b, new T.CylinderGeometry(0.006, 0.006, 0.16, 8), pc, 0.056, 0.01, 0.019, 0, 0, -0.05, false);
  g.add(b);
}

function buildAbacus(T, g) {
  const fm = mat(T, '#6b482c', 0.64, 0.04);
  const br = mat(T, PALETTE.brass ?? '#c8a24a', 0.36, 0.72);
  const dk = mat(T, '#3a2b20', 0.56, 0.1);
  const b = new T.Group();
  b.position.set(0.04, 0.055, 0.015); b.rotation.set(-0.18, 0.12, 0);
  const w = 0.22, h = 0.15, d = 0.024, t = 0.016;
  const hr = new T.BoxGeometry(w, t, d), vr = new T.BoxGeometry(t, h - t, d);
  add(T, b, hr, fm, 0, h * 0.5 - t * 0.5);
  add(T, b, hr, fm, 0, -h * 0.5 + t * 0.5);
  add(T, b, vr, fm, -w * 0.5 + t * 0.5);
  add(T, b, vr, fm, w * 0.5 - t * 0.5);
  add(T, b, new T.BoxGeometry(w - t * 2, 0.011, d * 0.85), fm, 0, 0.02);
  const rg = new T.CylinderGeometry(0.003, 0.003, h - t * 2, 6);
  const bg = new T.SphereGeometry(0.011, 8, 6);
  for (let r = 0; r < 4; r++) {
    const rx = -0.066 + r * 0.044;
    add(T, b, rg, br, rx, 0, 0, 0, 0, 0, false);
    add(T, b, bg, r % 2 === 0 ? br : dk, rx, 0.042 + (r % 2) * 0.008, 0, 0, 0, 0, false).scale.set(1.1, 0.65, 0.9);
    for (let i = 0; i < 3; i++) {
      add(T, b, bg, i === 0 ? br : dk, rx, -0.046 + i * 0.018 + (r % 2) * 0.005, 0, 0, 0, 0, false).scale.set(1.1, 0.65, 0.9);
    }
  }
  g.add(b);
}

const BUILDERS = { c_chen: buildWrench, c_lin: buildBambooCane, c_su: buildWickerBasket, c_ye: buildSketchbook, c_zhou: buildAbacus };

export function buildCharProp(THREE, residentId) {
  const g = new THREE.Group();
  const id = typeof residentId === 'string' && residentId in BUILDERS ? residentId : 'c_ye';
  g.name = `char_prop_${id}`;
  g.userData.residentId = id;
  if (RESIDENT_META?.[id]) g.userData.role = RESIDENT_META[id].role ?? id;
  BUILDERS[id](THREE, g);
  const geos = new Set();
  const mats = new Set();
  g.traverse((o) => {
    if (o.geometry) geos.add(o.geometry);
    if (Array.isArray(o.material)) o.material.forEach((m) => { if (m) mats.add(m); });
    else if (o.material) mats.add(o.material);
  });
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (const geo of geos) geo.dispose?.();
    for (const m of mats) m.dispose?.();
  };
  g.dispose = dispose;
  g.userData = { ...(g.userData || {}), dispose };
  return g;
}
