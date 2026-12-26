(function (root) {
  'use strict';

  var LABEL_LOCAL = '本地预览';
  var SOURCE_LOCAL = 'local_preview';
  var DEFAULT_AUTHOR = 'observer';

  var seq = 0;
  var undoStack = [];
  var overlayNotes = [];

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

  function dropNote(opts) {
    var o = opts && typeof opts === 'object' ? opts : {};
    if (!nonEmpty(o.node_id)) return { ok: false, reason: 'invalid_node_id' };
    if (!nonEmpty(o.text)) return { ok: false, reason: 'empty_text' };

    var overlayId = nextId();
    var item = {
      id: overlayId,
      overlay_id: overlayId,
      local_preview: true,
      source: SOURCE_LOCAL,
      node_id: o.node_id.trim(),
      author_id: nonEmpty(o.author) ? o.author.trim() : DEFAULT_AUTHOR,
      text: o.text.trim(),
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
      for (var i = 0; i < list.length; i += 1) {
        if (matchesTarget(list[i], id)) {
          index = i;
          break;
        }
      }
    }
    if (index === -1) return { ok: false, reason: 'not_found' };

    var overlayIndex = -1;
    for (var j = 0; j < overlayNotes.length; j += 1) {
      if (matchesTarget(overlayNotes[j], id)) {
        overlayIndex = j;
        break;
      }
    }

    var target = list[index];
    var prev = cloneShallow(target);
    var prevOverlay = overlayIndex !== -1 ? cloneShallow(overlayNotes[overlayIndex]) : null;

    target.status = 'dispelled';
    target.local_preview = true;

    if (overlayIndex !== -1 && overlayNotes[overlayIndex] !== target) {
      overlayNotes[overlayIndex].status = 'dispelled';
      overlayNotes[overlayIndex].local_preview = true;
    }

    undoStack.push({
      type: 'dispel_rumor',
      index: index,
      targetId: id,
      prev: prev,
      overlayIndex: overlayIndex,
      prevOverlay: prevOverlay
    });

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
      return { ok: true, undone: snap.type };
    }

    if (snap.type === 'dispel_rumor') {
      if (
        worldData &&
        Array.isArray(worldData.rumors) &&
        snap.prev &&
        snap.index >= 0 &&
        snap.index < worldData.rumors.length &&
        matchesTarget(worldData.rumors[snap.index], snap.targetId)
      ) {
        var cur = worldData.rumors[snap.index];
        var ck = Object.keys(cur);
        for (var c = 0; c < ck.length; c += 1) {
          if (!Object.prototype.hasOwnProperty.call(snap.prev, ck[c])) delete cur[ck[c]];
        }
        var pk = Object.keys(snap.prev);
        for (var p = 0; p < pk.length; p += 1) cur[pk[p]] = snap.prev[pk[p]];
      }
      if (
        snap.overlayIndex !== -1 &&
        snap.prevOverlay &&
        snap.overlayIndex < overlayNotes.length &&
        matchesTarget(overlayNotes[snap.overlayIndex], snap.targetId)
      ) {
        overlayNotes[snap.overlayIndex] = cloneShallow(snap.prevOverlay);
      }
      return { ok: true, undone: snap.type };
    }

    return { ok: true, undone: snap.type };
  }

  function getOverlayState() {
    var items = [];
    for (var i = 0; i < overlayNotes.length; i += 1) {
      items.push(cloneShallow(overlayNotes[i]));
    }
    return {
      canUndo: undoStack.length > 0,
      pendingCount: overlayNotes.length,
      items: items
    };
  }

  function reset() {
    undoStack = [];
    overlayNotes = [];
  }

  root.AiTownQuickOverlay = {
    dropNote: dropNote,
    dispelRumor: dispelRumor,
    undoLast: undoLast,
    getOverlayState: getOverlayState,
    reset: reset
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
