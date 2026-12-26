// AI Town — API helpers, auth/read-only guard, polling & 3D loader
function safeId(id){ return String(id == null ? "" : id).replace(/[^a-zA-Z0-9_-]/g, ""); }
function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]; }); }
function nodeZh(nid){ return NODE_ZH[nid] || nid || "未知节点"; }
function charName(cid){ return (CHAR_META[cid] && CHAR_META[cid].name) || cid || "未知居民"; }
function charRoleZh(cid, rawRole){ return (CHAR_META[cid] && CHAR_META[cid].role) || rawRole || ""; }
function getKey(){ try { return sessionStorage.getItem(KEY_STORE) || ""; } catch(e) { return ""; } }
function authHdr(){ var h={"Content-Type":"application/json"}; var k=getKey(); if(k) h["Authorization"]="Bearer "+k; return h; }
function setToast(id,m,err){ var el=document.getElementById(id); if(!el) return; el.className="toast"+(err?" err":""); el.textContent=m; }
function fmtSyncTime(ts){ try { return new Date(ts).toLocaleTimeString("zh-CN",{hour12:false}); } catch(e) { return ""; } }
function parseUtcMs(raw){
  if (typeof raw === "number" && isFinite(raw)) return raw;
  if (typeof raw !== "string") return NaN;
  var s = raw.trim();
  if (!s) return NaN;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(s)) s = s.replace(" ", "T");
  if (!/[Zz]$|[+-]\d{2}:?\d{2}$/.test(s)) s += "Z";
  return Date.parse(s);
}
function fmtRelTime(iso){
  if (!iso) return "刚刚";
  var ts = parseUtcMs(iso);
  if (!isFinite(ts)) return String(iso).slice(11, 19) || "";
  var diff = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diff < 10) return "刚刚";
  if (diff < 60) return diff + "秒前";
  if (diff < 3600) return Math.floor(diff / 60) + "分钟前";
  if (diff < 86400) return Math.floor(diff / 3600) + "小时前";
  return Math.floor(diff / 86400) + "天前";
}
function classifyErr(status, err, fallback){
  if (err && (err.name === "AbortError" || /abort/i.test(String(err.message || "")))) return "请求超时 8s";
  if (status === 401) return "密钥缺失或无效";
  if (status === 409) return "租约或状态冲突";
  if (status === 429) return "冷却中或触发限流";
  if (status === 503) return "后端暂不可用";
  if (status) return "HTTP " + status + (fallback ? " · " + fallback : "");
  return fallback || (err && err.message) || "网络错误";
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
function updateTownSyncBadge(){
  var el = document.getElementById("t-sync-hud");
  if (!el) return;
  if (townOffline) {
    el.classList.add("stale");
    el.textContent = lastSyncAt ? ("离线 · 上次同步 " + fmtSyncTime(lastSyncAt)) : "网络已离线";
    return;
  }
  if (!lastSyncAt) {
    el.classList.remove("stale");
    el.textContent = "等待同步";
    return;
  }
  var stale = (Date.now() - lastSyncAt) > 15000;
  el.classList.toggle("stale", stale);
  el.textContent = "上次同步 " + fmtSyncTime(lastSyncAt);
}
function applyReadonlyGuard(){
  var isReadonly = (authConfigured === false);
  var hud = document.getElementById("t-readonly-hud");
  var box = document.getElementById("readonly-box");
  if (hud) hud.style.display = isReadonly ? "inline-flex" : "none";
  if (box) box.classList.toggle("show", isReadonly);
  var btns = document.querySelectorAll(".write-btn");
  for (var i = 0; i < btns.length; i++) {
    btns[i].disabled = isReadonly;
    if (isReadonly) btns[i].setAttribute("title", "自由漫游 · 晨光小镇本地沙盒模式（远端写入暂未开启）");
    else btns[i].removeAttribute("title");
  }
}
async function fetchAuthStatus(){
  try {
    var r = await fetchWithTimeout(RT_HEALTH_API, { cache:"no-store", mode:"cors" }, FETCH_TIMEOUT_MS);
    if (!r.ok) return;
    var h = await r.json();
    if (typeof h.auth_configured === "boolean") {
      authConfigured = h.auth_configured;
      applyReadonlyGuard();
    }
  } catch (e) {}
}

var townReducedMotionMQ = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
var townReducedMotion = !!(townReducedMotionMQ && townReducedMotionMQ.matches);
if (townReducedMotionMQ && typeof townReducedMotionMQ.addEventListener === "function") {
  townReducedMotionMQ.addEventListener("change", function(ev){ townReducedMotion = !!ev.matches; });
}


function showFbReason(msg){
  var box = document.getElementById("t-fb-msg");
  var tx = document.getElementById("t-fb-reason");
  if (tx && msg) tx.textContent = msg;
  if (box) box.classList.toggle("show", !!msg);
}
function loadThreeScript(idx, cb){
  if (typeof THREE !== "undefined") { cb(true, ""); return; }
  if (idx >= THREE_CDNS.length) { cb(false, "无法从备用 CDN 加载 Three.js（网络或拦截限制），已切换 2D 节点视图。"); return; }
  var s = document.createElement("script");
  s.src = THREE_CDNS[idx];
  s.async = true;
  var done = false;
  var timer = setTimeout(function(){
    if (done) return;
    done = true; s.onload = s.onerror = null;
    if (s.parentNode) s.parentNode.removeChild(s);
    loadThreeScript(idx + 1, cb);
  }, 6000);
  s.onload = function(){
    if (done) return;
    done = true; clearTimeout(timer);
    if (typeof THREE !== "undefined") cb(true, "");
    else loadThreeScript(idx + 1, cb);
  };
  s.onerror = function(){
    if (done) return;
    done = true; clearTimeout(timer);
    if (s.parentNode) s.parentNode.removeChild(s);
    loadThreeScript(idx + 1, cb);
  };
  document.head.appendChild(s);
}
function ensureThreeAndInit(){
  if (t3d.ready || threeLoading) return;
  threeLoading = true;
  showFbReason("正在加载 3D 引擎...");
  loadThreeScript(0, function(ok, errMsg){
    threeLoading = false;
    var fb = document.getElementById("t-fallback");
    if (!ok) {
      if (fb) fb.classList.add("show");
      showFbReason(errMsg);
      renderFallback2D();
      return;
    }
    showFbReason("");
    if (fb) fb.classList.remove("show");
    initThree();
  });
}

function makeIdempotencyKey(prefix){
  var p = prefix || "town";
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return p + "-" + crypto.randomUUID();
  } catch (e) {}
  return p + "-" + Date.now() + "-" + Math.random().toString(36).slice(2, 10);
}
async function withBtnLock(btn, fn){
  if (btn && btn.disabled) return null;
  if (btn) { btn.disabled = true; btn.setAttribute("aria-busy", "true"); }
  try { return await fn(); }
  finally { if (btn) { btn.disabled = (authConfigured === false && btn.classList.contains("write-btn")); btn.removeAttribute("aria-busy"); } }
}
var pendingIdemKey = new Map();
var IDEM_CACHE_MAX = 50;
var IDEM_CACHE_TTL_MS = 10 * 60 * 1000;
function pruneIdemCache(now){
  var ts = now || Date.now();
  pendingIdemKey.forEach(function(v, k){ if (!v || (ts - v.ts) > IDEM_CACHE_TTL_MS) pendingIdemKey.delete(k); });
  while (pendingIdemKey.size >= IDEM_CACHE_MAX) {
    var fk = pendingIdemKey.keys().next().value;
    if (fk === undefined) break;
    pendingIdemKey.delete(fk);
  }
}
function setIdemKey(sig, key){
  if (pendingIdemKey.has(sig)) pendingIdemKey.delete(sig);
  pruneIdemCache();
  pendingIdemKey.set(sig, { key: key, ts: Date.now() });
}
function getIdemKey(sig){
  var v = pendingIdemKey.get(sig);
  if (!v) return "";
  if ((Date.now() - v.ts) > IDEM_CACHE_TTL_MS) { pendingIdemKey.delete(sig); return ""; }
  return v.key || "";
}
var IDEM_BACKOFF_MS = [400, 900];
var TERMINAL_4XX = { 400:1, 401:1, 403:1, 404:1, 409:1, 422:1 };
function makeIdemSig(path, payload){
  var clean = Object.assign({}, payload || {});
  delete clean.idempotency_key;
  return "POST|" + String(path) + "|" + JSON.stringify(clean);
}
async function apiPost(path, body, toastId, okLabel, btn){
  if (demoMode) {
    setToast(toastId, "剧本回放模式（离线沙盒）：已拦截写入请求", true);
    return null;
  }
  if (authConfigured === false) {
    setToast(toastId, "自由漫游 · 晨光小镇本地沙盒模式（远端写入暂未开启）", false);
    return null;
  }
  var isIdem = /\/api\/world\/(tx|act|gossip)\b/.test(String(path));
  var payload = Object.assign({}, body || {});
  var sig = isIdem ? makeIdemSig(path, payload) : "";
  if (isIdem) {
    var cachedIdem = getIdemKey(sig);
    if (payload.idempotency_key) {
      setIdemKey(sig, payload.idempotency_key);
    } else if (cachedIdem) {
      payload.idempotency_key = cachedIdem;
    } else {
      var k = makeIdempotencyKey(/\/gossip\b/.test(String(path)) ? "gossip" : (/\/act\b/.test(String(path)) ? "act" : "tx"));
      setIdemKey(sig, k);
      payload.idempotency_key = k;
    }
  }
  return withBtnLock(btn, async function(){
    var maxRetries = isIdem ? IDEM_BACKOFF_MS.length : 0;
    for (var attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        var r = await fetchWithTimeout(path, { method:"POST", mode:"cors", headers:authHdr(), body:JSON.stringify(payload) });
        var o = await r.json().catch(function(){ return {}; });
        if (r.ok) {
          if (isIdem) pendingIdemKey.delete(sig);
          setToast(toastId, okLabel, false);
          await fetchTown();
          return o;
        }
        if (isIdem && r.status >= 500 && attempt < maxRetries) {
          await new Promise(function(res){ setTimeout(res, IDEM_BACKOFF_MS[attempt]); });
          if (townOffline || demoMode) return null;
          continue;
        }
        if (isIdem && (TERMINAL_4XX[r.status] || (r.status >= 400 && r.status < 500) || attempt >= maxRetries)) {
          pendingIdemKey.delete(sig);
        }
        setToast(toastId, classifyErr(r.status, null, o.error || o.message || "拒绝"), true);
        return null;
      } catch(e){
        if (isIdem && attempt < maxRetries) {
          await new Promise(function(res){ setTimeout(res, IDEM_BACKOFF_MS[attempt]); });
          if (townOffline || demoMode) return null;
          continue;
        }
        if (isIdem) pendingIdemKey.delete(sig);
        setToast(toastId, classifyErr(0, e, ""), true);
        return null;
      }
    }
    return null;
  });
}


