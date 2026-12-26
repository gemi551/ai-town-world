(function (root) {
  'use strict';

  var LABEL_LOCAL = '本地预览';
  var SOURCE_LOCAL = 'local_preview';
  var DEFAULT_AUTHOR = 'observer';

  var seq = 0;
  var undoStack = [];
  var overlayNotes = [];
  var listeners = [];

  function notify() {
    var snap = listeners.slice();
    var state = getOverlayState();
    for (var i = 0; i < snap.length; i += 1) {
      try { snap[i](state); } catch (_e) {}
    }
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') return function () {};
    listeners.push(fn);
    return function unsub() {
      var idx = listeners.indexOf(fn);
      if (idx !== -1) listeners.splice(idx, 1);
    };
  }

  function nextId() {
    seq += 1;
    return 'ov_' + Date.now().toString(36) + '_' + seq;
  }

  function nonEmpty(v) {
    return typeof v === 'string' && v.trim().length > 0;
  }

  function cloneShallow(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    var out = {};
    var keys = Object.keys(obj);
    for (var i = 0; i < keys.length; i += 1) out[keys[i]] = obj[keys[i]];
    return out;
  }

  function matchesTarget(item, id) {
    if (!item || typeof item !== 'object') return false;
    return (
      item.id === id ||
      item.overlay_id === id ||
      item.node_id === id ||
      item.target_id === id
    );
  }

  function findByOverlayId(list, overlayId) {
    if (!Array.isArray(list)) return -1;
    for (var i = list.length - 1; i >= 0; i -= 1) {
      if (list[i] && list[i].overlay_id === overlayId) return i;
    }
    return -1;
  }

  function findTarget(list, k1, k2) {
    if (!Array.isArray(list)) return -1;
    for (var i = 0; i < list.length; i += 1) {
      if (matchesTarget(list[i], k1) || (k2 && k2 !== k1 && matchesTarget(list[i], k2))) return i;
    }
    return -1;
  }

  function dropNote(opts) {
    var o = opts && typeof opts === 'object' ? opts : {};
    if (!nonEmpty(o.node_id)) return { ok: false, reason: 'invalid_node_id' };
    if (!nonEmpty(o.text)) return { ok: false, reason: 'empty_text' };

    var overlayId = nextId();
    var kind = o.kind === 'post' ? 'post' : 'whisper';
    var item = {
      id: overlayId,
      overlay_id: overlayId,
      local_preview: true,
      source: SOURCE_LOCAL,
      node_id: o.node_id.trim(),
      author_id: nonEmpty(o.author) ? o.author.trim() : DEFAULT_AUTHOR,
      kind: kind,
      text: o.text.trim(),
      summary: o.text.trim().slice(0, 18),
      status: 'active',
      created_at: new Date().toISOString()
    };

    var worldData = o.worldData;
    var inWorld = false;
    if (worldData && Array.isArray(worldData.rumors)) {
      worldData.rumors.push(item);
      inWorld = true;
    }

    overlayNotes.push(item);
    undoStack.push({
      type: 'drop_note',
      overlay_id: overlayId,
      inserted_into_world: inWorld
    });

    notify();
    return {
      ok: true,
      local_preview: true,
      item: cloneShallow(item),
      label: LABEL_LOCAL
    };
  }

  function dispelRumor(opts) {
    var o = opts && typeof opts === 'object' ? opts : {};
    if (!nonEmpty(o.targetId)) return { ok: false, reason: 'not_found' };

    var id = o.targetId.trim();
    var list = o.worldData && Array.isArray(o.worldData.rumors) ? o.worldData.rumors : null;
    var index = -1;
    if (list) {
      for (var i = list.length - 1; i >= 0; i -= 1) {
        var cand = list[i];
        if (cand && matchesTarget(cand, id) && cand.status !== 'dispelled' && cand.dispelled !== true) {
          index = i;
          break;
        }
      }
    }
    if (index === -1) return { ok: false, reason: 'not_found' };

    var overlayIndex = -1;
    for (var j = overlayNotes.length - 1; j >= 0; j -= 1) {
      var ovCand = overlayNotes[j];
      if (ovCand && matchesTarget(ovCand, id) && ovCand.status !== 'dispelled' && ovCand.dispelled !== true) {
        overlayIndex = j;
        break;
      }
    }

    var target = list[index];
    var prev = cloneShallow(target);
    var prevOverlay = overlayIndex !== -1 ? cloneShallow(overlayNotes[overlayIndex]) : null;

    var refuteSummary = '已辟谣：' + String(prev.summary || prev.text || '传言').slice(0, 14);
    target.kind = 'refute';
    target.summary = refuteSummary;
    target.status = 'dispelled';
    target.local_preview = true;

    if (overlayIndex !== -1 && overlayNotes[overlayIndex] !== target) {
      overlayNotes[overlayIndex].kind = 'refute';
      overlayNotes[overlayIndex].summary = refuteSummary;
      overlayNotes[overlayIndex].status = 'dispelled';
      overlayNotes[overlayIndex].local_preview = true;
    }

    undoStack.push({
      type: 'dispel_rumor',
      index: index,
      targetId: id,
      overlay_id: target.overlay_id || null,
      prev: prev,
      overlayIndex: overlayIndex,
      prevOverlay: prevOverlay
    });

    notify();
    return {
      ok: true,
      local_preview: true,
      targetId: id,
      label: LABEL_LOCAL
    };
  }

  function undoLast(opts) {
    if (undoStack.length === 0) return { ok: false, reason: 'empty' };

    var worldData = opts && typeof opts === 'object' ? opts.worldData : null;
    var snap = undoStack.pop();

    if (snap.type === 'drop_note') {
      var ni = findByOverlayId(overlayNotes, snap.overlay_id);
      if (ni !== -1) overlayNotes.splice(ni, 1);
      if (worldData && Array.isArray(worldData.rumors)) {
        var wi = findByOverlayId(worldData.rumors, snap.overlay_id);
        if (wi !== -1) worldData.rumors.splice(wi, 1);
      }
      notify();
      return { ok: true, undone: snap.type };
    }

    if (snap.type === 'dispel_rumor') {
      var restored = false;
      var key = snap.overlay_id || snap.targetId;
      var rumors = worldData && Array.isArray(worldData.rumors) ? worldData.rumors : null;
      if (rumors && snap.prev) {
        var rIdx = (snap.index >= 0 && snap.index < rumors.length && matchesTarget(rumors[snap.index], snap.targetId))
          ? snap.index : findTarget(rumors, key, snap.targetId);
        if (rIdx !== -1) {
          var cur = rumors[rIdx];
          var ck = Object.keys(cur);
          for (var c = 0; c < ck.length; c += 1) if (!Object.prototype.hasOwnProperty.call(snap.prev, ck[c])) delete cur[ck[c]];
          var pk = Object.keys(snap.prev);
          for (var p = 0; p < pk.length; p += 1) cur[pk[p]] = snap.prev[pk[p]];
          restored = true;
        }
      }
      if (snap.prevOverlay) {
        var oIdx = (snap.overlayIndex >= 0 && snap.overlayIndex < overlayNotes.length && matchesTarget(overlayNotes[snap.overlayIndex], snap.targetId))
          ? snap.overlayIndex : findTarget(overlayNotes, key, snap.targetId);
        if (oIdx !== -1) overlayNotes[oIdx] = cloneShallow(snap.prevOverlay);
      }
      if (restored) notify();
      return restored ? { ok: true, undone: snap.type } : { ok: false, reason: 'stale_target' };
    }

    return { ok: true, undone: snap.type };
  }

  function isActiveItem(item) {
    return !!(item && item.status !== 'dispelled' && item.dispelled !== true);
  }

  function getOverlayState(filter) {
    var f = filter && typeof filter === 'object' ? filter : null;
    var items = [];
    var activeCount = 0;
    for (var i = 0; i < overlayNotes.length; i += 1) {
      var n = overlayNotes[i];
      if (isActiveItem(n)) activeCount += 1;
      if (f) {
        if (f.node_id !== undefined && n.node_id !== f.node_id) continue;
        if (f.kind !== undefined && n.kind !== f.kind) continue;
        if (f.status !== undefined && n.status !== f.status) continue;
      }
      items.push(cloneShallow(n));
    }
    return {
      canUndo: undoStack.length > 0,
      pendingCount: overlayNotes.length,
      activeCount: activeCount,
      totalCount: overlayNotes.length,
      items: items
    };
  }

  function reset() {
    undoStack = [];
    overlayNotes = [];
    notify();
  }

  root.AiTownQuickOverlay = {
    dropNote: dropNote,
    dispelRumor: dispelRumor,
    undoLast: undoLast,
    getOverlayState: getOverlayState,
    subscribe: subscribe,
    reset: reset
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
