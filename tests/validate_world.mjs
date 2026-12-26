import assert from "node:assert/strict";

const REQUIRED_KEYS = [
  "ok",
  "infra_lamp",
  "rules",
  "river_level",
  "resources",
  "map_nodes",
  "characters",
  "events_runtime",
  "violations",
  "ious",
  "footprints",
  "rumors",
  "encounters",
];

function hasCharSecretsLeak(val, path = "$") {
  const hits = [];
  if (val === null || typeof val !== "object") return hits;
  if (Array.isArray(val)) {
    for (let i = 0; i < val.length; i++) {
      hits.push(...hasCharSecretsLeak(val[i], `${path}[${i}]`));
    }
    return hits;
  }
  for (const [k, v] of Object.entries(val)) {
    if (k === "char_secrets" || k === "char_secret") {
      hits.push(`${path}.${k}`);
    }
    hits.push(...hasCharSecretsLeak(v, `${path}.${k}`));
  }
  return hits;
}

export function validateWorldState(w) {
  const errors = [];
  if (!w || typeof w !== "object" || Array.isArray(w)) {
    return { ok: false, errors: ["world state must be a non-null object"] };
  }

  for (const key of REQUIRED_KEYS) {
    if (!(key in w)) {
      errors.push(`missing required key: ${key}`);
    }
  }

  const secretHits = hasCharSecretsLeak(w);
  for (const hit of secretHits) {
    errors.push(`char_secrets leak detected at ${hit}`);
  }

  if (Array.isArray(w.resources)) {
    for (let i = 0; i < w.resources.length; i++) {
      const r = w.resources[i];
      if (!r || typeof r.stock !== "number" || !Number.isFinite(r.stock) || r.stock < 0) {
        errors.push(`resources[${i}].stock must be a finite number >= 0`);
      }
    }
  } else if ("resources" in w) {
    errors.push("resources must be an array");
  }

  if (Array.isArray(w.characters)) {
    const seen = new Set();
    for (let i = 0; i < w.characters.length; i++) {
      const c = w.characters[i];
      const cid = c && c.char_id;
      if (!cid || typeof cid !== "string") {
        errors.push(`characters[${i}].char_id must be a non-empty string`);
      } else if (seen.has(cid)) {
        errors.push(`duplicate char_id: ${cid}`);
      } else {
        seen.add(cid);
      }
    }
  } else if ("characters" in w) {
    errors.push("characters must be an array");
  }

  if (Array.isArray(w.footprints)) {
    for (let i = 0; i < w.footprints.length; i++) {
      const fp = w.footprints[i];
      const slot = fp && fp.slot;
      if (typeof slot !== "number" || !Number.isInteger(slot) || slot < 0 || slot > 4) {
        errors.push(`footprints[${i}].slot must be an integer in 0..4 (got ${String(slot)})`);
      }
    }
  } else if ("footprints" in w) {
    errors.push("footprints must be an array");
  }

  for (const listKey of ["rumors", "encounters"]) {
    const arr = w[listKey];
    if (Array.isArray(arr)) {
      for (let i = 0; i < arr.length; i++) {
        const item = arr[i];
        const summary = item && item.summary;
        if (typeof summary !== "string") {
          errors.push(`${listKey}[${i}].summary must be a string`);
        } else if ([...summary].length > 15) {
          errors.push(`${listKey}[${i}].summary exceeds 15 chars (${[...summary].length})`);
        }
      }
    } else if (listKey in w) {
      errors.push(`${listKey} must be an array`);
    }
  }

  return { ok: errors.length === 0, errors };
}

