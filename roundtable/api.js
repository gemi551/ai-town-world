// Roundtable — API constants, read-only guard, rtPost(), backoff polling, health checks & 3D loader
const RT_API = "https://roundtable.valege.cc.cd";
const POLL_BASE_MS = 3000;
const POLL_MAX_MS = 30000;
const FETCH_TIMEOUT_MS = 8000;
var pollDelayMs = POLL_BASE_MS;
var rtInFlight = false;
var lastSyncAt = 0;
var rtOffline = (typeof navigator !== "undefined" && navigator.onLine === false);
function classifyErr(status, err, fallback){
  if (err && (err.name === "AbortError" || /abort/i.test(String(err.message || "")))) return "请求超时 8s";
  if (status === 401) return "密钥缺失或无效";
  if (status === 409) return "租约或状态冲突";
  if (status === 429) return "冷却中或触发限流";
  if (status === 503) return "后端暂不可用";
  if (status) return "HTTP " + status + (fallback ? " · " + fallback : "");
  return fallback || (err && err.message) || "网络错误";
}
function updateRtSyncBadge(){
  var ss = document.getElementById("sync-status");
  if (!ss) return;
  if (rtOffline) {
    ss.classList.add("stale");
    ss.textContent = lastSyncAt ? ("网络已离线 · 上次同步 " + fmtTime(new Date(lastSyncAt).toISOString())) : "网络已离线";
    return;
  }
  if (!lastSyncAt) return;
  var stale = (Date.now() - lastSyncAt) > 15000;
  ss.classList.toggle("stale", stale);
  ss.textContent = "上次同步 " + fmtTime(new Date(lastSyncAt).toISOString()) + " · seq #" + lastSeq;
}
var rtAuthConfigured = null;
var expandedCardIds = new Set();
var lastExpandedCardId = null;
function applyRtAuthGuard(isConfigured){
  rtAuthConfigured = Boolean(isConfigured);
  var box = document.getElementById("rt-readonly-box");
  if (box) box.classList.toggle("show", rtAuthConfigured === false);
  var btns = document.querySelectorAll(".rt-write-btn");
  for (var i = 0; i < btns.length; i++) {
    if (rtAuthConfigured === false) {
      btns[i].disabled = true;
      btns[i].title = "服务端未配置 MCP_API_KEY，当前为只读模式";
    } else if (btns[i].getAttribute("aria-busy") !== "true") {
      btns[i].disabled = false;
      btns[i].title = "";
    }
  }
}
async function withBtnLock(btn, fn){
  if (rtAuthConfigured === false && btn && btn.classList && btn.classList.contains("rt-write-btn")) return null;
  if (btn && btn.disabled) return null;
  if (btn) { btn.disabled = true; btn.setAttribute("aria-busy", "true"); }
  try {
    return await fn();
  } finally {
    if (btn) {
      btn.disabled = (rtAuthConfigured === false && btn.classList && btn.classList.contains("rt-write-btn"));
      btn.removeAttribute("aria-busy");
    }
  }
}
async function rtPost(path, payload){
  if (rtAuthConfigured === false) {
    return { ok: false, status: 503, data: {}, errorMsg: "只读模式：服务端尚未在 Cloudflare Worker Secrets 配置 MCP_API_KEY" };
  }
  try {
    var r = await fetchWithTimeout(RT_API + path, {
      method: "POST",
      mode: "cors",
      headers: authHeaders(),
      body: JSON.stringify(payload || {})
    });
    var o = await r.json().catch(function(){ return {}; });
    if (!r.ok) {
      return { ok: false, status: r.status, data: o, errorMsg: classifyErr(r.status, null, o.message || o.error || "拒绝") };
    }
    return { ok: true, status: r.status, data: o, errorMsg: "" };
  } catch (err) {
    return { ok: false, status: 0, data: {}, errorMsg: classifyErr(0, err, "") };
  }
}
var rtReducedMotionMQ = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
var rtReducedMotion = !!(rtReducedMotionMQ && rtReducedMotionMQ.matches);
if (rtReducedMotionMQ && typeof rtReducedMotionMQ.addEventListener === "function") {
  rtReducedMotionMQ.addEventListener("change", function(ev){ rtReducedMotion = !!ev.matches; });
}
async function fetchWithTimeout(url, opts, timeoutMs){
  var ms = timeoutMs || FETCH_TIMEOUT_MS;
  var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  var tid = ctrl ? setTimeout(function(){ ctrl.abort(); }, ms) : null;
  try {
    var o = Object.assign({}, opts || {});
    if (ctrl && !o.signal) o.signal = ctrl.signal;
    return await fetch(url, o);
  } finally {
    if (tid) clearTimeout(tid);
  }
}
var STORAGE_KEY = "ai_town_mcp_api_key";
var SEAT_KEY = "ai_town_roundtable_seat";
var STEP_DEFS = [{key:"claim",label:"抢话"},{key:"debate",label:"互怼"},{key:"patch",label:"改码"},{key:"verify",label:"验货"},{key:"done",label:"结案/熔断"}];
var KIND_LABEL = {debate:"辩论",dissent:"异议",rumor:"传言冷却",patch_proposal:"补丁提案",verify_result:"验货结果"};
var STATUS_LABEL = {waiting:"等待中",thinking:"思考中",cooldown:"冷却中",sleeping:"休眠"};
var lastSeq = 0;
var pollEnabled = true;
var pollTimer = null;
var activeSeat = { role: "observer", name: "主持人" };
var seatFilter = "all";
var lastBoardData = null;

