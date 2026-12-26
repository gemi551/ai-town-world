var $id=function(x){return document.getElementById(x);};
var lastRtBoardMsgs = {};
var lastRtBoardData = null;
function rtFocusTopicSeats(cardId){
if (typeof rtHighlightTopicSeats !== "function") return;
if (!cardId) { rtHighlightTopicSeats(null, 0); return; }
var msgs = lastRtBoardMsgs[cardId] || [];
var roleMap = {};
msgs.forEach(function(m){
if (!m) return;
if (m.role) roleMap[m.role] = true;
else if (typeof RT_SEATS !== "undefined") {
RT_SEATS.forEach(function(s){
if (String(m.author || "").indexOf(s.name) >= 0) roleMap[s.role] = true;
});
}
});
rtHighlightTopicSeats(Object.keys(roleMap), 5000);
}
$id("reply-form").addEventListener("submit", function(e){
e.preventDefault();
var btn = this.querySelector('button[type="submit"]');
withBtnLock(btn, async function(){
var toast = $id("reply-toast"), seat = currentSeat();
var res = await rtPost("/api/board/reply", {
card_id: $id("active-topic").value, role: seat.role, author: seat.name,
kind: $id("reply-kind").value, content: $id("reply-content").value.trim(),
raw_code: $id("reply-raw-code").value.trim() || undefined,
idempotency_key: "web-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8)
});
if (!res.ok) { toast.className = "toast err"; toast.textContent = "发送失败：" + res.errorMsg; return; }
toast.className = "toast"; toast.textContent = res.data.duplicate ? "已去重" : "已发布 seq #" + (res.data.message && res.data.message.seq);
$id("reply-content").value = ""; $id("reply-raw-code").value = "";
await fetchBoard();
});
});
$id("dissent-form").addEventListener("submit", function(e){
e.preventDefault();
var btn = this.querySelector('button[type="submit"]');
withBtnLock(btn, async function(){
var toast = $id("dissent-toast"), seat = currentSeat();
var res = await rtPost("/api/dissent", {
card_id: $id("active-topic").value, author: seat.name,
base_sha: $id("dissent-sha").value.trim(),
anchor: $id("dissent-anchor").value.trim(),
content: $id("dissent-content").value.trim()
});
if (!res.ok) { toast.className = "toast err"; toast.textContent = "提交失败：" + res.errorMsg; return; }
toast.className = "toast"; toast.textContent = "异议已挂起：" + (res.data.dissent && res.data.dissent.id);
$id("dissent-content").value = "";
await fetchBoard();
});
});
$id("claim-lease-btn").addEventListener("click", function(){
withBtnLock(this, async function(){
var toast = $id("lease-toast"), seat = currentSeat();
var res = await rtPost("/api/lease/claim", {
card_id: $id("active-topic").value, resident: seat.role,
pending_patch_id: $id("lease-patch-id").value.trim() || undefined, ttl_seconds: 90
});
if (!res.ok) { toast.className = "toast err"; toast.textContent = "抢占失败：" + res.errorMsg; return; }
toast.className = "toast"; toast.textContent = "已取得 90s 租约，截至 " + fmtTime(res.data.lease_until);
await fetchBoard();
});
});
$id("release-lease-btn").addEventListener("click", function(){
withBtnLock(this, async function(){
var toast = $id("lease-toast"), seat = currentSeat();
var res = await rtPost("/api/lease/release", { resident: seat.role });
if (!res.ok) { toast.className = "toast err"; toast.textContent = "释放失败：" + res.errorMsg; return; }
toast.className = "toast"; toast.textContent = "已释放租约";
await fetchBoard();
});
});
$id("stage-form").addEventListener("submit", function(e){
e.preventDefault();
var btn = this.querySelector('button[type="submit"]');
withBtnLock(btn, async function(){
var toast = $id("stage-toast"), cid = $id("active-topic").value;
var body = { stage: $id("stage-select").value, confidence_label: $id("stage-conf").value, test_mutated: Number($id("stage-mutated").value) };
var v = $id("stage-verdict").value.trim(); if (v) body.verdict = v;
var sha = $id("stage-sha").value.trim(); if (sha) body.base_sha = sha;
var rc = $id("stage-raw-code").value.trim(); if (rc) body.raw_code = rc;
var res = await rtPost("/api/cards/" + encodeURIComponent(cid) + "/stage", body);
if (!res.ok) { toast.className = "toast err"; toast.textContent = "更新失败：" + res.errorMsg; return; }
toast.className = "toast"; toast.textContent = "已更新 " + cid + " → " + body.stage;
await fetchBoard();
});
});
$id("card-form").addEventListener("submit", function(e){
e.preventDefault();
var btn = this.querySelector('button[type="submit"]');
withBtnLock(btn, async function(){
var toast = $id("card-toast");
var res = await rtPost("/api/board/card", {
title: $id("card-title").value.trim(),
stage: $id("card-stage").value,
max_replies: Number($id("card-max-replies").value || 30),
unresolved_dissent: $id("card-dissent").value.trim()
});
if (!res.ok) { toast.className = "toast err"; toast.textContent = "创建失败：" + res.errorMsg; return; }
toast.className = "toast"; toast.textContent = "已创建 " + (res.data.card && res.data.card.id);
$id("card-title").value = ""; $id("card-dissent").value = "";
await fetchBoard();
});
});
function currentSeat(){
var custom = $id("custom-seat-name").value.trim();
if (custom) return { role: activeSeat.role || "observer", name: custom };
return activeSeat;
}
function saveSeat(){
try { localStorage.setItem(SEAT_KEY, JSON.stringify({ role: activeSeat.role, name: activeSeat.name, custom: $id("custom-seat-name").value.trim() })); } catch(e){}
updateSeatUI();
}
function updateSeatUI(){
var cs = currentSeat();
$id("seat-current-label").textContent = cs.name + " (" + cs.role + ")";
var btns = document.querySelectorAll(".seat-btn");
for (var i = 0; i < btns.length; i++) {
btns[i].classList.toggle("active", btns[i].dataset.role === activeSeat.role && !$id("custom-seat-name").value.trim());
}
}
(function initUI(){
try {
var saved = JSON.parse(localStorage.getItem(SEAT_KEY) || "null");
if (saved && saved.role) {
activeSeat = { role: saved.role, name: saved.name || saved.role };
if (saved.custom) $id("custom-seat-name").value = saved.custom;
}
} catch(e){}
updateSeatUI();
var sbtns = document.querySelectorAll(".seat-btn");
for (var i = 0; i < sbtns.length; i++) {
sbtns[i].addEventListener("click", function() {
activeSeat = { role: this.dataset.role, name: this.dataset.name };
$id("custom-seat-name").value = "";
saveSeat();
});
}
$id("custom-seat-name").addEventListener("input", saveSeat);
var tabs = document.querySelectorAll(".tab");
for (var t = 0; t < tabs.length; t++) {
tabs[t].addEventListener("click", function() {
var target = this.dataset.tab;
var allT = document.querySelectorAll(".tab"), allP = document.querySelectorAll(".tab-pane");
for (var j = 0; j < allT.length; j++) allT[j].classList.remove("active");
for (var j = 0; j < allP.length; j++) allP[j].classList.remove("active");
this.classList.add("active");
$id(target).classList.add("active");
});
}
var inp = $id("api-key-input"), kt = $id("key-toast"), ex = getSavedKey();
if (ex) { inp.value = ex; kt.textContent = "已从 sessionStorage 加载密钥"; }
$id("save-key-btn").addEventListener("click", function(){
var v = inp.value.trim();
try {
if (v) {
sessionStorage.setItem(STORAGE_KEY, v);
if (rtAuthConfigured === false) {
kt.className = "toast err";
kt.textContent = "已仅保存至本地 sessionStorage；服务端未配置 MCP_API_KEY，写入操作仍保持只读。";
} else {
kt.className = "toast";
kt.textContent = "已保存至 sessionStorage";
}
}
else { sessionStorage.removeItem(STORAGE_KEY); kt.className = "toast err"; kt.textContent = "已清除"; }
} catch(e){ kt.className = "toast err"; kt.textContent = "无法写入 sessionStorage"; }
});
$id("clear-key-btn").addEventListener("click", function(){
inp.value = ""; try { sessionStorage.removeItem(STORAGE_KEY); } catch(e){}
kt.className = "toast"; kt.textContent = "已清除密钥";
});
$id("poll-toggle-btn").addEventListener("click", function(){
pollEnabled = !pollEnabled;
this.textContent = pollEnabled ? "实时轮询：开 (3s)" : "实时轮询：已暂停";
$id("live-dot").classList.toggle("paused", !pollEnabled);
if (pollEnabled) { fetchBoard(); startPoll(); } else { stopPoll(); }
});
$id("refresh-now-btn").addEventListener("click", fetchBoard);
})();
function rawCodeLabel(code){if(!code)return"无原始状态码";var c=String(code);if(c.indexOf("423")>=0)return"冷却锁定 (HTTP 423)";if(c.indexOf("429")>=0)return"预算或上限拦截 (HTTP 429)";if(c.indexOf("200")>=0||c.indexOf("OK")>=0||c.indexOf("LOCKED")>=0)return"正常响应 / 已锁定";return"已记录原始状态码";}
function fmtTime(iso){if(!iso)return"";try{return new Date(iso).toLocaleTimeString("zh-CN",{hour12:false});}catch(e){return iso;}}
function fmtLeaseLeft(iso){
if (!iso) return "";
var ms = new Date(iso).getTime() - Date.now();
if (!isFinite(ms) || ms <= 0) return "";
return Math.ceil(ms / 1000) + "s";
}
function updateLeaseCountdowns(){
var tags = document.querySelectorAll("[data-lease-until]");
for (var i = 0; i < tags.length; i++) {
var left = fmtLeaseLeft(tags[i].getAttribute("data-lease-until"));
tags[i].textContent = left ? (" 🔒 " + left) : "";
}
var pill = $id("lease-live-pill");
if (!pill || !lastBoardData) return;
var holders = [];
var resList = lastBoardData.residents || [];
for (var j = 0; j < resList.length; j++) {
var r = resList[j];
if (r.lease_card_id && r.lease_until) {
var l = fmtLeaseLeft(r.lease_until);
if (l) holders.push(r.display_name + " 持有 " + r.lease_card_id + " · 剩余 " + l);
}
}
if (holders.length) {
pill.classList.add("held");
pill.textContent = holders.join(" | ");
} else {
pill.classList.remove("held");
pill.textContent = "当前无活跃租约（可抢占 90s 单写锁）";
}
}
function msgMatchesSeat(m, filterRole){
if (!filterRole || filterRole === "all") return true;
if (String(m.role || "").toLowerCase() === filterRole) return true;
var seatObj = (typeof RT_SEATS !== "undefined") ? RT_SEATS.find(function(s){ return s.role === filterRole; }) : null;
if (seatObj && String(m.author || "").indexOf(seatObj.name) >= 0) return true;
return false;
}
function renderBoard(data){
lastBoardData = data;
lastSeq = data.latest_seq || 0;
$id("brief-fixed").textContent = data.morning_report.fixed;
$id("brief-stopped").textContent = data.morning_report.stopped;
$id("brief-budget").textContent = data.morning_report.budget_and_confidence;
var authOk = Boolean(data.auth_configured), badge = $id("auth-state-badge");
applyRtAuthGuard(authOk);
badge.textContent = authOk ? "Secret 已就绪" : "待设 MCP_API_KEY";
badge.style.color = authOk ? "var(--ok)" : "var(--warn)";
$id("resident-pills").innerHTML = (data.residents || []).map(function(r){
var lLeft = (r.lease_card_id && r.lease_until) ? fmtLeaseLeft(r.lease_until) : "";
var leaseHtml = lLeft ? '<span data-lease-until="'+esc(r.lease_until)+'"> 🔒 '+lLeft+'</span>' : '';
return '<span class="pill '+esc(r.status)+'"><span class="dot"></span><span>'+esc(r.display_name)+leaseHtml+'</span><span style="opacity:.7;">'+esc(STATUS_LABEL[r.status]||r.status)+'</span></span>';
}).join("") + '<span class="pill '+(authOk?'auth-ok':'auth-missing')+'">'+(authOk?'🔒 OAuth 2.1 就绪':'⚠️ 待设密钥')+'</span><span class="pill">seq #'+lastSeq+'</span>';
$id("mcp-tools-list").innerHTML = (data.mcp_tools || []).map(function(t){
return '<div class="mcp-tool-row"><span class="'+(t.enabled?"mcp-on":"mcp-off")+'">'+esc(t.name)+'</span><span style="color:var(--muted);">v'+t.version+(t.enabled?' · ON':' · OFF')+'</span></div>';
}).join("") || '暂无注册工具';
var sel = $id("active-topic"), pv = sel.value;
sel.innerHTML = (data.cards || []).map(function(c){return '<option value="'+esc(c.id)+'">'+esc(c.id)+' · '+esc(c.title.slice(0,26))+'</option>';}).join("");
if (pv) { for (var i = 0; i < sel.options.length; i++) { if (sel.options[i].value === pv) { sel.value = pv; break; } } }
var msgsBy = {}, disBy = {};
(data.messages || []).forEach(function(m){ (msgsBy[m.card_id] = msgsBy[m.card_id] || []).push(m); });
(data.dissents || []).forEach(function(d){ (disBy[d.card_id] = disBy[d.card_id] || []).push(d); });
var allMsgsArr = data.messages || [];
var seatCounts = { all: allMsgsArr.length, laozhou: 0, aye: 0, xiaoqing: 0, observer: 0, qa_reviewer: 0 };
allMsgsArr.forEach(function(m){
["laozhou","aye","xiaoqing","observer","qa_reviewer"].forEach(function(role){
if (msgMatchesSeat(m, role)) seatCounts[role]++;
});
});
Object.keys(seatCounts).forEach(function(k){
var ce = $id("sfc-" + k);
if (ce) ce.textContent = String(seatCounts[k]);
});
lastRtBoardMsgs = msgsBy;
lastRtBoardData = data;
var cardsArr = data.cards || [];
var pNote = $id("rt-progress-note");
if (pNote) {
var activeCnt = cardsArr.filter(function(c){ return c.stage !== "done" && c.stage !== "tripped"; }).length;
var disTotal = (data.dissents || []).length;
var authTag = authOk ? "读写就绪" : "只读（待设 MCP_API_KEY）";
pNote.innerHTML = '<span><strong>圆桌进度：</strong>共 '+cardsArr.length+' 议题 · 进行中 '+activeCnt+' · 异议 '+disTotal+' · seq #'+lastSeq+'</span><span>'+esc(authTag)+'</span>';
}
if (!cardsArr.length) {
$id("cards-container").innerHTML =
'<div class="empty-guide">' +
'<h3>暂无进行中的圆桌议题</h3>' +
'<p style="margin:0;">当前没有活跃的讨论或异议记录。可按以下步骤开启新一轮圆桌评审：</p>' +
'<ol>' +
'<li>在右侧「我的圆桌席位」选择角色（老周 / 阿野 / 小晴 / 主持人 / 验收官）。</li>' +
'<li>在「访问密钥」填入 <code>MCP_API_KEY</code>（仅保存于当前标签页 <code>sessionStorage</code>）。</li>' +
'<li>在「新建圆桌议题」填写标题与初始阶段，创建后即可抢占 90s 租约并发言或挂起异议。</li>' +
'</ol></div>';
} else {
$id("cards-container").innerHTML = cardsArr.map(function(c){
var allCardMsgs = msgsBy[c.id] || [];
var msgs = allCardMsgs.filter(function(m){ return msgMatchesSeat(m, seatFilter); });
var dList = disBy[c.id] || [];
var inCd = c.cooldown_until && new Date(c.cooldown_until).getTime() > Date.now();
var confLabel = c.confidence_label || "真绿";
var badgeCls = c.stage==="tripped"?"tripped":c.stage==="done"?"done":inCd?"cooldown":"active";
var badgeText = c.stage==="tripped"?"已熔断":c.stage==="done"?"已结案":inCd?("冷却至 "+fmtTime(c.cooldown_until)):"进行中";
var mergeWarn = confLabel==="可疑绿" ? '<div class="warn-banner">⚠️ 可疑绿：禁止一键合入，请核验断言与原始状态码</div>' : "";
var v1Fields = '<div class="v1-fields">' +
'<div class="vf"><div class="vf-label">verdict (≤18字)</div><div class="vf-val">'+esc(c.verdict||"待定")+'</div></div>' +
'<div class="vf"><div class="vf-label">base_sha</div><div class="vf-val">'+esc(c.base_sha||"未绑定")+'</div></div>' +
'<div class="vf"><div class="vf-label">test_mutated</div><div class="vf-val">'+(c.test_mutated?"1 (断言已改!)":"0 (只读)")+'</div></div>' +
'<div class="vf"><div class="vf-label">raw_code</div><div class="vf-val">'+esc(c.raw_code||"无")+'</div></div>' +
'</div>';
var patchLine = c.pending_patch_id ? '<div style="margin-top:4px;color:var(--purple);"><strong>pending_patch_id：</strong>'+esc(c.pending_patch_id)+'</div>' : "";
var cdLine = inCd ? '<div style="margin-top:4px;color:var(--warn);"><strong>冷却锁：</strong>'+esc(c.cooldown_pair||"")+'（截至 '+fmtTime(c.cooldown_until)+'）</div>' : "";
var dissentChip = dList.length
? '<span class="dissent-chip">⚠ 异议 '+dList.length+'</span>'
: '<span class="dissent-chip clear">0 异议</span>';
var disHtml = dList.length
? '<div class="dissent-box"><strong>异步异议 ('+dList.length+')：</strong>'+dList.map(function(d){return esc(d.author)+'@'+esc(d.base_sha)+':'+esc(d.anchor)+' ['+esc(d.status)+' w='+d.weight+'] — '+esc(d.content);}).join("；")+'</div>'
: '<div class="dissent-empty">当前无异步异议 — 若发现裂纹，可在右侧「异议」页签绑定 Commit SHA 提交。</div>';
var msgHtml = msgs.map(function(m){
var ev = m.raw_code ? '<details class="evidence"><summary>证据与原始状态码抽屉 · '+esc(rawCodeLabel(m.raw_code))+'</summary><pre>'+esc(m.raw_code)+'</pre></details>' : "";
return '<div class="msg '+esc(m.kind)+' '+esc(m.role)+'"><div class="msg-meta"><div><span class="msg-author">'+esc(m.author)+'</span> <span class="msg-kind">'+esc(KIND_LABEL[m.kind]||m.kind)+'</span></div><div>seq #'+m.seq+' · '+fmtTime(m.created_at)+'</div></div><div class="msg-body">'+esc(m.content)+'</div>'+ev+'</div>';
}).join("") || (seatFilter !== "all"
? '<div class="filter-empty-note">该席位在本议题暂无发言（共 '+allCardMsgs.length+' 条其他席位发言）。</div>'
: '<div class="filter-empty-note">暂无发言 — 在右侧「发言」页签发布本议题首条观点。</div>');
var isExp = expandedCardIds.has(c.id);
var clashCount = allCardMsgs.filter(function(m){ return m.kind === "debate" || m.kind === "dissent"; }).length;
var clashChip = '<span class="clash-chip">交锋 '+clashCount+'</span>';
var latestMsg = allCardMsgs.length ? allCardMsgs[allCardMsgs.length - 1] : null;
var latestPreview = latestMsg
? '<div class="card-latest-preview"><strong>最新发言 '+esc(latestMsg.author)+'：</strong>'+esc(String(latestMsg.content||"").slice(0,60))+'</div>'
: '<div class="card-latest-preview">暂无发言</div>';
var conclusionText = c.verdict || c.unresolved_dissent || "";
var conclusionLine = conclusionText ? ' · ' + esc(String(conclusionText).slice(0, 28)) : "";
var toggleBtn = '<button type="button" class="card-collapse-btn" data-toggle-card="'+esc(c.id)+'" aria-expanded="'+(isExp?"true":"false")+'" aria-controls="card-body-'+esc(c.id)+'">'+(isExp?"收起交锋":"展开交锋")+'</button>';
return '<article class="card stage-'+badgeCls+'" data-card-id="'+esc(c.id)+'">' +
'<div class="card-head">' +
'<div style="min-width:0;flex:1;">' +
'<span class="card-id">'+esc(c.id)+'</span> <span class="badge conf-'+esc(confLabel)+'">'+esc(confLabel)+'</span> '+clashChip+' '+dissentChip+' <span style="font-size:11px;color:var(--muted);margin-left:6px;">回复 '+c.reply_count+' / '+c.max_replies+'</span>' +
'<h2 class="card-title card-title-oneline" title="'+esc(c.title)+'">'+esc(c.title)+conclusionLine+'</h2>' +
latestPreview +
'</div>' +
'<div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex-shrink:0;">' +
'<span class="badge '+badgeCls+'">'+badgeText+'</span>' +
toggleBtn +
'</div>' +
'</div>' +
'<div class="card-collapse-body" id="card-body-'+esc(c.id)+'"'+(isExp?"":" hidden")+'>' +
v1Fields+'<div class="steps">'+renderSteps(c.stage)+'</div><div class="card-notes"><div><strong>未结分歧：</strong>'+esc(c.unresolved_dissent||"暂无")+'</div><div style="margin-top:4px;"><strong>置信度提示：</strong>'+esc(c.confidence_note||"正常")+'</div>'+mergeWarn+patchLine+cdLine+disHtml+'</div><div class="msg-list">'+msgHtml+'</div>' +
'</div>' +
'</article>';
}).join("");
}
updateLeaseCountdowns();
lastSyncAt = Date.now(); updateRtSyncBadge();
}
var _atSel=$id("active-topic");if(_atSel)_atSel.addEventListener("change",function(){rtFocusTopicSeats(_atSel.value);});
document.addEventListener("keydown", function(ev) {
if (ev.key === "Escape") {
if (lastExpandedCardId && expandedCardIds.has(lastExpandedCardId)) {
var ecid = lastExpandedCardId;
expandedCardIds.delete(ecid);if(typeof rtHighlightTopicSeats==='function')rtHighlightTopicSeats(null,0);
lastExpandedCardId = null;
var ebody = $id("card-body-" + ecid);
if (ebody) ebody.hidden = true;
var ebtn = document.querySelector('[data-toggle-card="' + ecid + '"]');
if (ebtn) {
ebtn.setAttribute("aria-expanded", "false");
ebtn.textContent = "展开交锋";
ebtn.focus();
}
return;
}
var openPanels = document.querySelectorAll(".drawer.open, .modal.open");
for (var i = 0; i < openPanels.length; i++) openPanels[i].classList.remove("open");
var cb = $id("rt-cors-banner");
if (cb && cb.classList.contains("show")) cb.classList.remove("show");
var sel = document.querySelectorAll(".selected, [aria-selected='true']");
for (var j = 0; j < sel.length; j++) {
sel[j].classList.remove("selected");
sel[j].setAttribute("aria-selected", "false");
}
if (document.activeElement && typeof document.activeElement.blur === "function") {
document.activeElement.blur();
}
}
});
window.addEventListener("load", function() {
rtEnsureThreeAndInit();
fetchWorld();
checkRtHealth();
});
document.addEventListener("visibilitychange", function() {
if (document.hidden) {
stopPoll();
} else if (pollEnabled && !rtOffline) {
pollDelayMs = POLL_BASE_MS;
fetchBoard().then(scheduleNextPoll);
}
});
window.addEventListener("offline", function() {
rtOffline = true;
stopPoll();
showRtCorsBanner(true);
updateRtSyncBadge();
});
window.addEventListener("online", function() {
rtOffline = false;
pollDelayMs = POLL_BASE_MS;
updateRtSyncBadge();
if (pollEnabled && !document.hidden) fetchBoard().then(scheduleNextPoll);
});
(function initSeatFilter(){
var bar = $id("seat-filter-bar");
if (!bar) return;
bar.addEventListener("click", function(ev){
var btn = ev.target.closest("[data-seat-filter]");
if (!btn) return;
seatFilter = btn.getAttribute("data-seat-filter") || "all";
var all = bar.querySelectorAll("[data-seat-filter]");
for (var i = 0; i < all.length; i++) {
var active = all[i] === btn;
all[i].classList.toggle("active", active);
all[i].setAttribute("aria-pressed", active ? "true" : "false");
}
if (lastBoardData) renderBoard(lastBoardData);
if (typeof rtUpdateSeatHighlights === "function") rtUpdateSeatHighlights();
});
})();
setInterval(function(){ if (!document.hidden) updateLeaseCountdowns(); }, 1000);
setInterval(updateRtSyncBadge, 5000);
updateRtSyncBadge();
fetchBoard().then(scheduleNextPoll);
var rtRetryBtn = $id("rt3d-retry-btn");
if (rtRetryBtn) rtRetryBtn.addEventListener("click", function(){
rtRetryBtn.disabled = true;
rtRetryBtn.textContent = "加载中...";
rtEnsureThreeAndInit();
setTimeout(function(){ rtRetryBtn.disabled = false; rtRetryBtn.textContent = "重试加载 3D"; }, 2500);
});
var _rtCorsCloseBtn = $id("rt-cors-close-btn");
if (_rtCorsCloseBtn) _rtCorsCloseBtn.addEventListener("click", function(){ var b = $id("rt-cors-banner"); if (b) b.classList.remove("show"); });

