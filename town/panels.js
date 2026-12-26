// AI Town — Panels (signpost/IOU/violation/timeline/rumor) & Snapshot Export/Import
var $p=function(i){return document.getElementById(i);};
var ALLOWED_SEEDS=["drought_calm","storm_flood","iou_crisis"];
var ALLOWED_WEATHERS=["晴晨","暴雨","停电夜"];
var ALLOWED_PLAN_ACTIONS=["move","fetch_water","drop_note","pledge_iou","whisper","refute"];
var ALLOWED_CHARS=["c_chen","c_lin","c_su","c_ye","c_zhou"];
var SCHEMA_VERSION=1;
var ALLOWED_RUMOR_KINDS=["whisper","post","refute"];
var customFrictions=[];
var customRumors=[];
function getCustomFrictions(){return customFrictions.slice();}
function getCustomRumors(){return customRumors.slice();}
function applySandboxOverlays(data){
if(!data||typeof data!=="object")return;
if(Array.isArray(data.characters)){
customFrictions.forEach(function(e){
var ch=data.characters.find(function(x){return x.char_id===e.from;});
if(ch)ch.friction_with=e.to;
});
}
if(customRumors.length){
if(!Array.isArray(data.rumors))data.rumors=[];
var ex={};data.rumors.forEach(function(r){if(r&&r.id)ex[r.id]=1;});
customRumors.forEach(function(r){
if(!ex[r.id])data.rumors.push({id:r.id,author_id:r.author_id,source_id:r.author_id,kind:r.kind,distortion:0,seq:lastLogSeq||0,ttl_min:30,summary:r.summary,text:r.summary});
});
}
}
function addCustomFriction(a,b){
if(ALLOWED_CHARS.indexOf(a)<0||ALLOWED_CHARS.indexOf(b)<0||a===b)return {ok:false,error:"请选择两名不同的居民"};
if(customFrictions.some(function(e){return e.from===a&&e.to===b;}))return {ok:false,error:"该摩擦连线已存在"};
customFrictions.push({from:a,to:b});
if(worldData){applySandboxOverlays(worldData);if(typeof syncTown3D==="function")syncTown3D();}
renderSandboxEdPanel();return {ok:true};
}
function removeCustomFriction(idx){
if(idx<0||idx>=customFrictions.length)return false;
var rem=customFrictions.splice(idx,1)[0];
if(worldData&&Array.isArray(worldData.characters)){
var ch=worldData.characters.find(function(x){return x.char_id===rem.from;});
if(ch&&ch.friction_with===rem.to)ch.friction_with=null;
if(typeof syncTown3D==="function")syncTown3D();
}
renderSandboxEdPanel();return true;
}
function addCustomRumor(cid,kind,raw){
if(ALLOWED_CHARS.indexOf(cid)<0)return {ok:false,error:"未知居民"};
var k=ALLOWED_RUMOR_KINDS.indexOf(kind)>=0?kind:"whisper";
var s=String(raw==null?"":raw).replace(/[\x00-\x1f\x7f<>\r\n\t]+/g," ").replace(/char_secrets?/gi,"").trim();
if(!s||Array.from(s).length>15)return {ok:false,error:"风声须为 1–15 字纯文本"};
customRumors.push({id:"cr-"+Date.now()+"-"+customRumors.length,author_id:cid,kind:k,summary:s});
if(worldData){applySandboxOverlays(worldData);if(typeof syncTown3D==="function")syncTown3D();if(typeof renderTicker==="function")renderTicker();}
renderSandboxEdPanel();return {ok:true};
}
function removeCustomRumor(id){
var idx=customRumors.findIndex(function(r){return r.id===id;});
if(idx<0)return false;
customRumors.splice(idx,1);
if(worldData&&Array.isArray(worldData.rumors))worldData.rumors=worldData.rumors.filter(function(r){return r.id!==id;});
if(typeof syncTown3D==="function")syncTown3D();if(typeof renderTicker==="function")renderTicker();
renderSandboxEdPanel();return true;
}
function renderSandboxEdPanel(){
var fl=$p("ed-fric-list"),rl=$p("ed-rum-list");
if(fl)fl.innerHTML=customFrictions.length?customFrictions.map(function(e,i){return '<li class="signpost-row"><span>'+esc(charName(e.from))+' ↔ '+esc(charName(e.to))+'</span><button type="button" class="signpost-rm" data-rm-fric="'+i+'" aria-label="移除摩擦">移除</button></li>';}).join(""):'<li class="sub-empty">暂无自定义摩擦连线</li>';
if(rl)rl.innerHTML=customRumors.length?customRumors.map(function(r){return '<li class="signpost-row"><span>['+esc(RUMOR_KIND_ZH[r.kind]||r.kind)+'] '+esc(charName(r.author_id))+'：'+esc(r.summary)+'</span><button type="button" class="signpost-rm" data-rm-rum="'+esc(r.id)+'" aria-label="移除风声">移除</button></li>';}).join(""):'<li class="sub-empty">暂无自定义风声</li>';
}
function wireSandboxEd(){
var fb=$p("ed-fric-add"),rb=$p("ed-rum-add"),fl=$p("ed-fric-list"),rl=$p("ed-rum-list"),ts=$p("ed-toast");
function say(m,e){if(ts){ts.className=e?"toast err":"toast";ts.textContent=m;}}
if(fb)fb.addEventListener("click",function(){var r=addCustomFriction($p("ed-fric-a").value,$p("ed-fric-b").value);say(r.ok?"已更新 3D 摩擦连线（零请求）":r.error,!r.ok);});
if(rb)rb.addEventListener("click",function(){var r=addCustomRumor($p("ed-rum-char").value,$p("ed-rum-kind").value,$p("ed-rum-text").value);if(r.ok)$p("ed-rum-text").value="";say(r.ok?"已添加本地风声（零请求）":r.error,!r.ok);});
if(fl)fl.addEventListener("click",function(ev){var b=ev.target.closest("[data-rm-fric]");if(b){removeCustomFriction(Number(b.getAttribute("data-rm-fric")));say("已移除摩擦连线",false);}});
if(rl)rl.addEventListener("click",function(ev){var b=ev.target.closest("[data-rm-rum]");if(b){removeCustomRumor(b.getAttribute("data-rm-rum"));say("已移除风声",false);}});
renderSandboxEdPanel();
}
function esRow(l,t){return '<span class="es-row"><span class="es-dot'+(l?' live':'')+'"></span><span>'+t+'</span></span>';}
function hasForbiddenSecretKey(o){
if(!o||typeof o!=="object")return false;
for(var k=Object.keys(o),i=0;i<k.length;i++)if(/char_secrets?/i.test(k[i])||hasForbiddenSecretKey(o[k[i]]))return true;
return false;
}
function isSafeStr15(s){return typeof s==="string"&&!/[\x00-\x1f\x7f<>]/.test(s)&&Array.from(s).length<=15;}
function renderSignpostPanel(){
var l=$p("signpost-list"),h=$p("signpost-target"),sel=(typeof selectedNodeId!=="undefined"&&selectedNodeId)?selectedNodeId:"n_plaza";
if(h)h.textContent="节点："+nodeZh(sel);
if(!l)return;
var m=(typeof getSignposts==="function")?getSignposts():{},ks=Object.keys(m);
l.innerHTML=ks.length?ks.map(function(n){return '<li class="signpost-row"><span><strong>'+esc(nodeZh(n))+'</strong> · '+esc(m[n].text)+'</span><button type="button" class="signpost-rm" data-rm-sign="'+esc(n)+'" aria-label="移除路牌">移除</button></li>';}).join(""):'<li class="sub-empty">暂无自定义路牌（仅本地沙盒生效）</li>';
}
function renderIous(){
var ul=$p("iou-list");if(!ul||!worldData)return;
var a=Array.isArray(worldData.ious)?worldData.ious:[];
if(!a.length){ul.innerHTML='<li class="sub-empty">暂无未结欠条（账本清白）</li>';return;}
var now=Date.now();
ul.innerHTML=a.map(function(x){
var ts=x.due_at?Date.parse(x.due_at):0,od=!!(x.overdue||(ts&&isFinite(ts)&&ts<now&&x.status!=="settled"));
return '<li class="sub-item'+(od?' overdue':'')+'"><b>'+esc(charName(x.debtor_id))+'</b> 欠 <b>'+esc(charName(x.creditor_id))+'</b> '+esc(x.amount)+' '+esc(x.resource_key||"")+(od?' <span class="v-badge">已逾期 · R2公示</span>':' <span class="raw-id">到期 '+esc(String(x.due_at||"").slice(0,16).replace("T"," "))+'</span>')+'</li>';
}).join("");
}
function renderEmptyStateBox(){
var box=$p("town-empty-state");if(!box||!worldData)return;
var ev=(worldData.events_runtime||[]).length,rm=(worldData.rumors||[]).length,io=(worldData.ious||[]).length,fp=(worldData.footprints||[]).length,vi=(worldData.violations||[]).length;
box.innerHTML='<strong>山谷实时状态说明</strong>'+esRow(ev>0,ev>0?'活跃事件 '+ev+' 件 · 焦点中':'当前无活跃事件')+esRow(rm>0,rm>0?'流言风声 '+rm+' 条':'暂无风声')+esRow(io>0,io>0?'未结欠条 '+io+' 张（R2公示）':'暂无未结欠条')+esRow(fp+vi>0,'足迹 '+fp+' 条 · 违章 '+vi+' 条');
var eb=$p("town-encounters-box");
if(eb){var en=Array.isArray(worldData.encounters)?worldData.encounters:[];eb.innerHTML='<strong>近期照面（encounters · '+en.length+'）</strong>'+(en.length?en.slice(0,6).map(function(e){var w=Array.isArray(e.participants)?e.participants.map(charName).join(" / "):(charName(e.actor_a)+" / "+charName(e.actor_b));return '<div class="sub-item">'+esc(w)+' @ '+esc(nodeZh(e.node_id))+(e.summary?'：'+esc(e.summary):'')+'</div>';}).join(""):'<span class="sub-empty">暂无照面记录</span>');}
var vb=$p("town-violations-box");
if(vb){var vs=Array.isArray(worldData.violations)?worldData.violations:[];vb.innerHTML='<strong>违章公示（violations · '+vs.length+'）</strong>'+(vs.length?vs.slice(0,8).map(function(v){return '<div class="sub-item overdue">'+esc(v.rule_id||"R?")+' · '+esc(charName(v.char_id||v.actor_id))+' @ '+esc(nodeZh(v.node_id))+(v.reason?'：'+esc(v.reason):'')+'</div>';}).join(""):'<span class="sub-empty">暂无违章公示记录</span>');}
}
function renderFollowCard(){
var fc=$p("follow-card");
if(!followCharId||!worldData){if(fc)fc.classList.remove("show");if(typeof updateRelLineFocus==="function")updateRelLineFocus();return;}
if(typeof updateRelLineFocus==="function")updateRelLineFocus();
var c=(worldData.characters||[]).find(function(x){return x.char_id===followCharId;});
if(!c){fc.classList.remove("show");return;}
var vio=getViolationsByTarget().byChar[c.char_id]||0,cn=c.current_node||c.home_node;
var fr=c.friction_with?(charName(c.friction_with)+' <span class="raw-id">'+esc(c.friction_with)+'</span>'):"无";
fc.classList.add("show");
fc.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;gap:6px;"><strong style="font-size:12px;"><span class="dot" style="display:inline-block;margin-right:5px;background:'+esc(c.badge_color)+';box-shadow:none;"></span>'+esc(charName(c.char_id))+' <span class="raw-id">'+esc(c.char_id)+'</span>'+(vio>0?'<span class="v-badge">违章 '+vio+'</span>':'')+'</strong><button type="button" class="pill" data-action="unfollow" style="padding:1px 7px;font-size:10px;">退出跟随</button></div><div style="color:var(--muted);">职责：'+esc(charRoleZh(c.char_id,c.role))+'</div><div style="color:var(--muted);">节点：'+esc(nodeZh(cn))+' · '+esc(STATE_ZH[c.state]||c.state)+'</div><div>标志物：'+esc(c.prop)+'</div><div>执念：'+esc(c.obsession)+'</div><div>摩擦：'+fr+'</div>';
}
function renderTicker(){
var el=$p("ticker-body"),tb=$p("timeline-toggle"),tu=$p("timeline-list");
if(!el||!worldData)return;
var ls=[],ev=worldData.events_runtime||[],rm=worldData.rumors||[],io=worldData.ious||[];
if(ev.length)ls.push('<span style="color:#ffe4a3;">[事件] '+esc(ev[0].spotlight_text||ev[0].event_id)+'</span>');
if(logEntries.length){var l=logEntries[logEntries.length-1];ls.push('<span>[#'+esc(l.seq)+'] '+esc(charName(l.actor_id))+' @ '+esc(nodeZh(l.node_id))+'：'+esc(l.text)+'</span>');}
if(rm.length)ls.push('<span style="color:#c9b6ff;">[风声] '+esc(nodeZh(rm[0].node_id))+'：'+esc(rm[0].text)+'</span>');
if(io.length)ls.push('<span style="color:#ffd2cf;">[欠条] 未结 '+io.length+' 张</span>');
el.innerHTML=ls.length?ls.join("　｜　"):'<span class="ticker-muted">山谷安静运转中</span>';
if(tb)tb.textContent="最近动态 ("+logEntries.length+")";
if(tu)tu.innerHTML=logEntries.length?logEntries.slice(-20).reverse().map(function(e){return '<li class="tl-item"><span><b>'+esc(charName(e.actor_id))+'</b> <span class="raw-id">@ '+esc(nodeZh(e.node_id))+'</span>：'+esc(e.text)+'</span><span class="tl-time">'+esc(fmtRelTime(e.created_at||e.ts||e.timestamp))+'</span></li>';}).join(""):'<li class="sub-empty">暂无世界日志</li>';
}
function closeQuickBar(r){var b=$p("quick-bar");if(b)b.hidden=true;if(r&&lastQuickTrigger&&lastQuickTrigger.focus)lastQuickTrigger.focus();}
function closeRumorProvenance(r){var d=$p("rumor-drawer");if(d)d.hidden=true;if(r&&lastProvenanceTrigger&&lastProvenanceTrigger.focus)lastProvenanceTrigger.focus();}
function setQaDryrun(t,w){var e=$p("qa-dryrun");if(!e)return;e.textContent=t||"";e.classList.toggle("warn",!!w);}
function openRumorProvenance(cid,trig){
var d=$p("rumor-drawer"),m=rumorMetaByChar[cid];if(!d||!m)return;
if(trig)lastProvenanceTrigger=trig;
var dist=Math.round((Number(m.distortion||0))*100),kZh=RUMOR_KIND_ZH[m.kind]||m.kind||"耳语";
$p("rm-head").textContent=m.type==="encounter"?"照面冲突溯源":"风声溯源 · "+kZh;
$p("rm-summary").textContent=String(m.summary||"").slice(0,15);
$p("rm-grid").innerHTML='<div class="rm-kv"><span>来源</span><strong>'+esc(charName(m.source_id||m.author_id))+'</strong></div><div class="rm-kv"><span>失真度</span><strong>'+dist+'%</strong></div><div class="rm-kv"><span>类型</span><strong>'+esc(kZh)+'</strong></div><div class="rm-kv"><span>seq / TTL</span><strong>#'+esc(m.seq||"-")+' · '+esc(m.ttl_min||30)+'m</strong></div>';
d.hidden=false;
}
function buildSnapshotPayload(opts){
var sg={},rs=(typeof getSignposts==="function")?getSignposts():{};
Object.keys(rs).forEach(function(k){sg[k]=rs[k].text;});
var st=(typeof activePlan!=="undefined"&&Array.isArray(activePlan.steps))?activePlan.steps.slice(0,4).map(function(s){return {action:s.action,target_node_id:s.target_node_id,note:String(s.note||"").slice(0,15)};}):[];
var fr=customFrictions.map(function(e){return {from:e.from,to:e.to};});
var rm=customRumors.map(function(r){return {author_id:r.author_id,kind:r.kind,summary:r.summary};});
var fi=Math.max(0,Math.min(4,Number(demoIdx)||0));var out={schema_version:SCHEMA_VERSION,version:1,seed:ALLOWED_SEEDS.indexOf(curDemoSeed)>=0?curDemoSeed:"storm_flood",frame_idx:fi,weather_preset:(typeof curWeatherPreset!=="undefined"&&ALLOWED_WEATHERS.indexOf(curWeatherPreset)>=0)?curWeatherPreset:"晴晨",signposts:sg,plan_steps:st,frictions:fr,rumors:rm};if(opts&&opts.branch)out.branch_from_frame=fi;return out;
}
function validateSnapshotObj(r){
if(!r||typeof r!=="object"||Array.isArray(r))return {ok:false,error:"快照须为 JSON 对象"};
if(hasForbiddenSecretKey(r))return {ok:false,error:"拒绝导入：含敏感字段 char_secrets"};
if(r.version!==1)return {ok:false,error:"版本不支持（需 version:1）"};
if(r.schema_version!=null&&r.schema_version!==SCHEMA_VERSION)return {ok:false,error:"schema_version 不支持（需 1）"};
if(r.branch_from_frame!=null&&(typeof r.branch_from_frame!=="number"||!isFinite(r.branch_from_frame)||Math.floor(r.branch_from_frame)!==r.branch_from_frame||r.branch_from_frame<0||r.branch_from_frame>4))return {ok:false,error:"branch_from_frame 须为 0–4 整数"};
if(ALLOWED_SEEDS.indexOf(r.seed)<0)return {ok:false,error:"无效种子："+String(r.seed||"").slice(0,20)};
if(typeof r.frame_idx!=="number"||!isFinite(r.frame_idx)||Math.floor(r.frame_idx)!==r.frame_idx||r.frame_idx<0||r.frame_idx>4)return {ok:false,error:"frame_idx 须为 0–4 整数"};
if(ALLOWED_WEATHERS.indexOf(r.weather_preset)<0)return {ok:false,error:"无效天气预设（晴晨/暴雨/停电夜）"};
var sg={};
if(r.signposts!=null){
if(typeof r.signposts!=="object"||Array.isArray(r.signposts))return {ok:false,error:"signposts 须为对象"};
for(var ks=Object.keys(r.signposts),i=0;i<ks.length;i++){
var nid=ks[i],v=r.signposts[nid];
if(typeof NODE_POS!=="undefined"&&!NODE_POS[nid])return {ok:false,error:"未知路牌节点"};
var tx=typeof v==="string"?v:(v&&typeof v.text==="string"?v.text:null);
if(tx===null||!isSafeStr15(tx)||!tx.trim())return {ok:false,error:"路牌须为 1–15 字纯文本"};
sg[nid]=tx.trim();
}}
var st=[];
if(r.plan_steps!=null){
if(!Array.isArray(r.plan_steps)||r.plan_steps.length>4)return {ok:false,error:"plan_steps 须 <=4 步"};
for(var j=0;j<r.plan_steps.length;j++){
var x=r.plan_steps[j];
if(!x||typeof x!=="object"||Array.isArray(x)||ALLOWED_PLAN_ACTIONS.indexOf(x.action)<0)return {ok:false,error:"动作链步骤无效"};
if(typeof NODE_POS!=="undefined"&&!NODE_POS[x.target_node_id])return {ok:false,error:"未知目标节点"};
var nt=x.note==null?"":x.note;
if(!isSafeStr15(nt))return {ok:false,error:"备注须 <=15 字纯文本"};
st.push({action:x.action,target_node_id:x.target_node_id,note:nt});
}}
var fr=[];
if(r.frictions!=null){
if(!Array.isArray(r.frictions)||r.frictions.length>12)return {ok:false,error:"frictions 须为 <=12 条数组"};
for(var fi=0;fi<r.frictions.length;fi++){
var fe=r.frictions[fi];
if(!fe||typeof fe!=="object"||ALLOWED_CHARS.indexOf(fe.from)<0||ALLOWED_CHARS.indexOf(fe.to)<0||fe.from===fe.to)return {ok:false,error:"摩擦连线 char_id 无效"};
fr.push({from:fe.from,to:fe.to});
}}
var rm=[];
if(r.rumors!=null){
if(!Array.isArray(r.rumors)||r.rumors.length>12)return {ok:false,error:"rumors 须为 <=12 条数组"};
for(var ri=0;ri<r.rumors.length;ri++){
var rr=r.rumors[ri];
if(!rr||typeof rr!=="object"||ALLOWED_CHARS.indexOf(rr.author_id)<0||ALLOWED_RUMOR_KINDS.indexOf(rr.kind)<0)return {ok:false,error:"风声 author_id 或 kind 无效"};
if(!isSafeStr15(rr.summary)||!rr.summary.trim())return {ok:false,error:"风声须为 1–15 字纯文本"};
rm.push({author_id:rr.author_id,kind:rr.kind,summary:rr.summary.trim()});
}}
var d={schema_version:SCHEMA_VERSION,version:1,seed:r.seed,frame_idx:r.frame_idx,weather_preset:r.weather_preset,signposts:sg,plan_steps:st,frictions:fr,rumors:rm};if(r.branch_from_frame!=null)d.branch_from_frame=r.branch_from_frame;return {ok:true,data:d};
}
function setSnapToast(m,e){var el=$p("snap-toast");if(!el)return;el.className=e?"toast err":"toast";el.textContent=m;}
function exportSnapshot(opts){
try{
var isBr=!!(opts&&opts.branch),pl=buildSnapshotPayload(opts);
var fn=isBr?("ai-town-branch-f"+pl.frame_idx+"-v1.json"):"ai-town-snapshot-v1.json";
var u=URL.createObjectURL(new Blob([JSON.stringify(pl,null,2)],{type:"application/json;charset=utf-8"}));
var a=document.createElement("a");a.href=u;a.download=fn;
document.body.appendChild(a);a.click();document.body.removeChild(a);
setTimeout(function(){URL.revokeObjectURL(u);},1000);
if(isBr)saveBranchHistoryEntry(pl,worldData?worldData.river_level:0);
var msg=isBr?("已从第 "+(pl.frame_idx+1)+" 帧另存分支（零请求）"):"已导出剧本快照（零请求）";
setSnapToast(msg,false);
var cp=$p("demo-caption");if(isBr&&cp)cp.textContent=msg;
}catch(e){setSnapToast("导出失败",true);}
}
function exportBranchSnapshot(){exportSnapshot({branch:true});}
function applySnapshotText(t){
var o;try{o=JSON.parse(String(t||""));}catch(e){setSnapToast("JSON 格式错误",true);return false;}
var res=validateSnapshotObj(o);if(!res.ok){setSnapToast(res.error,true);return false;}
var d=res.data;
if(typeof setDemoSeed==="function")setDemoSeed(d.seed);
if(!demoMode&&typeof setDemoMode==="function")setDemoMode(true);
if(typeof renderDemoFrame==="function")renderDemoFrame(d.frame_idx);
if(typeof applyWeatherPreset==="function")applyWeatherPreset(d.weather_preset);
if(typeof setSignpostsBulk==="function")setSignpostsBulk(d.signposts);
customFrictions=(d.frictions||[]).map(function(e){return {from:e.from,to:e.to};});
customRumors=(d.rumors||[]).map(function(r,i){return {id:"cr-imp-"+Date.now()+"-"+i,author_id:r.author_id,kind:r.kind,summary:r.summary};});
if(worldData){applySandboxOverlays(worldData);if(typeof syncTown3D==="function")syncTown3D();if(typeof renderTicker==="function")renderTicker();}
renderSandboxEdPanel();
if(typeof createPlan==="function"&&d.plan_steps.length>=2){createPlan(followCharId||"c_chen",d.plan_steps);if(typeof renderPlannerUI==="function")renderPlannerUI();if(typeof syncPlan3D==="function")syncPlan3D();}
setSnapToast("已导入："+d.seed+" · 帧"+(d.frame_idx+1)+" · "+d.weather_preset,false);
return true;
}
function wireSnapshotUI(){
var eb=$p("snap-export-btn"),ib=$p("snap-import-btn"),fi=$p("snap-file-input"),md=$p("snap-modal"),ab=$p("snap-apply-btn"),cb=$p("snap-close-btn"),ta=$p("snap-json-input");
if(eb)eb.addEventListener("click",exportSnapshot);
if(ib&&md)ib.addEventListener("click",function(){md.hidden=!md.hidden;});
if(cb&&md)cb.addEventListener("click",function(){md.hidden=true;});
if(fi)fi.addEventListener("change",function(){var f=fi.files&&fi.files[0];if(!f)return;var r=new FileReader();r.onload=function(){if(applySnapshotText(r.result)&&md)md.hidden=true;fi.value="";};r.onerror=function(){setSnapToast("读取失败",true);};r.readAsText(f,"utf-8");});
if(ab&&ta)ab.addEventListener("click",function(){if(applySnapshotText(ta.value)&&md){ta.value="";md.hidden=true;}});
wireBranchHistory();
}
function wireSignposts(){
var pb=$p("signpost-place-btn"),inp=$p("signpost-text"),ts=$p("signpost-toast"),ls=$p("signpost-list");
if(pb&&inp)pb.addEventListener("click",function(){if(typeof placeSignpost!=="function")return;var r=placeSignpost(selectedNodeId,inp.value);if(ts){ts.className=r.ok?"toast":"toast err";ts.textContent=r.ok?("已插路牌："+nodeZh(r.nodeId)+"「"+r.text+"」"):r.error;}if(r.ok)inp.value="";});
if(ls)ls.addEventListener("click",function(ev){var b=ev.target.closest("[data-rm-sign]");if(!b||typeof removeSignpost!=="function")return;var n=b.getAttribute("data-rm-sign");if(removeSignpost(n)&&ts){ts.className="toast";ts.textContent="已移除路牌："+nodeZh(n);}});
renderSignpostPanel();
}

