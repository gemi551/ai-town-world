// AI Town — Snapshot v1 schema, validation, export/import, branch history (last 5) & diff
var SCHEMA_VERSION=1;
var ALLOWED_SEEDS=["drought_calm","storm_flood","iou_crisis"];
var ALLOWED_WEATHERS=["晴晨","暴雨","停电夜"];
var ALLOWED_PLAN_ACTIONS=["move","fetch_water","drop_note","pledge_iou","whisper","refute"];
var ALLOWED_CHARS=["c_chen","c_lin","c_su","c_ye","c_zhou"];
var ALLOWED_RUMOR_KINDS=["whisper","post","refute"];
var ALLOWED_ROUTINES=["巡查","闲逛","守桥","休战"];
var ALLOWED_NODES=["n_plaza","n_bridge","n_ford","n_pump","n_gen","n_granary","n_house_a","n_house_b","n_house_c","n_mill"];
var BRANCH_HIST_KEY="ai_town_branches_v1",$g=function(i){return document.getElementById(i);};
function hasForbiddenSecretKey(o){if(!o||typeof o!=="object")return false;for(var k=Object.keys(o),i=0;i<k.length;i++)if(/char_secrets?/i.test(k[i])||hasForbiddenSecretKey(o[k[i]]))return true;return false;}
function isSafeStr15(s){return typeof s==="string"&&!/[\x00-\x1f\x7f<>]/.test(s)&&Array.from(s).length<=15;}
function isKnownNodeId(n){return (typeof NODE_POS!=="undefined"&&NODE_POS&&NODE_POS[n])||ALLOWED_NODES.indexOf(n)>=0;}
function buildSnapshotPayload(opts){
var sg={},rs=(typeof getSignposts==="function")?getSignposts():{};
Object.keys(rs).forEach(function(k){sg[k]=rs[k].text;});
var st=(typeof activePlan!=="undefined"&&Array.isArray(activePlan.steps))?activePlan.steps.slice(0,4).map(function(s){return {action:s.action,target_node_id:s.target_node_id,note:String(s.note||"").slice(0,15)};}):[];
var fr=(typeof getCustomFrictions==="function")?getCustomFrictions().map(function(e){return {from:e.from,to:e.to};}):[];
var rm=(typeof getCustomRumors==="function")?getCustomRumors().map(function(r){return {author_id:r.author_id,kind:r.kind,summary:r.summary};}):[];
var rt={},rr=(typeof getCustomRoutines==="function")?getCustomRoutines():{};
Object.keys(rr).forEach(function(c){var it=rr[c];if(ALLOWED_CHARS.indexOf(c)>=0&&it&&ALLOWED_ROUTINES.indexOf(it.label)>=0){rt[c]={label:it.label};if(it.target_node_id&&isKnownNodeId(it.target_node_id))rt[c].target_node_id=it.target_node_id;}});
var fi=Math.max(0,Math.min(4,Number(demoIdx)||0));
var ce=(typeof getCustomEvent==="function")?getCustomEvent():null;var ob=(typeof getCustomObsessions==="function")?getCustomObsessions():{};var out={schema_version:SCHEMA_VERSION,version:1,seed:ALLOWED_SEEDS.indexOf(curDemoSeed)>=0?curDemoSeed:"storm_flood",frame_idx:fi,weather_preset:(typeof curWeatherPreset!=="undefined"&&ALLOWED_WEATHERS.indexOf(curWeatherPreset)>=0)?curWeatherPreset:"晴晨",signposts:sg,plan_steps:st,frictions:fr,rumors:rm,routines:rt,obsessions:ob};if(ce)out.custom_event=ce;
if(opts&&opts.branch)out.branch_from_frame=fi;
return out;
}
function getSnapshotEngine(){return (typeof globalThis!=="undefined"&&globalThis.AiTownSnapshot)?globalThis.AiTownSnapshot:null;}
function fmtEngErr(ev){var c=ev&&ev.code,m=(ev&&ev.errors&&ev.errors.length)?ev.errors.slice(0,2).join("；"):"校验失败";return c==="UNSUPPORTED_SNAPSHOT_VERSION"?("版本不支持（UNSUPPORTED_SNAPSHOT_VERSION）："+m):("快照校验拦截（"+(c||"INVALID")+"）："+m);}
function validateFallbackValues(r){
var rk=["resources","inventory","economy","stockpile"],fk=["food","power","water"],i,j,k,v,o;
for(i=0;i<fk.length;i++){if(r[fk[i]]!=null&&(typeof r[fk[i]]!=="number"||!isFinite(r[fk[i]])||r[fk[i]]<0))return {ok:false,code:"INVALID_SNAPSHOT_VALUES",error:"快照资源无效（"+fk[i]+" 须为非负有限数）"};}
for(i=0;i<rk.length;i++){o=r[rk[i]];if(o==null)continue;if(typeof o!=="object"||Array.isArray(o))return {ok:false,code:"INVALID_SNAPSHOT_VALUES",error:rk[i]+" 须为对象"};for(var ks=Object.keys(o),j=0;j<ks.length;j++){v=o[ks[j]];if(v!=null&&(typeof v!=="number"||!isFinite(v)||v<0))return {ok:false,code:"INVALID_SNAPSHOT_VALUES",error:"快照资源无效（"+rk[i]+"."+ks[j]+" 须为非负有限数）"};}}
function chkXZ(obj,lb){if(!obj||typeof obj!=="object")return null;var ax=["x","z"];for(var a=0;a<ax.length;a++){var c=ax[a];if(obj[c]!=null){if(typeof obj[c]!=="number"||!isFinite(obj[c])||Math.abs(obj[c])>80)return {ok:false,code:"INVALID_SNAPSHOT_VALUES",error:"快照坐标越界（"+lb+"."+c+" 须为有限数且 |v|<=80）"};}}return null;}
if(r.coords!=null){var ce=chkXZ(r.coords,"coords");if(ce)return ce;}
var lk=["entities","agents","characters","npcs","nodes"];
for(i=0;i<lk.length;i++){var ls=r[lk[i]];if(ls==null)continue;if(!Array.isArray(ls))return {ok:false,code:"INVALID_SNAPSHOT_VALUES",error:lk[i]+" 须为数组"};for(j=0;j<ls.length;j++){var ee=chkXZ(ls[j],lk[i]+"["+j+"]");if(ee)return ee;}}
return {ok:true};
}
function validateSnapshotObj(r){
if(!r||typeof r!=="object"||Array.isArray(r))return {ok:false,error:"快照须为 JSON 对象"};
if(hasForbiddenSecretKey(r))return {ok:false,error:"拒绝导入：含敏感字段 char_secrets"};
var eng=getSnapshotEngine();
if(eng&&typeof eng.validateSnapshot==="function"){var ev=eng.validateSnapshot(r);if(!ev.ok)return {ok:false,code:ev.code||"INVALID_SNAPSHOT",error:fmtEngErr(ev)};}
if(r.version!==1)return {ok:false,code:"UNSUPPORTED_SNAPSHOT_VERSION",error:"版本不支持（需 version:1）"};
if(r.schema_version!=null&&r.schema_version!==SCHEMA_VERSION)return {ok:false,code:"UNSUPPORTED_SNAPSHOT_VERSION",error:"schema_version 不支持（需 1）"};
var fv=validateFallbackValues(r);if(!fv.ok)return fv;
if(r.branch_from_frame!=null&&(typeof r.branch_from_frame!=="number"||!isFinite(r.branch_from_frame)||Math.floor(r.branch_from_frame)!==r.branch_from_frame||r.branch_from_frame<0||r.branch_from_frame>4))return {ok:false,error:"branch_from_frame 须为 0–4 整数"};
if(ALLOWED_SEEDS.indexOf(r.seed)<0)return {ok:false,error:"无效种子："+String(r.seed||"").slice(0,20)};
if(typeof r.frame_idx!=="number"||!isFinite(r.frame_idx)||Math.floor(r.frame_idx)!==r.frame_idx||r.frame_idx<0||r.frame_idx>4)return {ok:false,error:"frame_idx 须为 0–4 整数"};
if(ALLOWED_WEATHERS.indexOf(r.weather_preset)<0)return {ok:false,error:"无效天气预设（晴晨/暴雨/停电夜）"};
var sg={};
if(r.signposts!=null){
if(typeof r.signposts!=="object"||Array.isArray(r.signposts))return {ok:false,error:"signposts 须为对象"};
for(var ks=Object.keys(r.signposts),i=0;i<ks.length;i++){
var nid=ks[i],v=r.signposts[nid];if(!isKnownNodeId(nid))return {ok:false,error:"未知路牌节点"};
var tx=typeof v==="string"?v:(v&&typeof v.text==="string"?v.text:null);
if(tx===null||!isSafeStr15(tx)||!tx.trim())return {ok:false,error:"路牌须为 1–15 字纯文本"};
sg[nid]=tx.trim();
}
}
var st=[];
if(r.plan_steps!=null){
if(!Array.isArray(r.plan_steps)||r.plan_steps.length>4)return {ok:false,error:"plan_steps 须 <=4 步"};
for(var j=0;j<r.plan_steps.length;j++){
var x=r.plan_steps[j];
if(!x||typeof x!=="object"||Array.isArray(x)||ALLOWED_PLAN_ACTIONS.indexOf(x.action)<0)return {ok:false,error:"动作链步骤无效"};
if(!isKnownNodeId(x.target_node_id))return {ok:false,error:"未知目标节点"};
var nt=x.note==null?"":x.note;if(!isSafeStr15(nt))return {ok:false,error:"备注须 <=15 字纯文本"};
st.push({action:x.action,target_node_id:x.target_node_id,note:nt});
}
}
var fr=[];
if(r.frictions!=null){
if(!Array.isArray(r.frictions)||r.frictions.length>12)return {ok:false,error:"frictions 须为 <=12 条数组"};
for(var fi=0;fi<r.frictions.length;fi++){
var fe=r.frictions[fi];
if(!fe||typeof fe!=="object"||ALLOWED_CHARS.indexOf(fe.from)<0||ALLOWED_CHARS.indexOf(fe.to)<0||fe.from===fe.to)return {ok:false,error:"摩擦连线 char_id 无效"};
fr.push({from:fe.from,to:fe.to});
}
}
var rm=[];
if(r.rumors!=null){
if(!Array.isArray(r.rumors)||r.rumors.length>12)return {ok:false,error:"rumors 须为 <=12 条数组"};
for(var ri=0;ri<r.rumors.length;ri++){
var rr=r.rumors[ri];
if(!rr||typeof rr!=="object"||ALLOWED_CHARS.indexOf(rr.author_id)<0||ALLOWED_RUMOR_KINDS.indexOf(rr.kind)<0)return {ok:false,error:"风声 author_id 或 kind 无效"};
if(!isSafeStr15(rr.summary)||!rr.summary.trim())return {ok:false,error:"风声须为 1–15 字纯文本"};
rm.push({author_id:rr.author_id,kind:rr.kind,summary:rr.summary.trim()});
}
}
var rt={};
if(r.routines!=null){
if(typeof r.routines!=="object"||Array.isArray(r.routines))return {ok:false,error:"routines 须为对象"};
for(var rks=Object.keys(r.routines),k=0;k<rks.length;k++){
var cid=rks[k],rv=r.routines[cid];
if(ALLOWED_CHARS.indexOf(cid)<0)return {ok:false,error:"routines 含未知 char_id"};
if(!rv||typeof rv!=="object"||ALLOWED_ROUTINES.indexOf(rv.label)<0)return {ok:false,error:"日常意图须为 巡查/闲逛/守桥/休战"};
var en={label:rv.label};
if(rv.target_node_id!=null&&rv.target_node_id!==""){
if(typeof rv.target_node_id!=="string"||!isKnownNodeId(rv.target_node_id))return {ok:false,error:"routines 目标节点无效"};
en.target_node_id=rv.target_node_id;
}
rt[cid]=en;
}
}
var ce=null;
if(r.custom_event!=null){
var ev=r.custom_event;
if(typeof ev!=="object"||Array.isArray(ev))return {ok:false,error:"custom_event 须为对象"};
if(ev.id!=="r_custom")return {ok:false,error:"custom_event.id 须为 r_custom"};
if(!isSafeStr15(ev.title)||!ev.title.trim())return {ok:false,error:"事件标题须为 1–15 字纯文本"};
if(typeof ev.target_node_id!=="string"||!isKnownNodeId(ev.target_node_id))return {ok:false,error:"custom_event 目标节点无效"};
if(typeof ev.flood!=="boolean")return {ok:false,error:"custom_event.flood 须为布尔值"};
var bc=ev.broadcast==null?"":ev.broadcast;
if(!isSafeStr15(bc))return {ok:false,error:"事件播报须 <=15 字纯文本"};
ce={id:"r_custom",title:ev.title.trim(),target_node_id:ev.target_node_id,flood:ev.flood,broadcast:bc.trim()};
}
var ob={};
if(r.obsessions!=null){
if(typeof r.obsessions!=="object"||Array.isArray(r.obsessions))return {ok:false,error:"obsessions 须为对象"};
for(var oks=Object.keys(r.obsessions),oi=0;oi<oks.length;oi++){
var oc=oks[oi],ov=r.obsessions[oc];
if(ALLOWED_CHARS.indexOf(oc)<0)return {ok:false,error:"obsessions 含未知 char_id"};
if(typeof ov!=="string"||/[\x00-\x1f\x7f<>]/.test(ov)||!ov.trim()||Array.from(ov).length>14)return {ok:false,error:"执念须为 1–14 字纯文本"};
ob[oc]=ov.trim();
}
}
var d={schema_version:SCHEMA_VERSION,version:1,seed:r.seed,frame_idx:r.frame_idx,weather_preset:r.weather_preset,signposts:sg,plan_steps:st,frictions:fr,rumors:rm,routines:rt,obsessions:ob};
if(ce)d.custom_event=ce;
if(r.branch_from_frame!=null)d.branch_from_frame=r.branch_from_frame;
return {ok:true,data:d};
}
function setSnapToast(m,e){var el=$g("snap-toast");if(!el)return;el.className=e?"toast err":"toast";el.textContent=m;}
function exportSnapshot(opts){
try{
var isBr=!!(opts&&opts.branch),pl=buildSnapshotPayload(opts);
var fn=isBr?("ai-town-branch-f"+pl.frame_idx+"-v1.json"):"ai-town-snapshot-v1.json";
var u=URL.createObjectURL(new Blob([JSON.stringify(pl,null,2)],{type:"application/json;charset=utf-8"}));
var a=document.createElement("a");a.href=u;a.download=fn;document.body.appendChild(a);a.click();document.body.removeChild(a);
setTimeout(function(){URL.revokeObjectURL(u);},1000);
if(isBr)saveBranchHistoryEntry(pl,worldData?worldData.river_level:0);
var msg=isBr?("已从第 "+(pl.frame_idx+1)+" 帧另存分支（零请求）"):"已导出剧本快照（零请求）";
setSnapToast(msg,false);var cp=$g("demo-caption");if(isBr&&cp)cp.textContent=msg;
}catch(e){setSnapToast("导出失败",true);}
}
function exportBranchSnapshot(){exportSnapshot({branch:true});}
function applySnapshotText(t){
var o;try{o=JSON.parse(String(t||""));}catch(e){setSnapToast("JSON 格式错误",true);return false;}
var eng=getSnapshotEngine();
if(eng&&typeof eng.dryRunApply==="function"){var dr=eng.dryRunApply(o,function(){});if(!dr.ok){setSnapToast(fmtEngErr(dr),true);return false;}}
var res=validateSnapshotObj(o);if(!res.ok){setSnapToast(res.error,true);return false;}
var d=res.data;
if(eng&&typeof eng.commitAtomic==="function"){var cm=eng.commitAtomic(res.data,function(){});if(!cm.ok){setSnapToast(fmtEngErr(cm),true);return false;}d=cm.snapshot;}
if(typeof setDemoSeed==="function")setDemoSeed(d.seed);
if(!demoMode&&typeof setDemoMode==="function")setDemoMode(true);
if(typeof renderDemoFrame==="function")renderDemoFrame(d.frame_idx);
if(typeof applyWeatherPreset==="function")applyWeatherPreset(d.weather_preset);
if(typeof setSignpostsBulk==="function")setSignpostsBulk(d.signposts);
if(typeof setCustomSandboxState==="function")setCustomSandboxState(d.frictions||[],d.rumors||[],d.routines||{},d.custom_event||null,d.obsessions||{});
if(worldData){if(typeof renderTownData==="function")renderTownData(worldData);else{if(typeof applySandboxOverlays==="function")applySandboxOverlays(worldData);if(typeof syncTown3D==="function")syncTown3D();if(typeof renderTicker==="function")renderTicker();}}
if(typeof renderSandboxEdPanel==="function")renderSandboxEdPanel();
if(typeof createPlan==="function"&&d.plan_steps.length>=2){createPlan(followCharId||"c_chen",d.plan_steps);if(typeof renderPlannerUI==="function")renderPlannerUI();if(typeof syncPlan3D==="function")syncPlan3D();}
setSnapToast("已导入："+d.seed+" · 帧"+(d.frame_idx+1)+" · "+d.weather_preset,false);return true;
}
function wireSnapshotUI(){
var eb=$g("snap-export-btn"),ib=$g("snap-import-btn"),fi=$g("snap-file-input"),md=$g("snap-modal"),ab=$g("snap-apply-btn"),cb=$g("snap-close-btn"),ta=$g("snap-json-input");
if(eb)eb.addEventListener("click",exportSnapshot);
if(ib&&md)ib.addEventListener("click",function(){md.hidden=!md.hidden;});
if(cb&&md)cb.addEventListener("click",function(){md.hidden=true;});
if(fi)fi.addEventListener("change",function(){var f=fi.files&&fi.files[0];if(!f)return;var r=new FileReader();r.onload=function(){if(applySnapshotText(r.result)&&md)md.hidden=true;fi.value="";};r.onerror=function(){setSnapToast("读取失败",true);};r.readAsText(f,"utf-8");});
if(ab&&ta)ab.addEventListener("click",function(){if(applySnapshotText(ta.value)&&md){ta.value="";md.hidden=true;}});
wireBranchHistory();
}
function loadBranchHistory(){
try{
var raw=JSON.parse(localStorage.getItem(BRANCH_HIST_KEY)||"[]");if(!Array.isArray(raw))return [];
var out=[];for(var i=0;i<raw.length&&out.length<5;i++){var it=raw[i];if(!it||typeof it!=="object")continue;var vr=validateSnapshotObj(it.snap);if(!vr.ok)continue;out.push({id:String(it.id||("br-"+i)),ts:String(it.ts||""),river_level:Number(it.river_level)||0,snap:vr.data});}
return out;
}catch(e){return [];}
}
function saveBranchHistoryEntry(snap,rv){
var vr=validateSnapshotObj(snap);if(!vr.ok)return false;
var h=loadBranchHistory();h.unshift({id:"br-"+Date.now()+"-"+h.length,ts:new Date().toISOString(),river_level:Number(rv)||0,snap:vr.data});
if(h.length>5)h=h.slice(0,5);try{localStorage.setItem(BRANCH_HIST_KEY,JSON.stringify(h));}catch(e){}
renderBranchHistory();return true;
}
function removeBranchHistoryEntry(id){var h=loadBranchHistory().filter(function(x){return x.id!==id;});try{localStorage.setItem(BRANCH_HIST_KEY,JSON.stringify(h));}catch(e){}renderBranchHistory();}
function formatBranchLabel(e,i){var s=e.snap;return "#"+(i+1)+" "+s.seed+" · 帧"+(s.frame_idx+1)+" · 河"+e.river_level+" · 摩"+(s.frictions||[]).length+" · 牌"+Object.keys(s.signposts||{}).length+" · 意"+Object.keys(s.routines||{}).length;}
function renderBranchDiff(){
var out=$g("br-diff-out"),sa=$g("br-diff-a"),sb=$g("br-diff-b");if(!out||!sa||!sb)return;
var h=loadBranchHistory();if(h.length<2){out.textContent="至少需要 2 条分支记录才能对比";return;}
var ea=h[Number(sa.value)]||h[0],eb=h[Number(sb.value)]||h[1];if(!ea||!eb){out.textContent="";return;}
var a=ea.snap,b=eb.snap,fA=(a.frictions||[]).map(function(x){return x.from+"↔"+x.to;}).sort(),fB=(b.frictions||[]).map(function(x){return x.from+"↔"+x.to;}).sort();
var sA=a.signposts||{},sB=b.signposts||{},sD=Object.keys(Object.assign({},sA,sB)).filter(function(k){return (sA[k]||"")!==(sB[k]||"");});
var rA=a.routines||{},rB=b.routines||{},rD=Object.keys(Object.assign({},rA,rB)).filter(function(k){return (rA[k]?rA[k].label+"@"+(rA[k].target_node_id||""):"")!==(rB[k]?rB[k].label+"@"+(rB[k].target_node_id||""):"");});
out.innerHTML=["<div><b>河水位：</b>"+esc(ea.river_level)+" → "+esc(eb.river_level)+"</div>","<div><b>种子：</b>"+esc(a.seed)+" → "+esc(b.seed)+"</div>","<div><b>帧号：</b>"+esc(a.frame_idx+1)+" → "+esc(b.frame_idx+1)+"</div>","<div><b>摩擦边：</b>"+fA.length+" → "+fB.length+(fA.join(",")!==fB.join(",")?" ("+esc(fB.join("、")||"无")+")":"（相同）")+"</div>","<div><b>路牌：</b>"+Object.keys(sA).length+" → "+Object.keys(sB).length+(sD.length?" ("+sD.map(function(k){return esc(nodeZh(k))+":"+esc(sA[k]||"无")+"→"+esc(sB[k]||"无");}).join("；")+")":"（相同）")+"</div>","<div><b>意图：</b>"+Object.keys(rA).length+" → "+Object.keys(rB).length+(rD.length?" ("+rD.map(function(k){return esc(charName(k))+":"+esc(rB[k]?rB[k].label:"清除");}).join("；")+")":"（相同）")+"</div>"].join("");
}
function renderBranchHistory(){
var ul=$g("br-hist-list"),sa=$g("br-diff-a"),sb=$g("br-diff-b"),h=loadBranchHistory();
if(ul)ul.innerHTML=h.length?h.map(function(e,i){return '<li class="signpost-row br-row"><span>'+esc(formatBranchLabel(e,i))+'</span><span class="br-btns"><button type="button" class="signpost-rm br-load" data-load-br="'+esc(e.id)+'">载入</button><button type="button" class="signpost-rm" data-rm-br="'+esc(e.id)+'" aria-label="删除分支">×</button></span></li>';}).join(""):'<li class="sub-empty">暂无本地分支（点击“从此帧另存分支”记录）</li>';
if(sa&&sb){var opts=h.map(function(e,i){return '<option value="'+i+'">'+esc(formatBranchLabel(e,i))+'</option>';}).join("");sa.innerHTML=opts;sb.innerHTML=opts;if(h.length>=2){sa.value="0";sb.value="1";}}
}
function wireBranchHistory(){
var ul=$g("br-hist-list"),db=$g("br-diff-btn");
if(ul)ul.addEventListener("click",function(ev){var lb=ev.target.closest("[data-load-br]");if(lb){var f=loadBranchHistory().find(function(x){return x.id===lb.getAttribute("data-load-br");});if(f)applySnapshotText(JSON.stringify(f.snap));return;}var rb=ev.target.closest("[data-rm-br]");if(rb){removeBranchHistoryEntry(rb.getAttribute("data-rm-br"));setSnapToast("已删除分支记录",false);}});
if(db)db.addEventListener("click",renderBranchDiff);renderBranchHistory();
}