function buildRtDigestMd(){
var d=lastRtBoardData||{cards:[],dissents:[]},cs=d.cards||[],ds=d.dissents||[];
function clean(s){return String(s==null?"":s).replace(/[\r\n]+/g," ").replace(/[<>]/g,"").replace(/char_secrets?/gi,"").trim();}
var out=["# Roundtable 交锋摘要","","> 生成时间："+new Date().toISOString()+" · 议题 "+cs.length+" · 异议 "+ds.length+" · 最新 seq #"+(typeof lastSeq!=="undefined"?lastSeq:0),""];
if(!cs.length){out.push("暂无议题数据（请先刷新同步圆桌）。");return out.join("\n");}
cs.forEach(function(c){
var ms=(lastRtBoardMsgs[c.id]||[]).slice(-3);
var cds=ds.filter(function(x){return x.card_id===c.id;});
var roles={};ms.forEach(function(m){if(m&&(m.role||m.author))roles[m.role||m.author]=1;});
out.push("## "+clean(c.id)+" · "+clean(c.title));
out.push("- 阶段：`"+clean(c.stage)+"` · 置信度：`"+clean(c.confidence_label||"unverified")+"` · 回复 "+(c.reply_count||0)+"/"+(c.max_replies||30)+(Object.keys(roles).length>=2?" · 席位交锋中":""));
if(cds.length){out.push("- 未决异议（"+cds.length+"）：");cds.forEach(function(x){out.push("  - "+clean(x.author)+": "+clean(x.content).slice(0,120));});}
if(ms.length){out.push("- 最新发言：");ms.forEach(function(m){out.push("  - **"+clean(m.author)+"**: "+clean(m.content).slice(0,140));});}
out.push("");
});
return out.join("\n");
}
var rtExpBtn=$id("rt-export-digest");
if(rtExpBtn)rtExpBtn.addEventListener("click",function(){
try{
var md=buildRtDigestMd();
var u=URL.createObjectURL(new Blob([md],{type:"text/markdown;charset=utf-8"}));
var a=document.createElement("a");a.href=u;a.download="roundtable-digest.md";
document.body.appendChild(a);a.click();document.body.removeChild(a);
setTimeout(function(){URL.revokeObjectURL(u);},1000);
var st=$id("sync-status");if(st)st.textContent="已导出 roundtable-digest.md";
}catch(e){var st2=$id("sync-status");if(st2)st2.textContent="导出失败";}
});