function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c];});}
function getSavedKey(){try{return sessionStorage.getItem(STORAGE_KEY)||"";}catch(e){return "";}}
function authHeaders(){var h={"Content-Type":"application/json"};var k=getSavedKey();if(k)h["Authorization"]="Bearer "+k;return h;}

function scheduleNextPoll(){
  stopPoll();
  if (!pollEnabled || document.hidden || rtOffline) return;
  pollTimer = setTimeout(async function(){
    if (!pollEnabled || document.hidden || rtOffline) return;
    await fetchBoard();
    scheduleNextPoll();
  }, pollDelayMs);
}
async function fetchBoard(){
  if (document.hidden || rtOffline) return;
  try {
    var r = await fetchWithTimeout(RT_API + "/api/board", { cache: "no-store", mode: "cors" });
    if (!r.ok) {
      if (r.status >= 500) {
        pollDelayMs = Math.min(POLL_MAX_MS, pollDelayMs * 2);
      }
      throw new Error("HTTP " + r.status);
    }
    pollDelayMs = POLL_BASE_MS;
    if (typeof showRtCorsBanner === "function") showRtCorsBanner(false);
    renderBoard(await r.json());
  } catch(e){
    pollDelayMs = Math.min(POLL_MAX_MS, pollDelayMs * 2);
    if (typeof showRtCorsBanner === "function") showRtCorsBanner(true);
    var ss = document.getElementById("sync-status");
    if (ss) { ss.classList.add("stale"); ss.textContent = "同步失败：" + classifyErr(0, e, "") + "（" + Math.round(pollDelayMs / 1000) + "s 后重试）"; }
  }
}
function startPoll(){ pollDelayMs = POLL_BASE_MS; scheduleNextPoll(); }
function stopPoll(){ if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; } }

async function fetchWorld() {
  if (document.hidden) return;
  try {
    var r = await fetchWithTimeout(RT_API + "/api/world", { cache: "no-store", mode: "cors" });
    if (!r.ok) return;
    renderWorld(await r.json());
  } catch (e) {}
}

var _origRenderBoard = typeof renderBoard === "function" ? renderBoard : null;
if (_origRenderBoard) {
  renderBoard = function(data) {
    _origRenderBoard(data);
    try {
      var allMsgs = [];
      var cards = (data && data.cards) || [];
      for (var i = 0; i < cards.length; i++) {
        var ms = cards[i].messages || [];
        for (var j = 0; j < ms.length; j++) allMsgs.push(ms[j]);
      }
      if (data && Array.isArray(data.messages)) {
        for (var k = 0; k < data.messages.length; k++) allMsgs.push(data.messages[k]);
      }
      if (allMsgs.length > 0) {
        allMsgs.sort(function(a, b) { return Number(b.seq || 0) - Number(a.seq || 0); });
        rtWorldState.latestMsg = allMsgs[0];
      }
    } catch (e) {}
    rtUpdateSeatHighlights();
  };
}

var _origSaveSeat = typeof saveSeat === "function" ? saveSeat : null;
if (_origSaveSeat) {
  saveSeat = function() {
    _origSaveSeat();
    rtUpdateSeatHighlights();
  };
}

function showRtCorsBanner(show) {
  var b = document.getElementById("rt-cors-banner");
  if (b) b.classList.toggle("show", !!show);
}

async function checkRtHealth() {
  if (document.hidden) return;
  try {
    var r = await fetchWithTimeout(RT_API + "/api/health", { cache: "no-store", mode: "cors" });
    showRtCorsBanner(!r.ok);
  } catch (e) {
    showRtCorsBanner(true);
  }
}