var BRANCH_HIST_KEY="ai_town_branches_v1";
function loadBranchHistory(){
  try{
    var raw=JSON.parse(localStorage.getItem(BRANCH_HIST_KEY)||"[]");
    if(!Array.isArray(raw))return [];
    var out=[];
    for(var i=0;i<raw.length&&out.length<5;i++){
      var it=raw[i];if(!it||typeof it!=="object")continue;
      var vr=validateSnapshotObj(it.snap);
      if(!vr.ok)continue;
      out.push({id:String(it.id||("br-"+i)),ts:String(it.ts||""),river_level:Number(it.river_level)||0,snap:vr.data});
    }
    return out;
  }catch(e){return [];}
}
function saveBranchHistoryEntry(snap,riverLevel){
  var vr=validateSnapshotObj(snap);if(!vr.ok)return false;
  var hist=loadBranchHistory();
  hist.unshift({id:"br-"+Date.now()+"-"+hist.length,ts:new Date().toISOString(),river_level:Number(riverLevel)||0,snap:vr.data});
  if(hist.length>5)hist=hist.slice(0,5);
  try{localStorage.setItem(BRANCH_HIST_KEY,JSON.stringify(hist));}catch(e){}
  renderBranchHistory();
  return true;
}
function removeBranchHistoryEntry(id){
  var hist=loadBranchHistory().filter(function(x){return x.id!==id;});
  try{localStorage.setItem(BRANCH_HIST_KEY,JSON.stringify(hist));}catch(e){}
  renderBranchHistory();
}
function formatBranchLabel(e,i){
  var sp=e.snap,fc=(sp.frictions||[]).length,sc=Object.keys(sp.signposts||{}).length;
  return "#"+(i+1)+" "+sp.seed+" · 帧"+(sp.frame_idx+1)+" · 河"+e.river_level+" · 摩"+fc+" · 牌"+sc;
}
function renderBranchDiff(){
  var out=$p("br-diff-out"),sa=$p("br-diff-a"),sb=$p("br-diff-b");
  if(!out||!sa||!sb)return;
  var hist=loadBranchHistory();
  if(hist.length<2){out.textContent="至少需要 2 条分支记录才能对比";return;}
  var ea=hist[Number(sa.value)]||hist[0],eb=hist[Number(sb.value)]||hist[1];
  if(!ea||!eb){out.textContent="";return;}
  var a=ea.snap,b=eb.snap;
  var fA=(a.frictions||[]).map(function(x){return x.from+"↔"+x.to;}).sort();
  var fB=(b.frictions||[]).map(function(x){return x.from+"↔"+x.to;}).sort();
  var sA=a.signposts||{},sB=b.signposts||{};
  var sKeys=Object.keys(Object.assign({},sA,sB));
  var sDiff=sKeys.filter(function(k){return (sA[k]||"")!==(sB[k]||"");});
  var rows=[
    "<div><b>河水位：</b>"+esc(ea.river_level)+" → "+esc(eb.river_level)+"</div>",
    "<div><b>种子：</b>"+esc(a.seed)+" → "+esc(b.seed)+"</div>",
    "<div><b>帧号：</b>"+esc(a.frame_idx+1)+" → "+esc(b.frame_idx+1)+"</div>",
    "<div><b>摩擦边：</b>"+fA.length+" → "+fB.length+(fA.join(",")!==fB.join(",")?" ("+esc(fB.join("、")||"无")+")":"（相同）")+"</div>",
    "<div><b>路牌：</b>"+Object.keys(sA).length+" → "+Object.keys(sB).length+(sDiff.length?" ("+sDiff.map(function(k){return esc(nodeZh(k))+":"+esc(sA[k]||"无")+"→"+esc(sB[k]||"无");}).join("；")+")":"（相同）")+"</div>"
  ];
  out.innerHTML=rows.join("");
}
function renderBranchHistory(){
  var ul=$p("br-hist-list"),sa=$p("br-diff-a"),sb=$p("br-diff-b");
  var hist=loadBranchHistory();
  if(ul){
    ul.innerHTML=hist.length?hist.map(function(e,i){
      return '<li class="signpost-row br-row"><span>'+esc(formatBranchLabel(e,i))+'</span><span class="br-btns"><button type="button" class="signpost-rm br-load" data-load-br="'+esc(e.id)+'">载入</button><button type="button" class="signpost-rm" data-rm-br="'+esc(e.id)+'" aria-label="删除分支">×</button></span></li>';
    }).join(""):'<li class="sub-empty">暂无本地分支（点击“从此帧另存分支”记录）</li>';
  }
  if(sa&&sb){
    var opts=hist.map(function(e,i){return '<option value="'+i+'">'+esc(formatBranchLabel(e,i))+'</option>';}).join("");
    sa.innerHTML=opts;sb.innerHTML=opts;
    if(hist.length>=2){sa.value="0";sb.value="1";}
  }
}
function wireBranchHistory(){
  var ul=$p("br-hist-list"),db=$p("br-diff-btn");
  if(ul)ul.addEventListener("click",function(ev){
    var lb=ev.target.closest("[data-load-br]");
    if(lb){
      var id=lb.getAttribute("data-load-br");
      var found=loadBranchHistory().find(function(x){return x.id===id;});
      if(found)applySnapshotText(JSON.stringify(found.snap));
      return;
    }
    var rb=ev.target.closest("[data-rm-br]");
    if(rb){removeBranchHistoryEntry(rb.getAttribute("data-rm-br"));setSnapToast("已删除分支记录",false);}
  });
  if(db)db.addEventListener("click",renderBranchDiff);
  renderBranchHistory();
}
