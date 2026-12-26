// AI Town — Collapsible SVG minimap & quick node jump overlay
(function(R){
"use strict";
var W=220,H=180,P=18,NS="http://www.w3.org/2000/svg",SID="ai-town-minimap-style",RID="ai-town-minimap";
var PFX=/^(?:旧山谷|南岸|北岸|北岭|东北|东侧|西侧|河畔|山脊|易淹)+/;
var open=false,sel="",bD=null,tm=null,ui=null;
function num(v){return typeof v==="number"&&isFinite(v);}
function ed(e){var t=e&&e.tagName?String(e.tagName).toUpperCase():"";return!!e&&(e.isContentEditable===true||t==="INPUT"||t==="TEXTAREA"||t==="SELECT");}
function pos(v){if(!v||typeof v!=="object")return null;var x=+v.x,z=+v.z;return isFinite(x)&&isFinite(z)?{x:x,z:z}:null;}
function shortLabel(n){
var raw=n&&(n.short||n.shortLabel);
if(raw)return String(raw);
var lb=String(n&&(n.label||n.id)||"");
var s=lb.replace(PFX,"");
return(s||lb).slice(0,4);
}
function collectNodes(){
var pm=R&&R.NODE_POS||{},zm=R&&R.NODE_ZH||{},wn=R&&R.worldData&&Array.isArray(R.worldData.map_nodes)?R.worldData.map_nodes:[];
var seen={},out=[],i,w,id;
function add(k,p0,fb,sh){var p=pos(p0);if(!k||seen[k]||!p)return;seen[k]=1;var o={id:k,label:String(zm[k]||fb||k),x:p.x,z:p.z};if(sh)o.short=String(sh);out.push(o);}
var ks=Object.keys(pm);for(i=0;i<ks.length;i++){var pk=pm[ks[i]];add(ks[i],pk,ks[i],pk&&(pk.short||pk.shortLabel));}
for(i=0;i<wn.length;i++){w=wn[i];if(!w||typeof w!=="object")continue;id=w.node_id||w.id;if(id)add(id,pos(w)||pos(w.pos)||pm[id],w.label||w.name||w.title||id,w.short||w.shortLabel);}
return out;
}
function getCameraCenter(){
var t=R&&R.t3d;if(!t||typeof t!=="object")return null;
var x=num(t.tLookX)?t.tLookX:(num(t.lookX)?t.lookX:null),z=num(t.tLookZ)?t.tLookZ:(num(t.lookZ)?t.lookZ:null);
return x===null||z===null?null:{x:x,z:z};
}
function computeBounds(ns,c){
var ax=1e9,bx=-1e9,az=1e9,bz=-1e9,i;
function inc(p){if(!p)return;if(p.x<ax)ax=p.x;if(p.x>bx)bx=p.x;if(p.z<az)az=p.z;if(p.z>bz)bz=p.z;}
for(i=0;i<ns.length;i++)inc(ns[i]);inc(c);
if(ax>bx)return{minX:-12,maxX:12,minZ:-12,maxZ:12};
if(bx-ax<2){ax-=6;bx+=6;}if(bz-az<2){az-=6;bz+=6;}
var px=(bx-ax)*0.09,pz=(bz-az)*0.09;
return{minX:ax-px,maxX:bx+px,minZ:az-pz,maxZ:bz+pz};
}
function project(p,b){
var sx=b.maxX-b.minX||1,sz=b.maxZ-b.minZ||1,uw=W-P*2,uh=H-P*2,sc=Math.min(uw/sx,uh/sz);
return{sx:Math.round((P+(uw-sx*sc)*.5+(p.x-b.minX)*sc)*10)/10,sy:Math.round((P+(uh-sz*sc)*.5+(p.z-b.minZ)*sc)*10)/10};
}
function addCss(d){
if(!d||!d.head||d.getElementById?.(SID))return;
var s=d.createElement("style");s.id=SID;
s.textContent="#"+RID+"{position:fixed;right:14px;bottom:60px;z-index:46;display:flex;flex-flow:column;align-items:end;gap:6px;pointer-events:none;font:12px/1.2 system-ui,sans-serif;color:#e2e8f0}.mm-t,.mm-p{pointer-events:auto}.mm-t{border:1px solid #475569;background:#0f172adc;color:#f1f5f9;padding:6px 10px;border-radius:9px;cursor:pointer;font-weight:700}.mm-p{width:236px;padding:8px;border-radius:10px;background:#0a101ee6;border:1px solid #475569;display:flex;flex-flow:column;gap:6px}.mm-p[hidden]{display:none}.mm-h{display:flex;justify-content:space-between;font-size:11px;color:#cbd5e1}.mm-x{border:0;background:none;color:#94a3b8;cursor:pointer;font-size:14px}.mm-s{display:block;width:220px;height:180px;border-radius:8px;background:#0f172aeb;border:1px solid #334155}.mm-n{cursor:pointer}.mm-l{display:flex;flex-wrap:wrap;gap:4px;max-height:84px;overflow:auto}.mm-b{border:1px solid #475569;background:#1e293be6;color:#e2e8f0;padding:3px 6px;border-radius:6px;cursor:pointer;font-size:11px}.mm-b.active{background:#0284c7;border-color:#38bdf8;color:#fff;font-weight:700}@media(max-width:640px){#"+RID+"{right:10px;bottom:56px}.mm-p{width:calc(100vw - 24px);max-width:236px}.mm-s{width:100%;height:auto;aspect-ratio:220/180}}";
d.head.appendChild(s);
}
function sv(d,t,a){var e=d.createElementNS?d.createElementNS(NS,t):d.createElement(t);if(a&&e.setAttribute)for(var k in a)e.setAttribute(k,String(a[k]));return e;}
function clr(e){if(e)while(e.firstChild)e.removeChild(e.firstChild);}
function select(id){
if(!id)return false;sel=id;
try{R?.selectNode?.(id);}catch(e){}
try{R?.focusTownNode?.(id);}catch(e){}
render();return true;
}
function render(){
var d=R&&R.document;if(!d||!ui)return;
var ns=collectNodes(),cam=getCameraCenter(),b=computeBounds(ns,cam),cur=sel||(R&&R.selectedNodeId)||"",i;
if(ui.c)ui.c.textContent=ns.length+" 节点";
clr(ui.s);clr(ui.l);
ui.s.appendChild(sv(d,"line",{x1:W/2,y1:6,x2:W/2,y2:H-6,stroke:"#475569","stroke-dasharray":"3 3"}));
ui.s.appendChild(sv(d,"line",{x1:6,y1:H/2,x2:W-6,y2:H/2,stroke:"#475569","stroke-dasharray":"3 3"}));
for(i=0;i<ns.length;i++){
var n=ns[i],pt=project(n,b),on=cur===n.id,ty=pt.sy<22?pt.sy+14:pt.sy-8;
var g=sv(d,"g",{class:"mm-n"+(on?" active":""),"data-node-id":n.id});
g.appendChild(sv(d,"circle",{cx:pt.sx,cy:pt.sy,r:on?6:4.2,fill:on?"#f59e0b":"#94a3b8",stroke:on?"#fef3c7":"#0f172a","stroke-width":on?1.8:1.2}));
var tx=sv(d,"text",{x:pt.sx,y:ty,"text-anchor":"middle",fill:on?"#fde68a":"#cbd5e1","font-size":8.5});
tx.textContent=shortLabel(n);
var tt=sv(d,"title");tt.textContent=n.label+" ("+n.id+")";
g.appendChild(tx);g.appendChild(tt);
var bt=d.createElement("button");bt.type="button";bt.className="mm-b"+(on?" active":"");
bt.setAttribute("data-node-id",n.id);bt.setAttribute("aria-pressed",on?"true":"false");bt.textContent=n.label;
(function(id){var f=function(){select(id);};g.addEventListener?.("click",f);bt.addEventListener?.("click",f);})(n.id);
ui.s.appendChild(g);ui.l.appendChild(bt);
}
if(cam){var c=project(cam,b);ui.s.appendChild(sv(d,"circle",{cx:c.sx,cy:c.sy,r:6.5,fill:"none",stroke:"#38bdf8","stroke-width":1.4,"stroke-dasharray":"2 2"}));ui.s.appendChild(sv(d,"circle",{cx:c.sx,cy:c.sy,r:2.3,fill:"#38bdf8"}));}
}
function stop(){if(tm!==null){clearInterval(tm);tm=null;}}
function toggle(f,rf){
open=typeof f==="boolean"?f:!open;
if(ui){
ui.w.setAttribute("data-open",open?"true":"false");
ui.p.hidden=!open;
ui.t.setAttribute("aria-expanded",open?"true":"false");
}
if(open){render();stop();if(typeof setInterval==="function"&&R&&R.document)tm=setInterval(function(){if(open)render();},600);}
else{stop();if(rf&&ui&&ui.t)ui.t.focus?.();}
return open;
}
function onKey(e){if(open&&e&&e.key==="Escape"&&!ed(e.target)&&!ed(R?.document?.activeElement))toggle(false,true);}
function mount(){
var d=R&&R.document;if(!d||!d.body||!d.createElement)return null;
addCss(d);var ex=d.getElementById?.(RID);if(ex)return ex;
var w=d.createElement("div");w.id=RID;w.setAttribute("data-minimap","root");w.setAttribute("data-open",open?"true":"false");
var p=d.createElement("div");p.className="mm-p";p.hidden=!open;p.setAttribute("data-minimap","panel");p.setAttribute("role","region");p.setAttribute("aria-label","小地图");
var h=d.createElement("div");h.className="mm-h";
var c=d.createElement("span");c.textContent="0 节点";
var x=d.createElement("button");x.type="button";x.className="mm-x";x.setAttribute("aria-label","关闭小地图");x.textContent="×";x.addEventListener?.("click",function(){toggle(false,true);});
h.appendChild(c);h.appendChild(x);
var s=sv(d,"svg",{class:"mm-s",viewBox:"0 0 "+W+" "+H,width:W,height:H,role:"img"});
var l=d.createElement("div");l.className="mm-l";
p.appendChild(h);p.appendChild(s);p.appendChild(l);
var t=d.createElement("button");t.type="button";t.className="mm-t";t.setAttribute("data-minimap","toggle");t.setAttribute("aria-expanded",open?"true":"false");t.textContent="地图 / 跳转";t.addEventListener?.("click",function(){toggle();});
w.appendChild(p);w.appendChild(t);d.body.appendChild(w);
ui={w:w,p:p,s:s,l:l,c:c,t:t};
if(bD!==d&&typeof d.addEventListener==="function"){bD=d;d.addEventListener("keydown",onKey);}
if(open)render();return w;
}
var api={mount:mount,refresh:render,toggle:toggle,isOpen:function(){return open;},select:select,getSelected:function(){return sel;},collectNodes:collectNodes,shortLabel:shortLabel,getCameraCenter:getCameraCenter,computeBounds:computeBounds,project:project};
if(R&&typeof R==="object"){R.AiTownMinimap=api;var d=R.document;if(d){if(d.readyState==="loading"&&d.addEventListener)d.addEventListener("DOMContentLoaded",mount);else mount();}}
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
