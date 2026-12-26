// 27-A1: Pure ES module helper to merge static BufferGeometries
function buildMatrix(THREE, it) {
  if (it.matrix) return it.matrix;
  if (typeof THREE.Matrix4 !== 'function') return null;
  const m = new THREE.Matrix4();
  const x = it.x ?? 0, y = it.y ?? 0, z = it.z ?? 0;
  const rx = it.rx ?? 0, ry = it.ry ?? 0, rz = it.rz ?? 0;
  const sx = it.sx ?? 1, sy = it.sy ?? 1, sz = it.sz ?? 1;
  if (typeof m.compose === 'function' && THREE.Vector3 && THREE.Quaternion && THREE.Euler) {
    return m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  }
  if (typeof m.makeRotationFromEuler === 'function' && THREE.Euler) {
    m.makeRotationFromEuler(new THREE.Euler(rx, ry, rz));
    m.scale?.(new THREE.Vector3(sx, sy, sz));
    m.setPosition?.(x, y, z);
    return m;
  }
  return null;
}

export function mergeStaticGeos(THREE, items) {
  if (!THREE?.BufferGeometry || !THREE?.BufferAttribute || !Array.isArray(items) || !items.length) return null;
  const parts = [];
  for (const it of items) {
    const src = it?.geo;
    if (!src) continue;
    let g = typeof src.clone === 'function' ? src.clone() : src;
    if (g.index && typeof g.toNonIndexed === 'function') {
      const ni = g.toNonIndexed();
      if (g !== src) g.dispose?.();
      g = ni;
    }
    const mat = buildMatrix(THREE, it);
    if (mat && typeof g.applyMatrix4 === 'function') g.applyMatrix4(mat);
    const pos = g.attributes?.position;
    if (!pos?.array?.length || !pos.count) {
      if (g !== src) g.dispose?.();
      if (it.dispose !== false) src.dispose?.();
      continue;
    }
    parts.push({
      g, src, pos,
      norm: g.attributes?.normal?.array?.length ? g.attributes.normal : null,
      uv: g.attributes?.uv?.array?.length ? g.attributes.uv : null,
      color: g.attributes?.color?.array?.length && g.attributes.color.itemSize ? g.attributes.color : null,
      disposeSrc: it.dispose !== false,
    });
  }
  if (!parts.length) return null;

  let total = 0, hasN = true, hasU = true, hasC = true, cSize = 0;
  for (const p of parts) {
    total += p.pos.count;
    if (!p.norm) hasN = false;
    if (!p.uv) hasU = false;
    if (!p.color) hasC = false;
    else if (!cSize) cSize = p.color.itemSize;
    else if (p.color.itemSize !== cSize) hasC = false;
  }
  const pArr = new Float32Array(total * 3);
  const nArr = hasN ? new Float32Array(total * 3) : null;
  const uArr = hasU ? new Float32Array(total * 2) : null;
  const cArr = hasC && cSize > 0 ? new Float32Array(total * cSize) : null;
  let off = 0;
  for (const p of parts) {
    const c = p.pos.count;
    pArr.set(p.pos.array.subarray(0, c * 3), off * 3);
    if (nArr) nArr.set(p.norm.array.subarray(0, c * 3), off * 3);
    if (uArr) uArr.set(p.uv.array.subarray(0, c * 2), off * 2);
    if (cArr) cArr.set(p.color.array.subarray(0, c * cSize), off * cSize);
    off += c;
    if (p.g !== p.src) p.g.dispose?.();
    if (p.disposeSrc) p.src.dispose?.();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
  if (nArr) merged.setAttribute('normal', new THREE.BufferAttribute(nArr, 3));
  else merged.computeVertexNormals?.();
  if (uArr) merged.setAttribute('uv', new THREE.BufferAttribute(uArr, 2));
  if (cArr) merged.setAttribute('color', new THREE.BufferAttribute(cArr, cSize));
  return merged;
}