var _origFetchBoard = typeof fetchBoard === "function" ? fetchBoard : null;
if (_origFetchBoard) {
  fetchBoard = async function() {
    if (document.hidden || rtOffline || rtInFlight) return;
    rtInFlight = true;
    try {
      await Promise.all([_origFetchBoard(), fetchWorld(), checkRtHealth()]);
    } finally {
      rtInFlight = false;
    }
  };
}
document.getElementById("cards-container").addEventListener("click", function(ev){
  var btn = ev.target.closest("[data-toggle-card]");
  if (!btn) return;
  var cid = btn.getAttribute("data-toggle-card");
  if (!cid) return;
  var body = document.getElementById("card-body-" + cid);
  if (expandedCardIds.has(cid)) {
    expandedCardIds.delete(cid);
    btn.setAttribute("aria-expanded", "false");
    btn.textContent = "展开交锋";
    if (body) body.hidden = true;
    if (lastExpandedCardId === cid) lastExpandedCardId = null;
    if (typeof rtHighlightTopicSeats === "function") rtHighlightTopicSeats(null, 0);
  } else {
    expandedCardIds.add(cid);
    lastExpandedCardId = cid;
    if (typeof rtFocusTopicSeats === "function") rtFocusTopicSeats(cid);
    btn.setAttribute("aria-expanded", "true");
    btn.textContent = "收起交锋";
    if (body) body.hidden = false;
  }
});

function rtSelectSeat(role, name) {
  activeSeat = { role: role, name: name };
  var customEl = document.getElementById("custom-seat-name");
  if (customEl) customEl.value = "";
  saveSeat();
  rtUpdateSeatHighlights();
}

function rtMatchSeatRole(msg) {
  if (!msg) return null;
  var r = String(msg.role || "").toLowerCase();
  for (var i = 0; i < RT_SEATS.length; i++) {
    if (RT_SEATS[i].role === r) return RT_SEATS[i].role;
  }
  var a = String(msg.author || "");
  for (var j = 0; j < RT_SEATS.length; j++) {
    if (a.indexOf(RT_SEATS[j].name) >= 0) return RT_SEATS[j].role;
  }
  return "observer";
}

function rtTrunc(s, n) {
  s = String(s || "").replace(/\s+/g, " ").trim();
  return s.length > n ? s.slice(0, n) + "…" : s;
}

function rtUpdateSeatHighlights() {
  var cs = currentSeat();
  var speakingRole = rtMatchSeatRole(rtWorldState.latestMsg);
  for (var i = 0; i < RT_SEATS.length; i++) {
    var seat = RT_SEATS[i];
    var isMe = (seatFilter !== "all" ? seatFilter === seat.role : cs.role === seat.role);
    var isSpeak = speakingRole === seat.role && !!rtWorldState.latestMsg;
    var el = rt3d.labelEls[seat.role];
    if (el) {
      var nameEl = el.querySelector(".rt3d-name");
      if (nameEl) {
        nameEl.classList.toggle("is-me", isMe);
        nameEl.classList.toggle("is-speaking", isSpeak);
      }
      var bub = el.querySelector(".rt3d-bubble");
      if (isSpeak) {
        if (!bub) {
          bub = document.createElement("div");
          bub.className = "rt3d-bubble";
          el.insertBefore(bub, el.firstChild);
        }
        var m = rtWorldState.latestMsg;
        bub.innerHTML = '<div class="rt3d-bubble-meta">#' + esc(m.seq) + ' · ' + esc(KIND_LABEL[m.kind] || m.kind || "发言") + '</div>' + esc(rtTrunc(m.content, 58));
      } else if (bub) {
        bub.remove();
      }
    }
    var av = rt3d.avatars[seat.role];
    if (av && av.ringMat) {
      av.ringMat.opacity = isSpeak ? 0.95 : (isMe ? 0.72 : 0.28);
      av.ringMat.emissiveIntensity = isSpeak ? 1.8 : (isMe ? 0.8 : 0.15);
    }
  }
  var pill = document.getElementById("rt3d-speaker-pill");
  if (pill) {
    if (rtWorldState.latestMsg) {
      var lm = rtWorldState.latestMsg;
      pill.textContent = "最新 #" + lm.seq + " · " + (lm.author || lm.role) + "：" + rtTrunc(lm.content, 36);
    } else {
      pill.textContent = "等待最新发言...";
    }
  }
}

