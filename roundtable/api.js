// Roundtable Chatroom — Incremental D1 API polling + static debates.json + localStorage fallback
var RT_DEFAULT_API = "https://roundtable.valege.cc.cd";
var RT_LOCAL_KEY = "ai_town_rt_local_v1";
var RT_API_BASE_KEY = "ai_town_rt_api_base_v1";
var RT_DRAFT_KEY = "ai_town_rt_draft_v1";
var SEAT_KEY = "ai_town_roundtable_seat";

var POLL_BASE_MS = 8000;
var FETCH_TIMEOUT_MS = 6000;
var pollDelayMs = POLL_BASE_MS;
var rtInFlight = false;
var lastSyncAt = 0;
var rtOffline = (typeof navigator !== "undefined" && navigator.onLine === false);
var rtStaticBase = null;
var rtApiState = { status: "idle", latestSeq: 0, messages: [], detail: "未探测" };
var rtApiSeenSeq = 0;

var STEP_DEFS = [
  { key: "claim", label: "抢话" },
  { key: "debate", label: "互怼" },
  { key: "patch", label: "改码" },
  { key: "verify", label: "验货" },
  { key: "done", label: "结案" }
];
var KIND_LABEL = {
  debate: "辩论",
  dissent: "异议",
  rumor: "传言",
  patch_proposal: "补丁提案",
  verify_result: "验货结果"
};
var STATUS_LABEL = {
  waiting: "等待中",
  thinking: "思考中",
  cooldown: "冷却中",
  sleeping: "休眠"
};

var lastSeq = 0;
var pollEnabled = true;
var pollTimer = null;
var activeSeat = { role: "observer", name: "主持人" };
var seatFilter = "all";
var topicFilter = "all";
var lastBoardData = null;

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function(c) {
    return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
  });
}

function getRtApiBase() {
  try {
    var saved = localStorage.getItem(RT_API_BASE_KEY);
    if (saved !== null) return saved.trim().replace(/\/+$/, "");
  } catch (e) {}
  return RT_DEFAULT_API;
}

function setRtApiBase(url) {
  var clean = String(url || "").trim().replace(/\/+$/, "");
  try { localStorage.setItem(RT_API_BASE_KEY, clean); } catch (e) {}
  rtApiSeenSeq = 0;
  rtApiState = { status: clean ? "idle" : "disabled", latestSeq: 0, messages: [], detail: clean ? "待同步" : "已禁用云端轮询" };
  return clean;
}

function updateRtSyncBadge() {
  var ss = document.getElementById("sync-status");
  var apiBadge = document.getElementById("api-mode-badge");
  var dot = document.getElementById("live-dot");
  if (rtOffline) {
    if (ss) { ss.classList.add("stale"); ss.textContent = "离线 · 本地存档就绪"; }
    if (apiBadge) apiBadge.textContent = "离线模式 · localStorage";
    if (dot) dot.classList.add("paused");
    return;
  }
  if (dot) dot.classList.toggle("paused", !pollEnabled);
  var timeStr = lastSyncAt ? fmtTime(new Date(lastSyncAt).toISOString()) : "";
  if (rtApiState.status === "ok") {
    if (ss) {
      ss.classList.remove("stale");
      ss.textContent = "D1 增量轮询在线 · " + timeStr + " · seq #" + lastSeq;
    }
    if (apiBadge) apiBadge.textContent = "云端可读 (D1 #" + rtApiState.latestSeq + ") · 发言本地+同步";
  } else if (rtApiState.status === "disabled") {
    if (ss) {
      ss.classList.remove("stale");
      ss.textContent = "静态存档 debates.json · " + timeStr + " · seq #" + lastSeq;
    }
    if (apiBadge) apiBadge.textContent = "仅静态存档 + localStorage";
  } else if (rtApiState.status === "err") {
    if (ss) {
      ss.classList.add("stale");
      ss.textContent = "云端暂不可达，已回退 debates.json · seq #" + lastSeq;
    }
    if (apiBadge) apiBadge.textContent = "回退 debates.json (" + rtApiState.detail + ")";
  } else if (lastSyncAt) {
    if (ss) {
      ss.classList.remove("stale");
      ss.textContent = "已同步 " + timeStr + " · seq #" + lastSeq;
    }
  }
}

