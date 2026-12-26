// AI Town — Lightweight resident greeting bubble (no <style> injection)
(function(root){
"use strict";
var timer=null,boundDoc=null,last=null,rot={};
var pool={
c_chen:["水泵稳住了，今天还算清净。","刚巡了一圈，管线没渗水。"],
c_lin:["账本刚理完，你要看哪一页？","风声飘得快，先对对账再说。"],
c_su:["粮仓通风正好，谷子没受潮。","门前路湿，走慢些别滑倒。"],
c_zhou:["灯线接好了，晚上看着踏实。","有事喊一声，我就在工坊边上。"],
c_ye:["风里带着水汽，今天适合听故事。","有新消息吗？我正记着镇志呢。"]
};
function clearT(){if(timer!==null){clearTimeout(timer);timer=null;}}
function safeName(id){
try{if(root&&typeof root.charName==="function"){var n=root.charName(id);if(n)return String(n);}}catch(e){}
return id?String(id):"居民";
}
function normText(t){
var s=String(t==null?"":t).trim();
if(!s)return "你好呀";
var chars=Array.from(s);
return chars.length>48?chars.slice(0,48).join(""):s;
}
function pickAmbientLine(charId){
var id=charId==null?"":String(charId);
var wd=root&&root.worldData;
var c=null;
if(wd&&Array.isArray(wd.characters)){
for(var i=0;i<wd.characters.length;i++){
if(wd.characters[i]&&wd.characters[i].char_id===id){c=wd.characters[i];break;}
}
}
if(c){
var act=String(c.intent_label||c.action||"").trim();
if(act)return normText("正忙着："+act);
if(c.friction_with)return normText("和"+safeName(c.friction_with)+"最近有点别扭，先保持距离。");
}
if(wd){
if(Array.isArray(wd.ious)){
for(var j=0;j<wd.ious.length;j++){
var io=wd.ious[j];
if(!io||io.settled||io.resolved||io.status==="settled"||io.status==="resolved")continue;
if(io.debtor_id===id)return normText("还惦记着欠"+safeName(io.creditor_id)+"的账，得尽快还上。");
if(io.creditor_id===id)return normText("等"+safeName(io.debtor_id)+"抽空把那笔账结了吧。");
}
}
var node=c&&(c.current_node||c.node_id);
if(node&&Array.isArray(wd.rumors)){
for(var m=0;m<wd.rumors.length;m++){
var r=wd.rumors[m];
if(!r||r.status==="dispelled"||r.dispelled===true||r.active===false)continue;
if(r.node_id!==node&&r.target_node!==node)continue;
var rt=String(r.summary||r.text||"").trim();
if(!rt)continue;
var rArr=Array.from(rt);
var snip=rArr.length>16?rArr.slice(0,16).join(""):rt;
return normText("听说这里有风声："+snip);
}
}
if(Number(wd.river_level||0)>0.5)return "河水涨得急，经过浅滩多留神。";
if(wd.infra_lamp!=null&&wd.infra_lamp!=="ok")return "灯有点暗，走路慢点儿。";
}
var arr=pool[id];
if(arr&&arr.length){
var k=rot[id]||0;
rot[id]=k+1;
return arr[k%arr.length];
}
return "你好呀";
}
function getEl(doc){
return (doc&&doc.querySelector)?doc.querySelector(".greet-bubble"):null;
}
function bindClick(doc){
if(!doc||boundDoc===doc||typeof doc.addEventListener!=="function")return;
boundDoc=doc;
doc.addEventListener("click",function(ev){
var tgt=ev&&ev.target;
if(!tgt||typeof tgt.closest!=="function")return;
var el=tgt.closest("[data-greet-char],[data-char-id]");
if(!el||typeof el.getAttribute!=="function")return;
var id=el.getAttribute("data-greet-char")||el.getAttribute("data-char-id");
if(!id)return;
show(id,el.getAttribute("data-greet-text"));
});
}
function mount(){
var doc=root&&root.document;
if(!doc||!doc.body)return null;
var ex=getEl(doc);
if(ex){bindClick(doc);return ex;}
var box=doc.createElement("div");
box.className="greet-bubble";
box.setAttribute("role","status");
box.setAttribute("aria-live","polite");
box.hidden=true;
var nm=doc.createElement("span");nm.className="greet-bubble-name";
var tx=doc.createElement("span");tx.className="greet-bubble-text";
box.appendChild(nm);box.appendChild(tx);
doc.body.appendChild(box);
bindClick(doc);
return box;
}
function hide(){
clearT();
var doc=root&&root.document,el=getEl(doc);
if(el){
el.classList?.remove?.("is-visible");
el.hidden=true;
}
if(last)last.visible=false;
}
function show(charId,text,opts){
var id=charId==null?"":String(charId);
var name=safeName(id);
var raw=text==null?"":String(text).trim();
var msg=normText(raw?raw:pickAmbientLine(id));
var dur=(opts&&typeof opts.durationMs==="number"&&opts.durationMs>0)?opts.durationMs:3500;
var el=mount();
if(el){
var nm=el.querySelector?.(".greet-bubble-name");
var tx=el.querySelector?.(".greet-bubble-text");
if(nm)nm.textContent=name;
if(tx)tx.textContent=msg;
el.hidden=false;
el.removeAttribute?.("hidden");
void el.offsetWidth;
el.classList?.add?.("is-visible");
}
last={charId:id,name:name,text:msg,visible:true};
clearT();
timer=setTimeout(function(){hide();},dur);
return {charId:last.charId,name:last.name,text:last.text,visible:last.visible};
}
function getLast(){
return last?{charId:last.charId,name:last.name,text:last.text,visible:last.visible}:null;
}
var api={mount:mount,show:show,hide:hide,getLast:getLast,pickAmbientLine:pickAmbientLine};
if(root&&typeof root==="object"){root.AiTownGreet=api;}
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
