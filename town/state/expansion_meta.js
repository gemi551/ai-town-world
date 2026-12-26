(function (root) {
  'use strict';

  var NODES = [
    { node_id: 'n_workshop', label: '西侧工坊', district_id: 'west_yard', bank: 'plus_z', tags: ['workshop', 'utility'], x: -13.8, z: 2.2, neighbors: ['n_granary'], footprint: { w: 4.2, d: 3.4, rotY: 0.44 } },
    { node_id: 'n_depot', label: '东侧储运仓', district_id: 'east_dock', bank: 'plus_z', tags: ['storage', 'utility'], x: 13.2, z: 3.2, neighbors: ['n_mill', 'n_house_c'], footprint: { w: 4.4, d: 3.4, rotY: -0.38 } },
    { node_id: 'n_school', label: '南坡书屋', district_id: 'south_yard', bank: 'plus_z', tags: ['civic', 'study'], x: -5.4, z: 14.2, neighbors: ['n_granary', 'n_south_plaza'], footprint: { w: 4.4, d: 3.4, rotY: 0 } },
    { node_id: 'n_market_s', label: '南市货栈', district_id: 'south_yard', bank: 'plus_z', tags: ['market', 'storage'], x: 6.2, z: 14.0, neighbors: ['n_mill', 'n_south_plaza'], footprint: { w: 4.4, d: 3.4, rotY: 0 } },
    { node_id: 'n_south_plaza', label: '南岸小广场', district_id: 'south_yard', bank: 'plus_z', tags: ['plaza', 'social'], x: 0.5, z: 14.0, neighbors: ['n_school', 'n_market_s'], footprint: { w: 2.6, d: 2.6, rotY: 0 } }
  ];

  function uniq(a, v) { if (a.indexOf(v) === -1) a.push(v); }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  function syncAll() {
    var pos = root.NODE_POS, zh = root.NODE_ZH, tags = root.NODE_TAGS, map = {}, i, m, id;
    for (i = 0; i < NODES.length; i++) {
      m = NODES[i]; id = m.node_id; map[id] = m.label;
      if (pos && typeof pos === 'object' && !has(pos, id)) pos[id] = { x: m.x, z: m.z, y: m.y || 0 };
      if (zh && typeof zh === 'object' && !has(zh, id)) zh[id] = m.label;
      if (tags && typeof tags === 'object' && !has(tags, id)) tags[id] = m.tags.slice();
    }
    if (typeof root.registerTownTokens === 'function') root.registerTownTokens(map);
  }

  function mergeExpansionMapNodes(list) {
    var out = Array.isArray(list) ? list : [], byId = Object.create(null), i, j, it, m, id, nb;
    for (i = 0; i < out.length; i++) {
      it = out[i];
      if (it && it.node_id) { if (!Array.isArray(it.neighbors)) it.neighbors = []; byId[it.node_id] = it; }
    }
    for (i = 0; i < NODES.length; i++) {
      m = NODES[i]; id = m.node_id;
      if (!byId[id]) {
        it = { node_id: id, label: m.label, district_id: m.district_id, bank: m.bank, tags: m.tags.slice(), x: m.x, z: m.z, neighbors: m.neighbors.slice(), footprint: { w: m.footprint.w, d: m.footprint.d, rotY: m.footprint.rotY } };
        out.push(it); byId[id] = it;
      } else {
        it = byId[id];
        if (!Array.isArray(it.neighbors)) it.neighbors = [];
        for (j = 0; j < m.neighbors.length; j++) uniq(it.neighbors, m.neighbors[j]);
      }
    }
    for (i = 0; i < NODES.length; i++) {
      m = NODES[i]; id = m.node_id; it = byId[id];
      for (j = 0; j < m.neighbors.length; j++) {
        nb = m.neighbors[j]; uniq(it.neighbors, nb);
        if (byId[nb]) { if (!Array.isArray(byId[nb].neighbors)) byId[nb].neighbors = []; uniq(byId[nb].neighbors, id); }
      }
    }
    return out;
  }

  root.AiTownExpansionMeta = { nodes: NODES, syncAll: syncAll, mergeExpansionMapNodes: mergeExpansionMapNodes };
  syncAll();
})(typeof globalThis !== 'undefined' ? globalThis : this);