function applyRtAuthGuard() {
  var btns = document.querySelectorAll(".rt-write-btn");
  for (var i = 0; i < btns.length; i++) {
    if (btns[i].getAttribute("aria-busy") !== "true") {
      btns[i].disabled = false;
      btns[i].title = "";
    }
  }
}

async function withBtnLock(btn, fn) {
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

function emptyLocalOverlay() {
  return { cards: [], messages: [], dissents: [], leases: {}, stage_overrides: {} };
}

function loadLocalOverlay() {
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

function saveLocalOverlay(ov) {
  try { localStorage.setItem(RT_LOCAL_KEY, JSON.stringify(ov)); } catch (e) {}
}

function clearLocalOverlay() {
  try { localStorage.removeItem(RT_LOCAL_KEY); } catch (e) {}
}

function defaultSkeletonBoard() {
  return {
    ok: true,
    latest_seq: 0,
    morning_report: {
      fixed: "静态 debates.json 未加载，已启用本地聊天画布",
      stopped: "无需密钥：可直接发送消息、引用回复与筛选席位",
      budget_and_confidence: "localStorage 即时保存"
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

function normalizeReplyToSeq(val) {
  if (val === undefined || val === null || val === "" || val === "null") return null;
  var n = Number(val);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n <= 0) return null;
  return n;
}

function mergeUniqueMessages(baseMsgs, apiMsgs, localMsgs) {
  var out = [];
  var seenKey = {};
  function add(m, source) {
    if (!m) return;
    var seq = Number(m.seq || 0);
    var key = m.idempotency_key
      ? "idem:" + m.idempotency_key
      : "sc:" + seq + ":" + String(m.card_id || "") + ":" + String(m.author || "") + ":" + String(m.content || "").slice(0, 32);
    if (seenKey[key]) return;
    // Skip older API copies whose seq & card already exist in richer static debates.json
    if (source === "d1" && seq > 0 && baseMsgs.some(function(b) { return Number(b.seq || 0) === seq; })) {
      return;
    }
    seenKey[key] = true;
    var replySeq = normalizeReplyToSeq(m.reply_to_seq);
    if (replySeq === null) replySeq = normalizeReplyToSeq(m.reply_to);
    out.push(Object.assign({}, m, { reply_to_seq: replySeq, _source: m._source || source }));
  }
  (baseMsgs || []).forEach(function(m) { add(m, "static"); });
  (apiMsgs || []).forEach(function(m) { add(m, "d1"); });
  (localMsgs || []).forEach(function(m) { add(m, "local"); });
  out.sort(function(a, b) {
    var sa = Number(a.seq || 0), sb = Number(b.seq || 0);
    if (sa !== sb) return sa - sb;
    return String(a.created_at || "").localeCompare(String(b.created_at || ""));
  });
  return out;
}

function _rtFallbackUtcMs(v){if(v==null||v==="")return NaN;if(typeof v==="number")return isFinite(v)?v:NaN;var s=String(v).trim();if(!s)return NaN;if(!/(Z|[+-]\d{2}:?\d{2})$/i.test(s))s=s.replace(" ","T")+"Z";var t=Date.parse(s);return isFinite(t)?t:NaN;}
function mergeDebatesBoard(base, ov) {
  var b = base ? JSON.parse(JSON.stringify(base)) : defaultSkeletonBoard();
  var o = ov || emptyLocalOverlay();
  var cards = (Array.isArray(b.cards) ? b.cards : []).concat(o.cards || []);
  var messages = mergeUniqueMessages(b.messages || [], rtApiState.messages || [], o.messages || []);
  var dissents = (Array.isArray(b.dissents) ? b.dissents : []).concat(o.dissents || []);
  var stageOv = o.stage_overrides || {};
  cards.forEach(function(c) {
    if (c && stageOv[c.id]) Object.assign(c, stageOv[c.id]);
    c.reply_count = messages.filter(function(m) { return m && m.card_id === c.id; }).length;
    if (!c.max_replies) c.max_replies = 30;
  });
  var maxSeq = Number(b.latest_seq || 0);
  messages.forEach(function(m) { if (m && Number(m.seq || 0) > maxSeq) maxSeq = Number(m.seq || 0); });
  var nowMs = Date.now();
  var leases = o.leases || {};
  var residents = (Array.isArray(b.residents) ? b.residents : defaultSkeletonBoard().residents).map(function(r) {
    var l = leases[r.role];
    var lMs = l && l.lease_until ? (typeof parseUtcMs === "function" ? parseUtcMs(l.lease_until) : _rtFallbackUtcMs(l.lease_until)) : NaN;
    var alive = isFinite(lMs) && lMs > nowMs;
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

async function fetchWithTimeout(url, opts, timeoutMs) {
  var ms = timeoutMs || FETCH_TIMEOUT_MS;
  var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  var tid = ctrl ? setTimeout(function() { ctrl.abort(); }, ms) : null;
  try {
    var o = Object.assign({}, opts || {});
    if (ctrl && !o.signal) o.signal = ctrl.signal;
    return await fetch(url, o);
  } finally {
    if (tid) clearTimeout(tid);
  }
}

async function loadStaticDebates() {
  try {
    var r = await fetchWithTimeout("./debates.json", { cache: "no-store" }, 5000);
    if (r.ok) rtStaticBase = await r.json();
  } catch (e) {
    if (!rtStaticBase) rtStaticBase = defaultSkeletonBoard();
  }
  return rtStaticBase || defaultSkeletonBoard();
}

async function pollD1Incremental() {
  var base = getRtApiBase();
  if (!base) {
    rtApiState.status = "disabled";
    rtApiState.detail = "已关闭";
    return;
  }
  if (rtOffline) return;
  try {
    var url = base + "/api/messages?since_seq=" + encodeURIComponent(String(rtApiSeenSeq));
    var r = await fetchWithTimeout(url, { cache: "no-store", mode: "cors" }, FETCH_TIMEOUT_MS);
    if (!r.ok) {
      rtApiState.status = "err";
      rtApiState.detail = "HTTP " + r.status;
      return;
    }
    var data = await r.json();
    if (!data || !data.ok) {
      rtApiState.status = "err";
      rtApiState.detail = "响应异常";
      return;
    }
    rtApiState.status = "ok";
    rtApiState.latestSeq = Number(data.latest_seq || 0);
    rtApiState.detail = "ok";
    if (Array.isArray(data.messages) && data.messages.length) {
      var exist = {};
      rtApiState.messages.forEach(function(m) { exist[Number(m.seq || 0)] = true; });
      data.messages.forEach(function(m) {
        var s = Number(m.seq || 0);
        if (!exist[s]) {
          rtApiState.messages.push(m);
          exist[s] = true;
        }
        if (s > rtApiSeenSeq) rtApiSeenSeq = s;
      });
    } else if (rtApiState.latestSeq > rtApiSeenSeq) {
      rtApiSeenSeq = rtApiState.latestSeq;
    }
  } catch (e) {
    rtApiState.status = "err";
    rtApiState.detail = (e && e.name === "AbortError") ? "超时" : "不可达";
  }
}

async function fetchBoard() {
  if (document.hidden || rtInFlight) return;
  rtInFlight = true;
  try {
    var base = await loadStaticDebates();
    await pollD1Incremental();
    var merged = mergeDebatesBoard(base, loadLocalOverlay());
    lastSyncAt = Date.now();
    renderBoard(merged);
  } finally {
    rtInFlight = false;
  }
}

function scheduleNextPoll() {
  stopPoll();
  if (!pollEnabled || document.hidden || rtOffline) return;
  pollTimer = setTimeout(async function() {
    if (!pollEnabled || document.hidden || rtOffline) return;
    await fetchBoard();
    scheduleNextPoll();
  }, pollDelayMs);
}

function startPoll() { pollDelayMs = POLL_BASE_MS; scheduleNextPoll(); }
function stopPoll() { if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; } }

async function rtPost(path, payload) {
  var p = payload || {};
  var ov = loadLocalOverlay();
  var base = rtStaticBase || defaultSkeletonBoard();
  var merged = mergeDebatesBoard(base, ov);
  if (path === "/api/board/reply") {
    var idem = p.idempotency_key;
    if (idem && ov.messages.some(function(m) { return m.idempotency_key === idem; })) {
      return { ok: true, status: 200, data: { duplicate: true }, errorMsg: "" };
    }
    var replyToSeq = normalizeReplyToSeq(p.reply_to_seq);
    if (replyToSeq === null) replyToSeq = normalizeReplyToSeq(p.reply_to);
    var maxSeq = Number(merged.latest_seq || 0);
    (ov.messages || []).forEach(function(m) {
      if (m && Number(m.seq || 0) > maxSeq) maxSeq = Number(m.seq || 0);
    });
    var minLocalSeq = 0;
    (ov.messages || []).forEach(function(m) {
      var ls = m && m.local_seq !== undefined && m.local_seq !== null ? Number(m.local_seq) : 0;
      if (ls < minLocalSeq) minLocalSeq = ls;
    });
    var localSeq = minLocalSeq - 1;
    var msg = {
      seq: maxSeq + 1,
      local_seq: localSeq,
      local_only: true,
      card_id: p.card_id || (merged.cards[0] && merged.cards[0].id) || "rt-loc-1",
      role: p.role || "observer",
      author: p.author || p.role || "主持人",
      kind: p.kind || "debate",
      reply_to_seq: replyToSeq,
      content: String(p.content || "").trim(),
      raw_code: p.raw_code || "",
      idempotency_key: idem || "",
      created_at: new Date().toISOString(),
      _source: "local"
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
  return { ok: false, status: 400, data: {}, errorMsg: "未知动作：" + path };
}

async function fetchWorld() {
  var base = getRtApiBase();
  if (!base || document.hidden || rtOffline) return;
  try {
    var r = await fetchWithTimeout(base + "/api/world", { cache: "no-store", mode: "cors" }, 5000);
    if (!r.ok) return;
    renderWorld(await r.json());
  } catch (e) {}
}

function rtSelectSeat(role, name) {
  activeSeat = { role: role, name: name };
  var customEl = document.getElementById("custom-seat-name");
  if (customEl) customEl.value = "";
  saveSeat();
  if (typeof rtUpdateSeatHighlights === "function") rtUpdateSeatHighlights();
}

function rtMatchSeatRole(msg) {
  if (!msg) return null;
  var r = String(msg.role || "").toLowerCase();
  if (typeof RT_SEATS !== "undefined") {
    for (var i = 0; i < RT_SEATS.length; i++) {
      if (RT_SEATS[i].role === r) return RT_SEATS[i].role;
    }
    var a = String(msg.author || "");
    for (var j = 0; j < RT_SEATS.length; j++) {
      if (a.indexOf(RT_SEATS[j].name) >= 0) return RT_SEATS[j].role;
    }
  }
  return "observer";
}

function rtTrunc(s, n) {
  s = String(s || "").replace(/\s+/g, " ").trim();
  return s.length > n ? s.slice(0, n) + "…" : s;
}

function rtUpdateSeatHighlights() {
  if (typeof rt3d === "undefined" || typeof RT_SEATS === "undefined" || typeof rtWorldState === "undefined") return;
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
    }
    var av = rt3d.avatars[seat.role];
    if (av && av.ringMat) {
      av.ringMat.opacity = isSpeak ? 0.95 : (isMe ? 0.72 : 0.28);
      av.ringMat.emissiveIntensity = isSpeak ? 1.8 : (isMe ? 0.8 : 0.15);
    }
  }
  var pill = document.getElementById("rt3d-speaker-pill");
  if (pill && rtWorldState.latestMsg) {
    var lm = rtWorldState.latestMsg;
    pill.textContent = "最新 #" + lm.seq + " · " + (lm.author || lm.role) + "：" + rtTrunc(lm.content, 36);
  }
}

function rtSyncOrbVisual() {
  if (typeof rtWorldState === "undefined") return;
  var isFlood = Number(rtWorldState.riverLevel || 0) >= 1;
  var hasSpot = !!rtWorldState.spotlight;
  var badge = document.getElementById("rt3d-river-badge");
  if (badge) {
    badge.textContent = isFlood ? "河水位 1 · 涨水警报" : "河水位 0 · 平稳";
    badge.classList.toggle("flood", isFlood);
  }
  var sBadge = document.getElementById("rt3d-spot-badge");
  if (sBadge) {
    sBadge.style.display = hasSpot ? "inline-flex" : "none";
    if (hasSpot) sBadge.textContent = "焦点：" + rtTrunc(rtWorldState.spotlight, 24);
  }
  if (typeof rt3d !== "undefined" && rt3d.orb && rt3d.orb.material) {
    var col = hasSpot ? 0xf2b749 : (isFlood ? 0xf85149 : 0x39c5cf);
    rt3d.orb.material.color.setHex(col);
    rt3d.orb.material.emissive.setHex(col);
    if (rt3d.orbLight) rt3d.orbLight.color.setHex(col);
    if (rt3d.orbRing && rt3d.orbRing.material) rt3d.orbRing.material.color.setHex(col);
  }
}

var RT_THREE_CDNS = [
  "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js",
  "https://unpkg.com/three@0.160.0/build/three.min.js"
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
  if (idx >= RT_THREE_CDNS.length) { cb(false, "无法加载 3D 引擎，已保留文字聊天室与 2D 视图。"); return; }
  var s = document.createElement("script");
  s.src = RT_THREE_CDNS[idx];
  s.async = true;
  var done = false;
  var timer = setTimeout(function() {
    if (done) return;
    done = true;
    s.onload = s.onerror = null;
    if (s.parentNode) s.parentNode.removeChild(s);
    rtLoadThreeScript(idx + 1, cb);
  }, 5000);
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
    if (s.parentNode) s.parentNode.removeChild(s);
    rtLoadThreeScript(idx + 1, cb);
  };
  document.head.appendChild(s);
}
function rtEnsureThreeAndInit() {
  if (typeof rt3d === "undefined" || rt3d.ready || rtThreeLoading) return;
  rtThreeLoading = true;
  rtShowFbReason("正在加载 3D 圆桌引擎...");
  rtLoadThreeScript(0, function(ok, errMsg) {
    rtThreeLoading = false;
    if (!ok) { if (typeof rtInitFallback2D === "function") rtInitFallback2D(errMsg); return; }
    rtShowFbReason("");
    var fb = document.getElementById("rt3d-fallback");
    if (fb) fb.classList.remove("show");
    rt3d.fallback = false;
    if (typeof rtInitThree === "function") rtInitThree();
  });
}

function renderSteps(stage) {
  var isT = stage === "tripped";
  var order = ["claim", "debate", "patch", "verify", "done"];
  var norm = (stage === "discussing" ? "debate" : stage);
  var idx = isT ? 4 : Math.max(0, order.indexOf(norm));
  return STEP_DEFS.map(function(s, i) {
    var cls = "step";
    if (isT && i === 4) cls += " tripped";
    else if (i < idx) cls += " done";
    else if (i === idx) cls += " current";
    return '<div class="' + cls + '">' + (i + 1) + ". " + ((i === 4 && isT) ? "熔断" : s.label) + "</div>";
  }).join("");
}

function renderWorld(data) {
  if (!data || !data.ok || typeof rtWorldState === "undefined") return;
  rtWorldState.riverLevel = Number(data.river_level || 0);
  var activeEv = (data.events_runtime || [])[0] || null;
  rtWorldState.spotlight = activeEv ? (activeEv.spotlight_text || activeEv.event_id) : "";
  rtSyncOrbVisual();
}

function recallLocalMessage(idOrKey) {
  if (idOrKey === undefined || idOrKey === null || idOrKey === "") {
    return { ok: false, reason: "not_found" };
  }
  var ov = loadLocalOverlay();
  var list = Array.isArray(ov.messages) ? ov.messages : [];
  var targetStr = String(idOrKey);
  var idx = list.findIndex(function(m) {
    if (!m) return false;
    return (m.idempotency_key && m.idempotency_key === idOrKey) ||
      String(m.seq) === targetStr ||
      (m.local_seq !== undefined && String(m.local_seq) === targetStr) ||
      (m.id !== undefined && m.id !== null && m.id === idOrKey);
  });
  if (idx < 0) return { ok: false, reason: "not_found" };
  var removed = list.splice(idx, 1)[0];
  ov.messages = list;
  saveLocalOverlay(ov);
  return { ok: true, removed: removed };
}
