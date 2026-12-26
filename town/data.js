// AI Town — Data, constants, palettes & deterministic 5-frame Replay Sandbox
const TOWN_API = "https://town.valege.cc.cd";
const RT_HEALTH_API = "https://roundtable.valege.cc.cd/api/health";
const TOWN_POLL_BASE_MS = 3000;
const TOWN_POLL_MAX_MS = 30000;
const FETCH_TIMEOUT_MS = 8000;
var THREE_CDNS = [
  "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js",
  "https://unpkg.com/three@0.160.0/build/three.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.min.js"
];
var threeLoading = false;
var townPollDelayMs = TOWN_POLL_BASE_MS;
var townPollTimer = null;
var townInFlight = false;
var lastSyncAt = 0;
var authConfigured = null;
var townOffline = (typeof navigator !== "undefined" && navigator.onLine === false);
var KEY_STORE = "ai_town_mcp_api_key";

var NODE_POS = {
  n_plaza:{x:0,z:3.4,y:0}, n_bridge:{x:-1.8,z:-0.1,y:0.15}, n_ford:{x:3.6,z:-0.1,y:0},
  n_pump:{x:4.9,z:2.6,y:0}, n_gen:{x:-6.4,z:5.0,y:0.45}, n_granary:{x:4.4,z:6.2,y:0},
  n_house_a:{x:-4.2,z:2.8,y:0}, n_house_b:{x:-3.2,z:6.4,y:0}, n_house_c:{x:1.4,z:6.8,y:0},
  n_mill:{x:0.3,z:-5.2,y:0.1}
};
var NODE_ZH = {
  n_plaza:"公告广场",
  n_bridge:"窄木桥",
  n_ford:"易淹浅滩渡口",
  n_pump:"河畔水泵站",
  n_gen:"山脊发电棚",
  n_granary:"南岸粮仓",
  n_house_a:"柳影小屋",
  n_house_b:"石台民居",
  n_house_c:"灯巷人家",
  n_mill:"旧山谷磨坊"
};
var CHAR_META = {
  c_chen: { name:"陈工", role:"水泵管家" },
  c_lin:  { name:"林伯", role:"守桥人" },
  c_su:   { name:"苏姨", role:"粮仓账房" },
  c_ye:   { name:"阿野", role:"山脊信使" },
  c_zhou: { name:"周账房", role:"旧账记录员" }
};
var STATE_ZH = { awake:"清醒", sleeping:"休息", cooldown:"休战", busy:"忙碌", arriving:"入谷中" };
var VIS_ZH = { open:"公开", dim:"幽暗", sealed:"封闭" };
var PALETTES = {
  morning: { fog:0x1b2d26, fogD:0.018, bg:"radial-gradient(ellipse at 50% 25%,#396250 0%,#162822 60%,#0c1512 100%)", sunCol:0xfff1d0, sunInt:1.25, winEm:0.45, hemiS:0xdff4ff, hemiG:0x294433 },
  dusk:    { fog:0x1f1b24, fogD:0.022, bg:"radial-gradient(ellipse at 50% 30%,#47332a 0%,#1b1926 60%,#0b0d14 100%)", sunCol:0xffa86a, sunInt:1.05, winEm:1.15, hemiS:0xffd2b3, hemiG:0x1f2836 },
  night:   { fog:0x0b1019, fogD:0.027, bg:"radial-gradient(ellipse at 50% 30%,#132036 0%,#0b1019 62%,#06080d 100%)", sunCol:0x7ea6e0, sunInt:0.62, winEm:1.75, hemiS:0x4b6a94, hemiG:0x0f181f }
};
var worldData = null, liveWorldBackup = null, logEntries = [], lastLogSeq = 0, selectedNodeId = "n_plaza", followCharId = null, curPalette = "dusk";
var demoMode = false, demoIdx = 0, demoTimer = null, demoPlaying = false;
var lastDrawerTrigger = null, lastRulesTrigger = null, lastTimelineTrigger = null, lastFollowTrigger = null;
var activePointers = {};
var pinchStartDist = 0, pinchStartCamDist = 21.5;
var t3d = {
  ready:false, contextLost:false, rafId:null, autoRotate:false, dragging:false, moved:false,
  yaw:0.35, pitch:0.52, dist:21.5, tYaw:0.35, tPitch:0.52, tDist:21.5,
  lookX:0, lookY:0.7, lookZ:1.4, px:0, py:0, dx:0, dy:0,
  scene:null, camera:null, renderer:null, riverMesh:null, genLampMat:null, sunLight:null, hemiLight:null, winMat:null,
  nodeGroups:{}, nodeLabels:{}, charGroups:{}, charLabels:{}, hitNodes:[], hitChars:[], raycaster:null, selRing:null, fpGroup:null, relGroup:null
};


