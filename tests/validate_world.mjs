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

runTests();