function showCorsBanner(show){ var b = document.getElementById("cors-banner"); if (b) b.classList.toggle("show", !!show); }
function stopTownPoll(){ if (townPollTimer) { clearTimeout(townPollTimer); townPollTimer = null; } }
if (typeof window !== "undefined" && window.addEventListener) window.addEventListener("pagehide", stopTownPoll);
function scheduleNextTownPoll(){
  stopTownPoll();
  if (document.hidden || townOffline) return;
  townPollTimer = setTimeout(async function(){
    if (document.hidden || townOffline) return;
    await fetchTown();
    scheduleNextTownPoll();
  }, townPollDelayMs);
}
async function fetchTown(){
  if (document.hidden || townOffline || townInFlight || demoMode) return;
  townInFlight = true;
  try {
    var [wr, lr] = await Promise.all([
      fetchWithTimeout(TOWN_API + "/api/world", { cache:"no-store", mode:"cors" }),
      fetchWithTimeout(TOWN_API + "/api/world/log?since_seq=" + lastLogSeq, { cache:"no-store", mode:"cors" }).catch(function(){ return null; })
    ]);
    if (lr && lr.ok) {
      var ld = await lr.json().catch(function(){ return null; });
      if (ld) {
        var maxEntrySeq = -Infinity;
        if (Array.isArray(ld.entries) && ld.entries.length > 0) {
          var seenSeq = new Set();
          var merged = [];
          for (var i = 0; i < logEntries.length; i++) {
            var ex = logEntries[i];
            if (!ex) continue;
            var es = Number(ex.seq);
            if (isFinite(es)) {
              if (!seenSeq.has(es)) {
                seenSeq.add(es);
                merged.push(ex);
                if (es > maxEntrySeq) maxEntrySeq = es;
              }
            } else {
              merged.push(ex);
            }
          }
          for (var j = 0; j < ld.entries.length; j++) {
            var ne = ld.entries[j];
            if (!ne) continue;
            var ns = Number(ne.seq);
            if (isFinite(ns)) {
              if (!seenSeq.has(ns)) {
                seenSeq.add(ns);
                merged.push(ne);
              }
              if (ns > maxEntrySeq) maxEntrySeq = ns;
            }
          }
          merged.sort(function(a, b){
            var sa = Number(a && a.seq), sb = Number(b && b.seq);
            if (isFinite(sa) && isFinite(sb)) return sa - sb;
            if (isFinite(sa)) return -1;
            if (isFinite(sb)) return 1;
            return 0;
          });
          logEntries = merged.slice(-30);
        }
        var nextSeq = Number(ld.latest_seq);
        var finiteLatestSeq = isFinite(nextSeq) ? nextSeq : lastLogSeq;
        lastLogSeq = Math.max(lastLogSeq, finiteLatestSeq, maxEntrySeq);
      }
    }
    if (wr && wr.ok) {
      townPollDelayMs = TOWN_POLL_BASE_MS;
      lastSyncAt = Date.now();
      updateTownSyncBadge();
      showCorsBanner(false);
      renderTownData(await wr.json());
    } else {
      if (!wr || wr.status >= 500) townPollDelayMs = Math.min(TOWN_POLL_MAX_MS, townPollDelayMs * 2);
      showCorsBanner(true);
      if (!worldData) {
        var tb = document.getElementById("ticker-body");
        if (tb) tb.innerHTML = '实时数据暂不可达（' + Math.round(townPollDelayMs / 1000) + 's 后重试），请前往 <a href="https://town.valege.cc.cd/" target="_blank" rel="noopener" style="color:#ffe4a3;">town.valege.cc.cd</a> 查看。';
      }
    }
  } catch(e){
    townPollDelayMs = Math.min(TOWN_POLL_MAX_MS, townPollDelayMs * 2);
    showCorsBanner(true);
    if (!worldData) {
      var tb2 = document.getElementById("ticker-body");
      if (tb2) tb2.innerHTML = '实时数据连接受阻（CORS/网络/超时，' + Math.round(townPollDelayMs / 1000) + 's 后重试），请前往 <a href="https://town.valege.cc.cd/" target="_blank" rel="noopener" style="color:#ffe4a3;">town.valege.cc.cd</a> 查看。';
    }
  } finally {
    townInFlight = false;
  }
}


