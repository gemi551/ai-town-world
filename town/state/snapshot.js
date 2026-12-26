// AI Town Snapshot Engine — pure clone/validate/dryRun/atomic commit (browser + Node)
(function (root) {
  "use strict";

  var SUPPORTED_VERSION = 1;
  var COORD_ABS_LIMIT = 1e6;
  var NON_NEG_KEYS = [
    "food", "power", "water", "energy", "wood", "stone",
    "coins", "gold", "stock", "hp", "stamina", "tick", "day", "river_level"
  ];
  var RESOURCE_CONTAINERS = ["resources", "inventory", "economy", "stockpile"];
  var ENTITY_LIST_KEYS = ["agents", "characters", "entities", "npcs", "nodes"];

  function isPlainObject(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }

  function isFiniteNum(v) {
    return typeof v === "number" && Number.isFinite(v);
  }

  function safeStringify(v) {
    try {
      return JSON.stringify(v);
    } catch (e) {
      return undefined;
    }
  }

  function cloneSnapshot(s) {
    if (s === undefined || s === null || typeof s !== "object") {
      return s;
    }
    if (typeof globalThis !== "undefined" && typeof globalThis.structuredClone === "function") {
      return globalThis.structuredClone(s);
    }
    var raw = JSON.stringify(s);
    return raw === undefined ? undefined : JSON.parse(raw);
  }

  function checkCoordBounds(obj, prefix, bounds, errors) {
    var axes = ["x", "y", "z"];
    for (var i = 0; i < axes.length; i++) {
      var axis = axes[i];
      if (!Object.prototype.hasOwnProperty.call(obj, axis) || obj[axis] === undefined || obj[axis] === null) {
        continue;
      }
      var val = obj[axis];
      if (!isFiniteNum(val)) {
        errors.push(prefix + axis + " must be a finite number");
        continue;
      }
      if (Math.abs(val) > COORD_ABS_LIMIT) {
        errors.push(prefix + axis + " exceeds coordinate limit");
        continue;
      }
      if (bounds) {
        if (axis === "x") {
          if (isFiniteNum(bounds.minX) && val < bounds.minX) errors.push(prefix + "x below minX");
          if (isFiniteNum(bounds.maxX) && val > bounds.maxX) errors.push(prefix + "x above maxX");
        } else if (axis === "y") {
          if (isFiniteNum(bounds.minY) && val < bounds.minY) errors.push(prefix + "y below minY");
          if (isFiniteNum(bounds.maxY) && val > bounds.maxY) errors.push(prefix + "y above maxY");
        }
      }
    }
  }

  function checkNonNegFields(obj, prefix, errors) {
    for (var i = 0; i < NON_NEG_KEYS.length; i++) {
      var k = NON_NEG_KEYS[i];
      if (!Object.prototype.hasOwnProperty.call(obj, k) || obj[k] === undefined || obj[k] === null) {
        continue;
      }
      var v = obj[k];
      if (!isFiniteNum(v)) {
        errors.push(prefix + k + " must be a finite number");
      } else if (v < 0) {
        errors.push(prefix + k + " must be non-negative");
      }
    }
  }

  function checkResourceContainer(container, prefix, errors) {
    if (!isPlainObject(container)) {
      errors.push(prefix + " must be an object");
      return;
    }
    var keys = Object.keys(container);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var v = container[k];
      if (v === undefined || v === null) continue;
      if (typeof v === "number") {
        if (!Number.isFinite(v)) {
          errors.push(prefix + "." + k + " must be finite");
        } else if (v < 0) {
          errors.push(prefix + "." + k + " must be non-negative");
        }
      }
    }
  }

  function validateSnapshot(s) {
    var errors = [];
    if (!isPlainObject(s)) {
      return {
        ok: false,
        code: "INVALID_SNAPSHOT",
        errors: ["snapshot must be a non-null plain object"]
      };
    }

    var hasVersion = Object.prototype.hasOwnProperty.call(s, "version") && s.version !== undefined;
    var hasSchema = Object.prototype.hasOwnProperty.call(s, "schema_version") && s.schema_version !== undefined;
    if (!hasVersion && !hasSchema) {
      return {
        ok: false,
        code: "UNSUPPORTED_SNAPSHOT_VERSION",
        errors: ["missing version or schema_version (expected 1)"]
      };
    }
    if (hasVersion && s.version !== SUPPORTED_VERSION) {
      return {
        ok: false,
        code: "UNSUPPORTED_SNAPSHOT_VERSION",
        errors: ["unsupported version: " + String(s.version)]
      };
    }
    if (hasSchema && s.schema_version !== SUPPORTED_VERSION) {
      return {
        ok: false,
        code: "UNSUPPORTED_SNAPSHOT_VERSION",
        errors: ["unsupported schema_version: " + String(s.schema_version)]
      };
    }

    var bounds = null;
    if (isPlainObject(s.bounds)) {
      bounds = s.bounds;
    } else if (isFiniteNum(s.world_w) && isFiniteNum(s.world_h) && s.world_w > 0 && s.world_h > 0) {
      bounds = { minX: 0, maxX: s.world_w, minY: 0, maxY: s.world_h };
    }

    checkNonNegFields(s, "", errors);
    checkCoordBounds(s, "", bounds, errors);

    for (var r = 0; r < RESOURCE_CONTAINERS.length; r++) {
      var rk = RESOURCE_CONTAINERS[r];
      if (Object.prototype.hasOwnProperty.call(s, rk) && s[rk] !== undefined && s[rk] !== null) {
        checkResourceContainer(s[rk], rk, errors);
      }
    }

    for (var e = 0; e < ENTITY_LIST_KEYS.length; e++) {
      var ek = ENTITY_LIST_KEYS[e];
      if (!Object.prototype.hasOwnProperty.call(s, ek) || s[ek] === undefined || s[ek] === null) {
        continue;
      }
      var list = s[ek];
      if (!Array.isArray(list)) {
        errors.push(ek + " must be an array");
        continue;
      }
      for (var j = 0; j < list.length; j++) {
        var item = list[j];
        var itemPrefix = ek + "[" + j + "].";
        if (!isPlainObject(item)) {
          errors.push(ek + "[" + j + "] must be an object");
          continue;
        }
        checkCoordBounds(item, itemPrefix, bounds, errors);
        checkNonNegFields(item, itemPrefix, errors);
        for (var rc = 0; rc < RESOURCE_CONTAINERS.length; rc++) {
          var rck = RESOURCE_CONTAINERS[rc];
          if (Object.prototype.hasOwnProperty.call(item, rck) && item[rck] !== undefined && item[rck] !== null) {
            checkResourceContainer(item[rck], itemPrefix + rck, errors);
          }
        }
      }
    }

    if (errors.length > 0) {
      return { ok: false, code: "INVALID_SNAPSHOT_VALUES", errors: errors };
    }
    return { ok: true, errors: [] };
  }

  function dryRunApply(prevSnapshot, mutatorFn) {
    if (typeof mutatorFn !== "function") {
      return {
        ok: false,
        code: "INVALID_MUTATOR",
        errors: ["mutatorFn must be a function"],
        draft: null,
        changed: false
      };
    }
    var prevJson = safeStringify(prevSnapshot);
    var draft;
    try {
      draft = cloneSnapshot(prevSnapshot);
      mutatorFn(draft);
    } catch (err) {
      return {
        ok: false,
        code: "MUTATOR_THREW",
        errors: [err && err.message ? String(err.message) : String(err)],
        draft: null,
        changed: false
      };
    }
    var check = validateSnapshot(draft);
    if (!check.ok) {
      return {
        ok: false,
        code: check.code,
        errors: check.errors,
        draft: null,
        changed: false
      };
    }
    var nextJson = safeStringify(draft);
    return {
      ok: true,
      code: null,
      errors: [],
      draft: draft,
      changed: prevJson !== nextJson
    };
  }

  function commitAtomic(prevSnapshot, mutatorFn) {
    var res = dryRunApply(prevSnapshot, mutatorFn);
    if (!res.ok) {
      return {
        ok: false,
        code: res.code,
        errors: res.errors,
        snapshot: prevSnapshot,
        changed: false
      };
    }
    return {
      ok: true,
      code: null,
      errors: [],
      snapshot: res.draft,
      changed: res.changed
    };
  }

  var api = {
    cloneSnapshot: cloneSnapshot,
    validateSnapshot: validateSnapshot,
    dryRunApply: dryRunApply,
    commitAtomic: commitAtomic
  };

  if (root && typeof root === "object") {
    root.AiTownSnapshot = api;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
