// AI Town — Capture-phase Escape closer + R reset + 1/2/3 mode + D dusk
(function(root){
"use strict";
var boundDoc=null;
var MODE_KEYS={"1":"normal","2":"blackout","3":"flood"};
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
function toggleDusk(force){
var next=(typeof force==="boolean")?force:!Boolean(root&&root.__aiTownDusk);
if(root&&typeof root==="object")root.__aiTownDusk=next;
try{root&&root.AiTownFireflies&&root.AiTownFireflies.setDusk?.(next);}catch(err){}
try{
if(root&&typeof root.dispatchEvent==="function"&&typeof CustomEvent==="function"){
root.dispatchEvent(new CustomEvent("aitown:dusk",{detail:{dusk:next}}));
}
}catch(err){}
return next;
}
function switchMode(mode){
try{
var eb=root&&root.AiTownEnvBar;
if(!eb||typeof eb.setMode!=="function")return null;
var k=(mode==="normal"||mode==="blackout"||mode==="flood")?mode:null;
if(!k)return null;
eb.setMode(k);
return "mode:"+k;
}catch(err){return null;}
}
function resetCamera(){
try{
var t=root&&root.t3d;
if(t&&typeof t==="object"){
t.yaw=-1.80;t.pitch=0.68;t.dist=31.5;
t.tYaw=-1.80;t.tPitch=0.68;t.tDist=31.5;
t.lookX=0;t.lookY=1.0;t.lookZ=0;
if("tLookX" in t)t.tLookX=0;
if("tLookY" in t)t.tLookY=1.0;
if("tLookZ" in t)t.tLookZ=0;
return "reset_camera";
}
if(root&&typeof root.resetTownCamera==="function"){
root.resetTownCamera();
return "reset_camera";
}
return null;
}catch(err){return null;}
}
function handleKey(e){
if(!e)return null;
var doc=root&&root.document;
if((e.key==="d"||e.key==="D")&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
if(isEditable(e.target)||isEditable(doc&&doc.activeElement))return null;
var dn=toggleDusk();
e.preventDefault?.();stop(e);
return dn?"dusk:on":"dusk:off";
}
var mk=MODE_KEYS[e.key];
if(mk&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
if(isEditable(e.target)||isEditable(doc&&doc.activeElement))return null;
var mr=switchMode(mk);
if(mr){e.preventDefault?.();stop(e);}
return mr;
}
if((e.key==="r"||e.key==="R")&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
if(isEditable(e.target)||isEditable(doc&&doc.activeElement))return null;
var res=resetCamera();
if(res==="reset_camera"){e.preventDefault?.();stop(e);}
return res;
}
if(e.key!=="Escape")return null;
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
var api={mount:mount,handleKey:handleKey,resetCamera:resetCamera,switchMode:switchMode,toggleDusk:toggleDusk};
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
