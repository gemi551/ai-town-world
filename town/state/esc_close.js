// AI Town — Capture-phase Escape single-layer overlay closer
(function(root){
"use strict";
var boundDoc=null;
function isEditable(el){
if(!el)return false;
if(el.isContentEditable===true)return true;
var tag=typeof el.tagName==="string"?el.tagName.toUpperCase():"";
return tag==="INPUT"||tag==="TEXTAREA"||tag==="SELECT";
}
function stop(e){
e.stopPropagation?.();
e.stopImmediatePropagation?.();
}
function handleKey(e){
if(!e||e.key!=="Escape")return null;
var doc=root&&root.document;
if(isEditable(e.target)||isEditable(doc&&doc.activeElement))return null;
var snap=doc&&doc.getElementById?.("snap-modal");
if(snap&&!snap.hidden)return null;
var drawer=doc&&doc.getElementById?.("drawer");
if(drawer&&drawer.classList?.contains?.("open"))return null;
var db=root&&root.AiTownDailyBrief;
if(db&&db.isOpen?.()){
stop(e);
db.toggle?.(false);
return "daily_brief";
}
var qb=doc&&doc.getElementById?.("quick-bar");
if(qb&&!qb.hidden){
stop(e);
var qc=doc&&doc.getElementById?.("quick-close");
if(qc&&typeof qc.click==="function")qc.click();
else qb.hidden=true;
return "quick_bar";
}
var gr=root&&root.AiTownGreet;
var last=gr&&gr.getLast?.();
if(last&&last.visible){
stop(e);
gr.hide?.();
return "greet_bubble";
}
return null;
}
function mount(){
var doc=root&&root.document;
if(!doc||typeof doc.addEventListener!=="function")return false;
if(boundDoc===doc)return true;
boundDoc=doc;
doc.addEventListener("keydown",handleKey,true);
return true;
}
var api={mount:mount,handleKey:handleKey};
if(root&&typeof root==="object"){
root.AiTownEscClose=api;
var d=root.document;
if(d){
if(d.readyState==="loading"&&d.addEventListener)d.addEventListener("DOMContentLoaded",mount);
else mount();
}
}
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
