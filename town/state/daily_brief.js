// AI Town — Collapsible daily village brief badge (no <style> injection)
(function(root){
"use strict";
var open=false,demoMode=null,boundDoc=null;
function ed(e){var t=e&&e.tagName?String(e.tagName).toUpperCase():"";return!!e&&(e.isContentEditable===true||t==="INPUT"||t==="TEXTAREA"||t==="SELECT");}
var DEMO_SUMMARY={
normal:{badge:"今日村事·演示晴",rows:["供电：正常（演示）","水位：平稳（演示）","本地演示预览 · 未连接后端"]},
blackout:{badge:"今日村事·演示停电",rows:["供电：停电低亮（演示）","水位：平稳（演示）","本地演示预览 · 未连接后端"]},
flood:{badge:"今日村事·演示涨水",rows:["供电：正常（演示）","水位：涨水警报（演示）","本地演示预览 · 未连接后端"]}
};
function lookupLabel(list,id,idKeys,nameKeys){
if(!list||!id)return id;
if(Array.isArray(list)){
for(var i=0;i<list.length;i++){
var it=list[i];
if(!it||typeof it!=="object")continue;
for(var k=0;k<idKeys.length;k++){
if(it[idKeys[k]]===id){
for(var n=0;n<nameKeys.length;n++){
if(it[nameKeys[n]])return String(it[nameKeys[n]]);
}
return id;
}
}
}
return id;
}
if(typeof list==="object"&&list[id]&&typeof list[id]==="object"){
var obj=list[id];
for(var m=0;m<nameKeys.length;m++){
if(obj[nameKeys[m]])return String(obj[nameKeys[m]]);
}
}
return id;
}
function nodeLabel(id){
if(root&&root.NODE_ZH&&root.NODE_ZH[id])return String(root.NODE_ZH[id]);
var wd=root&&root.worldData;
return lookupLabel(wd&&(wd.map_nodes||wd.nodes),id,["node_id","id"],["label","name"]);
}
function charLabel(id){
var cn=root&&typeof root.charName==="function"?String(root.charName(id)||"").trim():"";
if(cn&&cn!==id)return cn;
var wd=root&&root.worldData;
var list=(wd&&(wd.chars||wd.residents||wd.characters))||null;
return lookupLabel(list,id,["char_id","id"],["name","label"]);
}
function extractTarget(src){
if(!src||typeof src!=="object")return null;
var nid=String(src.node_id||src.node||"").trim();
var cid=String(src.char_id||src.author_id||src.actor_id||src.actor_a||"").trim();
return (nid||cid)?{node_id:nid,char_id:cid}:null;
}
function computeSummary(){
var wd=root&&root.worldData;
var emptyCounts={rumors:0,post:0,whisper:0,ious:0,violations:0,encounters:0};
if(!wd||typeof wd!=="object"){
if(demoMode&&DEMO_SUMMARY[demoMode]){
var d=DEMO_SUMMARY[demoMode];
return {badge:d.badge,rows:d.rows.slice(),counts:emptyCounts,isEmpty:true,target:null};
}
return {badge:"今日村事 · 离线",rows:["供电：—","水位：—","未连接，仅只读预览"],counts:emptyCounts,isEmpty:true,target:null};
}
var rv=Number(wd.river_level),hasRv=Number.isFinite(rv)?rv:0;
var lamp=wd.infra_lamp;
var badge=hasRv>0.5?"今日村事 · 涨水":(lamp!=="ok"?"今日村事 · 停电":"今日村事 · 晴常");
var lampStr=lamp==="ok"?"正常":(lamp==="low"?"停电低亮":String(lamp||"未知"));
var rvStr=hasRv>0.5?"涨水警报 ("+hasRv+")":"平稳 ("+hasRv+")";
var parts=[];
var actRumors=Array.isArray(wd.rumors)?wd.rumors.filter(function(r){return r&&r.dispelled!==true&&r.active!==false&&r.status!=="dispelled";}):[];
var rc=actRumors.length,postCnt=0,whisperCnt=0;
for(var ri=0;ri<rc;ri++){var rk=actRumors[ri]&&actRumors[ri].kind;if(rk==="post")postCnt++;else if(rk==="whisper")whisperCnt++;}
var ic=Array.isArray(wd.ious)?wd.ious.filter(function(x){return x&&x.settled!==true&&x.resolved!==true&&x.status!=="settled"&&x.status!=="resolved";}).length:0;
var vc=Array.isArray(wd.violations)?wd.violations.filter(Boolean).length:0;
var ec=Array.isArray(wd.encounters)?wd.encounters.filter(Boolean).length:0;
var counts={rumors:rc,post:postCnt,whisper:whisperCnt,ious:ic,violations:vc,encounters:ec};
if(rc>0){var rLabel="风声 "+rc;if(postCnt>0&&whisperCnt>0)rLabel+="（张贴 "+postCnt+" / 耳语 "+whisperCnt+"）";parts.push(rLabel);}
if(ic>0)parts.push("欠条 "+ic);
if(vc>0)parts.push("违章 "+vc);
if(ec>0)parts.push("照面 "+ec);
var evs=Array.isArray(wd.events)&&wd.events.length?wd.events:(Array.isArray(wd.logs)?wd.logs:[]);
var first=evs[0];
var src=first||null;
var evTxt=(first&&typeof first==="object")?String(first.summary||first.title||"").trim():(typeof first==="string"?first.trim():"");
if(!evTxt&&!evs.length&&actRumors.length){
var lr=actRumors[actRumors.length-1];
src=lr;
var rt=(lr&&typeof lr==="object")?String(lr.summary||lr.text||"").trim():(typeof lr==="string"?lr.trim():"");
var rArr=Array.from(rt);
evTxt=rArr.length>16?rArr.slice(0,16).join(""):rt;
}
var isEmpty=(rc===0&&ic===0&&vc===0&&ec===0&&evs.length===0);
var target=isEmpty?null:extractTarget(src);
if(evTxt)parts.push(parts.length?"最新："+evTxt:evTxt);
var briefTxt=isEmpty?"暂无记录 · 可选择节点添加本地条目或切换视图":(parts.length?parts.join(" · "):"今日暂无新村事");
return {badge:badge,rows:["供电："+lampStr,"水位："+rvStr,"村事："+briefTxt],counts:counts,isEmpty:isEmpty,target:target};
}
function getRootEl(doc){
return (doc&&doc.querySelector)?doc.querySelector(".daily-brief"):null;
}
function makeJumpBtn(doc,label,onClick){
var b=doc.createElement("button");
b.type="button";
b.className="daily-brief-jump-btn";
b.textContent=label;
b.title=label;
if(b.style)b.style.cssText="font-size:10px;line-height:1.2;padding:2px 7px;border-radius:999px;border:1px solid rgba(148,163,184,.45);background:rgba(30,41,59,.72);color:inherit;cursor:pointer";
b.addEventListener?.("click",onClick);
return b;
}
function renderJump(doc,panel,target){
var jump=panel.querySelector?.(".daily-brief-jump");
if(!jump)return;
while(jump.firstChild&&jump.removeChild)jump.removeChild(jump.firstChild);
if(typeof jump.innerHTML==="string")jump.innerHTML="";
var added=0;
var nid=target&&target.node_id;
var cid=target&&target.char_id;
var hasMinimap=!!(root&&root.AiTownMinimap&&typeof root.AiTownMinimap.select==="function");
var hasFocus=!!(root&&typeof root.focusTownNode==="function");
if(nid&&(hasMinimap||hasFocus)){
jump.appendChild(makeJumpBtn(doc,"定位："+nodeLabel(nid),function(){
if(root&&root.AiTownMinimap&&typeof root.AiTownMinimap.select==="function")root.AiTownMinimap.select(nid);
else if(root&&typeof root.focusTownNode==="function")root.focusTownNode(nid);
}));
added++;
}
if(cid&&root&&typeof root.setFollow==="function"){
jump.appendChild(makeJumpBtn(doc,"跟随："+charLabel(cid),function(){
if(root&&typeof root.setFollow==="function")root.setFollow(cid);
}));
added++;
}
jump.hidden=(added===0);
}
function refresh(){
var sum=computeSummary();
var doc=root&&root.document,el=getRootEl(doc);
if(el){
var btn=el.querySelector?.(".daily-brief-toggle");
if(btn){btn.textContent=sum.badge;btn.setAttribute?.("aria-expanded",open?"true":"false");}
var panel=el.querySelector?.(".daily-brief-panel");
if(panel){
panel.hidden=!open;
var rows=panel.querySelectorAll?.(".daily-brief-row")||[];
for(var i=0;i<3;i++){if(rows[i])rows[i].textContent=sum.rows[i]||"";}
renderJump(doc,panel,sum.target);
}
}
return sum;
}
function toggle(force,refocus){
open=(typeof force==="boolean")?force:!open;
refresh();
if(!open&&refocus){var b=getRootEl(root&&root.document)?.querySelector?.(".daily-brief-toggle");b?.focus?.();}
return open;
}
function onKey(e){if(!open||!e||e.defaultPrevented||e.key!=="Escape"||ed(e.target)||ed(root?.document?.activeElement))return;e.preventDefault?.();e.stopPropagation?.();toggle(false,true);}
function setDemoMode(mode){
demoMode=(mode==="normal"||mode==="blackout"||mode==="flood")?mode:null;
refresh();
return demoMode;
}
function isOpen(){return open;}
function getSummary(){return computeSummary();}
function mount(){
try{
var doc=root&&root.document;
if(!doc||!doc.body)return null;
var ex=getRootEl(doc);
if(ex){refresh();return ex;}
var box=doc.createElement("section");
box.className="daily-brief";
box.setAttribute("aria-label","今日村事");
var btn=doc.createElement("button");
btn.type="button";
btn.className="daily-brief-toggle";
btn.setAttribute("aria-expanded",open?"true":"false");
btn.setAttribute("aria-controls","daily-brief-panel");
btn.addEventListener?.("click",function(){toggle();});
var panel=doc.createElement("div");
panel.id="daily-brief-panel";
panel.className="daily-brief-panel";
panel.hidden=!open;
for(var i=0;i<3;i++){
var r=doc.createElement("div");
r.className="daily-brief-row";
panel.appendChild(r);
}
var jump=doc.createElement("div");
jump.className="daily-brief-jump";
jump.hidden=true;
if(jump.style)jump.style.cssText="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px";
panel.appendChild(jump);
var hint=doc.createElement("div");
hint.className="daily-brief-hint";
hint.textContent="Esc 收起 · M 地图 · R 回全景 · 1/2/3 切演示 · D 暮色";
if(hint.style)hint.style.cssText="font-size:10px;opacity:.62;margin-top:2px";
panel.appendChild(hint);
box.appendChild(btn);
box.appendChild(panel);
doc.body.appendChild(box);
if(boundDoc!==doc&&typeof doc.addEventListener==="function"){boundDoc=doc;doc.addEventListener("keydown",onKey);}
refresh();
return box;
}catch(e){return null;}
}
var api={mount:mount,refresh:refresh,toggle:toggle,setDemoMode:setDemoMode,isOpen:isOpen,getSummary:getSummary};
if(root&&typeof root==="object"){
root.AiTownDailyBrief=api;
var d=root.document;
if(d){if(d.readyState==="loading"&&d.addEventListener)d.addEventListener("DOMContentLoaded",mount);else mount();}
}
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
