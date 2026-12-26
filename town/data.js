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

var DEFAULT_DISTRICT = "old_valley";
var NODE_TAGS = {
  n_plaza:["civic","board"], n_bridge:["crossing","safe"], n_ford:["crossing","floodable"],
  n_pump:["utility","water"], n_gen:["utility","power"], n_granary:["storage","food"],
  n_house_a:["home"], n_house_b:["home"], n_house_c:["home"], n_mill:["work","rumor"]
};
var NODE_POS = {
  n_plaza:{x:0,z:3.4,y:0}, n_bridge:{x:-2.2,z:-10.259,y:0.54}, n_ford:{x:3.6,z:-9.262,y:-0.18},
  n_pump:{x:-1.8,z:8.6,y:0}, n_gen:{x:13.5,z:-11.5,y:0.45}, n_granary:{x:-8.6,z:7.4,y:0},
  n_house_a:{x:-7.8,z:-4.8,y:0}, n_house_b:{x:2.0,z:-7.2,y:0}, n_house_c:{x:7.4,z:-4.2,y:0},
  n_mill:{x:5.8,z:7.8,y:0.1}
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
var RUMOR_KIND_ZH = { whisper:"耳语", post:"张贴", refute:"辟谣" };
var VIS_ZH = { open:"公开", dim:"幽暗", sealed:"封闭" };
var PALETTES = {
  morning: { fog:0x1b2d26, fogD:0.018, bg:"radial-gradient(ellipse at 50% 25%,#396250 0%,#162822 60%,#0c1512 100%)", sunCol:0xfff1d0, sunInt:1.25, winEm:0.45, hemiS:0xdff4ff, hemiG:0x294433 },
  dusk:    { fog:0x1f1b24, fogD:0.022, bg:"radial-gradient(ellipse at 50% 30%,#47332a 0%,#1b1926 60%,#0b0d14 100%)", sunCol:0xffa86a, sunInt:1.05, winEm:1.15, hemiS:0xffd2b3, hemiG:0x1f2836 },
  night:   { fog:0x0b1019, fogD:0.027, bg:"radial-gradient(ellipse at 50% 30%,#132036 0%,#0b1019 62%,#06080d 100%)", sunCol:0x7ea6e0, sunInt:0.62, winEm:1.75, hemiS:0x4b6a94, hemiG:0x0f181f }
};
var worldData = null, liveWorldBackup = null, logEntries = [], lastLogSeq = 0, selectedNodeId = "n_plaza", followCharId = null, curPalette = "dusk";
var demoMode = false, demoIdx = 0, demoTimer = null, demoPlaying = false, curDemoSeed = "storm_flood";
var lastDrawerTrigger = null, lastRulesTrigger = null, lastTimelineTrigger = null, lastFollowTrigger = null;
var lastQuickTrigger = null, lastProvenanceTrigger = null, quickCtx = null, rumorMetaByChar = {}, intentPreviewUntil = 0, intentFromChar = null, intentTargetNode = null;
var activePointers = {};
var pinchStartDist = 0, pinchStartCamDist = 21.5;
var t3d = {
  ready:false, contextLost:false, rafId:null, autoRotate:false, dragging:false, moved:false,
  yaw:-1.80, pitch:0.68, dist:31.5, tYaw:-1.80, tPitch:0.68, tDist:31.5,
  lookX:0, lookY:1.0, lookZ:0, px:0, py:0, dx:0, dy:0,
  scene:null, camera:null, renderer:null, riverMesh:null, genLampMat:null, sunLight:null, hemiLight:null, winMat:null,
  nodeGroups:{}, nodeLabels:{}, charGroups:{}, charLabels:{}, hitNodes:[], hitChars:[], raycaster:null, selRing:null, fpGroup:null, relGroup:null, intentGroup:null
};


function makeDemoFrames(seedKey) {
  var sk = seedKey || curDemoSeed || "storm_flood";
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
  baseNodes.forEach(function(n){ n.district_id = n.district_id || DEFAULT_DISTRICT; if (!Array.isArray(n.tags) || !n.tags.length) n.tags = (NODE_TAGS[n.node_id] || []).slice(); });
  var baseChars = function(pos, stateMap, fric, intents){
    var im = intents || {};
    var mk = function(cid, home, role, col, fWith){
      var it = im[cid] || {};
      return {
        char_id:cid, home_node:home, current_node:pos[cid], role:role, badge_color:col,
        state:stateMap[cid] || "awake", friction_with:fWith || null,
        intent_label:it.label || "", target_node_id:it.to || null, icon:it.icon || ""
      };
    };
    return [
      mk("c_chen","n_house_a","Pump steward","#3b82f6", fric ? "c_ye" : null),
      mk("c_lin","n_house_b","Grid keeper","#10b981", null),
      mk("c_ye","n_mill","Messenger","#f59e0b", fric ? "c_chen" : null),
      mk("c_su","n_granary","Granary guard","#a855f7", null),
      mk("c_zhou","n_house_c","Bookkeeper","#ec4899", null)
    ];
  };
  if (sk === "drought_calm") {
    return [
      { caption:"旱季0s · 晴朗开场：全谷平稳", data:{ ok:true, infra_lamp:"ok", river_level:0, rules:["R1","R2","R3"], resources:[{key:"food",stock:52,infra_lamp:"ok"},{key:"power",stock:44,infra_lamp:"ok"},{key:"water",stock:48,infra_lamp:"ok"}], map_nodes:baseNodes, characters:baseChars({c_chen:"n_pump",c_lin:"n_plaza",c_ye:"n_ford",c_su:"n_granary",c_zhou:"n_house_c"},{},false,{c_chen:{label:"巡检水泵",to:"n_pump",icon:"🔧"}}), events_runtime:[], violations:[], ious:[], footprints:[{char_id:"c_chen",node_id:"n_pump",slot:0}], rumors:[{id:"dc1",author_id:"c_lin",source_id:"c_lin",node_id:"n_plaza",clarity:0.9,distortion:0.05,seq:1,ttl_min:60,kind:"post",summary:"旱季晴好全谷通"}], encounters:[] } },
      { caption:"旱季15s · 浅滩畅通：互助运粮", data:{ ok:true, infra_lamp:"ok", river_level:0, rules:["R1","R2","R3"], resources:[{key:"food",stock:50,infra_lamp:"ok"},{key:"power",stock:42,infra_lamp:"ok"},{key:"water",stock:46,infra_lamp:"ok"}], map_nodes:baseNodes, characters:baseChars({c_chen:"n_ford",c_lin:"n_plaza",c_ye:"n_ford",c_su:"n_granary",c_zhou:"n_plaza"},{},false,{c_ye:{label:"浅滩传信",to:"n_ford",icon:"📨"}}), events_runtime:[], violations:[], ious:[], footprints:[{char_id:"c_chen",node_id:"n_ford",slot:0},{char_id:"c_ye",node_id:"n_ford",slot:1}], rumors:[{id:"dc2",author_id:"c_ye",source_id:"c_chen",node_id:"n_ford",clarity:0.62,distortion:0.2,seq:2,ttl_min:45,kind:"whisper",summary:"浅滩水浅可直渡"}], encounters:[{id:"de1",actor_a:"c_chen",actor_b:"c_ye",seq:2,summary:"浅滩交接水桶"}] } },
      { caption:"旱季30s · 广场议水：清亮公示", data:{ ok:true, infra_lamp:"ok", river_level:0, rules:["R1","R2","R3"], resources:[{key:"food",stock:49,infra_lamp:"ok"},{key:"power",stock:41,infra_lamp:"ok"},{key:"water",stock:45,infra_lamp:"ok"}], map_nodes:baseNodes, characters:baseChars({c_chen:"n_plaza",c_lin:"n_plaza",c_ye:"n_bridge",c_su:"n_plaza",c_zhou:"n_plaza"},{},false,{}), events_runtime:[], violations:[], ious:[], footprints:[{char_id:"c_chen",node_id:"n_plaza",slot:0},{char_id:"c_lin",node_id:"n_plaza",slot:1},{char_id:"c_zhou",node_id:"n_plaza",slot:2}], rumors:[{id:"dc3",author_id:"c_zhou",source_id:"c_zhou",node_id:"n_plaza",clarity:0.95,distortion:0,seq:3,ttl_min:60,kind:"post",summary:"水电账目皆平"}], encounters:[] } },
      { caption:"旱季45s · 磨坊低语：远距难辨", data:{ ok:true, infra_lamp:"ok", river_level:0, rules:["R1","R2","R3"], resources:[{key:"food",stock:48,infra_lamp:"ok"},{key:"power",stock:40,infra_lamp:"ok"},{key:"water",stock:44,infra_lamp:"ok"}], map_nodes:baseNodes, characters:baseChars({c_chen:"n_house_a",c_lin:"n_gen",c_ye:"n_mill",c_su:"n_granary",c_zhou:"n_house_c"},{},false,{}), events_runtime:[], violations:[], ious:[], footprints:[{char_id:"c_ye",node_id:"n_mill",slot:3}], rumors:[{id:"dc4",author_id:"c_ye",source_id:"c_ye",node_id:"n_mill",clarity:0.22,distortion:0.4,seq:4,ttl_min:30,kind:"whisper",summary:"磨坊封门夜谈"}], encounters:[] } },
      { caption:"旱季60s · 灯火稳固：无欠条", data:{ ok:true, infra_lamp:"ok", river_level:0, rules:["R1","R2","R3"], resources:[{key:"food",stock:51,infra_lamp:"ok"},{key:"power",stock:43,infra_lamp:"ok"},{key:"water",stock:47,infra_lamp:"ok"}], map_nodes:baseNodes, characters:baseChars({c_chen:"n_pump",c_lin:"n_plaza",c_ye:"n_mill",c_su:"n_granary",c_zhou:"n_plaza"},{},false,{}), events_runtime:[], violations:[], ious:[], footprints:[{char_id:"c_zhou",node_id:"n_plaza",slot:4}], rumors:[{id:"dc5",author_id:"c_lin",source_id:"c_lin",node_id:"n_plaza",clarity:0.88,distortion:0.02,seq:5,ttl_min:90,kind:"refute",summary:"河谷平安无异"}], encounters:[] } }
    ];
  }
  if (sk === "iou_crisis") {
    return [
      { caption:"账本0s · 欠条积压：周账房核查", data:{ ok:true, infra_lamp:"low", river_level:0, rules:["R1","R2","R3"], resources:[{key:"food",stock:28,infra_lamp:"low"},{key:"power",stock:24,infra_lamp:"low"},{key:"water",stock:26,infra_lamp:"low"}], map_nodes:baseNodes, characters:baseChars({c_chen:"n_plaza",c_lin:"n_gen",c_ye:"n_mill",c_su:"n_granary",c_zhou:"n_plaza"},{c_ye:"busy"},true,{c_zhou:{label:"公示欠条",to:"n_plaza",icon:"📜"}}), events_runtime:[{id:"ev_ledger"}], violations:[{id:"v_ic1",char_id:"c_ye",node_id:"n_plaza"}], ious:[{id:"ic1",tx_id:"tx-ic-01",debtor_id:"c_ye",creditor_id:"c_chen",resource_key:"water",amount:3,collateral:"信使铜哨",due_seq:10,overdue:true,status:"overdue"}], footprints:[{char_id:"c_zhou",node_id:"n_plaza",slot:0}], rumors:[{id:"ir1",author_id:"c_zhou",source_id:"c_zhou",node_id:"n_plaza",clarity:0.92,distortion:0.05,seq:12,ttl_min:90,kind:"post",summary:"逾期欠条已公示"}], encounters:[] } },
      { caption:"账本15s · 桥头对质：两张欠条", data:{ ok:true, infra_lamp:"low", river_level:0, rules:["R1","R2","R3"], resources:[{key:"food",stock:25,infra_lamp:"low"},{key:"power",stock:20,infra_lamp:"low"},{key:"water",stock:22,infra_lamp:"low"}], map_nodes:baseNodes, characters:baseChars({c_chen:"n_bridge",c_lin:"n_plaza",c_ye:"n_bridge",c_su:"n_granary",c_zhou:"n_plaza"},{c_chen:"busy",c_ye:"busy"},true,{}), events_runtime:[{id:"ev_ledger"}], violations:[{id:"v_ic1",char_id:"c_ye",node_id:"n_bridge"},{id:"v_ic2",char_id:"c_su",node_id:"n_granary"}], ious:[{id:"ic1",tx_id:"tx-ic-01",debtor_id:"c_ye",creditor_id:"c_chen",resource_key:"water",amount:3,collateral:"信使铜哨",due_seq:10,overdue:true,status:"overdue"},{id:"ic2",tx_id:"tx-ic-02",debtor_id:"c_su",creditor_id:"c_zhou",resource_key:"food",amount:2,collateral:"粮仓铁钥",due_seq:15,status:"pending"}], footprints:[{char_id:"c_chen",node_id:"n_bridge",slot:0},{char_id:"c_ye",node_id:"n_bridge",slot:1}], rumors:[{id:"ir2",author_id:"c_lin",source_id:"c_zhou",node_id:"n_bridge",clarity:0.55,distortion:0.35,seq:13,ttl_min:45,kind:"whisper",summary:"粮仓少袋传言起"}], encounters:[{id:"ie1",actor_a:"c_chen",actor_b:"c_ye",seq:13,summary:"桥头催讨水账"}] } },
      { caption:"账本30s · 磨坊密议：风声失真", data:{ ok:true, infra_lamp:"low", river_level:0, rules:["R1","R2","R3"], resources:[{key:"food",stock:24,infra_lamp:"low"},{key:"power",stock:18,infra_lamp:"low"},{key:"water",stock:21,infra_lamp:"low"}], map_nodes:baseNodes, characters:baseChars({c_chen:"n_pump",c_lin:"n_gen",c_ye:"n_mill",c_su:"n_mill",c_zhou:"n_plaza"},{c_ye:"cooldown"},true,{}), events_runtime:[{id:"ev_ledger"}], violations:[{id:"v_ic1",char_id:"c_ye",node_id:"n_mill"}], ious:[{id:"ic1",tx_id:"tx-ic-01",debtor_id:"c_ye",creditor_id:"c_chen",resource_key:"water",amount:3,collateral:"信使铜哨",due_seq:10,overdue:true,status:"overdue"}], footprints:[{char_id:"c_ye",node_id:"n_mill",slot:2}], rumors:[{id:"ir3",author_id:"c_ye",source_id:"c_su",node_id:"n_mill",clarity:0.18,distortion:0.72,seq:14,ttl_min:30,kind:"whisper",summary:"磨坊关门议抵债"}], encounters:[] } },
      { caption:"账本45s · 抵押核验：广场复核", data:{ ok:true, infra_lamp:"ok", river_level:0, rules:["R1","R2","R3"], resources:[{key:"food",stock:29,infra_lamp:"ok"},{key:"power",stock:25,infra_lamp:"ok"},{key:"water",stock:28,infra_lamp:"ok"}], map_nodes:baseNodes, characters:baseChars({c_chen:"n_plaza",c_lin:"n_plaza",c_ye:"n_plaza",c_su:"n_granary",c_zhou:"n_plaza"},{},false,{}), events_runtime:[], violations:[], ious:[{id:"ic2",tx_id:"tx-ic-02",debtor_id:"c_su",creditor_id:"c_zhou",resource_key:"food",amount:2,collateral:"粮仓铁钥",due_seq:22,status:"pending"}], footprints:[{char_id:"c_zhou",node_id:"n_plaza",slot:3}], rumors:[{id:"ir4",author_id:"c_zhou",source_id:"c_chen",node_id:"n_plaza",clarity:0.9,distortion:0.08,seq:15,ttl_min:60,kind:"post",summary:"铜哨抵账已核销"}], encounters:[] } },
      { caption:"账本60s · 辟谣结清：账本恢复", data:{ ok:true, infra_lamp:"ok", river_level:0, rules:["R1","R2","R3"], resources:[{key:"food",stock:34,infra_lamp:"ok"},{key:"power",stock:30,infra_lamp:"ok"},{key:"water",stock:32,infra_lamp:"ok"}], map_nodes:baseNodes, characters:baseChars({c_chen:"n_pump",c_lin:"n_gen",c_ye:"n_mill",c_su:"n_granary",c_zhou:"n_plaza"},{},false,{}), events_runtime:[], violations:[], ious:[], footprints:[{char_id:"c_zhou",node_id:"n_plaza",slot:4}], rumors:[{id:"ir5",author_id:"c_zhou",source_id:"c_zhou",node_id:"n_plaza",clarity:0.95,distortion:0,seq:16,ttl_min:90,kind:"refute",summary:"欠账结清公示撤"}], encounters:[] } }
    ];
  }
  return [
    { caption:"暴雨0s · 开场：河谷平稳，新人入谷", data:{ ok:true, infra_lamp:"ok", river_level:0, rules:["R1","R2","R3"], resources:[{key:"food",stock:45,infra_lamp:"ok"},{key:"power",stock:36,infra_lamp:"ok"},{key:"water",stock:40,infra_lamp:"ok"}], map_nodes:baseNodes, characters:baseChars({c_chen:"n_pump",c_lin:"n_gen",c_ye:"n_mill",c_su:"n_granary",c_zhou:"n_plaza"},{c_zhou:"arriving"},false,{c_zhou:{label:"入谷报到",to:"n_plaza",icon:"🚶"},c_chen:{label:"巡检水泵",to:"n_pump",icon:"🔧"}}), events_runtime:[], violations:[], ious:[], footprints:[{char_id:"c_zhou",node_id:"n_plaza",slot:0}], rumors:[], encounters:[] } },
    { caption:"暴雨15s · 水泵异响：风声起，浅滩汇合", data:{ ok:true, infra_lamp:"ok", river_level:0, rules:["R1","R2","R3"], resources:[{key:"food",stock:43,infra_lamp:"ok"},{key:"power",stock:32,infra_lamp:"low"},{key:"water",stock:34,infra_lamp:"ok"}], map_nodes:baseNodes, characters:baseChars({c_chen:"n_ford",c_lin:"n_plaza",c_ye:"n_ford",c_su:"n_granary",c_zhou:"n_house_c"},{},false,{c_chen:{label:"查探浅滩",to:"n_ford",icon:"👀"},c_ye:{label:"浅滩传信",to:"n_ford",icon:"📨"}}), events_runtime:[{id:"ev_pump"}], violations:[], ious:[], footprints:[{char_id:"c_chen",node_id:"n_pump",slot:0},{char_id:"c_ye",node_id:"n_ford",slot:1}], rumors:[{id:"rm1",author_id:"c_ye",source_id:"c_ye",node_id:"n_ford",clarity:0.58,distortion:0.22,seq:11,ttl_min:45,kind:"whisper",summary:"水泵夜里异响"}], encounters:[] } },
    { caption:"暴雨30s · 涨水警报：浅滩封锁，桥头争执", data:{ ok:true, infra_lamp:"low", river_level:1, rules:["R1","R2","R3"], resources:[{key:"food",stock:40,infra_lamp:"ok"},{key:"power",stock:22,infra_lamp:"low"},{key:"water",stock:28,infra_lamp:"low"}], map_nodes:baseNodes, characters:baseChars({c_chen:"n_bridge",c_lin:"n_gen",c_ye:"n_bridge",c_su:"n_plaza",c_zhou:"n_plaza"},{c_chen:"busy",c_ye:"busy"},true,{c_chen:{label:"绕行木桥",to:"n_bridge",icon:"⚠"},c_ye:{label:"桥头理论",to:"n_bridge",icon:"💬"}}), events_runtime:[{id:"ev_flood"}], violations:[{id:"v1",char_id:"c_ye",node_id:"n_bridge"}], ious:[], footprints:[{char_id:"c_chen",node_id:"n_pump",slot:0},{char_id:"c_ye",node_id:"n_ford",slot:1},{char_id:"c_chen",node_id:"n_bridge",slot:2}], rumors:[{id:"rm2",author_id:"c_zhou",source_id:"c_lin",node_id:"n_plaza",clarity:0.86,distortion:0.35,seq:14,ttl_min:60,kind:"post",summary:"浅滩已漫水封路"}], encounters:[{id:"en1",actor_a:"c_chen",actor_b:"c_ye",seq:15,summary:"桥头配额起争执"}] } },
    { caption:"暴雨45s · 休战挂牌：磨坊封门密谈", data:{ ok:true, infra_lamp:"low", river_level:1, rules:["R1","R2","R3"], resources:[{key:"food",stock:38,infra_lamp:"ok"},{key:"power",stock:18,infra_lamp:"low"},{key:"water",stock:30,infra_lamp:"ok"}], map_nodes:baseNodes, characters:baseChars({c_chen:"n_house_a",c_lin:"n_gen",c_ye:"n_mill",c_su:"n_plaza",c_zhou:"n_plaza"},{c_chen:"cooldown",c_ye:"cooldown"},true,{c_ye:{label:"退回磨坊",to:"n_mill",icon:"↩"},c_zhou:{label:"公示欠条",to:"n_plaza",icon:"📜"}}), events_runtime:[{id:"ev_flood"}], violations:[{id:"v1",char_id:"c_ye",node_id:"n_bridge"}], ious:[{id:"i1",tx_id:"tx-iou-103",debtor_id:"c_ye",creditor_id:"c_chen",resource_key:"water",amount:2,collateral:"旧泵站扳手",due_seq:18,status:"pending"}], footprints:[{char_id:"c_chen",node_id:"n_pump",slot:0},{char_id:"c_ye",node_id:"n_ford",slot:1},{char_id:"c_chen",node_id:"n_bridge",slot:2},{char_id:"c_chen",node_id:"n_house_a",slot:3}], rumors:[{id:"rm3",author_id:"c_ye",source_id:"c_zhou",node_id:"n_mill",clarity:0.24,distortion:0.12,seq:16,ttl_min:30,kind:"whisper",summary:"争执三轮已休战"}], encounters:[] } },
    { caption:"暴雨60s · 退水复灯：山谷恢复通行", data:{ ok:true, infra_lamp:"ok", river_level:0, rules:["R1","R2","R3"], resources:[{key:"food",stock:44,infra_lamp:"ok"},{key:"power",stock:35,infra_lamp:"ok"},{key:"water",stock:39,infra_lamp:"ok"}], map_nodes:baseNodes, characters:baseChars({c_chen:"n_pump",c_lin:"n_plaza",c_ye:"n_mill",c_su:"n_granary",c_zhou:"n_plaza"},{c_chen:"awake",c_ye:"awake"},false,{c_chen:{label:"复检水泵",to:"n_pump",icon:"✓"},c_lin:{label:"巡查广场",to:"n_plaza",icon:"🚶"}}), events_runtime:[], violations:[], ious:[], footprints:[{char_id:"c_chen",node_id:"n_pump",slot:0},{char_id:"c_ye",node_id:"n_ford",slot:1},{char_id:"c_chen",node_id:"n_bridge",slot:2},{char_id:"c_chen",node_id:"n_house_a",slot:3},{char_id:"c_zhou",node_id:"n_plaza",slot:4}], rumors:[{id:"rm4",author_id:"c_lin",source_id:"c_chen",node_id:"n_plaza",clarity:0.92,distortion:0.05,seq:20,ttl_min:90,kind:"refute",summary:"退水复灯全谷通"}], encounters:[] } }
  ];
}

function dryRunRoute(fromId, toId, w){
  var nodes = (w && Array.isArray(w.map_nodes)) ? w.map_nodes : [];
  var river = w ? Number(w.river_level || 0) : 0;
  var byId = {};
  nodes.forEach(function(n){ byId[n.node_id] = n; });
  var rules = [];
  if (toId === "n_pump" || toId === "n_gen" || toId === "n_granary") rules.push("R1 配额");
  if (toId === "n_plaza" || (w && (w.ious || []).length)) rules.push("R2 公示");
  if (w && (w.rumors || []).length) rules.push("R3 休战/风声");
  var blockedFord = river >= 1 && (toId === "n_ford" || fromId === "n_ford");
  if (!byId[fromId] || !byId[toId]) {
    return { reachable:true, path:[fromId,toId], blockedFord:blockedFord, rules:rules, text:(blockedFord ? "⚠ 浅滩已淹没，仅可经窄木桥 " : "预检通过 ") + (rules.length ? "· 触发 " + rules.join("/") : "") };
  }
  var q = [[fromId]], seen = {}; seen[fromId] = true;
  while (q.length) {
    var p = q.shift(), cur = p[p.length - 1];
    if (cur === toId) {
      var msg = "✓ 可达(" + (p.length - 1) + "步): " + p.map(nodeZh).join("→");
      if (river >= 1 && p.indexOf("n_bridge") >= 0) msg += " (绕行窄木桥)";
      if (rules.length) msg += " · 规则 " + rules.join("/");
      return { reachable:true, path:p, blockedFord:false, rules:rules, text:msg };
    }
    var nbs = (byId[cur] && byId[cur].neighbors) || [];
    for (var i = 0; i < nbs.length; i++) {
      var nb = nbs[i];
      if (seen[nb] || !byId[nb]) continue;
      if (river >= 1 && Number(byId[nb].floodable) === 1) continue;
      seen[nb] = true;
      q.push(p.concat([nb]));
    }
  }
  return { reachable:false, path:[], blockedFord:blockedFord, rules:rules, text:"⚠ 路径不可达" + (blockedFord ? "：n_ford 已涨水淹没，请改走窄木桥" : "") + (rules.length ? " · 规则 " + rules.join("/") : "") };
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