function applyPalette(mode){
  curPalette = mode;
  var p = PALETTES[mode] || PALETTES.dusk;
  document.getElementById("viewport").style.background = p.bg;
  ["morning","dusk","night"].forEach(function(k){
    var b = document.getElementById("pal-"+k);
    if (b) b.classList.toggle("active", k === mode);
  });
  if (t3d.ready) {
    t3d.scene.fog.color.setHex(p.fog);
    t3d.scene.fog.density = p.fogD;
    t3d.sunLight.color.setHex(p.sunCol);
    t3d.sunLight.intensity = p.sunInt;
    t3d.hemiLight.color.setHex(p.hemiS);
    t3d.hemiLight.groundColor.setHex(p.hemiG);
    if (t3d.winMat && "emissiveIntensity" in t3d.winMat) t3d.winMat.emissiveIntensity = p.winEm;
    if (t3d.rich?.setWindowEmissive) t3d.rich.setWindowEmissive(p.winEm);
  }
}
function updateFocusHud(){
  var fh = document.getElementById("t-focus-hud");
  if (!fh) return;
  if (followCharId) {
    fh.textContent = "跟随：" + charName(followCharId) + "（点击空地/Esc 解除）";
  } else {
    fh.textContent = "节点：" + nodeZh(selectedNodeId);
  }
}
function resetTownCamera(){
  setFollow(null);
  t3d.tYaw = 0.35;
  t3d.tPitch = 0.52;
  t3d.tDist = 21.5;
  updateFocusHud();
}
function setFollow(cid){
  followCharId = cid;
  for (var id in t3d.charLabels) {
    var nm = t3d.charLabels[id].querySelector(".cname");
    if (nm) nm.classList.toggle("following", id === cid);
  }
  renderFollowCard();
  updateFocusHud();
}

