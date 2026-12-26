// AI Town — Lightweight resident greeting bubble (no <style> injection)
(function(root){
"use strict";
var timer=null,boundDoc=null,last=null;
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
var msg=normText(text);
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
var api={mount:mount,show:show,hide:hide,getLast:getLast};
if(root&&typeof root==="object"){root.AiTownGreet=api;}
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
