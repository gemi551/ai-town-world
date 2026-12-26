// AI Town — 3D scene, ambiance lighting, 3-tier acoustics, intent & plan paths
function pointerToNDC(renderer, clientX, clientY){
var r = renderer.domElement.getBoundingClientRect();
return new THREE.Vector2(((clientX - r.left) / (r.width || window.innerWidth || 1)) * 2 - 1, -((clientY - r.top) / (r.height || window.innerHeight || 1)) * 2 + 1);
}
function initThree(){
var wrap = document.getElementById("t3d-wrap"), overlay = document.getElementById("t3d-overlay");
if (!wrap || !overlay || typeof THREE === "undefined") {
document.getElementById("t-fallback").classList.add("show");
showFbReason("Three.js 未就绪，已切换 2D 视图。");
renderFallback2D();
return;
}
try {
var renderer = new THREE.WebGLRenderer({ antialias:true, alpha:true, powerPreference:"low-power" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
wrap.appendChild(renderer.domElement);
var scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x1f1b24, 0.022);
var camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 130);
var hemi = new THREE.HemisphereLight(0xffd2b3, 0x1f2836, 1.0); scene.add(hemi);
var sun = new THREE.DirectionalLight(0xffa86a, 1.05); sun.position.set(12, 18, 10); scene.add(sun);
var valley = new THREE.Mesh(new THREE.PlaneGeometry(44, 36), new THREE.MeshStandardMaterial({ color:0x23422f, roughness:0.95 }));
valley.rotation.x = -Math.PI / 2; valley.position.y = -0.08; scene.add(valley);
var riverMat = new THREE.MeshStandardMaterial({ color:0x2379b5, emissive:0x0a2e4a, emissiveIntensity:0.35, roughness:0.22, metalness:0.3, transparent:true, opacity:0.86 });
var riverMesh = new THREE.Mesh(new THREE.BoxGeometry(44, 0.56, 3.1), riverMat); riverMesh.position.set(0, -0.32, -0.1); scene.add(riverMesh);
var ridgeMat = new THREE.MeshStandardMaterial({ color:0x1b3326, roughness:0.95, flatShading:true });
for (var i = 0; i < 12; i++) {
var hx = -16 + i * 2.95;
var hN = new THREE.Mesh(new THREE.ConeGeometry(2.8 + (i%2), 3.4 + (i%3)*1.1, 6), ridgeMat); hN.position.set(hx, 1.5, -10.8 - (i%2)*1.2); scene.add(hN);
var hS = new THREE.Mesh(new THREE.ConeGeometry(2.4 + (i%2), 2.5 + (i%3)*0.8, 6), ridgeMat); hS.position.set(hx, 1.1, 11.4 + (i%2)*1.1); scene.add(hS);
}
var winMat = new THREE.MeshStandardMaterial({ color:0xffdf94, emissive:0xffb84d, emissiveIntensity:1.15 });
var woodMat = new THREE.MeshStandardMaterial({ color:0x8a5d3b, roughness:0.78 });
var darkWood = new THREE.MeshStandardMaterial({ color:0x4b3220, roughness:0.86 });
var roofWarm = new THREE.MeshStandardMaterial({ color:0x9e4c36, flatShading:true, roughness:0.85 });
var wallMat = new THREE.MeshStandardMaterial({ color:0xd8ccb8, roughness:0.85 });
var hitNodes = [];
function addNode(id, buildFn){
var p = NODE_POS[id], g = new THREE.Group(); g.position.set(p.x, p.y, p.z);
buildFn(g);
g.traverse(function(o){ if (o.isMesh) { o.userData.nodeId = id; hitNodes.push(o); } });
scene.add(g); t3d.nodeGroups[id] = g;
var l = document.createElement("div"); l.className = "nlabel" + (id === selectedNodeId ? " sel" : "");
l.innerHTML = esc(nodeZh(id)) + '<span class="ncnt" id="ncnt-' + safeId(id) + '">0</span><span class="fpcnt" id="fpcnt-' + safeId(id) + '" style="display:none;"></span><span class="v-badge" id="nvio-' + safeId(id) + '" style="display:none;"></span>';
l.addEventListener("click", function(ev){ ev.stopPropagation(); selectNode(id); });
overlay.appendChild(l); t3d.nodeLabels[id] = l;
}
addNode("n_bridge", function(g){
var d = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 3.9), woodMat); d.position.y = 0.44; g.add(d);
var r1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.45, 3.9), darkWood); r1.position.set(-0.66, 0.74, 0); g.add(r1);
var r2 = r1.clone(); r2.position.x = 0.66; g.add(r2);
});
addNode("n_ford", function(g){
var sm = new THREE.MeshStandardMaterial({ color:0x9aa3a8, roughness:0.9 });
for (var s = -2; s <= 2; s++) { var st = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.22, 7), sm); st.position.set((s%2)*0.22, 0.04, s*0.64); g.add(st); }
var fr = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.45, 24), new THREE.MeshBasicMaterial({ color:0x39c5cf, transparent:true, opacity:0, side:THREE.DoubleSide }));
fr.rotation.x = -Math.PI/2; fr.position.y = 0.14; g.add(fr); t3d.fordShimmer = fr;
});
addNode("n_plaza", function(g){
var pad = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.85, 0.14, 16), new THREE.MeshStandardMaterial({ color:0x78746d, roughness:0.9 })); pad.position.y = 0.02; g.add(pad);
var b = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.95, 0.14), woodMat); b.position.set(0, 1.05, -0.5); g.add(b);
var p1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.1, 0.12), darkWood); p1.position.set(-0.65, 0.55, -0.5); g.add(p1);
var p2 = p1.clone(); p2.position.x = 0.65; g.add(p2);
var pm = new THREE.MeshStandardMaterial({ color:0xffe4a3, emissive:0xffd27d, emissiveIntensity:1.7 }); t3d.plazaLampMat = pm;
var pl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), pm); pl.position.set(0, 1.72, -0.5); g.add(pl);
});
addNode("n_pump", function(g){
var base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 1.3), new THREE.MeshStandardMaterial({ color:0x4b7794, roughness:0.65 })); base.position.y = 0.5; g.add(base);
var tk = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 10), new THREE.MeshStandardMaterial({ color:0x39c5cf, roughness:0.4 })); tk.position.set(0.35, 1.05, 0); g.add(tk);
});
var genLampMat = new THREE.MeshStandardMaterial({ color:0x3fb950, emissive:0x3fb950, emissiveIntensity:1.6 }); t3d.genLampMat = genLampMat;
addNode("n_gen", function(g){
var sh = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 1.4), new THREE.MeshStandardMaterial({ color:0x525864 })); sh.position.y = 0.55; g.add(sh);
var rf = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.16, 1.65), new THREE.MeshStandardMaterial({ color:0x343a44 })); rf.position.y = 1.16; g.add(rf);
var lm = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), genLampMat); lm.position.set(0, 1.52, 0); g.add(lm);
});
addNode("n_granary", function(g){
var silo = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.9, 1.6, 10), new THREE.MeshStandardMaterial({ color:0xb88b4a })); silo.position.y = 0.8; g.add(silo);
var cn = new THREE.Mesh(new THREE.ConeGeometry(1.02, 0.72, 10), roofWarm); cn.position.y = 1.95; g.add(cn);
});
function cottage(g, rHex){
var bd = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.05, 1.25), wallMat); bd.position.y = 0.52; g.add(bd);
var rf = new THREE.Mesh(new THREE.ConeGeometry(1.22, 0.82, 4), new THREE.MeshStandardMaterial({ color:rHex, flatShading:true })); rf.position.y = 1.42; rf.rotation.y = Math.PI/4; g.add(rf);
var w = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.08), winMat); w.position.set(0, 0.58, 0.63); g.add(w);
}
addNode("n_house_a", function(g){ cottage(g, 0x9e4c36); });
addNode("n_house_b", function(g){ cottage(g, 0x4b6a8a); });
addNode("n_house_c", function(g){ cottage(g, 0x8f6b32); });
addNode("n_mill", function(g){
var bd = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.9, 1.6), new THREE.MeshStandardMaterial({ color:0x3f3c4c })); bd.position.y = 0.95; g.add(bd);
var rf = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.0, 4), new THREE.MeshStandardMaterial({ color:0x2b2438, flatShading:true })); rf.position.y = 2.35; rf.rotation.y = Math.PI/4; g.add(rf);
var ms = new THREE.MeshStandardMaterial({ color:0xffb86c, emissive:0xff9642, emissiveIntensity:0.9 }); t3d.millSlitMat = ms;
var w = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.06), ms); w.position.set(0, 1.05, 0.82); g.add(w);
var sl = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), new THREE.MeshStandardMaterial({ color:0xa371f7, emissive:0xa371f7, emissiveIntensity:0.95 })); sl.position.set(0, 2.95, 0); g.add(sl);
});
var fpGroup = new THREE.Group(); scene.add(fpGroup); t3d.fpGroup = fpGroup;
var relGroup = new THREE.Group(); scene.add(relGroup); t3d.relGroup = relGroup;
var intentGroup = new THREE.Group(); scene.add(intentGroup); t3d.intentGroup = intentGroup;
var planGroup = new THREE.Group(); scene.add(planGroup); t3d.planGroup = planGroup;
var signGroup = new THREE.Group(); scene.add(signGroup); t3d.signGroup = signGroup;
var selRing = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.72, 32), new THREE.MeshBasicMaterial({ color:0xffd27d, transparent:true, opacity:0.82, side:THREE.DoubleSide }));
selRing.rotation.x = -Math.PI/2;
var initNp = NODE_POS[selectedNodeId] || NODE_POS.n_plaza;
selRing.position.set(initNp.x, Math.max(0.06, initNp.y + 0.08), initNp.z);
scene.add(selRing); t3d.selRing = selRing;
t3d.scene = scene; t3d.camera = camera; t3d.renderer = renderer; t3d.riverMesh = riverMesh;
t3d.sunLight = sun; t3d.hemiLight = hemi; t3d.winMat = winMat;
t3d.hitNodes = hitNodes; t3d.raycaster = new THREE.Raycaster(); t3d.ready = true;
applyPalette(curPalette);
if (typeof initWeatherFX === "function") initWeatherFX(t3d);
if (typeof applyWeatherPreset === "function") applyWeatherPreset(typeof curWeatherPreset !== "undefined" ? curWeatherPreset : "晴晨", t3d);
function endPointer(e){
delete activePointers[e.pointerId];
try { if (wrap.hasPointerCapture && wrap.hasPointerCapture(e.pointerId)) wrap.releasePointerCapture(e.pointerId); } catch(err){}
var ids = Object.keys(activePointers);
if (ids.length < 2) pinchStartDist = 0;
if (ids.length === 0) t3d.dragging = false;
}
wrap.addEventListener("pointerdown", function(e){
activePointers[e.pointerId] = { x:e.clientX, y:e.clientY };
try { wrap.setPointerCapture(e.pointerId); } catch(err){}
var ids = Object.keys(activePointers);
if (ids.length === 2) {
var a = activePointers[ids[0]], b = activePointers[ids[1]];
pinchStartDist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
pinchStartCamDist = t3d.tDist; t3d.dragging = false; t3d.moved = true; return;
}
t3d.dragging = true; t3d.moved = false; t3d.px = e.clientX; t3d.py = e.clientY; t3d.dx = e.clientX; t3d.dy = e.clientY;
});
wrap.addEventListener("pointermove", function(e){
if (activePointers[e.pointerId]) activePointers[e.pointerId] = { x:e.clientX, y:e.clientY };
var ids = Object.keys(activePointers);
if (ids.length === 2 && pinchStartDist > 0) {
var a = activePointers[ids[0]], b = activePointers[ids[1]];
t3d.tDist = Math.max(9.5, Math.min(34, pinchStartCamDist * (pinchStartDist / (Math.hypot(a.x - b.x, a.y - b.y) || 1))));
return;
}
if (!t3d.dragging) {
t3d.raycaster.setFromCamera(pointerToNDC(renderer, e.clientX, e.clientY), camera);
wrap.style.cursor = (t3d.raycaster.intersectObjects(t3d.hitChars, false).length || t3d.raycaster.intersectObjects(t3d.hitNodes, false).length) ? "pointer" : "grab";
return;
}
var mx = e.clientX - t3d.px, my = e.clientY - t3d.py; t3d.px = e.clientX; t3d.py = e.clientY;
if (Math.hypot(e.clientX - t3d.dx, e.clientY - t3d.dy) > 5) t3d.moved = true;
t3d.tYaw -= mx * 0.007; t3d.tPitch = Math.max(0.24, Math.min(1.22, t3d.tPitch + my * 0.006));
});
wrap.addEventListener("pointerup", function(e){
var wasTap = t3d.dragging && !t3d.moved && Object.keys(activePointers).length <= 1;
endPointer(e);
if (!wasTap) return;
t3d.raycaster.setFromCamera(pointerToNDC(renderer, e.clientX, e.clientY), camera);
var chHits = t3d.raycaster.intersectObjects(t3d.hitChars, false);
if (chHits.length && chHits[0].object.userData.charId) { setFollow(chHits[0].object.userData.charId); return; }
var nHits = t3d.raycaster.intersectObjects(t3d.hitNodes, false);
if (nHits.length && nHits[0].object.userData.nodeId) { selectNode(nHits[0].object.userData.nodeId); return; }
setFollow(null);
});
wrap.addEventListener("pointercancel", endPointer);
wrap.addEventListener("wheel", function(e){ e.preventDefault(); t3d.tDist = Math.max(9.5, Math.min(34, t3d.tDist + e.deltaY * 0.01)); }, { passive:false });
window.addEventListener("resize", function(){ camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });
var proj = new THREE.Vector3();
function animate(ms){
if (t3d.contextLost) { t3d.rafId = null; return; }
t3d.rafId = requestAnimationFrame(animate);
var t = (ms || 0) * 0.001;
if (t3d.autoRotate && !t3d.dragging && !followCharId && !townReducedMotion) t3d.tYaw += 0.0014;
t3d.yaw += (t3d.tYaw - t3d.yaw) * 0.08;
t3d.pitch += (t3d.tPitch - t3d.pitch) * 0.08;
t3d.dist += (t3d.tDist - t3d.dist) * 0.08;
var tLX = 0, tLY = 0.7, tLZ = 1.4;
if (followCharId && t3d.charGroups[followCharId]) {
var fg = t3d.charGroups[followCharId]; tLX = fg.position.x; tLY = 0.9; tLZ = fg.position.z;
}
t3d.lookX += (tLX - t3d.lookX) * 0.07; t3d.lookY += (tLY - t3d.lookY) * 0.07; t3d.lookZ += (tLZ - t3d.lookZ) * 0.07;
var ed = followCharId ? Math.min(t3d.dist, 12.5) : t3d.dist;
camera.position.set(t3d.lookX + Math.cos(t3d.pitch)*Math.sin(t3d.yaw)*ed, t3d.lookY + Math.sin(t3d.pitch)*ed, t3d.lookZ + Math.cos(t3d.pitch)*Math.cos(t3d.yaw)*ed);
camera.lookAt(t3d.lookX, t3d.lookY, t3d.lookZ);
var riverLvl = worldData ? Number(worldData.river_level || 0) : 0;
var lampState = worldData ? String(worldData.infra_lamp || "ok") : "ok";
if (typeof updateAmbientFX === "function") updateAmbientFX(t3d, t, riverLvl, lampState, townReducedMotion);
if (t3d.intentGroup && t3d.intentGroup.children.length) {
if (Date.now() > intentPreviewUntil) { while (t3d.intentGroup.children.length) t3d.intentGroup.remove(t3d.intentGroup.children[0]); }
else if (!townReducedMotion && t3d.intentGroup.children[1]) { var ip = 1 + Math.sin(t*8)*0.12; t3d.intentGroup.children[1].scale.set(ip, ip, 1); }
}
var w = window.innerWidth, h = window.innerHeight;
for (var id in t3d.nodeGroups) {
var np = NODE_POS[id];
proj.set(np.x, np.y + (id === "n_mill" ? 3.25 : 2.15), np.z); proj.project(camera);
var el = t3d.nodeLabels[id];
if (el) {
el.style.left = (proj.x*0.5+0.5)*w + "px"; el.style.top = (-proj.y*0.5+0.5)*h + "px";
el.style.opacity = proj.z < 1 ? "1" : "0"; el.classList.toggle("flooded", riverLvl >= 1 && id === "n_ford");
}
}
if (typeof updateSignpostLabels === "function") updateSignpostLabels(t3d, camera, w, h);
for (var cid in t3d.charGroups) {
var cg = t3d.charGroups[cid];
var dx = cg.userData.tx - cg.position.x, dz = cg.userData.tz - cg.position.z, lr = townReducedMotion ? 1 : 0.08;
cg.position.x += dx * lr; cg.position.z += dz * lr;
var ph = cg.userData.ph || 0, breath = townReducedMotion ? 0 : Math.sin(t*2.1 + ph);
cg.position.y = breath * 0.055; cg.scale.y = 1 + breath * 0.032;
if (Math.hypot(dx, dz) > 0.03) {
var diff = Math.atan2(dx, dz) - cg.rotation.y;
while (diff > Math.PI) diff -= Math.PI*2; while (diff < -Math.PI) diff += Math.PI*2;
cg.rotation.y += townReducedMotion ? diff : diff * 0.12; cg.userData.idleYaw = cg.rotation.y;
} else {
var bYaw = typeof cg.userData.idleYaw === "number" ? cg.userData.idleYaw : Math.atan2(-cg.position.x, 3.4 - cg.position.z);
cg.rotation.y = bYaw + (townReducedMotion ? 0 : Math.sin(t*0.65 + ph*1.7)*0.18);
}
proj.set(cg.position.x, cg.position.y + 1.5, cg.position.z); proj.project(camera);
var cl = t3d.charLabels[cid];
if (cl) { cl.style.left = (proj.x*0.5+0.5)*w + "px"; cl.style.top = (-proj.y*0.5+0.5)*h + "px"; cl.style.opacity = proj.z < 1 ? "1" : "0"; }
}
renderer.render(scene, camera);
}
renderer.domElement.addEventListener("webglcontextlost", function(e){
e.preventDefault(); t3d.contextLost = true;
if (t3d.rafId) { cancelAnimationFrame(t3d.rafId); t3d.rafId = null; }
var fb = document.getElementById("t-fallback"); if (fb) fb.classList.add("show");
showFbReason("WebGL 上下文丢失，已临时切换 2D 节点视图。"); renderFallback2D();
}, false);
renderer.domElement.addEventListener("webglcontextrestored", function(){
t3d.contextLost = false;
var fb = document.getElementById("t-fallback"); if (fb) fb.classList.remove("show");
showFbReason(""); if (!t3d.rafId) t3d.rafId = requestAnimationFrame(animate);
}, false);
if (typeof syncSignpost3D === "function") syncSignpost3D(t3d);
t3d.rafId = requestAnimationFrame(animate);
syncTown3D();
} catch(err) {
document.getElementById("t-fallback").classList.add("show");
showFbReason("WebGL 初始化失败，已切换 2D 视图。"); renderFallback2D();
}
}
function syncTown3D(){
if (!t3d.ready || !worldData) return;
var pwr = (worldData.resources || []).find(function(r){ return r.key === "power"; });
if (pwr && t3d.genLampMat) {
var col = pwr.infra_lamp === "down" ? 0xf85149 : (pwr.infra_lamp === "low" ? 0xd29922 : 0x3fb950);
t3d.genLampMat.color.setHex(col); t3d.genLampMat.emissive.setHex(col);
}
var counts = {};
(worldData.characters || []).forEach(function(c){ var nid = c.current_node || c.home_node || "n_plaza"; counts[nid] = (counts[nid] || 0) + 1; });
var vioData = getViolationsByTarget(), fpByNode = getFootprintsByNode();
for (var nid in NODE_POS) {
var ce = document.getElementById("ncnt-" + safeId(nid)); if (ce) ce.textContent = String(counts[nid] || 0);
var fpe = document.getElementById("fpcnt-" + safeId(nid)); if (fpe) { var fn = fpByNode[nid] || 0; fpe.style.display = fn > 0 ? "inline-block" : "none"; fpe.textContent = "迹" + fn; }
var nve = document.getElementById("nvio-" + safeId(nid)); if (nve) { var vn = vioData.byNode[nid] || 0; nve.style.display = vn > 0 ? "inline-block" : "none"; nve.textContent = "违" + vn; }
}
if (t3d.fpGroup) {
while (t3d.fpGroup.children.length) t3d.fpGroup.remove(t3d.fpGroup.children[0]);
var dotMat = new THREE.MeshBasicMaterial({ color:0xa371f7 }), dotGeo = new THREE.CircleGeometry(0.11, 10);
Object.keys(fpByNode).forEach(function(nid){
var np = NODE_POS[nid]; if (!np) return;
var total = Math.min(6, fpByNode[nid]);
for (var d = 0; d < total; d++) {
var ang = (d / Math.max(1, total)) * Math.PI * 2, dot = new THREE.Mesh(dotGeo, dotMat);
dot.rotation.x = -Math.PI/2; dot.position.set(np.x + Math.cos(ang)*1.15, Math.max(0.04, np.y + 0.05), np.z + Math.sin(ang)*1.15);
t3d.fpGroup.add(dot);
}
});
}
var seen = {}, overlay = document.getElementById("t3d-overlay");
(worldData.characters || []).forEach(function(c, idx){
var nid = c.current_node || c.home_node || "n_plaza", np = NODE_POS[nid] || NODE_POS.n_plaza;
var k = seen[nid] || 0; seen[nid] = k + 1;
var ang = k * 2.1 + 0.4, tx = np.x + Math.cos(ang)*(k === 0 ? 0.95 : 1.35), tz = np.z + Math.sin(ang)*(k === 0 ? 0.95 : 1.35);
var cvio = vioData.byChar[c.char_id] || 0;
if (!t3d.charGroups[c.char_id]) {
var cg = new THREE.Group(), hex = parseInt(String(c.badge_color || "#3b82f6").replace("#", ""), 16) || 0x3b82f6;
var body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.65, 8), new THREE.MeshStandardMaterial({ color:hex, roughness:0.45 }));
body.position.y = 0.42; body.userData.charId = c.char_id; cg.add(body); t3d.hitChars.push(body);
var head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshStandardMaterial({ color:0xf4dcc4, roughness:0.65 }));
head.position.y = 0.94; head.userData.charId = c.char_id; cg.add(head); t3d.hitChars.push(head);
var pin = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), new THREE.MeshStandardMaterial({ color:hex, emissive:hex, emissiveIntensity:0.85 }));
pin.position.y = 1.24; cg.add(pin);
cg.position.set(tx, 0, tz); cg.userData = { tx:tx, tz:tz, ph:idx*1.1 };
t3d.scene.add(cg); t3d.charGroups[c.char_id] = cg;
var cl = document.createElement("div"); cl.className = "clabel";
cl.innerHTML = '<div class="cname" style="border-color:' + esc(c.badge_color) + ';">' + esc(charName(c.char_id)) + '<span class="raw-id">' + esc(c.char_id) + '</span>' + (cvio > 0 ? '<span class="v-badge">违' + cvio + '</span>' : '') + '</div>';
(function(ch){ cl.addEventListener("click", function(ev){ ev.stopPropagation(); setFollow(ch.char_id); }); })(c);
overlay.appendChild(cl); t3d.charLabels[c.char_id] = cl;
} else {
t3d.charGroups[c.char_id].userData.tx = tx; t3d.charGroups[c.char_id].userData.tz = tz;
var clEl = t3d.charLabels[c.char_id];
if (clEl) {
var nmEl = clEl.querySelector(".cname");
if (nmEl) nmEl.innerHTML = esc(charName(c.char_id)) + '<span class="raw-id">' + esc(c.char_id) + '</span>' + (cvio > 0 ? '<span class="v-badge">违' + cvio + '</span>' : '');
}
}
});
var bubbleByChar = {}; rumorMetaByChar = {};
(worldData.rumors || []).forEach(function(rm){
var txt = String((rm && rm.summary) || "").slice(0, 15); if (!txt) return;
var cid = rm.author_id || rm.char_id || "c_ye";
bubbleByChar[cid] = { text:txt, cls:"cbubble" };
rumorMetaByChar[cid] = Object.assign({ type:"rumor", summary:txt }, rm);
});
(worldData.encounters || []).forEach(function(en){
var txt = String((en && en.summary) || "").slice(0, 15); if (!txt) return;
var cid = en.actor_a || en.char_id || "c_chen";
bubbleByChar[cid] = { text:txt, cls:"cbubble friction" };
rumorMetaByChar[cid] = { type:"encounter", summary:txt, author_id:cid, source_id:en.actor_b || cid, distortion:0, seq:en.seq || lastLogSeq, ttl_min:30, kind:"whisper" };
});
(worldData.characters || []).forEach(function(ch){
if (!ch || !ch.custom_routine || bubbleByChar[ch.char_id]) return;
var rl = String(ch.custom_routine.label || "").slice(0, 8);
var rn = ch.custom_routine.target_node_id ? ("·" + nodeZh(ch.custom_routine.target_node_id)) : "";
if (rl) bubbleByChar[ch.char_id] = { text: (rl + rn).slice(0, 15), cls: "cbubble routine" };
});
applyBubbleAcoustics(bubbleByChar);
if (t3d.relGroup && typeof THREE !== "undefined") {
while (t3d.relGroup.children.length) t3d.relGroup.remove(t3d.relGroup.children[0]);
var cPos = {};
(worldData.characters || []).forEach(function(c){
var cg = t3d.charGroups[c.char_id], np = NODE_POS[c.current_node || c.home_node || "n_plaza"] || NODE_POS.n_plaza;
cPos[c.char_id] = cg ? { x:cg.userData.tx, y:0.9, z:cg.userData.tz } : { x:np.x, y:0.9, z:np.z };
});
var drawn = {};
function addRel(a, b, col){
if (!a || !b || a === b || !cPos[a] || !cPos[b]) return;
var k = [a, b].sort().join("|") + "|" + col; if (drawn[k]) return; drawn[k] = true;
var p1 = cPos[a], p2 = cPos[b];
var ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(p1.x, p1.y, p1.z), new THREE.Vector3(p2.x, p2.y, p2.z)]), new THREE.LineBasicMaterial({ color:col, transparent:true, opacity:0.78 }));
ln.userData = { a:a, b:b }; t3d.relGroup.add(ln);
}
(worldData.characters || []).forEach(function(c){ if (c.friction_with) addRel(c.char_id, c.friction_with, 0xf85149); });
(worldData.encounters || []).forEach(function(en){ if (en.actor_a && en.actor_b) addRel(en.actor_a, en.actor_b, 0x39c5cf); });
updateRelLineFocus();
}
var rtCh = (worldData.characters || []).find(function(c){ return c.custom_routine && c.custom_routine.target_node_id && c.custom_routine.target_node_id !== c.current_node; });
var intentCh = rtCh || (worldData.characters || []).find(function(c){ return c.target_node_id && c.target_node_id !== c.current_node; });
if (intentCh) showIntentPreview(intentCh.char_id, (rtCh ? rtCh.custom_routine.target_node_id : intentCh.target_node_id), rtCh ? 60000 : 600);
}
function updateRelLineFocus(){
if (t3d.relGroup) {
t3d.relGroup.children.forEach(function(ln){
var u = ln.userData || {};
ln.material.opacity = !followCharId ? 0.78 : ((u.a === followCharId || u.b === followCharId) ? 1.0 : 0.12);
});
}
applyBubbleAcoustics(null);
}
function showIntentPreview(charId, toNodeId, ms){
if (!t3d.intentGroup || typeof THREE === "undefined") return;
while (t3d.intentGroup.children.length) t3d.intentGroup.remove(t3d.intentGroup.children[0]);
var cg = t3d.charGroups[charId], tp = NODE_POS[toNodeId]; if (!cg || !tp) return;
intentFromChar = charId; intentTargetNode = toNodeId; intentPreviewUntil = Date.now() + (ms || 600);
var ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(cg.position.x, 0.35, cg.position.z), new THREE.Vector3(tp.x, 0.35, tp.z)]), new THREE.LineDashedMaterial({ color:0xffd27d, dashSize:0.35, gapSize:0.2, transparent:true, opacity:0.95 }));
ln.computeLineDistances(); t3d.intentGroup.add(ln);
var ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.18, 24), new THREE.MeshBasicMaterial({ color:0xffd27d, transparent:true, opacity:0.85, side:THREE.DoubleSide }));
ring.rotation.x = -Math.PI/2; ring.position.set(tp.x, Math.max(0.08, tp.y + 0.08), tp.z); t3d.intentGroup.add(ring);
}
function showPlanPath(nodePath){
if (!t3d.planGroup || typeof THREE === "undefined") return;
while (t3d.planGroup.children.length) t3d.planGroup.remove(t3d.planGroup.children[0]);
if (!Array.isArray(nodePath) || nodePath.length < 2) return;
var pts = []; nodePath.forEach(function(nid){ var np = NODE_POS[nid]; if (np) pts.push(new THREE.Vector3(np.x, Math.max(0.28, np.y + 0.28), np.z)); });
if (pts.length < 2) return;
var ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color:0x7ee787, dashSize:0.42, gapSize:0.22, transparent:true, opacity:0.9 }));
ln.computeLineDistances(); t3d.planGroup.add(ln);
var dg = new THREE.SphereGeometry(0.11, 8, 8), dm = new THREE.MeshBasicMaterial({ color:0x39c5cf });
pts.slice(1).forEach(function(pt){ var m = new THREE.Mesh(dg, dm); m.position.copy(pt); t3d.planGroup.add(m); });
}