function rtSyncOrbVisual() {
  var isFlood = Number(rtWorldState.riverLevel || 0) >= 1;
  var hasSpot = !!rtWorldState.spotlight;
  var badge = document.getElementById("rt3d-river-badge");
  if (badge) {
    badge.textContent = isFlood ? "河水位 1 · 涨水警报" : "河水位 0 · 平稳";
    badge.classList.toggle("flood", isFlood);
  }
  var sBadge = document.getElementById("rt3d-spot-badge");
  if (sBadge) {
    if (hasSpot) {
      sBadge.style.display = "inline-flex";
      sBadge.textContent = "焦点：" + rtTrunc(rtWorldState.spotlight, 24);
    } else {
      sBadge.style.display = "none";
    }
  }
  var orb2d = document.getElementById("rt3d-orb2d");
  if (orb2d) {
    orb2d.textContent = "河 " + (isFlood ? "1" : "0");
    orb2d.style.background = hasSpot
      ? "radial-gradient(circle,#ffe49e,#d29922 65%,#5a3208)"
      : (isFlood ? "radial-gradient(circle,#ffb3ad,#f85149 65%,#4a1216)" : "radial-gradient(circle,#9ff6ff,#2aa8b8 65%,#123a48)");
  }
  if (rt3d.orb && rt3d.orb.material) {
    var col = hasSpot ? 0xf2b749 : (isFlood ? 0xf85149 : 0x39c5cf);
    rt3d.orb.material.color.setHex(col);
    rt3d.orb.material.emissive.setHex(col);
    if (rt3d.orbLight) rt3d.orbLight.color.setHex(col);
    if (rt3d.orbRing && rt3d.orbRing.material) rt3d.orbRing.material.color.setHex(col);
  }
}

var RT_THREE_CDNS = [
  "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js",
  "https://unpkg.com/three@0.160.0/build/three.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.min.js"
];
var rtThreeLoading = false;

function rtShowFbReason(msg) {
  var box = document.getElementById("rt3d-fb-msg");
  var tx = document.getElementById("rt3d-fb-reason");
  if (tx && msg) tx.textContent = msg;
  if (box) box.style.display = msg ? "block" : "none";
}
function rtLoadThreeScript(idx, cb) {
  if (typeof THREE !== "undefined") { cb(true, ""); return; }
  if (idx >= RT_THREE_CDNS.length) { cb(false, "无法从备用 CDN 加载 Three.js（网络或拦截限制），已切换 2D 圆桌视图。"); return; }
  var s = document.createElement("script");
  s.src = RT_THREE_CDNS[idx];
  s.async = true;
  var done = false;
  var timer = setTimeout(function() {
    if (done) return;
    done = true;
    s.onload = s.onerror = null;
    rtLoadThreeScript(idx + 1, cb);
  }, 6000);
  s.onload = function() {
    if (done) return;
    done = true;
    clearTimeout(timer);
    if (typeof THREE !== "undefined") cb(true, "");
    else rtLoadThreeScript(idx + 1, cb);
  };
  s.onerror = function() {
    if (done) return;
    done = true;
    clearTimeout(timer);
    rtLoadThreeScript(idx + 1, cb);
  };
  document.head.appendChild(s);
}
function rtEnsureThreeAndInit() {
  if (rt3d.ready) return;
  if (rtThreeLoading) return;
  rtThreeLoading = true;
  rtShowFbReason("正在加载 3D 圆桌引擎...");
  rtLoadThreeScript(0, function(ok, errMsg) {
    rtThreeLoading = false;
    if (!ok) {
      rtInitFallback2D(errMsg);
      return;
    }
    rtShowFbReason("");
    var fb = document.getElementById("rt3d-fallback");
    if (fb) fb.classList.remove("show");
    rt3d.fallback = false;
    rtInitThree();
  });
}

function renderSteps(stage){
var isT=stage==="tripped",order=["claim","debate","patch","verify","done"],norm=(stage==="discussing"?"debate":stage),idx=isT?4:Math.max(0,order.indexOf(norm));
return STEP_DEFS.map(function(s,i){var cls="step";if(isT&&i===4)cls+=" tripped";else if(i<idx)cls+=" done";else if(i===idx)cls+=" current";return '<div class="'+cls+'">'+(i+1)+'. '+((i===4&&isT)?"熔断":(i===4&&stage==="done")?"结案":s.label)+'</div>';}).join("");
}

