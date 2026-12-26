// AI Town Snapshot Engine — pure clone/validate/dryRun/atomic commit (browser + Node)
(function (root) {
  "use strict";
  var SUPPORTED_VERSION = 1, COORD_ABS_LIMIT = 80;
  var NON_NEG_KEYS = ["food","power","water","energy","wood","stone","coins","gold","stock","hp","stamina","tick","day","river_level"];
  var RESOURCE_CONTAINERS = ["resources","inventory","economy","stockpile"];
  var ENTITY_LIST_KEYS = ["agents","characters","entities","npcs","nodes"];
  var has = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  var isObj = function (v) { return v !== null && typeof v === "object" && !Array.isArray(v); };
  var isFin = function (v) { return typeof v === "number" && Number.isFinite(v); };
  function safeStr(v) { try { return JSON.stringify(v); } catch (e) { return undefined; } }

  function cloneSnapshot(s) {
    if (s === undefined || s === null || typeof s !== "object") return s;
    if (typeof globalThis !== "undefined" && typeof globalThis.structuredClone === "function") return globalThis.structuredClone(s);
    var raw = JSON.stringify(s);
    return raw === undefined ? undefined : JSON.parse(raw);
  }

  function checkCoords(obj, prefix, b, errors) {
    var axes = ["x", "y", "z"];
    for (var i = 0; i < 3; i++) {
      var a = axes[i];
      if (!has(obj, a) || obj[a] === undefined || obj[a] === null) continue;
      var v = obj[a];
      if (!isFin(v)) { errors.push(prefix + a + " must be finite"); continue; }
      if (Math.abs(v) > COORD_ABS_LIMIT) { errors.push(prefix + a + " out of range"); continue; }
      if (b) {
        if (a === "x") {
          if (isFin(b.minX) && v < b.minX) errors.push(prefix + "x below minX");
          if (isFin(b.maxX) && v > b.maxX) errors.push(prefix + "x above maxX");
        } else if (a === "y") {
          if (isFin(b.minY) && v < b.minY) errors.push(prefix + "y below minY");
          if (isFin(b.maxY) && v > b.maxY) errors.push(prefix + "y above maxY");
        } else if (a === "z") {
          if (isFin(b.minZ) && v < b.minZ) errors.push(prefix + "z below minZ");
          if (isFin(b.maxZ) && v > b.maxZ) errors.push(prefix + "z above maxZ");
        }
      }
    }
  }

  function checkNonNeg(obj, prefix, errors) {
    for (var i = 0; i < NON_NEG_KEYS.length; i++) {
      var k = NON_NEG_KEYS[i];
      if (!has(obj, k) || obj[k] === undefined || obj[k] === null) continue;
      var v = obj[k];
      if (!isFin(v)) errors.push(prefix + k + " must be finite");
      else if (v < 0) errors.push(prefix + k + " must be non-negative");
    }
  }

  function checkRes(c, prefix, errors) {
    if (!isObj(c)) { errors.push(prefix + " must be an object"); return; }
    var ks = Object.keys(c);
    for (var i = 0; i < ks.length; i++) {
      var k = ks[i], v = c[k];
      if (v === undefined || v === null || typeof v !== "number") continue;
      if (!Number.isFinite(v)) errors.push(prefix + "." + k + " must be finite");
      else if (v < 0) errors.push(prefix + "." + k + " must be non-negative");
    }
  }

  function validateSnapshot(s) {
    var errors = [];
    if (!isObj(s)) return { ok: false, code: "INVALID_SNAPSHOT", errors: ["snapshot must be a plain object"] };
    var hasV = has(s, "version") && s.version !== undefined;
    var hasS = has(s, "schema_version") && s.schema_version !== undefined;
    if (!hasV && !hasS) return { ok: false, code: "UNSUPPORTED_SNAPSHOT_VERSION", errors: ["missing version (expected 1)"] };
    if (hasV && s.version !== SUPPORTED_VERSION) return { ok: false, code: "UNSUPPORTED_SNAPSHOT_VERSION", errors: ["unsupported version: " + String(s.version)] };
    if (hasS && s.schema_version !== SUPPORTED_VERSION) return { ok: false, code: "UNSUPPORTED_SNAPSHOT_VERSION", errors: ["unsupported schema_version: " + String(s.schema_version)] };

    var b = null;
    if (isObj(s.bounds)) b = s.bounds;
    else if (isFin(s.world_w) && isFin(s.world_d) && s.world_w > 0 && s.world_d > 0) b = { minX: -s.world_w / 2, maxX: s.world_w / 2, minZ: -s.world_d / 2, maxZ: s.world_d / 2 };
    else if (isFin(s.world_w) && isFin(s.world_h) && s.world_w > 0 && s.world_h > 0) b = { minX: 0, maxX: s.world_w, minY: 0, maxY: s.world_h };

    checkNonNeg(s, "", errors);
    checkCoords(s, "", b, errors);
    if (has(s, "coords") && s.coords !== undefined && s.coords !== null) {
      if (isObj(s.coords)) checkCoords(s.coords, "coords.", b, errors);
      else errors.push("coords must be an object");
    }
    for (var r = 0; r < RESOURCE_CONTAINERS.length; r++) {
      var rk = RESOURCE_CONTAINERS[r];
      if (has(s, rk) && s[rk] !== undefined && s[rk] !== null) checkRes(s[rk], rk, errors);
    }
    for (var e = 0; e < ENTITY_LIST_KEYS.length; e++) {
      var ek = ENTITY_LIST_KEYS[e];
      if (!has(s, ek) || s[ek] === undefined || s[ek] === null) continue;
      var list = s[ek];
      if (!Array.isArray(list)) { errors.push(ek + " must be an array"); continue; }
      for (var j = 0; j < list.length; j++) {
        var it = list[j], p = ek + "[" + j + "].";
        if (!isObj(it)) { errors.push(ek + "[" + j + "] must be an object"); continue; }
        checkCoords(it, p, b, errors);
        if (isObj(it.pos)) checkCoords(it.pos, p + "pos.", b, errors);
        checkNonNeg(it, p, errors);
        for (var rc = 0; rc < RESOURCE_CONTAINERS.length; rc++) {
          var rck = RESOURCE_CONTAINERS[rc];
          if (has(it, rck) && it[rck] !== undefined && it[rck] !== null) checkRes(it[rck], p + rck, errors);
        }
      }
    }
    return errors.length > 0 ? { ok: false, code: "INVALID_SNAPSHOT_VALUES", errors: errors } : { ok: true, errors: [] };
  }

  function dryRunApply(prev, fn) {
    if (typeof fn !== "function") return { ok: false, code: "INVALID_MUTATOR", errors: ["mutatorFn must be a function"], draft: null, changed: false };
    var prevJson = safeStr(prev), draft;
    try { draft = cloneSnapshot(prev); fn(draft); }
    catch (err) { return { ok: false, code: "MUTATOR_THREW", errors: [err && err.message ? String(err.message) : String(err)], draft: null, changed: false }; }
    var chk = validateSnapshot(draft);
    if (!chk.ok) return { ok: false, code: chk.code, errors: chk.errors, draft: null, changed: false };
    return { ok: true, code: null, errors: [], draft: draft, changed: prevJson !== safeStr(draft) };
  }

  function commitAtomic(prev, fn) {
    var r = dryRunApply(prev, fn);
    if (!r.ok) return { ok: false, code: r.code, errors: r.errors, snapshot: prev, changed: false };
    return { ok: true, code: null, errors: [], snapshot: r.draft, changed: r.changed };
  }

  var api = { cloneSnapshot: cloneSnapshot, validateSnapshot: validateSnapshot, dryRunApply: dryRunApply, commitAtomic: commitAtomic };
  if (root && typeof root === "object") root.AiTownSnapshot = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