export function checkBfs(nodes, riverLevel = 0) {
  const byId = new Map();
  for (const n of nodes) byId.set(n.node_id, n);

  const isPassable = (n) => {
    if (!n) return false;
    if (Number(riverLevel) >= 1 && Number(n.floodable) === 1) return false;
    return true;
  };

  const start = byId.has("n_plaza") ? "n_plaza" : (nodes[0] && nodes[0].node_id);
  const visited = new Set();
  const queue = [];
  if (start && isPassable(byId.get(start))) {
    visited.add(start);
    queue.push(start);
  }

  while (queue.length) {
    const curId = queue.shift();
    const cur = byId.get(curId);
    const neighbors = Array.isArray(cur.neighbors) ? cur.neighbors : [];
    for (const nextId of neighbors) {
      if (visited.has(nextId)) continue;
      if (isPassable(byId.get(nextId))) {
        visited.add(nextId);
        queue.push(nextId);
      }
    }
  }

  const allIds = nodes.map((n) => n.node_id);
  const reachable = allIds.filter((id) => visited.has(id));
  const unreachable = allIds.filter((id) => !visited.has(id));
  return {
    total: allIds.length,
    reachableCount: reachable.length,
    reachable,
    unreachable,
  };
}

function makeBaseWorld() {
  return {
    ok: true,
    infra_lamp: "ok",
    rules: ["R1", "R2", "R3"],
    river_level: 0,
    resources: [
      { key: "food", stock: 45, infra_lamp: "ok" },
      { key: "power", stock: 36, infra_lamp: "ok" },
      { key: "water", stock: 40, infra_lamp: "ok" },
    ],
    map_nodes: [
      { node_id: "n_plaza", floodable: 0, neighbors: ["n_pump", "n_gen", "n_granary", "n_bridge", "n_ford", "n_house_a", "n_house_b", "n_house_c"] },
      { node_id: "n_pump", floodable: 0, neighbors: ["n_plaza", "n_ford"] },
      { node_id: "n_gen", floodable: 0, neighbors: ["n_plaza", "n_house_b"] },
      { node_id: "n_granary", floodable: 0, neighbors: ["n_plaza", "n_house_c"] },
      { node_id: "n_bridge", floodable: 0, capacity: 1, neighbors: ["n_plaza", "n_mill"] },
      { node_id: "n_ford", floodable: 1, neighbors: ["n_pump", "n_mill"] },
      { node_id: "n_mill", floodable: 0, neighbors: ["n_bridge", "n_ford"] },
      { node_id: "n_house_a", floodable: 0, neighbors: ["n_plaza"] },
      { node_id: "n_house_b", floodable: 0, neighbors: ["n_plaza", "n_gen"] },
      { node_id: "n_house_c", floodable: 0, neighbors: ["n_plaza", "n_granary"] },
    ],
    characters: [
      { char_id: "c_chen", current_node: "n_house_a", state: "awake" },
      { char_id: "c_lin", current_node: "n_plaza", state: "awake" },
      { char_id: "c_ye", current_node: "n_mill", state: "awake" },
      { char_id: "c_wu", current_node: "n_gen", state: "sleeping" },
      { char_id: "c_zhou", current_node: "n_granary", state: "arriving" },
    ],
    events_runtime: [],
    violations: [],
    ious: [],
    footprints: [{ char_id: "c_chen", node_id: "n_plaza", slot: 0 }],
    rumors: [{ id: "r1", summary: "水泵夜里异响" }],
    encounters: [{ id: "e1", summary: "桥头争执" }],
  };
}

export function checkBridgeCapacity(nodes, characters, charId) {
  const bridgeNode = (nodes || []).find((n) => n && n.node_id === "n_bridge");
  const bridgeCap = bridgeNode && Number.isFinite(Number(bridgeNode.capacity)) && Number(bridgeNode.capacity) >= 1
    ? Number(bridgeNode.capacity)
    : 1;
  const bridgeOcc = (characters || []).filter(
    (c) => (c.current_node || c.home_node) === "n_bridge" && c.char_id !== charId
  ).length;
  return { allowed: bridgeOcc < bridgeCap, bridgeOcc, bridgeCap };
}

