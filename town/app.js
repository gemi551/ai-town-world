// AI Town — State rendering, timeline, replay controls, Esc focus return & event bindings
function renderFollowCard(){
  var fc = document.getElementById("follow-card");
  if (!followCharId || !worldData) { fc.classList.remove("show"); return; }
  var c = (worldData.characters || []).find(function(x){ return x.char_id === followCharId; });
  if (!c) { fc.classList.remove("show"); return; }
  var vio = getViolationsByTarget().byChar[c.char_id] || 0;
  var curN = c.current_node || c.home_node;
  var fr = c.friction_with ? (charName(c.friction_with) + ' <span class="raw-id">' + esc(c.friction_with) + '</span>') : "无";
  fc.classList.add("show");
  fc.innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;gap:6px;">' +
      '<strong style="font-size:12px;"><span class="dot" style="display:inline-block;margin-right:5px;background:' + esc(c.badge_color) + ';box-shadow:none;"></span>' +
      esc(charName(c.char_id)) + ' <span class="raw-id">' + esc(c.char_id) + '</span>' +
      (vio > 0 ? '<span class="v-badge">违章 ' + vio + '</span>' : '') + '</strong>' +
      '<button type="button" class="pill" data-action="unfollow" style="padding:1px 7px;font-size:10px;">退出跟随</button>' +
    '</div>' +
    '<div style="color:var(--muted);">职责：' + esc(charRoleZh(c.char_id, c.role)) + ' <span class="raw-id">' + esc(c.role) + '</span></div>' +
    '<div style="color:var(--muted);">当前节点：' + esc(nodeZh(curN)) + ' <span class="raw-id">' + esc(curN) + '</span> · 状态：' + esc(STATE_ZH[c.state] || c.state) + '</div>' +
    '<div>标志物：' + esc(c.prop) + '</div>' +
    '<div>执念：' + esc(c.obsession) + '</div>' +
    '<div>摩擦对象：' + fr + '</div>';
}
function selectNode(nid){
  selectedNodeId = nid;
  for (var id in t3d.nodeLabels) t3d.nodeLabels[id].classList.toggle("sel", id === nid);
  if (t3d.selRing && NODE_POS[nid]) {
    var np = NODE_POS[nid];
    t3d.selRing.position.set(np.x, Math.max(0.06, np.y + 0.08), np.z);
    t3d.selRing.visible = true;
  }
  var to = document.getElementById("mv-to"); if (to) to.value = nid;
  renderNodeInspector();
  updateFocusHud();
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
function renderEmptyStateBox(){
  var box = document.getElementById("town-empty-state");
  if (!box || !worldData) return;
  var evCount = (worldData.events_runtime || []).length;
  var rumCount = (worldData.rumors || []).length;
  var iouCount = (worldData.ious || []).length;
  var fpCount = (worldData.footprints || []).length;
  var vioCount = (worldData.violations || []).length;
  var evLine = evCount > 0
    ? '<span class="es-row"><span class="es-dot live"></span><span>活跃事件 ' + evCount + ' 件 · 正处于焦点状态</span></span>'
    : '<span class="es-row"><span class="es-dot"></span><span>当前无活跃事件（运转平稳）</span></span>';
  var rumLine = rumCount > 0
    ? '<span class="es-row"><span class="es-dot live"></span><span>流言风声 ' + rumCount + ' 条</span></span>'
    : '<span class="es-row"><span class="es-dot"></span><span>暂无风声（R3 休战或发言可挂出）</span></span>';
  var iouLine = iouCount > 0
    ? '<span class="es-row"><span class="es-dot live"></span><span>未结欠条 ' + iouCount + ' 张（逾期按 R2 公示）</span></span>'
    : '<span class="es-row"><span class="es-dot"></span><span>暂无未结欠条（账本清白）</span></span>';
  var extraLine = '<span class="es-row"><span class="es-dot' + ((fpCount + vioCount) > 0 ? ' live' : '') + '"></span><span>足迹 ' + fpCount + ' 条 · 违章 ' + vioCount + ' 条</span></span>';
  box.innerHTML = '<strong>山谷实时状态说明</strong>' + evLine + rumLine + iouLine + extraLine;

  var encBox = document.getElementById("town-encounters-box");
  if (encBox) {
    var encs = Array.isArray(worldData.encounters) ? worldData.encounters : [];
    encBox.innerHTML = '<strong>近期照面（encounters · ' + encs.length + '）</strong>' + (encs.length
      ? encs.slice(0, 6).map(function(en){
          var who = Array.isArray(en.participants) ? en.participants.map(charName).join(" / ") : (charName(en.actor_a) + " / " + charName(en.actor_b));
          return '<div class="sub-item">' + esc(who) + ' @ ' + esc(nodeZh(en.node_id)) + (en.summary ? ('：' + esc(en.summary)) : '') + '</div>';
        }).join("")
      : '<span class="sub-empty">暂无照面记录（两名居民同节点移动后生成）</span>');
  }
  var vBox = document.getElementById("town-violations-box");
  if (vBox) {
    var vios = Array.isArray(worldData.violations) ? worldData.violations : [];
    vBox.innerHTML = '<strong>违章公示（violations · ' + vios.length + '）</strong>' + (vios.length
      ? vios.slice(0, 8).map(function(v){
          return '<div class="sub-item overdue">' + esc(v.rule_id || "R?") + ' · ' + esc(charName(v.char_id || v.actor_id)) + ' @ ' + esc(nodeZh(v.node_id)) + (v.reason ? ('：' + esc(v.reason)) : '') + '</div>';
        }).join("")
      : '<span class="sub-empty">暂无违章公示记录</span>');
  }
}

function renderTicker(){
  var el = document.getElementById("ticker-body");
  var tlBtn = document.getElementById("timeline-toggle");
  var tlUl = document.getElementById("timeline-list");
  if (!el || !worldData) return;
  var lines = [];
  var evList = worldData.events_runtime || [];
  var rumList = worldData.rumors || [];
  var iouList = worldData.ious || [];
  if (evList.length) lines.push('<span style="color:#ffe4a3;">[事件] ' + esc(evList[0].spotlight_text || evList[0].event_id) + '</span>');
  if (logEntries.length) {
    var l = logEntries[logEntries.length - 1];
    lines.push('<span>[#' + esc(l.seq) + '] ' + esc(charName(l.actor_id)) + ' @ ' + esc(nodeZh(l.node_id)) + '：' + esc(l.text) + '</span>');
  }
  if (rumList.length) lines.push('<span style="color:#c9b6ff;">[风声] ' + esc(nodeZh(rumList[0].node_id)) + '：' + esc(rumList[0].text) + '</span>');
  if (iouList.length) lines.push('<span style="color:#ffd2cf;">[欠条] 未结 ' + iouList.length + ' 张</span>');
  if (!lines.length) {
    el.innerHTML = '<span class="ticker-muted">山谷安静运转中（暂无活跃事件 · 暂无风声 · 暂无未结欠条）。</span>';
  } else {
    el.innerHTML = lines.join("　｜　");
  }
  if (tlBtn) tlBtn.textContent = "最近动态 (" + logEntries.length + ")";
  if (tlUl) {
    if (!logEntries.length) {
      tlUl.innerHTML = '<li class="sub-empty">还没有新的世界日志，等待下一次移动或行动。</li>';
    } else {
      tlUl.innerHTML = logEntries.slice(-20).reverse().map(function(entry){
        return '<li class="tl-item"><span><b>' + esc(charName(entry.actor_id)) + '</b> <span class="raw-id">@ ' + esc(nodeZh(entry.node_id)) + '</span>：' + esc(entry.text) + '</span><span class="tl-time">' + esc(fmtRelTime(entry.created_at || entry.ts || entry.timestamp)) + '</span></li>';
      }).join("");
    }
  }
}
function renderTownData(data){
  worldData = data;
  if (typeof data.auth_configured === "boolean") {
    authConfigured = data.auth_configured;
    applyReadonlyGuard();
  }
  var river = Number(data.river_level || 0);
  var activeEv = (data.events_runtime || [])[0] || null;
  var rp = document.getElementById("t-river-hud");
  rp.textContent = river >= 1 ? "河水位 1 · 易淹浅滩已淹没" : "河水位 0 · 平稳";
  rp.classList.toggle("flood", river >= 1);
  var lampEl = document.getElementById("t-lamp-hud");
  lampEl.innerHTML = '设施 <span class="lamp ' + esc(data.infra_lamp || "ok") + '">' + esc(data.infra_lamp || "ok") + '</span>';
  var sp = document.getElementById("t-spot-hud");
  if (activeEv) { sp.style.display = "inline-flex"; sp.textContent = "焦点：" + (activeEv.spotlight_text || activeEv.event_id); }
  else sp.style.display = "none";

  var resEl = document.getElementById("t-res-mini");
  resEl.innerHTML = (data.resources || []).map(function(r){
    return '<span class="pill" style="padding:2px 7px;">' + esc(r.key) + ' ' + esc(r.stock) + ' <span class="lamp ' + esc(r.infra_lamp) + '">' + esc(r.infra_lamp) + '</span></span>';
  }).join(" ");

  var mvC = document.getElementById("mv-char"), mvT = document.getElementById("mv-to");
  var pc = mvC.value, pt = mvT.value;
  mvC.innerHTML = (data.characters || []).map(function(c){
    return '<option value="' + esc(c.char_id) + '">' + esc(charName(c.char_id)) + ' (' + esc(c.char_id) + ') @ ' + esc(nodeZh(c.current_node || c.home_node)) + '</option>';
  }).join("");
  if (pc) mvC.value = pc;
  mvT.innerHTML = (data.map_nodes || []).map(function(n){
    return '<option value="' + esc(n.node_id) + '">' + esc(nodeZh(n.node_id)) + ' (' + esc(n.node_id) + ')</option>';
  }).join("");
  if (pt) mvT.value = pt;

  renderRulesList();
  renderNodeInspector();
  renderFollowCard();
  renderEmptyStateBox();
  renderEventCooldowns();
  renderIous();
  renderTicker();
  updateFocusHud();
  syncTown3D();
  renderFallback2D();
}

document.getElementById("cors-close-btn").addEventListener("click", function(){ showCorsBanner(false); });
document.getElementById("follow-card").addEventListener("click", function(ev){
  if (ev.target.closest('[data-action="unfollow"]')) setFollow(null);
});
document.getElementById("t-fallback").addEventListener("click", function(ev){
  var btn = ev.target.closest("[data-node-id]");
  if (btn) selectNode(btn.getAttribute("data-node-id"));
});
document.getElementById("t-retry-3d").addEventListener("click", function(){
  var btn = document.getElementById("t-retry-3d");
  btn.disabled = true; btn.textContent = "加载中...";
  ensureThreeAndInit();
  setTimeout(function(){ btn.disabled = false; btn.textContent = "重试加载 3D"; }, 2500);
});
document.getElementById("drawer-toggle").addEventListener("click", function(){ document.getElementById("drawer").classList.toggle("open"); });
document.getElementById("drawer-close").addEventListener("click", function(){ document.getElementById("drawer").classList.remove("open"); });
document.getElementById("t-reset-cam").addEventListener("click", resetTownCamera);

var rulesPanelEl = document.getElementById("rules-panel");
var rulesToggleBtn = document.getElementById("rules-toggle");
function setRulesOpen(open){
  if (!rulesPanelEl || !rulesToggleBtn) return;
  rulesPanelEl.hidden = !open;
  rulesToggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
  rulesToggleBtn.classList.toggle("active", open);
}
rulesToggleBtn.addEventListener("click", function(){ setRulesOpen(rulesPanelEl.hidden); });
document.getElementById("rules-close").addEventListener("click", function(){ setRulesOpen(false); });

var tlToggleBtn = document.getElementById("timeline-toggle");
var tlListEl = document.getElementById("timeline-list");
tlToggleBtn.addEventListener("click", function(){
  var open = tlListEl.hidden;
  tlListEl.hidden = !open;
  tlToggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
});

document.getElementById("pal-morning").addEventListener("click", function(){ applyPalette("morning"); });
document.getElementById("pal-dusk").addEventListener("click", function(){ applyPalette("dusk"); });
document.getElementById("pal-night").addEventListener("click", function(){ applyPalette("night"); });

var tabs = document.querySelectorAll(".tab");
for (var ti = 0; ti < tabs.length; ti++){
  tabs[ti].addEventListener("click", function(){
    for (var j = 0; j < tabs.length; j++) tabs[j].classList.remove("active");
    var panes = document.querySelectorAll(".pane");
    for (var k = 0; k < panes.length; k++) panes[k].classList.remove("active");
    this.classList.add("active");
    document.getElementById(this.dataset.pane).classList.add("active");
  });
}

document.getElementById("btn-move").addEventListener("click", function(){
  var cid = document.getElementById("mv-char").value;
  var to = document.getElementById("mv-to").value;
  if (!cid || !to) { setToast("t-mv-toast", "请选择居民与目标节点", true); return; }
  apiPost(TOWN_API + "/api/world/move", { char_id:cid, to_node:to }, "t-mv-toast", "移动成功", this);
});
document.getElementById("btn-newcomer").addEventListener("click", function(){
  var nid = document.getElementById("nc-id").value.trim();
  var role = document.getElementById("nc-role").value.trim();
  if (!nid || !role) { setToast("t-mv-toast", "请输入新人 ID 与角色", true); return; }
  apiPost(TOWN_API + "/api/world/newcomer", { char_id:nid, role:role }, "t-mv-toast", "新人入谷", this);
});
document.getElementById("btn-ev-trigger").addEventListener("click", function(){
  apiPost(TOWN_API + "/api/world/event", { event_id:document.getElementById("ev-id").value, action:"trigger" }, "t-ev-toast", "已触发", this);
});
document.getElementById("btn-ev-resolve").addEventListener("click", function(){
  apiPost(TOWN_API + "/api/world/event", { event_id:document.getElementById("ev-id").value, action:"resolve" }, "t-ev-toast", "已解除", this);
});
document.getElementById("btn-tick").addEventListener("click", function(){
  apiPost(TOWN_API + "/api/world/tick", {}, "t-ev-toast", "Tick完成", this);
});
document.getElementById("btn-tx").addEventListener("click", function(){
  var raw = document.getElementById("tx-delta").value.trim();
  var delta = Number(raw);
  if (raw === "" || !isFinite(delta) || delta === 0) { setToast("t-tx-toast", "变动数值不能为 0 或非法数字", true); return; }
  apiPost(TOWN_API + "/api/world/tx", { resource_key:document.getElementById("tx-key").value, delta:delta, actor_id:document.getElementById("mv-char").value }, "t-tx-toast", "已入账", this);
});
document.getElementById("btn-iou").addEventListener("click", function(){
  var d = document.getElementById("iou-d").value.trim();
  var c = document.getElementById("iou-c").value.trim();
  var rawAmt = document.getElementById("iou-amt").value.trim();
  var amt = Number(rawAmt);
  var due = document.getElementById("t-due-at").value.trim();
  if (!d || !c || !due) { setToast("t-tx-toast", "请填写欠款人、债权人与到期时间", true); return; }
  if (rawAmt === "" || !isFinite(amt) || amt <= 0) { setToast("t-tx-toast", "欠条金额必须大于 0", true); return; }
  apiPost(TOWN_API + "/api/world/iou", { debtor_id:d, creditor_id:c, resource_key:document.getElementById("tx-key").value, amount:amt, due_at:due }, "t-tx-toast", "欠条已登记", this);
});
document.getElementById("btn-act").addEventListener("click", function(){
  var txt = document.getElementById("act-text").value.trim();
  if (!txt) { setToast("t-say-toast", "请输入行动或台词内容", true); return; }
  apiPost(TOWN_API + "/api/world/act", { actor_id:document.getElementById("mv-char").value, node_id:selectedNodeId, text:txt }, "t-say-toast", "已写入日志", this);
});
document.getElementById("btn-gossip").addEventListener("click", function(){
  var txt = document.getElementById("gos-text").value.trim();
  if (!txt) { setToast("t-say-toast", "请输入风声内容", true); return; }
  if (txt.length > 15) { setToast("t-say-toast", "风声不可超过 15 字", true); return; }
  apiPost(TOWN_API + "/api/world/gossip", { author_id:document.getElementById("mv-char").value, node_id:selectedNodeId, text:txt }, "t-say-toast", "风声已挂出", this);
});

var sk = getKey(); if (sk) document.getElementById("t-key").value = sk;
document.getElementById("t-save-key").addEventListener("click", function(){
  var v = document.getElementById("t-key").value.trim();
  try { sessionStorage.setItem(KEY_STORE, v); } catch(e){}
  if (!v) { setToast("t-key-toast", "为空", true); return; }
  if (authConfigured === false) {
    setToast("t-key-toast", "已仅保存在本地 sessionStorage；服务端未在 Cloudflare Worker Secrets 配置 MCP_API_KEY，写操作仍保持只读。", true);
  } else {
    setToast("t-key-toast", "已保存密钥至本地 sessionStorage", false);
  }
});
document.getElementById("t-clear-key").addEventListener("click", function(){
  try { sessionStorage.removeItem(KEY_STORE); } catch(e){}
  document.getElementById("t-key").value = "";
  setToast("t-key-toast", "已清除", false);
});
document.getElementById("t-due-at").value = new Date(Date.now() + 86400000).toISOString();

document.addEventListener("keydown", function(ev){
  if (ev.key === "Escape") {
    var dr = document.getElementById("drawer");
    if (dr && dr.classList.contains("open")) {
      dr.classList.remove("open");
      if (lastDrawerTrigger && lastDrawerTrigger.focus) lastDrawerTrigger.focus();
      return;
    }
    if (rulesPanelEl && !rulesPanelEl.hidden) {
      setRulesOpen(false);
      if (lastRulesTrigger && lastRulesTrigger.focus) lastRulesTrigger.focus();
      return;
    }
    if (!tlListEl.hidden) {
      tlListEl.hidden = true;
      tlToggleBtn.setAttribute("aria-expanded", "false");
      if (lastTimelineTrigger && lastTimelineTrigger.focus) lastTimelineTrigger.focus();
      return;
    }
    if (followCharId) {
      setFollow(null);
      if (lastFollowTrigger && lastFollowTrigger.focus) lastFollowTrigger.focus();
    }
    return;
  }
  if ((ev.key === "r" || ev.key === "R") && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
    var tag = (ev.target && ev.target.tagName) ? ev.target.tagName.toUpperCase() : "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (ev.target && ev.target.isContentEditable)) return;
    resetTownCamera();
  }
});
document.addEventListener("visibilitychange", function(){
  if (document.hidden) stopTownPoll();
  else if (!townOffline) { townPollDelayMs = TOWN_POLL_BASE_MS; fetchTown().then(scheduleNextTownPoll); }
});
window.addEventListener("offline", function(){
  townOffline = true; stopTownPoll(); showCorsBanner(true); updateTownSyncBadge();
});
window.addEventListener("online", function(){
  townOffline = false; townPollDelayMs = TOWN_POLL_BASE_MS; updateTownSyncBadge();
  if (!document.hidden) fetchTown().then(scheduleNextTownPoll);
});
setInterval(updateTownSyncBadge, 5000);
window.addEventListener("load", function(){
  ensureThreeAndInit();
  updateTownSyncBadge();
  fetchAuthStatus();
  fetchTown().then(scheduleNextTownPoll);
});

// Round 63: Deterministic offline 60s 5-frame Replay Sandbox (footprints.slot strictly 0..4)
var dtTrigger = document.getElementById("drawer-toggle");
if (dtTrigger) dtTrigger.addEventListener("click", function(){ lastDrawerTrigger = dtTrigger; });
var rtTrigger = document.getElementById("rules-toggle");
if (rtTrigger) rtTrigger.addEventListener("click", function(){ lastRulesTrigger = rtTrigger; });
var tlTrigger = document.getElementById("tl-toggle");
if (tlTrigger) tlTrigger.addEventListener("click", function(){ lastTimelineTrigger = tlTrigger; });


function stopDemoPlay() {
  demoPlaying = false;
  if (demoTimer) { clearInterval(demoTimer); demoTimer = null; }
  var pb = document.getElementById("demo-play");
  if (pb) pb.textContent = "播放";
}

function renderDemoFrame(idx) {
  var frames = makeDemoFrames();
  demoIdx = Math.max(0, Math.min(frames.length - 1, idx));
  var f = frames[demoIdx];
  var lbl = document.getElementById("demo-frame-label");
  var cap = document.getElementById("demo-caption");
  var scr = document.getElementById("demo-scrubber");
  if (lbl) lbl.textContent = "剧本 " + (demoIdx + 1) + "/" + frames.length + " · " + (demoIdx * 15) + "s";
  if (cap) cap.textContent = f.caption;
  if (scr) scr.value = String(demoIdx);
  renderTownData(f.data);
}

function setDemoMode(on) {
  var btn = document.getElementById("demo-toggle-btn");
  var bar = document.getElementById("demo-bar");
  if (on && !demoMode) {
    liveWorldBackup = worldData;
    demoMode = true;
    stopTownPoll();
    if (btn) { btn.classList.add("active"); btn.setAttribute("aria-pressed", "true"); btn.textContent = "退出剧本回放"; }
    if (bar) bar.classList.add("show");
    renderDemoFrame(0);
  } else if (!on && demoMode) {
    stopDemoPlay();
    demoMode = false;
    clearDemoVisualState();
    if (btn) { btn.classList.remove("active"); btn.setAttribute("aria-pressed", "false"); btn.textContent = "实时 / 剧本回放"; }
    if (bar) bar.classList.remove("show");
    if (liveWorldBackup) renderTownData(liveWorldBackup);
    if (!document.hidden && !townOffline) {
      townPollDelayMs = TOWN_POLL_BASE_MS;
      fetchTown().then(scheduleNextTownPoll);
    }
  }
}

var demoToggleBtn = document.getElementById("demo-toggle-btn");
if (demoToggleBtn) demoToggleBtn.addEventListener("click", function(){ setDemoMode(!demoMode); });
var demoPrevBtn = document.getElementById("demo-prev");
if (demoPrevBtn) demoPrevBtn.addEventListener("click", function(){ stopDemoPlay(); renderDemoFrame(demoIdx - 1); });
var demoNextBtn = document.getElementById("demo-next");
if (demoNextBtn) demoNextBtn.addEventListener("click", function(){ stopDemoPlay(); renderDemoFrame(demoIdx + 1); });
var demoPlayBtn = document.getElementById("demo-play");
if (demoPlayBtn) demoPlayBtn.addEventListener("click", function(){
  if (demoPlaying) { stopDemoPlay(); return; }
  demoPlaying = true;
  demoPlayBtn.textContent = "暂停";
  demoTimer = setInterval(function(){
    var next = (demoIdx + 1) % 5;
    renderDemoFrame(next);
  }, 3000);
});
var demoScrubber = document.getElementById("demo-scrubber");
if (demoScrubber) demoScrubber.addEventListener("input", function(){
  stopDemoPlay();
  renderDemoFrame(Number(demoScrubber.value || 0));
});
if (/[?&]demo=1\b/.test(location.search)) {
  setDemoMode(true);
}
