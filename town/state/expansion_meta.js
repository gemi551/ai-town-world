(function (root) {
  'use strict';

  var NODES = [
    { node_id: 'n_workshop', label: '西侧工坊', short: '工坊', district_id: 'west_yard', bank: 'plus_z', tags: ['workshop', 'utility'], x: -13.8, z: 2.2, neighbors: ['n_granary', 'n_dock_sw'], footprint: { w: 4.2, d: 3.4, rotY: 0.44 } },
    { node_id: 'n_depot', label: '东侧储运仓', short: '储运仓', district_id: 'east_dock', bank: 'plus_z', tags: ['storage', 'utility'], x: 13.2, z: 3.2, neighbors: ['n_mill', 'n_house_c', 'n_garden_se'], footprint: { w: 4.4, d: 3.4, rotY: -0.38 } },
    { node_id: 'n_school', label: '南坡书屋', short: '书屋', district_id: 'south_yard', bank: 'plus_z', tags: ['civic', 'study'], x: -5.4, z: 14.2, neighbors: ['n_granary', 'n_south_plaza', 'n_dock_sw'], footprint: { w: 4.4, d: 3.4, rotY: 0 } },
    { node_id: 'n_market_s', label: '南市货栈', short: '南货栈', district_id: 'south_yard', bank: 'plus_z', tags: ['market', 'storage'], x: 6.2, z: 14.0, neighbors: ['n_mill', 'n_south_plaza', 'n_garden_se'], footprint: { w: 4.4, d: 3.4, rotY: 0 } },
    { node_id: 'n_south_plaza', label: '南岸小广场', short: '南广场', district_id: 'south_yard', bank: 'plus_z', tags: ['plaza', 'social'], x: 0.5, z: 14.0, neighbors: ['n_school', 'n_market_s'], footprint: { w: 2.6, d: 2.6, rotY: 0 } },
    { node_id: 'n_timber_n', label: '北岸伐木坊', short: '伐木坊', district_id: 'north_bank', bank: 'minus_z', tags: ['workshop', 'wood'], x: -11.5, z: -19.5, neighbors: ['n_watch_n', 'n_orchard_nw'], footprint: { w: 4.6, d: 3.6, rotY: 0.12 } },
    { node_id: 'n_watch_n', label: '北岭瞭望台', short: '瞭望台', district_id: 'north_bank', bank: 'minus_z', tags: ['landmark', 'civic'], x: -3.0, z: -18.8, neighbors: ['bridge_north', 'n_timber_n', 'n_inn_ne'], footprint: { w: 3.4, d: 3.4, rotY: -0.08 } },
    { node_id: 'n_inn_ne', label: '东北客舍', short: '客舍', district_id: 'north_bank', bank: 'minus_z', tags: ['inn', 'social'], x: 6.5, z: -18.2, neighbors: ['n_watch_n', 'n_gen'], footprint: { w: 4.8, d: 3.8, rotY: -0.22 } },
    { node_id: 'n_orchard_nw', label: '西北果园', short: '果园', district_id: 'north_bank', bank: 'minus_z', tags: ['orchard', 'food'], x: -18.0, z: -19.8, neighbors: ['n_timber_n'], footprint: { w: 3.8, d: 3.2, rotY: 0.22 } },
    { node_id: 'n_dock_sw', label: '西南码头', short: '码头', district_id: 'west_yard', bank: 'plus_z', tags: ['dock', 'transport'], x: -14.2, z: 12.6, neighbors: ['n_workshop', 'n_school'], footprint: { w: 4.0, d: 3.2, rotY: 0.18 } },
    { node_id: 'n_beacon_ne', label: '东北信标棚', short: '信标棚', district_id: 'north_bank', bank: 'minus_z', tags: ['landmark', 'watch'], x: 16.5, z: -17.8, neighbors: ['n_gen'], footprint: { w: 3.0, d: 3.0, rotY: -0.30 } },
    { node_id: 'n_garden_se', label: '东南花房', short: '花房', district_id: 'south_yard', bank: 'plus_z', tags: ['garden', 'social'], x: 14.5, z: 13.4, neighbors: ['n_market_s', 'n_depot'], footprint: { w: 4.2, d: 3.2, rotY: -0.15 } }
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
        it = { node_id: id, label: m.label, short: m.short, district_id: m.district_id, bank: m.bank, tags: m.tags.slice(), x: m.x, z: m.z, neighbors: m.neighbors.slice(), footprint: { w: m.footprint.w, d: m.footprint.d, rotY: m.footprint.rotY } };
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
