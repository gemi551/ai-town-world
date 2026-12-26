// AI Town — Panels (signpost/IOU/violation/timeline/rumor/sandbox editors)
var $p = function (i) { return document.getElementById(i); };
var customFrictions = [];
var customRumors = [];
var customRoutines = {};
var customEvent = null;
var customObsessions = {};
function getCustomFrictions() { return customFrictions.slice(); }
function getCustomRumors() { return customRumors.slice(); }
function getCustomRoutines() { return Object.assign({}, customRoutines); }
function getCustomEvent() { return customEvent ? Object.assign({}, customEvent) : null; }
function getCustomObsessions() { return Object.assign({}, customObsessions); }
function setCustomSandboxState(frictions, rumors, routines, evCard, obsessions) {
customFrictions = (frictions || []).map(function (e) { return { from: e.from, to: e.to }; });
customRumors = (rumors || []).map(function (r, i) {
return { id: "cr-imp-" + Date.now() + "-" + i, author_id: r.author_id, kind: r.kind, summary: r.summary };
});
customRoutines = {};
if (routines && typeof routines === "object") {
Object.keys(routines).forEach(function (cid) {
var rv = routines[cid];
if (ALLOWED_CHARS.indexOf(cid) >= 0 && rv && ALLOWED_ROUTINES.indexOf(rv.label) >= 0) {
customRoutines[cid] = { label: rv.label, target_node_id: rv.target_node_id || "" };
}
});
}
var tf = evCard && Number.isInteger(Number(evCard.trigger_frame)) ? Math.max(0, Math.min(4, Number(evCard.trigger_frame))) : 2;
customEvent = (evCard && typeof evCard === "object" && evCard.id === "r_custom")
? { id: "r_custom", title: String(evCard.title || "").slice(0, 15), target_node_id: String(evCard.target_node_id || "n_plaza"), flood: !!evCard.flood, broadcast: String(evCard.broadcast || "").slice(0, 15), trigger_frame: tf }
: null;
customObsessions = {};
if (obsessions && typeof obsessions === "object") {
Object.keys(obsessions).forEach(function (cid) {
var s = String(obsessions[cid] == null ? "" : obsessions[cid]).replace(/[\x00-\x1f\x7f<>\r\n\t]+/g, " ").replace(/char_secrets?/gi, "").trim();
if (ALLOWED_CHARS.indexOf(cid) >= 0 && s && Array.from(s).length <= 14) customObsessions[cid] = s;
});
}
}
function applySandboxOverlays(data) {
if (!data || typeof data !== "object") return;
if (Array.isArray(data.characters)) {
data.characters.forEach(function (ch) {
var rt = customRoutines[ch.char_id];
if (rt) {
ch.custom_routine = { label: rt.label, target_node_id: rt.target_node_id || "" };
if (rt.target_node_id) ch.target_node_id = rt.target_node_id;
} else {
delete ch.custom_routine;
}
if (typeof ch._baseObsession !== "string") ch._baseObsession = String(ch.obsession || "");
if (customObsessions[ch.char_id]) { ch.obsession = customObsessions[ch.char_id]; ch.custom_obsession = true; }
else { ch.obsession = ch._baseObsession; delete ch.custom_obsession; }
});
customFrictions.forEach(function (e) {
var ch = data.characters.find(function (x) { return x.char_id === e.from; });
if (ch) ch.friction_with = e.to;
});
}
if (customRumors.length) {
if (!Array.isArray(data.rumors)) data.rumors = [];
var ex = {}; data.rumors.forEach(function (r) { if (r && r.id) ex[r.id] = 1; });
customRumors.forEach(function (r) {
if (!ex[r.id]) data.rumors.push({ id: r.id, author_id: r.author_id, source_id: r.author_id, kind: r.kind, distortion: 0, seq: lastLogSeq || 0, ttl_min: 30, summary: r.summary, text: r.summary });
});
}
if (typeof data._baseRiverLevel !== "number") data._baseRiverLevel = Number(data.river_level || 0);
var baseEvs = Array.isArray(data.events_runtime) ? data.events_runtime.filter(function (e) { return e && (e.event_id !== "r_custom" && e.id !== "r_custom"); }) : [];
var evTriggered = !!(customEvent && (typeof demoMode === "undefined" || !demoMode || (typeof demoIdx === "number" ? demoIdx : 0) >= (typeof customEvent.trigger_frame === "number" ? customEvent.trigger_frame : 2)));
if (evTriggered) {
var spot = customEvent.title + (customEvent.broadcast ? (" · " + customEvent.broadcast) : "");
baseEvs.unshift({ event_id: "r_custom", id: "r_custom", title: customEvent.title, target_node_id: customEvent.target_node_id, flood: !!customEvent.flood, broadcast: customEvent.broadcast, trigger_frame: customEvent.trigger_frame, spotlight_text: spot });
data.events_runtime = baseEvs;
data.river_level = customEvent.flood ? 1 : data._baseRiverLevel;
} else {
data.events_runtime = baseEvs;
data.river_level = data._baseRiverLevel;
}
}
function addCustomFriction(a, b) {
if (ALLOWED_CHARS.indexOf(a) < 0 || ALLOWED_CHARS.indexOf(b) < 0 || a === b) return { ok: false, error: "请选择两名不同的居民" };
if (customFrictions.some(function (e) { return e.from === a && e.to === b; })) return { ok: false, error: "该摩擦连线已存在" };
customFrictions.push({ from: a, to: b });
if (worldData) { applySandboxOverlays(worldData); if (typeof syncTown3D === "function") syncTown3D(); }
renderSandboxEdPanel(); return { ok: true };
}
function removeCustomFriction(idx) {
if (idx < 0 || idx >= customFrictions.length) return false;
var rem = customFrictions.splice(idx, 1)[0];
if (worldData && Array.isArray(worldData.characters)) {
var ch = worldData.characters.find(function (x) { return x.char_id === rem.from; });
if (ch && ch.friction_with === rem.to) ch.friction_with = null;
if (typeof syncTown3D === "function") syncTown3D();
}
renderSandboxEdPanel(); return true;
}
function addCustomRumor(cid, kind, raw) {
if (ALLOWED_CHARS.indexOf(cid) < 0) return { ok: false, error: "未知居民" };
var k = ALLOWED_RUMOR_KINDS.indexOf(kind) >= 0 ? kind : "whisper";
var s = String(raw == null ? "" : raw).replace(/[\x00-\x1f\x7f<>\r\n\t]+/g, " ").replace(/char_secrets?/gi, "").trim();
if (!s || Array.from(s).length > 15) return { ok: false, error: "风声须为 1–15 字纯文本" };
customRumors.push({ id: "cr-" + Date.now() + "-" + customRumors.length, author_id: cid, kind: k, summary: s });
if (worldData) { applySandboxOverlays(worldData); if (typeof syncTown3D === "function") syncTown3D(); if (typeof renderTicker === "function") renderTicker(); }
renderSandboxEdPanel(); return { ok: true };
}
function removeCustomRumor(id) {
var idx = customRumors.findIndex(function (r) { return r.id === id; });
if (idx < 0) return false;
customRumors.splice(idx, 1);
if (worldData && Array.isArray(worldData.rumors)) worldData.rumors = worldData.rumors.filter(function (r) { return r.id !== id; });
if (typeof syncTown3D === "function") syncTown3D();
if (typeof renderTicker === "function") renderTicker();
renderSandboxEdPanel(); return true;
}
function setCustomRoutine(cid, label, targetNodeId) {
if (ALLOWED_CHARS.indexOf(cid) < 0) return { ok: false, error: "未知居民" };
if (ALLOWED_ROUTINES.indexOf(label) < 0) return { ok: false, error: "无效意图标签" };
var tgt = String(targetNodeId || "");
if (tgt && typeof isKnownNodeId === "function" && !isKnownNodeId(tgt)) return { ok: false, error: "未知目标节点" };
customRoutines[cid] = { label: label, target_node_id: tgt };
if (worldData) {
applySandboxOverlays(worldData);
if (typeof syncTown3D === "function") syncTown3D();
if (tgt && typeof showIntentPreview === "function") showIntentPreview(cid, tgt, 60000);
}
renderSandboxEdPanel();
return { ok: true };
}
function clearCustomRoutine(cid) {
if (!customRoutines[cid]) return false;
delete customRoutines[cid];
if (worldData && Array.isArray(worldData.characters)) {
var ch = worldData.characters.find(function (x) { return x.char_id === cid; });
if (ch) { delete ch.custom_routine; delete ch.target_node_id; }
if (typeof syncTown3D === "function") syncTown3D();
}
renderSandboxEdPanel();
return true;
}
function applyCustomEvent(titleRaw, targetNodeId, floodFlag, bcRaw, triggerFrame) {
var clean = function (s) { return String(s == null ? "" : s).replace(/[\x00-\x1f\x7f<>\r\n\t]+/g, " ").replace(/char_secrets?/gi, "").trim(); };
var title = clean(titleRaw), bc = clean(bcRaw);
if (!title || Array.from(title).length > 15) return { ok: false, error: "事件标题须为 1–15 字纯文本" };
if (Array.from(bc).length > 15) return { ok: false, error: "播报短句须 <=15 字纯文本" };
var nid = String(targetNodeId || "n_plaza");
if (typeof isKnownNodeId === "function" && !isKnownNodeId(nid)) return { ok: false, error: "未知目标节点" };
var tf = Math.max(0, Math.min(4, Number.isInteger(Number(triggerFrame)) ? Number(triggerFrame) : 2));
customEvent = { id: "r_custom", title: title, target_node_id: nid, flood: !!floodFlag, broadcast: bc, trigger_frame: tf };
if (worldData) {
if (typeof renderTownData === "function") renderTownData(worldData);
else { applySandboxOverlays(worldData); if (typeof syncTown3D === "function") syncTown3D(); if (typeof renderTicker === "function") renderTicker(); }
}
renderSandboxEdPanel();
return { ok: true };
}
function clearCustomEvent() {
customEvent = null;
if (worldData) {
if (typeof renderTownData === "function") renderTownData(worldData);
else { applySandboxOverlays(worldData); if (typeof syncTown3D === "function") syncTown3D(); if (typeof renderTicker === "function") renderTicker(); }
}
renderSandboxEdPanel();
return true;
}
function setCustomObsession(cid, raw) {
if (ALLOWED_CHARS.indexOf(cid) < 0) return { ok: false, error: "未知居民" };
var s = String(raw == null ? "" : raw).replace(/[\x00-\x1f\x7f<>\r\n\t]+/g, " ").replace(/char_secrets?/gi, "").trim();
if (!s || Array.from(s).length > 14) return { ok: false, error: "执念须为 1–14 字纯文本" };
customObsessions[cid] = s;
if (worldData) { applySandboxOverlays(worldData); if (typeof renderFollowCard === "function") renderFollowCard(); if (typeof syncTown3D === "function") syncTown3D(); }
renderSandboxEdPanel();
return { ok: true };
}
function clearCustomObsession(cid) {
if (!customObsessions[cid]) return false;
delete customObsessions[cid];
if (worldData) { applySandboxOverlays(worldData); if (typeof renderFollowCard === "function") renderFollowCard(); if (typeof syncTown3D === "function") syncTown3D(); }
renderSandboxEdPanel();
return true;
}
function renderSandboxEdPanel() {
var fl = $p("ed-fric-list"), rl = $p("ed-rum-list"), rtl = $p("ed-rt-list");
if (fl) fl.innerHTML = customFrictions.length
? customFrictions.map(function (e, i) { return '<li class="signpost-row"><span>' + esc(charName(e.from)) + ' ↔ ' + esc(charName(e.to)) + '</span><button type="button" class="signpost-rm" data-rm-fric="' + i + '" aria-label="移除摩擦">移除</button></li>'; }).join("")
: '<li class="sub-empty">暂无自定义摩擦连线</li>';
if (rl) rl.innerHTML = customRumors.length
? customRumors.map(function (r) { return '<li class="signpost-row"><span>[' + esc(RUMOR_KIND_ZH[r.kind] || r.kind) + '] ' + esc(charName(r.author_id)) + '：' + esc(r.summary) + '</span><button type="button" class="signpost-rm" data-rm-rum="' + esc(r.id) + '" aria-label="移除风声">移除</button></li>'; }).join("")
: '<li class="sub-empty">暂无自定义风声</li>';
if (rtl) {
var rks = Object.keys(customRoutines);
rtl.innerHTML = rks.length
? rks.map(function (cid) {
var rv = customRoutines[cid];
var tgtText = rv.target_node_id ? (" → " + esc(nodeZh(rv.target_node_id))) : "";
return '<li class="signpost-row"><span>' + esc(charName(cid)) + '：<b>' + esc(rv.label) + '</b>' + tgtText + '</span><button type="button" class="signpost-rm" data-rm-rt="' + esc(cid) + '" aria-label="清除意图">清除</button></li>';
}).join("")
: '<li class="sub-empty">暂无自定义意图（点击上方标签生效）</li>';
}
var rsel = $p("ed-rt-char"), pills = document.querySelectorAll("[data-rt-pill]");
if (rsel && pills.length) {
var cur = customRoutines[rsel.value];
for (var i = 0; i < pills.length; i++) {
var on = !!(cur && cur.label === pills[i].getAttribute("data-rt-pill"));
pills[i].classList.toggle("active", on);
pills[i].setAttribute("aria-pressed", on ? "true" : "false");
}
}
var evSt = $p("ed-ev-status");
if (evSt) {
if (customEvent) {
var tf = typeof customEvent.trigger_frame === "number" ? customEvent.trigger_frame : 2;
var waitTag = (typeof demoMode !== "undefined" && demoMode && typeof demoIdx === "number" && demoIdx < tf) ? ("待帧 " + tf + " 触发") : "生效中";
evSt.textContent = waitTag + "：" + customEvent.title + " @ " + nodeZh(customEvent.target_node_id) + " (帧" + tf + ")" + (customEvent.flood ? " · 涨水" : "") + (customEvent.broadcast ? (" · " + customEvent.broadcast) : "");
} else evSt.textContent = "当前无自定义事件卡";
}
var ol = $p("ed-obs-list");
if (ol) {
var oks = Object.keys(customObsessions);
ol.innerHTML = oks.length ? oks.map(function (cid) {
return '<li class="signpost-row"><span>' + esc(charName(cid)) + '：' + esc(customObsessions[cid]) + '</span><button type="button" class="signpost-rm" data-rm-obs="' + esc(cid) + '" aria-label="恢复执念">恢复</button></li>';
}).join("") : '<li class="sub-empty">暂无自定义执念覆盖</li>';
}
}
function wireSandboxEd() {
var fb = $p("ed-fric-add"), rb = $p("ed-rum-add"), fl = $p("ed-fric-list"), rl = $p("ed-rum-list"), ts = $p("ed-toast");
var rtBar = $p("ed-rt-pills"), rtChar = $p("ed-rt-char"), rtNode = $p("ed-rt-node"), rtList = $p("ed-rt-list"), rtClr = $p("ed-rt-clear");
function say(m, e) { if (ts) { ts.className = e ? "toast err" : "toast"; ts.textContent = m; } }
if (fb) fb.addEventListener("click", function () { var r = addCustomFriction($p("ed-fric-a").value, $p("ed-fric-b").value); say(r.ok ? "已更新 3D 摩擦连线（零请求）" : r.error, !r.ok); });
if (rb) rb.addEventListener("click", function () { var r = addCustomRumor($p("ed-rum-char").value, $p("ed-rum-kind").value, $p("ed-rum-text").value); if (r.ok) $p("ed-rum-text").value = ""; say(r.ok ? "已添加本地风声（零请求）" : r.error, !r.ok); });
if (fl) fl.addEventListener("click", function (ev) { var b = ev.target.closest("[data-rm-fric]"); if (b) { removeCustomFriction(Number(b.getAttribute("data-rm-fric"))); say("已移除摩擦连线", false); } });
if (rl) rl.addEventListener("click", function (ev) { var b = ev.target.closest("[data-rm-rum]"); if (b) { removeCustomRumor(b.getAttribute("data-rm-rum")); say("已移除风声", false); } });
if (rtBar) rtBar.addEventListener("click", function (ev) {
var b = ev.target.closest("[data-rt-pill]"); if (!b) return;
var cid = rtChar ? rtChar.value : "c_chen";
var tgt = rtNode ? rtNode.value : "";
var lbl = b.getAttribute("data-rt-pill");
var r = setCustomRoutine(cid, lbl, tgt);
say(r.ok ? ("已设 " + charName(cid) + " 为「" + lbl + "」（零请求）") : r.error, !r.ok);
});
if (rtChar) rtChar.addEventListener("change", renderSandboxEdPanel);
if (rtClr) rtClr.addEventListener("click", function () {
var cid = rtChar ? rtChar.value : "c_chen";
if (clearCustomRoutine(cid)) say("已清除 " + charName(cid) + " 的自定义意图", false);
});
if (rtList) rtList.addEventListener("click", function (ev) {
var b = ev.target.closest("[data-rm-rt]");
if (b) { clearCustomRoutine(b.getAttribute("data-rm-rt")); say("已清除自定义意图", false); }
});
var evAp = $p("ed-ev-apply"), evCl = $p("ed-ev-clear");
if (evAp) evAp.addEventListener("click", function () {
var tf = $p("ed-ev-frame") ? Number($p("ed-ev-frame").value) : 2;
var r = applyCustomEvent($p("ed-ev-title").value, $p("ed-ev-node").value, !!($p("ed-ev-flood") && $p("ed-ev-flood").checked), $p("ed-ev-bc").value, tf);
say(r.ok ? ("已应用事件卡 r_custom（帧" + tf + "，零请求）") : r.error, !r.ok);
});
if (evCl) evCl.addEventListener("click", function () {
clearCustomEvent();
say("已清除自定义事件卡 r_custom", false);
});
var obAp = $p("ed-obs-apply"), obCl = $p("ed-obs-clear"), obLs = $p("ed-obs-list"), obCh = $p("ed-obs-char"), obTx = $p("ed-obs-text");
if (obAp && obCh && obTx) obAp.addEventListener("click", function () {
var r = setCustomObsession(obCh.value, obTx.value);
if (r.ok) obTx.value = "";
say(r.ok ? ("已覆盖 " + charName(obCh.value) + " 执念（零请求）") : r.error, !r.ok);
});
if (obCl && obCh) obCl.addEventListener("click", function () {
if (clearCustomObsession(obCh.value)) say("已恢复 " + charName(obCh.value) + " 默认执念", false);
});
if (obLs) obLs.addEventListener("click", function (ev) {
var b = ev.target.closest("[data-rm-obs]");
if (b && clearCustomObsession(b.getAttribute("data-rm-obs"))) say("已恢复默认执念", false);
});
renderSandboxEdPanel();
}
function esRow(l, t) { return '<span class="es-row"><span class="es-dot' + (l ? ' live' : '') + '"></span><span>' + t + '</span></span>'; }
function renderSignpostPanel() {
var l = $p("signpost-list"), h = $p("signpost-target"), sel = (typeof selectedNodeId !== "undefined" && selectedNodeId) ? selectedNodeId : "n_plaza";
if (h) h.textContent = "节点：" + nodeZh(sel);
if (!l) return;
var m = (typeof getSignposts === "function") ? getSignposts() : {}, ks = Object.keys(m);
l.innerHTML = ks.length
? ks.map(function (n) { return '<li class="signpost-row"><span><strong>' + esc(nodeZh(n)) + '</strong> · ' + esc(m[n].text) + '</span><button type="button" class="signpost-rm" data-rm-sign="' + esc(n) + '" aria-label="移除路牌">移除</button></li>'; }).join("")
: '<li class="sub-empty">暂无自定义路牌（仅本地沙盒生效）</li>';
}
function renderIous() {
var ul = $p("iou-list"); if (!ul || !worldData) return;
var a = Array.isArray(worldData.ious) ? worldData.ious : [];
if (!a.length) { ul.innerHTML = '<li class="sub-empty">暂无未结欠条（账本清白）</li>'; return; }
var now = Date.now();
ul.innerHTML = a.map(function (x) {
var ts = x.due_at ? Date.parse(x.due_at) : 0, od = !!(x.overdue || (ts && isFinite(ts) && ts < now && x.status !== "settled"));
return '<li class="sub-item' + (od ? ' overdue' : '') + '"><b>' + esc(charName(x.debtor_id)) + '</b> 欠 <b>' + esc(charName(x.creditor_id)) + '</b> ' + esc(x.amount) + ' ' + esc(x.resource_key || "") + (od ? ' <span class="v-badge">已逾期 · R2公示</span>' : ' <span class="raw-id">到期 ' + esc(String(x.due_at || "").slice(0, 16).replace("T", " ")) + '</span>') + '</li>';
}).join("");
}
function renderEmptyStateBox() {
var box = $p("town-empty-state"); if (!box || !worldData) return;
var ev = (worldData.events_runtime || []).length, rm = (worldData.rumors || []).length, io = (worldData.ious || []).length, fp = (worldData.footprints || []).length, vi = (worldData.violations || []).length;
box.innerHTML = '<strong>山谷实时状态说明</strong>' + esRow(ev > 0, ev > 0 ? '活跃事件 ' + ev + ' 件 · 焦点中' : '当前无活跃事件') + esRow(rm > 0, rm > 0 ? '流言风声 ' + rm + ' 条' : '暂无风声') + esRow(io > 0, io > 0 ? '未结欠条 ' + io + ' 张（R2公示）' : '暂无未结欠条') + esRow(fp + vi > 0, '足迹 ' + fp + ' 条 · 违章 ' + vi + ' 条');
var eb = $p("town-encounters-box");
if (eb) {
var en = Array.isArray(worldData.encounters) ? worldData.encounters : [];
eb.innerHTML = '<strong>近期照面（encounters · ' + en.length + '）</strong>' + (en.length ? en.slice(0, 6).map(function (e) {
var w = Array.isArray(e.participants) ? e.participants.map(charName).join(" / ") : (charName(e.actor_a) + " / " + charName(e.actor_b));
return '<div class="sub-item">' + esc(w) + ' @ ' + esc(nodeZh(e.node_id)) + (e.summary ? '：' + esc(e.summary) : '') + '</div>';
}).join("") : '<span class="sub-empty">暂无照面记录</span>');
}
var vb = $p("town-violations-box");
if (vb) {
var vs = Array.isArray(worldData.violations) ? worldData.violations : [];
vb.innerHTML = '<strong>违章公示（violations · ' + vs.length + '）</strong>' + (vs.length ? vs.slice(0, 8).map(function (v) {
return '<div class="sub-item overdue">' + esc(v.rule_id || "R?") + ' · ' + esc(charName(v.char_id || v.actor_id)) + ' @ ' + esc(nodeZh(v.node_id)) + (v.reason ? '：' + esc(v.reason) : '') + '</div>';
}).join("") : '<span class="sub-empty">暂无违章公示记录</span>');
}
}
function renderTicker() {
var el = $p("ticker-body"), tb = $p("timeline-toggle"), tu = $p("timeline-list");
if (!el || !worldData) return;
var ls = [], ev = worldData.events_runtime || [], rm = worldData.rumors || [], io = worldData.ious || [];
if (ev.length) ls.push('<span style="color:#ffe4a3;">[事件] ' + esc(ev[0].spotlight_text || ev[0].event_id) + '</span>');
if (logEntries.length) { var l = logEntries[logEntries.length - 1]; ls.push('<span>[#' + esc(l.seq) + '] ' + esc(charName(l.actor_id)) + ' @ ' + esc(nodeZh(l.node_id)) + '：' + esc(l.text) + '</span>'); }
if (rm.length) ls.push('<span style="color:#c9b6ff;">[风声] ' + esc(nodeZh(rm[0].node_id)) + '：' + esc(rm[0].text) + '</span>');
if (io.length) ls.push('<span style="color:#ffd2cf;">[欠条] 未结 ' + io.length + ' 张</span>');
el.innerHTML = ls.length ? ls.join("　｜　") : '<span class="ticker-muted">山谷安静运转中</span>';
if (tb) tb.textContent = "最近动态 (" + logEntries.length + ")";
if (tu) tu.innerHTML = logEntries.length
? logEntries.slice(-20).reverse().map(function (e) { return '<li class="tl-item"><span><b>' + esc(charName(e.actor_id)) + '</b> <span class="raw-id">@ ' + esc(nodeZh(e.node_id)) + '</span>：' + esc(e.text) + '</span><span class="tl-time">' + esc(fmtRelTime(e.created_at || e.ts || e.timestamp)) + '</span></li>'; }).join("")
: '<li class="sub-empty">暂无世界日志</li>';
}
function closeQuickBar(r) { var b = $p("quick-bar"); if (b) b.hidden = true; if (r && lastQuickTrigger && lastQuickTrigger.focus) lastQuickTrigger.focus(); }
function closeRumorProvenance(r) { var d = $p("rumor-drawer"); if (d) d.hidden = true; if (r && lastProvenanceTrigger && lastProvenanceTrigger.focus) lastProvenanceTrigger.focus(); }
function setQaDryrun(t, w) { var e = $p("qa-dryrun"); if (!e) return; e.textContent = t || ""; e.classList.toggle("warn", !!w); }
function openRumorProvenance(cid, trig) {
var d = $p("rumor-drawer"), m = rumorMetaByChar[cid]; if (!d || !m) return;
if (trig) lastProvenanceTrigger = trig;
var dist = Math.round((Number(m.distortion || 0)) * 100), kZh = RUMOR_KIND_ZH[m.kind] || m.kind || "耳语";
$p("rm-head").textContent = m.type === "encounter" ? "照面冲突溯源" : "风声溯源 · " + kZh;
$p("rm-summary").textContent = String(m.summary || "").slice(0, 15);
$p("rm-grid").innerHTML = '<div class="rm-kv"><span>来源</span><strong>' + esc(charName(m.source_id || m.author_id)) + '</strong></div><div class="rm-kv"><span>失真度</span><strong>' + dist + '%</strong></div><div class="rm-kv"><span>类型</span><strong>' + esc(kZh) + '</strong></div><div class="rm-kv"><span>seq / TTL</span><strong>#' + esc(m.seq || "-") + ' · ' + esc(m.ttl_min || 30) + 'm</strong></div>';
d.hidden = false;
}
function wireSignposts() {
var pb = $p("signpost-place-btn"), inp = $p("signpost-text"), ts = $p("signpost-toast"), ls = $p("signpost-list");
if (pb && inp) pb.addEventListener("click", function () {
if (typeof placeSignpost !== "function") return;
var r = placeSignpost(selectedNodeId, inp.value);
if (ts) { ts.className = r.ok ? "toast" : "toast err"; ts.textContent = r.ok ? ("已插路牌：" + nodeZh(r.nodeId) + "「" + r.text + "」") : r.error; }
if (r.ok) inp.value = "";
});
if (ls) ls.addEventListener("click", function (ev) {
var b = ev.target.closest("[data-rm-sign]");
if (!b || typeof removeSignpost !== "function") return;
var n = b.getAttribute("data-rm-sign");
if (removeSignpost(n) && ts) { ts.className = "toast"; ts.textContent = "已移除路牌：" + nodeZh(n); }
});
renderSignpostPanel();
}
