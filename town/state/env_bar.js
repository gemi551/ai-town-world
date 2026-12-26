// AI Town — Environment toggle bar (normal / blackout / flood)
(function(root){
"use strict";
var MODES={
normal:{label:"正常",status:"晴常·供电正常",infra:"ok",river:0,ok:true,rTxt:"河水位 0 · 平稳",lTxt:"灯火正常"},
blackout:{label:"停电",status:"停电·灯笼熄灭",infra:"low",river:0,ok:false,rTxt:"河水位 0 · 平稳",lTxt:"停电低亮"},
flood:{label:"涨水",status:"涨水·浅滩受淹",infra:"ok",river:1,ok:true,rTxt:"河水位 1 · 涨水警报",lTxt:"灯火正常"}
};
var ORDER=["normal","blackout","flood"],cur="normal";
function addCss(doc){
if(!doc||!doc.head||doc.getElementById("env-bar-style"))return;
var s=doc.createElement("style");s.id="env-bar-style";
s.textContent=".env-bar{position:fixed;right:14px;bottom:18px;z-index:45;display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:10px;background:rgba(15,23,42,.82);border:1px solid rgba(148,163,184,.32);backdrop-filter:blur(6px);color:#e2e8f0;font:12px/1.2 system-ui,sans-serif}.env-bar-status{color:#cbd5e1;white-space:nowrap;padding:0 4px}.env-btn{border:1px solid rgba(148,163,184,.35);background:rgba(30,41,59,.9);color:#e2e8f0;padding:4px 8px;border-radius:7px;cursor:pointer;font-size:12px}.env-btn.active{background:#0ea5e9;border-color:#38bdf8;color:#082f49;font-weight:600}";
doc.head.appendChild(s);
}
function sync(doc,m){
var c=MODES[m]||MODES.normal;if(!doc)return;
var r=doc.getElementById&&doc.getElementById("t-river-hud");if(r)r.textContent=c.rTxt;
var l=doc.getElementById&&doc.getElementById("t-lamp-hud");if(l)l.textContent=c.lTxt;
var bar=doc.querySelector&&doc.querySelector(".env-bar");if(!bar)return;
var st=bar.querySelector&&bar.querySelector(".env-bar-status");if(st)st.textContent=c.status;
var bs=bar.querySelectorAll?bar.querySelectorAll(".env-btn"):[];
for(var i=0;i<bs.length;i++){
var b=bs[i],on=(b.getAttribute&&b.getAttribute("data-env-mode"))===m;
b.setAttribute?.("aria-pressed",on?"true":"false");
b.classList?.toggle?.("active",on);
}
}
function setMode(m){
var k=MODES[m]?m:"normal",c=MODES[k];cur=k;
var w=root&&root.worldData;if(w&&typeof w==="object"){w.infra_lamp=c.infra;w.river_level=c.river;}
var rich=root&&root.t3d&&root.t3d.rich;
if(rich){rich.setInfraOk?.(c.ok);rich.setRiverLevel?.(c.river);}
sync(root&&root.document,k);
var db=root&&root.AiTownDailyBrief;
if(db){if(w&&typeof w==="object")db.refresh?.();else db.setDemoMode?.(k);}
return k;
}
function getMode(){return cur;}
function mount(){
var doc=root&&root.document;if(!doc||!doc.body)return null;
addCss(doc);
var ex=doc.querySelector&&doc.querySelector(".env-bar");
if(ex){sync(doc,cur);return ex;}
var bar=doc.createElement("div");bar.className="env-bar";
bar.setAttribute("role","group");bar.setAttribute("aria-label","环境切换");
var st=doc.createElement("span");st.className="env-bar-status";st.textContent=MODES[cur].status;bar.appendChild(st);
ORDER.forEach(function(k){
var b=doc.createElement("button");b.type="button";
b.className="env-btn"+(k===cur?" active":"");
b.setAttribute("data-env-mode",k);b.setAttribute("aria-pressed",k===cur?"true":"false");
b.textContent=MODES[k].label;b.addEventListener?.("click",function(){setMode(k);});
bar.appendChild(b);
});
doc.body.appendChild(bar);sync(doc,cur);return bar;
}
var api={setMode:setMode,mount:mount,getMode:getMode};
if(root&&typeof root==="object"){
root.AiTownEnvBar=api;
var d=root.document;
if(d){if(d.readyState==="loading"&&d.addEventListener)d.addEventListener("DOMContentLoaded",mount);else mount();}
}
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