function makeDemoFrames() {
  var baseNodes = (liveWorldBackup && liveWorldBackup.map_nodes) || (worldData && worldData.map_nodes) || [
    { node_id:"n_plaza", label:"公告广场", floodable:0, neighbors:["n_pump","n_gen","n_granary","n_bridge","n_ford","n_house_a","n_house_b","n_house_c"] },
    { node_id:"n_pump", label:"水泵房", floodable:0, neighbors:["n_plaza","n_ford"] },
    { node_id:"n_gen", label:"发电机", floodable:0, neighbors:["n_plaza","n_house_b"] },
    { node_id:"n_granary", label:"粮仓", floodable:0, neighbors:["n_plaza","n_house_c"] },
    { node_id:"n_bridge", label:"窄木桥", floodable:0, neighbors:["n_plaza","n_mill"] },
    { node_id:"n_ford", label:"涨水浅滩", floodable:1, neighbors:["n_pump","n_mill"] },
    { node_id:"n_mill", label:"旧磨坊", floodable:0, neighbors:["n_bridge","n_ford"] },
    { node_id:"n_house_a", label:"北屋", floodable:0, neighbors:["n_plaza"] },
    { node_id:"n_house_b", label:"东屋", floodable:0, neighbors:["n_plaza","n_gen"] },
    { node_id:"n_house_c", label:"西屋", floodable:0, neighbors:["n_plaza","n_granary"] }
  ];
  var baseChars = function(pos, stateMap, fric){
    return [
      { char_id:"c_chen", home_node:"n_house_a", current_node:pos.c_chen, role:"Pump steward", badge_color:"#3b82f6", state:stateMap.c_chen || "awake", friction_with:fric ? "c_ye" : null },
      { char_id:"c_lin", home_node:"n_house_b", current_node:pos.c_lin, role:"Grid keeper", badge_color:"#10b981", state:stateMap.c_lin || "awake", friction_with:null },
      { char_id:"c_ye", home_node:"n_mill", current_node:pos.c_ye, role:"Messenger", badge_color:"#f59e0b", state:stateMap.c_ye || "awake", friction_with:fric ? "c_chen" : null },
      { char_id:"c_wu", home_node:"n_gen", current_node:pos.c_wu, role:"Granary guard", badge_color:"#a855f7", state:stateMap.c_wu || "awake", friction_with:null },
      { char_id:"c_zhou", home_node:"n_house_c", current_node:pos.c_zhou, role:"Bookkeeper", badge_color:"#ec4899", state:stateMap.c_zhou || "arriving", friction_with:null }
    ];
  };
  return [
    { caption:"0s · 开场：河谷平稳，新人入谷", data:{ ok:true, infra_lamp:"ok", river_level:0, rules:["R1","R2","R3"], resources:[{key:"food",stock:45,infra_lamp:"ok"},{key:"power",stock:36,infra_lamp:"ok"},{key:"water",stock:40,infra_lamp:"ok"}], map_nodes:baseNodes, characters:baseChars({c_chen:"n_pump",c_lin:"n_gen",c_ye:"n_mill",c_wu:"n_granary",c_zhou:"n_plaza"},{c_zhou:"arriving"},false), events_runtime:[], violations:[], ious:[], footprints:[{char_id:"c_zhou",node_id:"n_plaza",slot:0}], rumors:[], encounters:[] } },
    { caption:"15s · 水泵异响：风声起，浅滩汇合", data:{ ok:true, infra_lamp:"ok", river_level:0, rules:["R1","R2","R3"], resources:[{key:"food",stock:43,infra_lamp:"ok"},{key:"power",stock:32,infra_lamp:"low"},{key:"water",stock:34,infra_lamp:"ok"}], map_nodes:baseNodes, characters:baseChars({c_chen:"n_ford",c_lin:"n_plaza",c_ye:"n_ford",c_wu:"n_granary",c_zhou:"n_house_c"},{},false), events_runtime:[{id:"ev_pump"}], violations:[], ious:[], footprints:[{char_id:"c_chen",node_id:"n_pump",slot:0},{char_id:"c_ye",node_id:"n_ford",slot:1}], rumors:[{id:"rm1",author_id:"c_ye",summary:"水泵夜里异响"}], encounters:[] } },
    { caption:"30s · 涨水警报：浅滩封锁，桥头争执", data:{ ok:true, infra_lamp:"low", river_level:1, rules:["R1","R2","R3"], resources:[{key:"food",stock:40,infra_lamp:"ok"},{key:"power",stock:22,infra_lamp:"low"},{key:"water",stock:28,infra_lamp:"low"}], map_nodes:baseNodes, characters:baseChars({c_chen:"n_bridge",c_lin:"n_gen",c_ye:"n_bridge",c_wu:"n_plaza",c_zhou:"n_plaza"},{c_chen:"busy",c_ye:"busy"},true), events_runtime:[{id:"ev_flood"}], violations:[{id:"v1",char_id:"c_ye",node_id:"n_bridge"}], ious:[], footprints:[{char_id:"c_chen",node_id:"n_pump",slot:0},{char_id:"c_ye",node_id:"n_ford",slot:1},{char_id:"c_chen",node_id:"n_bridge",slot:2}], rumors:[{id:"rm2",author_id:"c_zhou",summary:"浅滩已漫水封路"}], encounters:[{id:"en1",actor_a:"c_chen",actor_b:"c_ye",summary:"桥头配额起争执"}] } },
    { caption:"45s · 休战挂牌：三轮争执后冷静", data:{ ok:true, infra_lamp:"low", river_level:1, rules:["R1","R2","R3"], resources:[{key:"food",stock:38,infra_lamp:"ok"},{key:"power",stock:18,infra_lamp:"low"},{key:"water",stock:30,infra_lamp:"ok"}], map_nodes:baseNodes, characters:baseChars({c_chen:"n_house_a",c_lin:"n_gen",c_ye:"n_mill",c_wu:"n_plaza",c_zhou:"n_plaza"},{c_chen:"cooldown",c_ye:"cooldown"},true), events_runtime:[{id:"ev_flood"}], violations:[{id:"v1",char_id:"c_ye",node_id:"n_bridge"}], ious:[{id:"i1",debtor_id:"c_ye",creditor_id:"c_chen"}], footprints:[{char_id:"c_chen",node_id:"n_pump",slot:0},{char_id:"c_ye",node_id:"n_ford",slot:1},{char_id:"c_chen",node_id:"n_bridge",slot:2},{char_id:"c_chen",node_id:"n_house_a",slot:3}], rumors:[{id:"rm3",author_id:"c_wu",summary:"争执三轮已休战"}], encounters:[] } },
    { caption:"60s · 退水复灯：山谷恢复通行", data:{ ok:true, infra_lamp:"ok", river_level:0, rules:["R1","R2","R3"], resources:[{key:"food",stock:44,infra_lamp:"ok"},{key:"power",stock:35,infra_lamp:"ok"},{key:"water",stock:39,infra_lamp:"ok"}], map_nodes:baseNodes, characters:baseChars({c_chen:"n_pump",c_lin:"n_plaza",c_ye:"n_mill",c_wu:"n_granary",c_zhou:"n_plaza"},{c_chen:"awake",c_ye:"awake"},false), events_runtime:[], violations:[], ious:[], footprints:[{char_id:"c_chen",node_id:"n_pump",slot:0},{char_id:"c_ye",node_id:"n_ford",slot:1},{char_id:"c_chen",node_id:"n_bridge",slot:2},{char_id:"c_chen",node_id:"n_house_a",slot:3},{char_id:"c_zhou",node_id:"n_plaza",slot:4}], rumors:[{id:"rm4",author_id:"c_lin",summary:"退水复灯全谷通"}], encounters:[] } }
  ];
}