function renderEventCooldowns(){
  var ul = document.getElementById("ev-cooldown-list");
  if (!ul || !worldData) return;
  var tpls = Array.isArray(worldData.event_templates) ? worldData.event_templates : [];
  if (!tpls.length) { ul.innerHTML = '<li class="sub-empty">暂无事件模板</li>'; return; }
  var now = Date.now();
  ul.innerHTML = tpls.map(function(t){
    var cu = t.cooldown_until ? parseUtcMs(t.cooldown_until) : 0;
    var cooling = cu && isFinite(cu) && cu > now;
    var statusTxt = cooling ? ('冷却至 ' + fmtSyncTime(cu)) : '可触发';
    return '<li class="sub-item' + (cooling ? ' cool' : '') + '"><b>' + esc(t.title || t.event_id) + '</b> <span class="raw-id">' + esc(t.event_id) + '</span> · ' + esc(statusTxt) + '</li>';
  }).join("");
}

function renderRulesList(){
  var ul = document.getElementById("rules-list");
  if (!ul) return;
  var rules = (worldData && Array.isArray(worldData.rules) && worldData.rules.length)
    ? worldData.rules
    : [
        { rule_id:"R1", text:"公水公电按配额取用" },
        { rule_id:"R2", text:"欠账逾期挂牌公示不撤" },
        { rule_id:"R3", text:"争执三轮休战并挂风声" }
      ];
  ul.innerHTML = rules.map(function(r){
    return '<li class="rules-item"><span class="rule-tag">' + esc(r.rule_id || "R") + '</span><span>' + esc(r.text || "") + '</span></li>';
  }).join("");
}
function renderNodeInspector(){
  var box = document.getElementById("node-inspector");
  if (!box || !worldData) return;
  var n = (worldData.map_nodes || []).find(function(x){ return x.node_id === selectedNodeId; });
  if (!n) return;
  var occ = (worldData.characters || []).filter(function(c){ return (c.current_node || c.home_node) === n.node_id; });
  var fl = Number(worldData.river_level || 0) >= 1 && Number(n.floodable) === 1;
  var fpCount = getFootprintsByNode()[n.node_id] || 0;
  var vioCount = getViolationsByTarget().byNode[n.node_id] || 0;
  var occHtml = occ.length
    ? occ.map(function(c){ return esc(charName(c.char_id)) + (c.friction_with ? '(与' + esc(charName(c.friction_with)) + '有摩擦)' : ''); }).join("、")
    : "无人";
  var rulesHtml = "";
  if (n.node_id === "n_plaza") {
    var rules = (Array.isArray(worldData.rules) && worldData.rules.length) ? worldData.rules : [];
    if (rules.length) {
      rulesHtml = '<div style="margin-top:5px;padding-top:5px;border-top:1px dashed var(--border);"><b>公告栏规则：</b>' +
        rules.map(function(r){ return '<div style="font-size:10.5px;color:#d7e7df;"><code>' + esc(r.rule_id) + '</code> ' + esc(r.text) + '</div>'; }).join("") +
        '</div>';
    }
  }
  box.innerHTML =
    '<div><b>' + esc(nodeZh(n.node_id)) + '</b> <span class="raw-id">' + esc(n.node_id) + ' · ' + esc(n.label) + '</span>' +
    (vioCount > 0 ? ' <span class="v-badge">违章 ' + vioCount + '</span>' : '') +
    (fl ? ' <span style="color:var(--danger);font-weight:700;">已淹没</span>' : '') + '</div>' +
    '<div>可见性：' + esc(VIS_ZH[n.visibility] || n.visibility) + ' · 容量 ' + occ.length + '/' + esc(n.capacity) + ' · 足迹 ' + fpCount + '</div>' +
    '<div>在场：' + occHtml + '</div>' + rulesHtml;
}