function renderWorld(data) {
if (!data || !data.ok) return;
rtWorldState.riverLevel = Number(data.river_level || 0);
var activeEv = (data.events_runtime || [])[0] || null;
rtWorldState.spotlight = activeEv ? (activeEv.spotlight_text || activeEv.event_id) : "";
rtSyncOrbVisual();
var riverPill = document.getElementById("world-river-pill");
if (riverPill) {
riverPill.textContent = rtWorldState.riverLevel >= 1 ? "河水位 1 · 涨水" : "河水位 0 · 平稳";
riverPill.classList.toggle("flood", rtWorldState.riverLevel >= 1);
}
var fordStatus = document.getElementById("world-ford-status");
if (fordStatus) fordStatus.textContent = rtWorldState.riverLevel >= 1 ? "渡口 n_ford：临时淹没（仅经 n_bridge）" : "渡口 n_ford：畅通";
var spotEl = document.getElementById("world-spotlight");
if (spotEl) {
if (activeEv) {
spotEl.classList.add("show");
spotEl.textContent = "焦点事件 · " + (activeEv.spotlight_text || activeEv.event_id);
} else {
spotEl.classList.remove("show");
}
}
var rulesEl = document.getElementById("world-rules");
if (rulesEl) {
rulesEl.innerHTML = (data.rules || []).map(function(r) {
return '<li class="rule-item"><span class="rule-id">' + esc(r.rule_id) + '</span><span>' + esc(r.text) + '</span></li>';
}).join("");
}
var resLabel = { water: "公水 water", power: "公电 power", food: "口粮 food" };
var resColor = { ok: "#3fb950", low: "#d29922", down: "#f85149" };
var resEl = document.getElementById("world-resources");
if (resEl) {
resEl.innerHTML = (data.resources || []).map(function(r) {
var lamp = r.infra_lamp || "ok";
var maxRef = Math.max(50, Number(r.low_threshold || 12) * 4, Number(r.stock || 0));
var pct = Math.max(0, Math.min(100, Math.round((Number(r.stock || 0) / maxRef) * 100)));
return '<div class="res-item">' +
'<div class="res-top"><span>' + esc(resLabel[r.key] || r.key) + '</span><span class="lamp ' + esc(lamp) + '">' + esc(lamp) + '</span></div>' +
'<div class="bar-bg"><div class="bar-fill" style="width:' + pct + '%;background:' + (resColor[lamp] || "#58a6ff") + ';"></div></div>' +
'<div class="res-meta">库存 ' + esc(r.stock) + ' · 低线 ' + esc(r.low_threshold) + ' · 产 ' + esc(r.prod_per_day) + '/日 · 耗 ' + esc(r.drain_per_res_day) + '/人日</div>' +
'</div>';
}).join("");
}
var metaSum = document.getElementById("world-meta-summary");
if (metaSum) {
metaSum.textContent = "活跃事件 " + (data.events_runtime || []).length + " · 待处违规 " + (data.violations || []).length + " · 未结欠条 " + (data.ious || []).length;
}
var countsEl = document.getElementById("world-counts");
if (countsEl) countsEl.textContent = "足迹 " + (data.footprints || []).length;
var fpCount = {};
(data.footprints || []).forEach(function(fp) { fpCount[fp.node_id] = (fpCount[fp.node_id] || 0) + 1; });
var nodesEl = document.getElementById("world-nodes");
if (nodesEl) {
nodesEl.innerHTML = (data.map_nodes || []).map(function(n) {
var flooded = rtWorldState.riverLevel >= 1 && Number(n.floodable) === 1;
var vis = String(n.visibility || "open");
return '<div class="node-card' + (flooded ? " flooded" : "") + '">' +
'<div class="node-top"><strong>' + esc(n.label) + '</strong><span class="vis-tag ' + esc(vis) + '">' + esc(vis) + '</span></div>' +
'<div style="color:var(--muted);"><code>' + esc(n.node_id) + '</code> · ' + esc(n.bank) + ' · ' + esc(n.zone) + '</div>' +
'<div style="color:var(--muted);margin-top:2px;">容量 ' + esc(n.capacity) + (flooded ? ' · <span style="color:var(--danger);font-weight:700;">已淹没</span>' : (fpCount[n.node_id] ? ' · 足迹 ' + fpCount[n.node_id] : '')) + '</div>' +
'</div>';
}).join("");
}
var charsEl = document.getElementById("world-chars");
if (charsEl) {
charsEl.innerHTML = (data.characters || []).map(function(c) {
var col = c.badge_color || "#58a6ff";
return '<div class="char-card" style="border-top-color:' + esc(col) + ';">' +
'<div class="char-head"><span class="char-name"><span class="rt3d-dot" style="background:' + esc(col) + ';margin-right:4px;"></span>' + esc(c.char_id) + ' · ' + esc(c.role) + '</span><span class="char-state">' + esc(c.state) + '</span></div>' +
'<div style="color:var(--muted);margin-bottom:2px;">住址：<code>' + esc(c.home_node) + '</code></div>' +
'<div>标志物：' + esc(c.prop) + '</div>' +
'<div>执念：' + esc(c.obsession) + '</div>' +
'</div>';
}).join("");
}
}