function getViolationsByTarget(){
  var byNode = {}, byChar = {};
  var list = (worldData && Array.isArray(worldData.violations)) ? worldData.violations : [];
  list.forEach(function(v){
    if (v && v.node_id) byNode[v.node_id] = (byNode[v.node_id] || 0) + 1;
    if (v && (v.char_id || v.actor_id)) {
      var cid = v.char_id || v.actor_id;
      byChar[cid] = (byChar[cid] || 0) + 1;
    }
  });
  return { byNode:byNode, byChar:byChar };
}
function getFootprintsByNode(){
  var byNode = {};
  var list = (worldData && Array.isArray(worldData.footprints)) ? worldData.footprints : [];
  list.forEach(function(fp){
    var nid = fp && (fp.node_id || fp.at_node);
    if (nid) byNode[nid] = (byNode[nid] || 0) + 1;
  });
  return byNode;
}

function renderFallback2D(){
  var grid = document.getElementById("t-fallback-grid");
  var fb = document.getElementById("t-fallback");
  if (!grid || !fb || !fb.classList.contains("show") || !worldData) return;
  var river = Number(worldData.river_level || 0);
  var vNode = getViolationsByTarget().byNode;
  var fpNode = getFootprintsByNode();
  grid.innerHTML = (worldData.map_nodes || []).map(function(n){
    var fl = river >= 1 && Number(n.floodable) === 1;
    var occ = (worldData.characters || []).filter(function(c){ return (c.current_node || c.home_node) === n.node_id; });
    var vio = vNode[n.node_id] || 0;
    var fp = fpNode[n.node_id] || 0;
    return '<button type="button" class="fb-node" data-node-id="' + esc(n.node_id) + '" style="' + (fl ? "border-color:#f85149;" : "") + '"><b>' + esc(nodeZh(n.node_id)) + '</b> <span class="raw-id">' + esc(n.node_id) + '</span> (' + occ.length + '人·' + fp + '足迹)' + (vio > 0 ? ' <span class="v-badge">违章' + vio + '</span>' : '') + (fl ? " · 淹没" : "") + '</button>';
  }).join("");
}
