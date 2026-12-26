function resolveObj(item) {
  if (!item || typeof item !== 'object') return null;
  const cand = item.position && item.scale
    ? item
    : item.group?.position && item.group?.scale
      ? item.group
      : item.mesh?.position && item.mesh?.scale
        ? item.mesh
        : null;
  return cand;
}

function getSpeed(item, obj) {
  if (Number.isFinite(item?.speed)) return item.speed;
  if (Number.isFinite(obj?.userData?.speed)) return obj.userData.speed;
  if (Number.isFinite(item?.userData?.speed)) return item.userData.speed;
  return 0;
}

export function createWalkBob(rigs = []) {
  const list = Array.isArray(rigs) ? rigs : [];
  const entries = [];

  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    const obj = resolveObj(item);
    if (!obj) continue;
    entries.push({
      item,
      obj,
      baseY: Number.isFinite(obj.position.y) ? obj.position.y : 0,
      baseScaleY: Number.isFinite(obj.scale.y) ? obj.scale.y : 1,
      lastX: Number.isFinite(obj.position.x) ? obj.position.x : 0,
      lastZ: Number.isFinite(obj.position.z) ? obj.position.z : 0,
      phase: i * 1.63 + 0.25,
    });
  }

  let disposed = false;

  function update(t = 0) {
    if (disposed || entries.length === 0) return;
    const time = Number.isFinite(t) ? t : 0;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const x = Number.isFinite(e.obj.position.x) ? e.obj.position.x : 0;
      const z = Number.isFinite(e.obj.position.z) ? e.obj.position.z : 0;
      const moved = Math.hypot(x - e.lastX, z - e.lastZ) > 0.002;
      const moving = getSpeed(e.item, e.obj) > 0.02 || moved;
      if (moving) {
        const s = Math.abs(Math.sin(time * 7.2 + e.phase));
        e.obj.position.y = e.baseY + s * 0.032;
        e.obj.scale.y = e.baseScaleY * (1 - 0.02 * s);
      } else {
        e.obj.position.y = e.baseY;
        e.obj.scale.y = e.baseScaleY;
      }
      e.lastX = x;
      e.lastZ = z;
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      e.obj.position.y = e.baseY;
      e.obj.scale.y = e.baseScaleY;
    }
    entries.length = 0;
  }

  return { count: entries.length, update, dispose };
}

export default createWalkBob;
