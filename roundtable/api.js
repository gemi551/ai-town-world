// Roundtable — Static debates.json + localStorage direct posting (zero MCP required)
const RT_API = "https://roundtable.valege.cc.cd";
const RT_LOCAL_KEY = "ai_town_rt_local_v1";
const POLL_BASE_MS = 15000;
const POLL_MAX_MS = 60000;
const FETCH_TIMEOUT_MS = 8000;
var pollDelayMs = POLL_BASE_MS;
var rtInFlight = false;
var lastSyncAt = 0;
var rtOffline = (typeof navigator !== "undefined" && navigator.onLine === false);
var expandedCardIds = new Set();
var lastExpandedCardId = null;
var rtStaticBase = null;

function classifyErr(status, err, fallback){
  if (err && (err.name === "AbortError" || /abort/i.test(String(err.message || "")))) return "请求超时 8s";
  if (status) return "HTTP " + status + (fallback ? " · " + fallback : "");
  return fallback || (err && err.message) || "网络错误";
}
function updateRtSyncBadge(){
  var ss = document.getElementById("sync-status");
  if (!ss) return;
  if (rtOffline) {
    ss.classList.add("stale");
    ss.textContent = "离线 · 本地存储读写就绪";
    return;
  }
  if (!lastSyncAt) return;
  ss.classList.remove("stale");
  ss.textContent = "本地直写就绪 · 更新 " + fmtTime(new Date(lastSyncAt).toISOString()) + " · seq #" + lastSeq;
}
function applyRtAuthGuard(){
  var btns = document.querySelectorAll(".rt-write-btn");
  for (var i = 0; i < btns.length; i++) {
    if (btns[i].getAttribute("aria-busy") !== "true") {
      btns[i].disabled = false;
      btns[i].title = "";
    }
  }
}
async function withBtnLock(btn, fn){
  if (btn && btn.disabled) return null;
  if (btn) { btn.disabled = true; btn.setAttribute("aria-busy", "true"); }
  try {
    return await fn();
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.removeAttribute("aria-busy");
    }
  }
}
function emptyLocalOverlay(){
  return { cards: [], messages: [], dissents: [], leases: {}, stage_overrides: {} };
}
function loadLocalOverlay(){
  try {
    var raw = localStorage.getItem(RT_LOCAL_KEY);
    if (!raw) return emptyLocalOverlay();
    var p = JSON.parse(raw);
    if (!p || typeof p !== "object") return emptyLocalOverlay();
    return {
      cards: Array.isArray(p.cards) ? p.cards : [],
      messages: Array.isArray(p.messages) ? p.messages : [],
      dissents: Array.isArray(p.dissents) ? p.dissents : [],
      leases: (p.leases && typeof p.leases === "object") ? p.leases : {},
      stage_overrides: (p.stage_overrides && typeof p.stage_overrides === "object") ? p.stage_overrides : {}
    };
  } catch (e) {
    return emptyLocalOverlay();
  }
}
function saveLocalOverlay(ov){
  try { localStorage.setItem(RT_LOCAL_KEY, JSON.stringify(ov)); } catch (e) {}
}
function clearLocalOverlay(){
  try { localStorage.removeItem(RT_LOCAL_KEY); } catch (e) {}
}
function defaultSkeletonBoard(){
  return {
    ok: true,
    latest_seq: 0,
    morning_report: {
      fixed: "静态 debates.json 未加载，已启用本地空白画布",
      stopped: "无密钥模式：可直接发言、异议、抢租约与流转",
      "budget_and_confidence": "localStorage 本地即时持久化"
    },
    residents: [
      { role: "laozhou", display_name: "老周", status: "waiting" },
      { role: "aye", display_name: "阿野", status: "waiting" },
      { role: "xiaoqing", display_name: "小晴", status: "waiting" },
      { role: "observer", display_name: "主持人", status: "waiting" },
      { role: "qa_reviewer", display_name: "验收官", status: "waiting" }
    ],
    cards: [],
    messages: [],
    dissents: []
  };
}
function mergeDebatesBoard(base, ov){
  var b = base ? JSON.parse(JSON.stringify(base)) : defaultSkeletonBoard();
  var o = ov || emptyLocalOverlay();
  var cards = (Array.isArray(b.cards) ? b.cards : []).concat(o.cards || []);
  var messages = (Array.isArray(b.messages) ? b.messages : []).concat(o.messages || []);
  var dissents = (Array.isArray(b.dissents) ? b.dissents : []).concat(o.dissents || []);
  var stageOv = o.stage_overrides || {};
  cards.forEach(function(c){
    if (c && stageOv[c.id]) Object.assign(c, stageOv[c.id]);
    c.reply_count = messages.filter(function(m){ return m && m.card_id === c.id; }).length;
    if (!c.max_replies) c.max_replies = 30;
  });
  var maxSeq = Number(b.latest_seq || 0);
  messages.forEach(function(m){ if (m && Number(m.seq || 0) > maxSeq) maxSeq = Number(m.seq || 0); });
  var nowMs = Date.now();
  var leases = o.leases || {};
  var residents = (Array.isArray(b.residents) ? b.residents : defaultSkeletonBoard().residents).map(function(r){
    var l = leases[r.role];
    var alive = l && l.lease_until && new Date(l.lease_until).getTime() > nowMs;
    return Object.assign({}, r, alive ? { lease_card_id: l.card_id, lease_until: l.lease_until, status: "thinking" } : { lease_card_id: null, lease_until: null });
  });
  return {
    ok: true,
    latest_seq: maxSeq,
    morning_report: b.morning_report || defaultSkeletonBoard().morning_report,
    residents: residents,
    cards: cards,
    messages: messages,
    dissents: dissents
  };
}
async function rtPost(path, payload){
  var p = payload || {};
  var ov = loadLocalOverlay();
  var base = rtStaticBase || defaultSkeletonBoard();
  var merged = mergeDebatesBoard(base, ov);
  if (path === "/api/board/reply") {
    var idem = p.idempotency_key;
    if (idem && ov.messages.some(function(m){ return m.idempotency_key === idem; })) {
      return { ok: true, status: 200, data: { duplicate: true }, errorMsg: "" };
    }
    var msg = {
      seq: Number(merged.latest_seq || 0) + 1,
      card_id: p.card_id || (merged.cards[0] && merged.cards[0].id) || "rt-loc-1",
      role: p.role || "observer",
      author: p.author || p.role || "主持人",
      kind: p.kind || "debate",
      content: String(p.content || "").trim(),
      raw_code: p.raw_code || "",
      idempotency_key: idem || "",
      created_at: new Date().toISOString()
    };
    ov.messages.push(msg);
    saveLocalOverlay(ov);
    return { ok: true, status: 200, data: { message: msg }, errorMsg: "" };
  }
  if (path === "/api/dissent") {
    var dis = {
      id: "d-loc-" + Date.now().toString(36),
      card_id: p.card_id || (merged.cards[0] && merged.cards[0].id) || "rt-loc-1",
      author: p.author || "主持人",
      base_sha: String(p.base_sha || "local").slice(0, 20),
      anchor: String(p.anchor || "ui").slice(0, 40),
      content: String(p.content || "").trim(),
      status: "active",
      weight: 1
    };
    ov.dissents.push(dis);
    saveLocalOverlay(ov);
    return { ok: true, status: 200, data: { dissent: dis }, errorMsg: "" };
  }
  if (path === "/api/lease/claim") {
    var ttl = Number(p.ttl_seconds || 90);
    var until = new Date(Date.now() + ttl * 1000).toISOString();
    var role = p.resident || "observer";
    ov.leases[role] = { card_id: p.card_id || "", lease_until: until, pending_patch_id: p.pending_patch_id || "" };
    if (p.card_id && p.pending_patch_id) {
      ov.stage_overrides[p.card_id] = Object.assign({}, ov.stage_overrides[p.card_id] || {}, { pending_patch_id: p.pending_patch_id });
    }
    saveLocalOverlay(ov);
    return { ok: true, status: 200, data: { lease_until: until }, errorMsg: "" };
  }
  if (path === "/api/lease/release") {
    var relRole = p.resident || "observer";
    delete ov.leases[relRole];
    saveLocalOverlay(ov);
    return { ok: true, status: 200, data: { released: true }, errorMsg: "" };
  }
  if (path.indexOf("/api/cards/") === 0 && path.slice(-6) === "/stage") {
    var cid = decodeURIComponent(path.slice("/api/cards/".length, -6));
    var patch = { stage: p.stage, confidence_label: p.confidence_label, test_mutated: Number(p.test_mutated || 0) };
    if (p.verdict) patch.verdict = String(p.verdict).slice(0, 18);
    if (p.base_sha) patch.base_sha = String(p.base_sha).slice(0, 20);
    if (p.raw_code) patch.raw_code = String(p.raw_code).slice(0, 40);
    ov.stage_overrides[cid] = Object.assign({}, ov.stage_overrides[cid] || {}, patch);
    saveLocalOverlay(ov);
    return { ok: true, status: 200, data: { card_id: cid, updated: true }, errorMsg: "" };
  }
  if (path === "/api/board/card") {
    var newCard = {
      id: "rt-loc-" + Date.now().toString(36).slice(-5),
      title: String(p.title || "未命名议题").trim(),
      stage: p.stage || "claim",
      confidence_label: "真绿",
      verdict: "待定",
      base_sha: "local",
      test_mutated: 0,
      raw_code: "LOCAL:NEW_CARD",
      unresolved_dissent: String(p.unresolved_dissent || "").trim(),
      confidence_note: "本地新建议题（localStorage）",
      reply_count: 0,
      max_replies: Number(p.max_replies || 30)
    };
    ov.cards.push(newCard);
    saveLocalOverlay(ov);
    return { ok: true, status: 200, data: { card: newCard }, errorMsg: "" };
  }
  return { ok: false, status: 400, data: {}, errorMsg: "未知本地动作：" + path };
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
function scheduleNextPoll(){
  stopPoll();
  if (!pollEnabled || document.hidden || rtOffline) return;
  pollTimer = setTimeout(async function(){
    if (!pollEnabled || document.hidden || rtOffline) return;
    await fetchBoard();
    scheduleNextPoll();
  }, pollDelayMs);
}
async function loadStaticDebates(){
  try {
    var r = await fetchWithTimeout("./debates.json", { cache: "no-store" }, 5000);
    if (r.ok) rtStaticBase = await r.json();
  } catch (e) {
    if (!rtStaticBase) rtStaticBase = defaultSkeletonBoard();
  }
  return rtStaticBase || defaultSkeletonBoard();
}
async function fetchBoard(){
  if (document.hidden || rtInFlight) return;
  rtInFlight = true;
  try {
    var base = await loadStaticDebates();
    var merged = mergeDebatesBoard(base, loadLocalOverlay());
    showRtCorsBanner(false);
    renderBoard(merged);
  } finally {
    rtInFlight = false;
  }
}
function startPoll(){ pollDelayMs = POLL_BASE_MS; scheduleNextPoll(); }
function stopPoll(){ if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; } }

async function fetchWorld() {
  if (document.hidden || rtOffline) return;
  try {
    var r = await fetchWithTimeout(RT_API + "/api/world", { cache: "no-store", mode: "cors" }, 5000);
    if (!r.ok) return;
    renderWorld(await r.json());
  } catch (e) {}
}
function showRtCorsBanner(show) {
  var b = document.getElementById("rt-cors-banner");
  if (b) b.classList.toggle("show", !!show);
}
async function checkRtHealth() {
  // Optional non-blocking probe; never blocks UI or shows warning banners in static mode.
  return;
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
  if (rt3d.ready || rtThreeLoading) return;
  rtThreeLoading = true;
  rtShowFbReason("正在加载 3D 圆桌引擎...");
  rtLoadThreeScript(0, function(ok, errMsg) {
    rtThreeLoading = false;
    if (!ok) { rtInitFallback2D(errMsg); return; }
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
}