function runTests() {
  const base = makeBaseWorld();

  // Positive world validation
  const pos = validateWorldState(base);
  assert.equal(pos.ok, true, `expected valid base world, got: ${pos.errors.join("; ")}`);

  // Positive BFS checks
  const bfsDry = checkBfs(base.map_nodes, 0);
  assert.equal(bfsDry.reachableCount, 10, "river_level=0 must reach 10/10 nodes");
  assert.deepEqual(bfsDry.unreachable, []);

  const bfsFlood = checkBfs(base.map_nodes, 1);
  assert.equal(bfsFlood.reachableCount, 9, "river_level=1 must reach 9/10 nodes");
  assert.deepEqual(bfsFlood.unreachable, ["n_ford"], "only n_ford should be unreachable when flooded");

  // 7 negative unit tests
  const negativeCases = [
    {
      name: "1. missing required fields",
      mutate: (w) => { delete w.river_level; delete w.infra_lamp; },
    },
    {
      name: "2. negative resources.stock",
      mutate: (w) => { w.resources[0].stock = -1; },
    },
    {
      name: "3. duplicate char_id",
      mutate: (w) => { w.characters[1].char_id = w.characters[0].char_id; },
    },
    {
      name: "4. footprints.slot = 5",
      mutate: (w) => { w.footprints[0].slot = 5; },
    },
    {
      name: "5. footprints.slot = -1",
      mutate: (w) => { w.footprints[0].slot = -1; },
    },
    {
      name: "6. >15-char rumor summary",
      mutate: (w) => { w.rumors[0].summary = "这条流言的长度明显超过了十五个字符限制"; },
    },
    {
      name: "7. char_secrets leak",
      mutate: (w) => { w.characters[0].char_secrets = { hidden: "leaked" }; },
    },
  ];

  for (const tc of negativeCases) {
    const sample = makeBaseWorld();
    tc.mutate(sample);
    const res = validateWorldState(sample);
    assert.equal(res.ok, false, `negative test failed (should be invalid): ${tc.name}`);
    assert.ok(res.errors.length > 0, `negative test produced empty errors[]: ${tc.name}`);
    console.log(`PASS [neg] ${tc.name} -> ${res.errors[0]}`);
  }

  // n_bridge capacity=1 truth-source test
  const bNode = base.map_nodes.find((n) => n.node_id === "n_bridge");
  assert.equal(bNode.capacity, 1, "n_bridge capacity must be 1");
  const capFree = checkBridgeCapacity(base.map_nodes, base.characters, "c_ye");
  assert.equal(capFree.allowed, true, "n_bridge should allow first occupant");
  const occupied = structuredClone(base.characters);
  occupied[0].current_node = "n_bridge";
  const capBlocked = checkBridgeCapacity(base.map_nodes, occupied, occupied[1].char_id);
  assert.equal(capBlocked.allowed, false, "second occupant must be blocked when bridgeOcc >= bridgeCap");
  assert.equal(capBlocked.bridgeOcc, 1);
  assert.equal(capBlocked.bridgeCap, 1);
  console.log("PASS [pos] n_bridge capacity=1 (first allowed, second blocked at 1/1)");

  console.log("PASS [pos] valid base world + BFS dry(10/10) + BFS flooded(9/10, unreachable=[n_ford])");
}


export const SCHEMA_VERSION = 1;
const SNAP_SEEDS = ["drought_calm", "storm_flood", "iou_crisis"];
const SNAP_WEATHERS = ["晴晨", "暴雨", "停电夜"];
const SNAP_NODES = new Set(["n_plaza","n_bridge","n_ford","n_pump","n_gen","n_granary","n_house_a","n_house_b","n_house_c","n_mill"]);
const SNAP_CHARS = new Set(["c_chen","c_lin","c_su","c_ye","c_zhou"]);
const SNAP_ACTIONS = new Set(["move","fetch_water","drop_note","pledge_iou","whisper","refute"]);
const SNAP_RUMOR_KINDS = new Set(["whisper","post","refute"]);
const SNAP_ROUTINES = new Set(["巡查","闲逛","守桥","休战"]);

function isSafeSnapText(s) {
  return typeof s === "string" && !/[\x00-\x1f\x7f<>]/.test(s) && [...s].length <= 15;
}

