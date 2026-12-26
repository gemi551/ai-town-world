// AI Town — State rendering, timeline, replay controls, Esc focus return & event bindings
function renderFollowCard(){
var fc = document.getElementById("follow-card");
if (!followCharId || !worldData) { fc.classList.remove("show"); if(typeof updateRelLineFocus==="function")updateRelLineFocus(); return; }
if(typeof updateRelLineFocus==="function")updateRelLineFocus();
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
if (typeof renderSignpostPanel === "function") renderSignpostPanel();
if(typeof openQuickBar==="function")openQuickBar("node",nid,t3d.nodeLabels&&t3d.nodeLabels[nid]);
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
var plS=document.getElementById("planner-strip");
if(plS&&!plS.hidden){closePlanner(true);return;}
var rmD=document.getElementById("rumor-drawer");
if(rmD&&!rmD.hidden){closeRumorProvenance(true);return;}
var qb=document.getElementById("quick-bar");
if(qb&&!qb.hidden){closeQuickBar(true);return;}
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
function setDemoSeed(sk){
curDemoSeed=sk||"storm_flood";
var sbs=document.querySelectorAll(".seed-btn");
for(var i=0;i<sbs.length;i++)sbs[i].classList.toggle("active",sbs[i].getAttribute("data-seed")===curDemoSeed);
if(demoMode){stopDemoPlay();renderDemoFrame(0);}
}
var sbsInit=document.querySelectorAll(".seed-btn");
for(var si=0;si<sbsInit.length;si++){sbsInit[si].addEventListener("click",function(){setDemoSeed(this.getAttribute("data-seed"));});}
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
// Round 62: Quick Action Bar (4 slots + dry_run) & Rumor Provenance Drawer
function closeQuickBar(restore){var b=document.getElementById("quick-bar");if(b)b.hidden=true;if(restore&&lastQuickTrigger&&lastQuickTrigger.focus)lastQuickTrigger.focus();}
function closeRumorProvenance(restore){var d=document.getElementById("rumor-drawer");if(d)d.hidden=true;if(restore&&lastProvenanceTrigger&&lastProvenanceTrigger.focus)lastProvenanceTrigger.focus();}
function setQaDryrun(txt,warn){var el=document.getElementById("qa-dryrun");if(!el)return;el.textContent=txt||"";el.classList.toggle("warn",!!warn);}
function openQuickBar(mode,targetId,trig){
var b=document.getElementById("quick-bar");if(!b||!worldData)return;
quickCtx={mode:mode,id:targetId};if(trig)lastQuickTrigger=trig;
document.getElementById("quick-title").textContent=mode==="char"?("居民快捷 · "+charName(targetId)):("节点快捷 · "+nodeZh(targetId));
var fromN=mode==="char"?(((worldData.characters||[]).find(function(x){return x.char_id===targetId;})||{}).current_node||"n_plaza"):selectedNodeId;
var toN=mode==="char"?(((worldData.characters||[]).find(function(x){return x.char_id===targetId;})||{}).target_node_id||"n_ford"):targetId;
var dr=dryRunRoute(fromN,toN,worldData);
setQaDryrun(dr.text,!dr.reachable||dr.blockedFord);
var acts=mode==="char"?[
["跟拍",function(){setFollow(targetId);if(typeof updateRelLineFocus==="function")updateRelLineFocus();}],
["查契约",function(){var io=(worldData.ious||[]).find(function(x){return x.debtor_id===targetId||x.creditor_id===targetId;});setQaDryrun(io?("契约 "+(io.tx_id||io.id)+" · 抵押:"+ (io.collateral||"无")+" · 期限seq#"+(io.due_seq||"-")):"当前无关联欠条/契约",false);}],
["预检/规划",function(){var r=dryRunRoute(fromN,toN,worldData);setQaDryrun(r.text,!r.reachable||r.blockedFord);if(typeof showIntentPreview==="function")showIntentPreview(targetId,toN,600);if(typeof openPlanner==="function")openPlanner(targetId,toN,document.getElementById("qa-3"));}],
["自由输入",function(){document.getElementById("drawer").classList.add("open");var t=document.querySelector('[data-pane="pane-say"]');if(t)t.click();closeQuickBar(false);}]
]:[
["投纸条",function(){if(!worldData.rumors)worldData.rumors=[];var s="本地纸条@"+nodeZh(targetId).slice(0,5);worldData.rumors.push({id:"loc-"+Date.now(),author_id:"c_zhou",source_id:"c_zhou",distortion:0.08,seq:++lastLogSeq,ttl_min:30,kind:"whisper",summary:s.slice(0,15)});syncTown3D();setQaDryrun(authConfigured===false?"本地沙盒已投递纸条（未写后端）":"已投递纸条",false);}],
["辟谣",function(){var rm=(worldData.rumors||[])[0];if(rm){rm.kind="refute";rm.distortion=0;rm.summary="已核实辟谣".slice(0,15);syncTown3D();}setQaDryrun("已标记辟谣（本地预览）",false);}],
["议事/规划",function(){setQaDryrun("已开启动作链 @ "+nodeZh(targetId)+"（"+(dr.rules.join("/")||"无冲突")+"）",false);if(typeof openPlanner==="function")openPlanner(followCharId||"c_chen",targetId,document.getElementById("qa-3"));}],
["自由输入",function(){document.getElementById("drawer").classList.add("open");var t=document.querySelector('[data-pane="pane-say"]');if(t)t.click();closeQuickBar(false);}]
];
for(var i=0;i<4;i++){(function(idx){var btn=document.getElementById("qa-"+(idx+1));if(btn){btn.textContent=acts[idx][0];btn._qaFn=acts[idx][1];}})(i);}
b.hidden=false;
}
function openRumorProvenance(charId,trig){
var d=document.getElementById("rumor-drawer"),m=rumorMetaByChar[charId];if(!d||!m)return;
if(trig)lastProvenanceTrigger=trig;
var dist=Math.round((Number(m.distortion||0))*100);
var kZh=RUMOR_KIND_ZH[m.kind]||m.kind||"耳语";
document.getElementById("rm-head").textContent=m.type==="encounter"?"照面冲突溯源":"风声溯源 · "+kZh;
document.getElementById("rm-summary").textContent=String(m.summary||"").slice(0,15);
document.getElementById("rm-grid").innerHTML=
'<div class="rm-kv"><span>来源</span><strong>'+esc(charName(m.source_id||m.author_id))+'</strong></div>'+
'<div class="rm-kv"><span>失真度</span><strong>'+dist+'%</strong></div>'+
'<div class="rm-kv"><span>类型</span><strong>'+esc(kZh)+'</strong></div>'+
'<div class="rm-kv"><span>seq / TTL</span><strong>#'+esc(m.seq||"-")+' · '+esc(m.ttl_min||30)+'m</strong></div>';
d.hidden=false;
}
for(var qi=1;qi<=4;qi++){(function(k){var el=document.getElementById("qa-"+k);if(el)el.addEventListener("click",function(){if(el._qaFn)el._qaFn();});})(qi);}
var qcBtn=document.getElementById("quick-close");if(qcBtn)qcBtn.addEventListener("click",function(){closeQuickBar(true);});
var rmcBtn=document.getElementById("rumor-close");if(rmcBtn)rmcBtn.addEventListener("click",function(){closeRumorProvenance(true);});
var fcWrap=document.getElementById("follow-card");
if(fcWrap)fcWrap.addEventListener("click",function(ev){if(followCharId&&!ev.target.closest("button"))openQuickBar("char",followCharId,fcWrap);});

(function wireSignposts(){
  var pb = document.getElementById("signpost-place-btn");
  var inp = document.getElementById("signpost-text");
  var toast = document.getElementById("signpost-toast");
  var list = document.getElementById("signpost-list");
  if (pb && inp) {
    pb.addEventListener("click", function(){
      if (typeof placeSignpost !== "function") return;
      var res = placeSignpost(selectedNodeId, inp.value);
      if (toast) {
        toast.className = res.ok ? "toast" : "toast err";
        toast.textContent = res.ok ? ("已插路牌：" + nodeZh(res.nodeId) + "「" + res.text + "」") : res.error;
      }
      if (res.ok) inp.value = "";
    });
  }
  if (list) {
    list.addEventListener("click", function(ev){
      var btn = ev.target.closest("[data-rm-sign]");
      if (!btn || typeof removeSignpost !== "function") return;
      var nid = btn.getAttribute("data-rm-sign");
      if (removeSignpost(nid) && toast) {
        toast.className = "toast";
        toast.textContent = "已移除路牌：" + nodeZh(nid);
      }
    });
  }
  if (typeof renderSignpostPanel === "function") renderSignpostPanel();
})();
