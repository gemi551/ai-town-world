import { getResidentName } from './palette.js';

const NAME_FALLBACK = {
  c_chen: '陈工',
  c_lin: '林伯',
  c_su: '苏姨',
  c_ye: '阿野',
  c_zhou: '周账房',
};

const RAW_ID_RE = /\bc_[a-z][a-z0-9_]*\b/gi;

function lookupName(id) {
  if (!id) return '';
  const n = typeof getResidentName === 'function' ? getResidentName(id) : '';
  if (n && !RAW_ID_RE.test(n)) return n;
  RAW_ID_RE.lastIndex = 0;
  return NAME_FALLBACK[id] || '';
}

function sanitizeLabel(entry) {
  let text = typeof entry.label === 'string' ? entry.label.trim() : '';
  if (entry.residentId) {
    const resolved = lookupName(entry.residentId);
    if (!text || RAW_ID_RE.test(text)) text = resolved || '居民';
    RAW_ID_RE.lastIndex = 0;
  }
  if (text) {
    text = text.replace(RAW_ID_RE, (tok) => lookupName(tok.toLowerCase()) || '').trim();
    text = text.replace(/\s{2,}/g, ' ').replace(/^[\s\-·•:：]+|[\s\-·•:：]+$/g, '');
  }
  return text || (entry.kind === 'resident' ? '居民' : '地点');
}

function estimateBox(el, text, scale) {
  let w = el.offsetWidth || 0;
  let h = el.offsetHeight || 0;
  if (w < 8) {
    let units = 0;
    for (let i = 0; i < text.length; i++) {
      units += text.charCodeAt(i) > 255 ? 1.0 : 0.58;
    }
    w = Math.max(38, units * 13 + 18);
  }
  if (h < 8) h = 24;
  return { w: w * scale, h: h * scale };
}

function overlaps(a, b) {
  return !(a.r < b.l || a.l > b.r || a.b < b.t || a.t > b.b);
}

function hideEl(el) {
  if (!el) return;
  el.style.opacity = '0';
  el.style.visibility = 'hidden';
  el.style.pointerEvents = 'none';
}

function tierForDistance(dist, isHigh) {
  if (dist <= 18) return { scale: 1.0, opacity: 1.0, visible: true };
  if (dist <= 45) {
    const t = (dist - 18) / 27;
    return { scale: 1.0 - t * 0.14, opacity: 1.0 - t * 0.2, visible: true };
  }
  if (dist <= 95) {
    const t = (dist - 45) / 50;
    return { scale: 0.86 - t * 0.14, opacity: 0.8 - t * 0.42, visible: true };
  }
  return { scale: 0.72, opacity: 0.34, visible: isHigh };
}

let scratchVec = null;
let scratchCamPos = null;

export function updateSmartLabels(THREE, camera, entries, container) {
  if (!camera || !container || !Array.isArray(entries) || entries.length === 0) return;

  const cw = container.clientWidth || container.offsetWidth || 1280;
  const ch = container.clientHeight || container.offsetHeight || 720;
  if (!scratchVec) scratchVec = new THREE.Vector3();
  if (!scratchCamPos) scratchCamPos = new THREE.Vector3();

  if (typeof camera.getWorldPosition === 'function') camera.getWorldPosition(scratchCamPos);
  else scratchCamPos.copy(camera.position);

  const candidates = [];
  const padX = 10;
  const padY = 8;

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (!entry || !entry.el || !entry.worldPos) continue;
    const el = entry.el;

    const text = sanitizeLabel(entry);
    if (el.textContent !== text) el.textContent = text;

    const wp = entry.worldPos;
    const yOff = typeof entry.anchorYOffset === 'number' ? entry.anchorYOffset : 0;
    scratchVec.set(wp.x || 0, (wp.y || 0) + yOff, wp.z || 0);

    const dist = scratchCamPos.distanceTo(scratchVec);
    scratchVec.project(camera);

    // Hide labels behind the camera or beyond clip plane
    if (scratchVec.z < -1 || scratchVec.z > 1) {
      hideEl(el);
      continue;
    }

    const sx = (scratchVec.x * 0.5 + 0.5) * cw;
    const sy = (-scratchVec.y * 0.5 + 0.5) * ch;
    if (sx < -80 || sx > cw + 80 || sy < -60 || sy > ch + 60) {
      hideEl(el);
      continue;
    }

    const isFocused = Boolean(entry.followed || entry.hovered || entry.active);
    const defaultPrio = isFocused ? 100 : entry.kind === 'node' ? 50 : 30;
    const priority = typeof entry.priority === 'number' ? entry.priority : defaultPrio;

    const tier = tierForDistance(dist, priority >= 50);
    if (!tier.visible) {
      hideEl(el);
      continue;
    }

    const { w, h } = estimateBox(el, text, tier.scale);
    candidates.push({ el, sx, sy, w, h, scale: tier.scale, opacity: tier.opacity, priority, dist, text });
  }

  // Sort by priority desc, then closer distance first
  candidates.sort((a, b) => (b.priority - a.priority) || (a.dist - b.dist));

  const placed = [];
  const gap = 5;

  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    const step = c.h + gap;
    // Try original anchor, then up to 3 vertical nudge shifts upward (gentle lift avoids overlapping heads/roofs)
    const shifts = [0, -step, -step * 2, -step * 3];
    let chosen = null;
    let chosenY = c.sy;

    for (let s = 0; s < shifts.length; s++) {
      const cy = Math.max(c.h + padY, Math.min(ch - padY, c.sy + shifts[s]));
      const cx = Math.max(c.w * 0.5 + padX, Math.min(cw - c.w * 0.5 - padX, c.sx));
      const box = { l: cx - c.w * 0.5 - 3, r: cx + c.w * 0.5 + 3, t: cy - c.h - 2, b: cy + 2 };

      let hit = false;
      for (let j = 0; j < placed.length; j++) {
        if (overlaps(box, placed[j])) { hit = true; break; }
      }
      if (!hit) {
        chosen = box;
        chosenY = cy;
        c.sx = cx;
        break;
      }
    }

    if (!chosen) {
      // Gracefully hide crowded low-priority labels after 3 shift attempts
      hideEl(c.el);
      continue;
    }

    placed.push(chosen);
    const st = c.el.style;
    st.visibility = 'visible';
    st.pointerEvents = 'auto';
    st.opacity = c.opacity.toFixed(2);
    st.zIndex = String(Math.min(999, Math.round(100 + c.priority - c.dist * 0.2)));
    st.transform = `translate3d(${c.sx.toFixed(1)}px, ${chosenY.toFixed(1)}px, 0) translate(-50%, -100%) scale(${c.scale.toFixed(3)})`;
  }
}
