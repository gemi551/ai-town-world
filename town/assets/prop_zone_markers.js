// 23-A5: Batched zone landmark markers (fence / deck / crate / barrel / sign) via InstancedMesh
const STYLES = {
  fence: { color: 0x6c4e36, roughness: 0.9, metalness: 0.02, receiveShadow: false },
  deck: { color: 0x8b7256, roughness: 0.88, metalness: 0.02, receiveShadow: true },
  crate: { color: 0xa87f4f, roughness: 0.85, metalness: 0.02, receiveShadow: false },
  barrel: { color: 0x7b5233, roughness: 0.86, metalness: 0.04, receiveShadow: false },
  sign: { color: 0xc29b6a, roughness: 0.78, metalness: 0.02, receiveShadow: false },
};
const TYPES = ['fence', 'deck', 'crate', 'barrel', 'sign'];

export function buildZoneMarkers(THREE, scene, props, sampleGroundY) {
  const group = THREE?.Group ? new THREE.Group() : null;
  if (group) group.name = 'zone_markers';
  if (!THREE?.InstancedMesh || (!THREE?.BoxGeometry && !THREE?.CylinderGeometry) || !Array.isArray(props) || !props.length) {
    return { group, counts: {}, count: 0, dispose: () => {} };
  }

  const buckets = { fence: [], deck: [], crate: [], barrel: [], sign: [] };
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    if (!p || !buckets[p.type]) continue;
    buckets[p.type].push(p);
  }

  const activeTypes = TYPES.filter((t) => buckets[t].length > 0);
  if (!activeTypes.length) {
    return { group, counts: {}, count: 0, dispose: () => {} };
  }

  const geos = [];
  let boxGeo = null;
  let barrelGeo = null;
  const mats = [];
  const meshes = [];
  const counts = {};
  let total = 0;

  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scale = new THREE.Vector3();
  const mtx = new THREE.Matrix4();
  const MatCtor = THREE.MeshStandardMaterial || THREE.MeshBasicMaterial;

  for (const type of activeTypes) {
    const list = buckets[type];
    const st = STYLES[type];
    let geo;
    if (type === 'barrel') {
      if (!THREE.CylinderGeometry) continue;
      if (!barrelGeo) {
        barrelGeo = new THREE.CylinderGeometry(0.5, 0.44, 1, 10);
        geos.push(barrelGeo);
      }
      geo = barrelGeo;
    } else {
      if (!THREE.BoxGeometry) continue;
      if (!boxGeo) {
        boxGeo = new THREE.BoxGeometry(1, 1, 1);
        geos.push(boxGeo);
      }
      geo = boxGeo;
    }
    const mat = new MatCtor({
      color: st.color,
      roughness: st.roughness,
      metalness: st.metalness,
    });
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    im.name = `zone_markers_${type}`;
    im.castShadow = false;
    im.receiveShadow = st.receiveShadow;
    im.frustumCulled = true;

    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const w = Number(p.w) || 1;
      const h = Number(p.h) || 1;
      const d = Number(p.d) || 1;
      const x = Number(p.x) || 0;
      const z = Number(p.z) || 0;
      const gy = typeof sampleGroundY === 'function' ? Number(sampleGroundY(x, z)) || 0 : 0;
      const y = gy + (Number(p.yOff) || 0) + h * 0.5;
      pos.set(x, y, z);
      euler.set(0, Number(p.rotY) || 0, 0);
      quat.setFromEuler(euler);
      scale.set(w, h, d);
      mtx.compose(pos, quat, scale);
      im.setMatrixAt(i, mtx);
    }
    if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true;

    group?.add?.(im);
    mats.push(mat);
    meshes.push(im);
    counts[type] = list.length;
    total += list.length;
  }

  if (group && scene?.add) scene.add(group);

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (group?.parent?.remove) group.parent.remove(group);
    else if (group && scene?.remove) scene.remove(group);
    for (let i = 0; i < meshes.length; i++) meshes[i].dispose?.();
    for (let i = 0; i < mats.length; i++) mats[i].dispose?.();
    for (let i = 0; i < geos.length; i++) geos[i].dispose?.();
  };

  if (group) {
    group.dispose = dispose;
    group.userData = { ...(group.userData || {}), dispose };
  }
  return { group, counts, count: total, dispose };
}

export default buildZoneMarkers;