export function validateSnapshot(r) {
  const errors = [];
  if (!r || typeof r !== "object" || Array.isArray(r)) return { ok: false, errors: ["snapshot must be an object"] };
  const secretHits = hasCharSecretsLeak(r);
  if (secretHits.length) errors.push(`char_secrets leak detected at ${secretHits[0]}`);
  if (r.version !== 1) errors.push(`unsupported version: ${String(r.version)}`);
  if (r.schema_version !== undefined && r.schema_version !== SCHEMA_VERSION) errors.push(`unsupported schema_version: ${String(r.schema_version)}`);
  if (r.branch_from_frame !== undefined && (typeof r.branch_from_frame !== "number" || !Number.isInteger(r.branch_from_frame) || r.branch_from_frame < 0 || r.branch_from_frame > 4)) errors.push(`invalid branch_from_frame: ${String(r.branch_from_frame)}`);
  if (!SNAP_SEEDS.includes(r.seed)) errors.push(`unknown seed: ${String(r.seed)}`);
  if (typeof r.frame_idx !== "number" || !Number.isInteger(r.frame_idx) || r.frame_idx < 0 || r.frame_idx > 4) {
    errors.push(`invalid frame_idx: ${String(r.frame_idx)}`);
  }
  if (!SNAP_WEATHERS.includes(r.weather_preset)) errors.push(`unknown weather_preset: ${String(r.weather_preset)}`);
  if (r.signposts != null) {
    if (typeof r.signposts !== "object" || Array.isArray(r.signposts)) errors.push("signposts must be an object");
    else for (const [nid, val] of Object.entries(r.signposts)) {
      if (!SNAP_NODES.has(nid)) errors.push(`unknown signpost node: ${nid}`);
      if (!isSafeSnapText(val) || !val.trim()) errors.push(`unsafe or >15-char signpost at ${nid}`);
    }
  }
  if (r.plan_steps != null) {
    if (!Array.isArray(r.plan_steps) || r.plan_steps.length > 4) errors.push("plan_steps must be an array with <=4 steps");
    else for (const st of r.plan_steps) {
      if (!st || !SNAP_ACTIONS.has(st.action)) errors.push("invalid plan action");
      if (!st || !SNAP_NODES.has(st.target_node_id)) errors.push("unknown plan target_node_id");
      if (st && st.note != null && !isSafeSnapText(st.note)) errors.push("unsafe or >15-char plan note");
    }
  }
  if (r.frictions != null) {
    if (!Array.isArray(r.frictions) || r.frictions.length > 12) errors.push("frictions must be an array <=12");
    else for (const fe of r.frictions) {
      if (!fe || !SNAP_CHARS.has(fe.from) || !SNAP_CHARS.has(fe.to) || fe.from === fe.to) {
        errors.push("invalid friction char_id edge");
      }
    }
  }
  if (r.rumors != null) {
    if (!Array.isArray(r.rumors) || r.rumors.length > 12) errors.push("rumors must be an array <=12");
    else for (const rm of r.rumors) {
      if (!rm || !SNAP_CHARS.has(rm.author_id) || !SNAP_RUMOR_KINDS.has(rm.kind)) errors.push("invalid rumor author_id/kind");
      if (!rm || !isSafeSnapText(rm.summary) || !rm.summary.trim()) errors.push("unsafe or >15-char rumor summary");
    }
  }
  if (r.routines != null) {
    if (typeof r.routines !== "object" || Array.isArray(r.routines)) errors.push("routines must be an object");
    else for (const [cid, rv] of Object.entries(r.routines)) {
      if (!SNAP_CHARS.has(cid)) errors.push(`unknown routine char_id: ${cid}`);
      if (!rv || typeof rv !== "object" || !SNAP_ROUTINES.has(rv.label)) errors.push(`invalid routine label at ${cid}`);
      if (rv && rv.target_node_id != null && rv.target_node_id !== "" && !SNAP_NODES.has(rv.target_node_id)) {
        errors.push(`unknown routine target_node_id at ${cid}`);
      }
    }
  }
  if (r.custom_event != null) {
    const ev = r.custom_event;
    if (typeof ev !== "object" || Array.isArray(ev)) errors.push("custom_event must be an object");
    else {
      if (ev.id !== "r_custom") errors.push(`invalid custom_event.id: ${String(ev.id)}`);
      if (!isSafeSnapText(ev.title) || !ev.title.trim()) errors.push("unsafe or >15-char custom_event.title");
      if (typeof ev.target_node_id !== "string" || !SNAP_NODES.has(ev.target_node_id)) errors.push(`unknown custom_event.target_node_id: ${String(ev.target_node_id)}`);
      if (typeof ev.flood !== "boolean") errors.push("custom_event.flood must be boolean");
      if (ev.broadcast != null && !isSafeSnapText(ev.broadcast)) errors.push("unsafe or >15-char custom_event.broadcast");
    }
  }
  if (r.obsessions != null) {
    if (typeof r.obsessions !== "object" || Array.isArray(r.obsessions)) errors.push("obsessions must be an object");
    else for (const [cid, val] of Object.entries(r.obsessions)) {
      if (!SNAP_CHARS.has(cid)) errors.push(`unknown obsession char_id: ${cid}`);
      if (typeof val !== "string" || /[\x00-\x1f\x7f<>]/.test(val) || !val.trim() || [...val].length > 14) {
        errors.push(`unsafe or >14-char obsession at ${cid}`);
      }
    }
  }
  return { ok: errors.length === 0, errors };
}

