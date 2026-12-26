// AI Town — State loop, replay controls, Esc focus return & event bindings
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
  if (typeof renderSignpostPanel === "function") renderSignpostPanel();
  if (typeof openQuickBar === "function") openQuickBar("node", nid, t3d.nodeLabels && t3d.nodeLabels[nid]);
}
function renderTownData(data){
  worldData = data;
  if (typeof applySandboxOverlays === "function") applySandboxOverlays(worldData);
  if (typeof data.auth_configured === "boolean") { authConfigured = data.auth_configured; applyReadonlyGuard(); }
  var river = Number(data.river_level || 0), activeEv = (data.events_runtime || [])[0] || null;
  var rp = document.getElementById("t-river-hud");
  rp.textContent = river >= 1 ? "河水位 1 · 易淹浅滩已淹没" : "河水位 0 · 平稳";
  rp.classList.toggle("flood", river >= 1);
  document.getElementById("t-lamp-hud").innerHTML = '设施 <span class="lamp ' + esc(data.infra_lamp || "ok") + '">' + esc(data.infra_lamp || "ok") + '</span>';
  var sp = document.getElementById("t-spot-hud");
  if (activeEv) {
    sp.style.display = "inline-flex";
    sp.textContent = "焦点：" + (activeEv.spotlight_text || activeEv.event_id);
    sp.classList.toggle("r-custom-focus", activeEv.event_id === "r_custom" || activeEv.id === "r_custom");
  } else { sp.style.display = "none"; sp.classList.remove("r-custom-focus"); }
  document.getElementById("t-res-mini").innerHTML = (data.resources || []).map(function(r){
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
  if (pendingDeepNode) {
    var nd = pendingDeepNode; pendingDeepNode = null;
    if (NODE_POS[nd] && (data.map_nodes || []).some(function(n){ return n.node_id === nd; })) selectNode(nd);
  }
  if (pendingDeepChar) {
    var ch = pendingDeepChar; pendingDeepChar = null;
    if ((data.characters || []).some(function(c){ return c.char_id === ch; })) setFollow(ch);
  }
}
function setRulesOpen(open){
  if (!rulesPanelEl || !rulesToggleBtn) return;
  rulesPanelEl.hidden = !open;
  rulesToggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
  rulesToggleBtn.classList.toggle("active", open);
}
function stopDemoPlay(){
  demoPlaying = false;
  if (demoTimer) { clearInterval(demoTimer); demoTimer = null; }
  var pb = document.getElementById("demo-play");
  if (pb) pb.textContent = "播放";
}
function renderDemoFrame(idx){
  var frames = makeDemoFrames();
  demoIdx = Math.max(0, Math.min(frames.length - 1, idx));
  var f = frames[demoIdx];
  var lbl = document.getElementById("demo-frame-label"), cap = document.getElementById("demo-caption"), scr = document.getElementById("demo-scrubber");
  if (lbl) lbl.textContent = "剧本 " + (demoIdx + 1) + "/" + frames.length + " · " + (demoIdx * 15) + "s";
  if (cap) cap.textContent = f.caption;
  if (scr) scr.value = String(demoIdx);
  renderTownData(f.data);
  if (typeof renderSandboxEdPanel === "function") renderSandboxEdPanel();
}
function setDemoMode(on){
  var btn = document.getElementById("demo-toggle-btn"), bar = document.getElementById("demo-bar");
  if (on && !demoMode) {
    liveWorldBackup = worldData; demoMode = true; stopTownPoll();
    if (btn) { btn.classList.add("active"); btn.setAttribute("aria-pressed", "true"); btn.textContent = "退出剧本回放"; }
    if (bar) bar.classList.add("show");
    renderDemoFrame(0);
  } else if (!on && demoMode) {
    stopDemoPlay(); demoMode = false; clearDemoVisualState();
    if (btn) { btn.classList.remove("active"); btn.setAttribute("aria-pressed", "false"); btn.textContent = "实时 / 剧本回放"; }
    if (bar) bar.classList.remove("show");
    if (liveWorldBackup) renderTownData(liveWorldBackup);
    if (!document.hidden && !townOffline) { townPollDelayMs = TOWN_POLL_BASE_MS; fetchTown().then(scheduleNextTownPoll); }
  }
}
function setDemoSeed(sk){
  curDemoSeed = sk || "storm_flood";
  var sbs = document.querySelectorAll(".seed-btn");
  for (var i = 0; i < sbs.length; i++) sbs[i].classList.toggle("active", sbs[i].getAttribute("data-seed") === curDemoSeed);
  if (demoMode) { stopDemoPlay(); renderDemoFrame(0); }
}
function openQuickBar(mode, targetId, trig){
  var b=document.getElementById("quick-bar");if(!b)return;
  quickCtx={mode:mode,id:targetId};if(trig)lastQuickTrigger=trig;
  var isC=mode==="char",nm=(isC?(typeof charName==="function"?charName(targetId):""):(typeof nodeZh==="function"?nodeZh(targetId):""))||targetId||"未知";
  var qt=document.getElementById("quick-title");if(qt)qt.textContent=(isC?"居民快捷 · ":"节点快捷 · ")+nm;
  var sEl=b.querySelector&&b.querySelector(".qb-summary");
  if(!sEl&&document.createElement){sEl=document.createElement("div");sEl.className="qb-summary";var qg=b.querySelector&&b.querySelector(".qa-grid");qg&&b.insertBefore?b.insertBefore(sEl,qg):b.appendChild&&b.appendChild(sEl);}
  if(!worldData){
    b.classList&&b.classList.add("is-offline");
    if(sEl)sEl.textContent="离线预览 · "+nm+" · 当前未连接后端";
    if(typeof setQaDryrun==="function")setQaDryrun("离线只读预览 · 未连接后端",false);
    for(var k=1;k<=4;k++){var qb=document.getElementById("qa-"+k);if(qb){qb.disabled=true;qb._qaFn=null;}}
    b.hidden=false;return;
  }
  b.classList&&b.classList.remove("is-offline");
  var cs=worldData.characters||[],ch=isC?(cs.find(function(x){return x&&x.char_id===targetId;})||{}):null;
  var fromN=isC?(ch.current_node||"n_plaza"):selectedNodeId,toN=isC?(ch.target_node_id||"n_ford"):targetId;
  var dr=dryRunRoute(fromN,toN,worldData);
  if(sEl){
    var lp = worldData.infra_lamp === "ok" ? "灯亮" : "停电/偏暗";
    var lc = isC ? ("位置:" + (nodeZh(ch.current_node || "n_plaza") || "未知")) : ("住户:" + (cs.filter(function(x){ return x && x.current_node === targetId; }).map(function(x){ return charName(x.char_id) || x.char_id; }).join("/") || "暂无"));
    var ev=isC&&(worldData.events||worldData.logs||[]).find(function(e){return e&&(e.char_id===targetId||e.actor_id===targetId);});
    var ac=isC?(ch.intent_label||(ev&&(ev.summary||ev.title))||"空闲"):((dr.blockedFord||worldData.ford_blocked||worldData.river_level>0.6)?"漫水受阻":"正常");
    sEl.textContent = nm + " · " + lc + " · " + lp + " · " + ac;
  }
  setQaDryrun(dr.text, !dr.reachable || dr.blockedFord);
  var acts = mode === "char" ? [
    ["跟拍", function(){ setFollow(targetId); if (typeof updateRelLineFocus === "function") updateRelLineFocus(); }],
    ["查契约", function(){ var io = (worldData.ious || []).find(function(x){ return x.debtor_id === targetId || x.creditor_id === targetId; }); setQaDryrun(io ? ("契约 " + (io.tx_id || io.id) + " · 抵押:" + (io.collateral || "无") + " · 期限seq#" + (io.due_seq || "-")) : "当前无关联欠条/契约", false); }],
    ["预检/规划", function(){ var r = dryRunRoute(fromN, toN, worldData); setQaDryrun(r.text, !r.reachable || r.blockedFord); if (typeof showIntentPreview === "function") showIntentPreview(targetId, toN, 600); if (typeof openPlanner === "function") openPlanner(targetId, toN, document.getElementById("qa-3")); }],
    ["自由输入", function(){ document.getElementById("drawer").classList.add("open"); var t = document.querySelector('[data-pane="pane-say"]'); if (t) t.click(); closeQuickBar(false); }]
  ] : [
    ["投纸条", function(){ if (!worldData.rumors) worldData.rumors = []; var s = "本地纸条@" + nodeZh(targetId).slice(0, 5); worldData.rumors.push({ id: "loc-" + Date.now(), author_id: "c_zhou", source_id: "c_zhou", distortion: 0.08, seq: ++lastLogSeq, ttl_min: 30, kind: "whisper", summary: s.slice(0, 15) }); syncTown3D(); setQaDryrun(authConfigured === false ? "本地沙盒已投递纸条（未写后端）" : "已投递纸条", false); }],
    ["辟谣", function(){ var rm = (worldData.rumors || [])[0]; if (rm) { rm.kind = "refute"; rm.distortion = 0; rm.summary = "已核实辟谣".slice(0, 15); syncTown3D(); } setQaDryrun("已标记辟谣（本地预览）", false); }],
    ["议事/规划", function(){ setQaDryrun("已开启动作链 @ " + nodeZh(targetId) + "（" + (dr.rules.join("/") || "无冲突") + "）", false); if (typeof openPlanner === "function") openPlanner(followCharId || "c_chen", targetId, document.getElementById("qa-3")); }],
    ["自由输入", function(){ document.getElementById("drawer").classList.add("open"); var t = document.querySelector('[data-pane="pane-say"]'); if (t) t.click(); closeQuickBar(false); }]
  ];
  for (var i = 0; i < 4; i++) { (function(idx){ var btn = document.getElementById("qa-" + (idx + 1)); if (btn) { btn.disabled = false; btn.textContent = acts[idx][0]; btn._qaFn = acts[idx][1]; } })(i); }
  b.hidden = false;
}

document.getElementById("cors-close-btn").addEventListener("click", function(){ showCorsBanner(false); });
if (typeof wireFollowCard === "function") wireFollowCard();
document.getElementById("t-fallback").addEventListener("click", function(ev){ var btn = ev.target.closest("[data-node-id]"); if (btn) selectNode(btn.getAttribute("data-node-id")); });
document.getElementById("t-retry-3d").addEventListener("click", function(){
  var btn = document.getElementById("t-retry-3d"); btn.disabled = true; btn.textContent = "加载中...";
  ensureThreeAndInit(); setTimeout(function(){ btn.disabled = false; btn.textContent = "重试加载 3D"; }, 2500);
});
var dtTrigger = document.getElementById("drawer-toggle");
if (dtTrigger) dtTrigger.addEventListener("click", function(){ lastDrawerTrigger = dtTrigger; document.getElementById("drawer").classList.toggle("open"); });
document.getElementById("drawer-close").addEventListener("click", function(){ document.getElementById("drawer").classList.remove("open"); });
document.getElementById("t-reset-cam").addEventListener("click", resetTownCamera);
var rulesPanelEl = document.getElementById("rules-panel"), rulesToggleBtn = document.getElementById("rules-toggle");
rulesToggleBtn.addEventListener("click", function(){ lastRulesTrigger = rulesToggleBtn; setRulesOpen(rulesPanelEl.hidden); });
document.getElementById("rules-close").addEventListener("click", function(){ setRulesOpen(false); });
var tlToggleBtn = document.getElementById("timeline-toggle"), tlListEl = document.getElementById("timeline-list");
tlToggleBtn.addEventListener("click", function(){ lastTimelineTrigger = tlToggleBtn; var open = tlListEl.hidden; tlListEl.hidden = !open; tlToggleBtn.setAttribute("aria-expanded", open ? "true" : "false"); });
document.getElementById("pal-morning").addEventListener("click", function(){ applyPalette("morning"); });
document.getElementById("pal-dusk").addEventListener("click", function(){ applyPalette("dusk"); });
document.getElementById("pal-night").addEventListener("click", function(){ applyPalette("night"); });
var wpBtns = document.querySelectorAll(".weather-pill");
for (var wi = 0; wi < wpBtns.length; wi++) { wpBtns[wi].addEventListener("click", function(){ if (typeof applyWeatherPreset === "function") applyWeatherPreset(this.getAttribute("data-weather")); }); }
var tabs = document.querySelectorAll(".tab");
for (var ti = 0; ti < tabs.length; ti++) {
  tabs[ti].addEventListener("click", function(){
    for (var j = 0; j < tabs.length; j++) tabs[j].classList.remove("active");
    var panes = document.querySelectorAll(".pane");
    for (var k = 0; k < panes.length; k++) panes[k].classList.remove("active");
    this.classList.add("active"); document.getElementById(this.dataset.pane).classList.add("active");
  });
}
document.getElementById("btn-move").addEventListener("click", function(){
  var cid = document.getElementById("mv-char").value, to = document.getElementById("mv-to").value;
  if (!cid || !to) { setToast("t-mv-toast", "请选择居民与目标节点", true); return; }
  apiPost(TOWN_API + "/api/world/move", { char_id: cid, to_node: to }, "t-mv-toast", "移动成功", this);
});
document.getElementById("btn-newcomer").addEventListener("click", function(){
  var nid = document.getElementById("nc-id").value.trim(), role = document.getElementById("nc-role").value.trim();
  if (!nid || !role) { setToast("t-mv-toast", "请输入新人 ID 与角色", true); return; }
  apiPost(TOWN_API + "/api/world/newcomer", { char_id: nid, role: role }, "t-mv-toast", "新人入谷", this);
});
document.getElementById("btn-ev-trigger").addEventListener("click", function(){ apiPost(TOWN_API + "/api/world/event", { event_id: document.getElementById("ev-id").value, action: "trigger" }, "t-ev-toast", "已触发", this); });
document.getElementById("btn-ev-resolve").addEventListener("click", function(){ apiPost(TOWN_API + "/api/world/event", { event_id: document.getElementById("ev-id").value, action: "resolve" }, "t-ev-toast", "已解除", this); });
document.getElementById("btn-tick").addEventListener("click", function(){ apiPost(TOWN_API + "/api/world/tick", {}, "t-ev-toast", "Tick完成", this); });
document.getElementById("btn-tx").addEventListener("click", function(){
  var raw = document.getElementById("tx-delta").value.trim(), delta = Number(raw);
  if (raw === "" || !isFinite(delta) || delta === 0) { setToast("t-tx-toast", "变动数值不能为 0 或非法数字", true); return; }
  apiPost(TOWN_API + "/api/world/tx", { resource_key: document.getElementById("tx-key").value, delta: delta, actor_id: document.getElementById("mv-char").value }, "t-tx-toast", "已入账", this);
});
document.getElementById("btn-iou").addEventListener("click", function(){
  var d = document.getElementById("iou-d").value.trim(), c = document.getElementById("iou-c").value.trim();
  var rawAmt = document.getElementById("iou-amt").value.trim(), amt = Number(rawAmt), due = document.getElementById("t-due-at").value.trim();
  if (!d || !c || !due) { setToast("t-tx-toast", "请填写欠款人、债权人与到期时间", true); return; }
  if (rawAmt === "" || !isFinite(amt) || amt <= 0) { setToast("t-tx-toast", "欠条金额必须大于 0", true); return; }
  apiPost(TOWN_API + "/api/world/iou", { debtor_id: d, creditor_id: c, resource_key: document.getElementById("tx-key").value, amount: amt, due_at: due }, "t-tx-toast", "欠条已登记", this);
});
document.getElementById("btn-act").addEventListener("click", function(){
  var txt = document.getElementById("act-text").value.trim();
  if (!txt) { setToast("t-say-toast", "请输入行动或台词内容", true); return; }
  apiPost(TOWN_API + "/api/world/act", { actor_id: document.getElementById("mv-char").value, node_id: selectedNodeId, text: txt }, "t-say-toast", "已写入日志", this);
});
document.getElementById("btn-gossip").addEventListener("click", function(){
  var txt = document.getElementById("gos-text").value.trim();
  if (!txt) { setToast("t-say-toast", "请输入风声内容", true); return; }
  if (txt.length > 15) { setToast("t-say-toast", "风声不可超过 15 字", true); return; }
  apiPost(TOWN_API + "/api/world/gossip", { author_id: document.getElementById("mv-char").value, node_id: selectedNodeId, text: txt }, "t-say-toast", "风声已挂出", this);
});
var sk = getKey(); if (sk) document.getElementById("t-key").value = sk;
document.getElementById("t-save-key").addEventListener("click", function(){
  var v = document.getElementById("t-key").value.trim();
  try { sessionStorage.setItem(KEY_STORE, v); } catch (e) {}
  if (!v) { setToast("t-key-toast", "为空", true); return; }
  setToast("t-key-toast", authConfigured === false ? "已保存在本地 sessionStorage（当前为自由漫游 · 晨光小镇本地沙盒模式）。" : "已保存密钥至本地 sessionStorage", false);
});
document.getElementById("t-clear-key").addEventListener("click", function(){
  try { sessionStorage.removeItem(KEY_STORE); } catch (e) {}
  document.getElementById("t-key").value = ""; setToast("t-key-toast", "已清除", false);
});
document.getElementById("t-due-at").value = new Date(Date.now() + 86400000).toISOString();
document.addEventListener("keydown", function(ev){
  if (ev.key === "Escape") {
    var sm = document.getElementById("snap-modal"); if (sm && !sm.hidden) { sm.hidden = true; return; }
    var dr = document.getElementById("drawer"); if (dr && dr.classList.contains("open")) { dr.classList.remove("open"); if (lastDrawerTrigger && lastDrawerTrigger.focus) lastDrawerTrigger.focus(); return; }
    if (rulesPanelEl && !rulesPanelEl.hidden) { setRulesOpen(false); if (lastRulesTrigger && lastRulesTrigger.focus) lastRulesTrigger.focus(); return; }
    if (!tlListEl.hidden) { tlListEl.hidden = true; tlToggleBtn.setAttribute("aria-expanded", "false"); if (lastTimelineTrigger && lastTimelineTrigger.focus) lastTimelineTrigger.focus(); return; }
    var plS = document.getElementById("planner-strip"); if (plS && !plS.hidden) { closePlanner(true); return; }
    var rmD = document.getElementById("rumor-drawer"); if (rmD && !rmD.hidden) { closeRumorProvenance(true); return; }
    var qb = document.getElementById("quick-bar"); if (qb && !qb.hidden) { closeQuickBar(true); return; }
    if (followCharId) { setFollow(null); if (lastFollowTrigger && lastFollowTrigger.focus) lastFollowTrigger.focus(); }
    return;
  }
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  var tag = (ev.target && ev.target.tagName) ? ev.target.tagName.toUpperCase() : "";
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (ev.target && ev.target.isContentEditable)) return;
  if (ev.key === "r" || ev.key === "R") { resetTownCamera(); return; }
  if (ev.key >= "1" && ev.key <= "9") {
    var nKeys = ["n_plaza","n_pump","n_gen","n_granary","n_bridge","n_ford","n_mill","n_house_a","n_house_b"];
    var targetN = nKeys[Number(ev.key) - 1];
    if (targetN && NODE_POS[targetN]) selectNode(targetN);
    return;
  }
  if (ev.key === "[" || ev.key === "]") {
    var chars = (worldData && Array.isArray(worldData.characters)) ? worldData.characters : [];
    if (!chars.length) return;
    var curI = chars.findIndex(function(c){ return c.char_id === followCharId; });
    var nextI = ev.key === "]" ? (curI + 1) % chars.length : (curI <= 0 ? chars.length - 1 : curI - 1);
    setFollow(chars[nextI].char_id);
    return;
  }
  if (ev.code === "Space" || ev.key === " ") {
    ev.preventDefault();
    var pb = document.getElementById("demo-play");
    if (demoMode && pb) pb.click();
  }
});
document.addEventListener("visibilitychange", function(){
  if (document.hidden) stopTownPoll();
  else if (!townOffline) { townPollDelayMs = TOWN_POLL_BASE_MS; fetchTown().then(scheduleNextTownPoll); }
});
window.addEventListener("offline", function(){ townOffline = true; stopTownPoll(); showCorsBanner(true); updateTownSyncBadge(); });
window.addEventListener("online", function(){ townOffline = false; townPollDelayMs = TOWN_POLL_BASE_MS; updateTownSyncBadge(); if (!document.hidden) fetchTown().then(scheduleNextTownPoll); });
setInterval(updateTownSyncBadge, 5000);
window.addEventListener("load", function(){ ensureThreeAndInit(); updateTownSyncBadge(); fetchAuthStatus(); fetchTown().then(scheduleNextTownPoll); });
var sbsInit = document.querySelectorAll(".seed-btn");
for (var si = 0; si < sbsInit.length; si++) { sbsInit[si].addEventListener("click", function(){ setDemoSeed(this.getAttribute("data-seed")); }); }
var demoToggleBtn = document.getElementById("demo-toggle-btn");
if (demoToggleBtn) demoToggleBtn.addEventListener("click", function(){ setDemoMode(!demoMode); });
var demoPrevBtn = document.getElementById("demo-prev");
if (demoPrevBtn) demoPrevBtn.addEventListener("click", function(){ stopDemoPlay(); renderDemoFrame(demoIdx - 1); });
var demoNextBtn = document.getElementById("demo-next");
if (demoNextBtn) demoNextBtn.addEventListener("click", function(){ stopDemoPlay(); renderDemoFrame(demoIdx + 1); });
var demoSpeed = 1;
function demoIntervalMs(){ var base = (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) ? 4500 : 3000; return Math.round(base / (demoSpeed || 1)); }
function startDemoTimer(){ if (demoTimer) { clearInterval(demoTimer); demoTimer = null; } demoTimer = setInterval(function(){ renderDemoFrame((demoIdx + 1) % 5); }, demoIntervalMs()); }
var demoPlayBtn = document.getElementById("demo-play");
if (demoPlayBtn) demoPlayBtn.addEventListener("click", function(){
  if (demoPlaying) { stopDemoPlay(); return; }
  demoPlaying = true; demoPlayBtn.textContent = "暂停";
  startDemoTimer();
});
var demoSpeedSel = document.getElementById("demo-speed");
if (demoSpeedSel) demoSpeedSel.addEventListener("change", function(){
  var v = Number(demoSpeedSel.value); demoSpeed = (v === 0.5 || v === 1 || v === 2) ? v : 1;
  if (demoPlaying) startDemoTimer();
});
var demoBranchBtn = document.getElementById("demo-branch-btn");
if (demoBranchBtn) demoBranchBtn.addEventListener("click", function(){ if (typeof exportBranchSnapshot === "function") exportBranchSnapshot(); });
function resetRehearsalState(){
  if (typeof setCustomSandboxState === "function") setCustomSandboxState([], [], {}, null, {});
  if (typeof cancelPlan === "function") cancelPlan();
  if (typeof getSignposts === "function" && typeof removeSignpost === "function") Object.keys(getSignposts()).forEach(function(n){ removeSignpost(n); });
  ["ed-ev-title","ed-ev-bc","ed-obs-text"].forEach(function(id){ var e = document.getElementById(id); if (e) e.value = ""; });
  var fi = document.getElementById("ed-ev-flood"), fr = document.getElementById("ed-ev-frame");
  if (fi) fi.checked = false; if (fr) fr.value = "2";
  stopDemoPlay();
  if (demoMode) renderDemoFrame(0); else if (worldData) renderTownData(worldData);
  if (typeof renderSandboxEdPanel === "function") renderSandboxEdPanel();
  if (typeof renderSignpostPanel === "function") renderSignpostPanel();
  var ts = document.getElementById("ed-toast"); if (ts) { ts.className = "toast"; ts.textContent = "已重置演练态，回到基准帧 0"; }
  var cap = document.getElementById("demo-caption"); if (cap) cap.textContent = "已重置演练态 · 基准帧 0";
}
var demoResetBtn = document.getElementById("demo-reset-btn");
if (demoResetBtn) demoResetBtn.addEventListener("click", function(){ if (typeof resetRehearsalState === "function") resetRehearsalState(); });
var demoScrubber = document.getElementById("demo-scrubber");
if (demoScrubber) demoScrubber.addEventListener("input", function(){ stopDemoPlay(); renderDemoFrame(Number(demoScrubber.value || 0)); });
var _qs = (typeof URLSearchParams === "function") ? new URLSearchParams(location.search) : null;
var pendingDeepNode = _qs ? _qs.get("node") : null;
var pendingDeepChar = _qs ? _qs.get("char") : null;
if (_qs && _qs.get("demo") === "1") setDemoMode(true);
for (var qi = 1; qi <= 4; qi++) { (function(k){ var el = document.getElementById("qa-" + k); if (el) el.addEventListener("click", function(){ if (el._qaFn) el._qaFn(); }); })(qi); }
var qcBtn = document.getElementById("quick-close"); if (qcBtn) qcBtn.addEventListener("click", function(){ closeQuickBar(true); });
var rmcBtn = document.getElementById("rumor-close"); if (rmcBtn) rmcBtn.addEventListener("click", function(){ closeRumorProvenance(true); });
if (typeof wireSignposts === "function") wireSignposts();
if (typeof wireSnapshotUI === "function") wireSnapshotUI();
if (typeof wireSandboxEd === "function") wireSandboxEd();