function runSnapshotTests() {
  const valid = {
    schema_version: SCHEMA_VERSION,
    version: 1,
    branch_from_frame: 2,
    seed: "storm_flood",
    frame_idx: 2,
    weather_preset: "停电夜",
    signposts: { n_plaza: "小心涨水" },
    plan_steps: [{ action: "move", target_node_id: "n_bridge", note: "先过桥" }],
    frictions: [{ from: "c_chen", to: "c_lin" }],
    rumors: [{ author_id: "c_ye", kind: "whisper", summary: "桥头有人影" }],
    routines: { c_chen: { label: "守桥", target_node_id: "n_bridge" } },
    custom_event: { id: "r_custom", title: "临时封桥演练", target_node_id: "n_bridge", flood: true, broadcast: "桥面检修绕行" },
    obsessions: { c_chen: "今夜守住水泵闸门" },
  };
  assert.equal(validateSnapshot(valid).ok, true, "expected valid v1 snapshot to pass");
  console.log("PASS [snap pos] valid v1 snapshot (with frictions + rumors)");

  const negCases = [
    ["bad version", { ...valid, version: 2 }],
    ["bad schema_version", { ...valid, schema_version: 2 }],
    ["unknown seed", { ...valid, seed: "evil_seed" }],
    ["unknown signpost node", { ...valid, signposts: { n_evil: "hi" } }],
    ["unknown friction char_id", { ...valid, frictions: [{ from: "c_chen", to: "c_ghost" }] }],
    ["unknown rumor char_id", { ...valid, rumors: [{ author_id: "c_ghost", kind: "whisper", summary: "hi" }] }],
    ["nested char_secrets", { ...valid, extra: { char_secrets: "leak" } }],
    ["html injection string", { ...valid, signposts: { n_plaza: "<img src=x>" } }],
    [">15 char string", { ...valid, rumors: [{ author_id: "c_ye", kind: "post", summary: "一二三四五六七八九十一二三四五六" }] }],
    [">4 plan steps", { ...valid, plan_steps: [1, 2, 3, 4, 5].map(() => ({ action: "move", target_node_id: "n_plaza", note: "" })) }],
    ["invalid routine label", { ...valid, routines: { c_chen: { label: "偷渡" } } }],
    ["unknown routine char_id", { ...valid, routines: { c_ghost: { label: "巡查" } } }],
    ["unknown routine target_node_id", { ...valid, routines: { c_chen: { label: "守桥", target_node_id: "n_moon" } } }],
    ["custom_event broadcast > 15 chars", { ...valid, custom_event: { id: "r_custom", title: "演练", target_node_id: "n_bridge", flood: false, broadcast: "一二三四五六七八九十一二三四五六" } }],
    ["custom_event unknown target_node_id", { ...valid, custom_event: { id: "r_custom", title: "演练", target_node_id: "n_void", flood: false, broadcast: "绕行" } }],
    ["obsession > 14 chars", { ...valid, obsessions: { c_chen: "一二三四五六七八九十一二三四五" } }],
    ["unknown obsession char_id", { ...valid, obsessions: { c_ghost: "守桥" } }],
  ];
  for (const [name, sample] of negCases) {
    const res = validateSnapshot(sample);
    assert.equal(res.ok, false, `snapshot negative test failed: ${name}`);
    console.log(`PASS [snap neg] ${name} -> ${res.errors[0]}`);
  }
}

runTests();
runSnapshotTests();
