// AI Town — ambient node FX (mill/ford/plaza/river/lamp) & local custom signposts
var townSignposts = {};
var signpostLabels = {};
var townProjVec = null;

function escFx(s){
  if (typeof esc === "function") return esc(s);
  return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}
function nodeLabelFx(nid){
  if (typeof nodeZh === "function") return nodeZh(nid);
  return (typeof NODE_ZH !== "undefined" && NODE_ZH[nid]) ? NODE_ZH[nid] : String(nid || "");
}
function updateAmbientFX(t3d, t, riverLvl, lampState, reducedMotion){
  if (!t3d) return;
  if (t3d.selRing && !reducedMotion) {
    var srp = 1 + Math.sin(t * 2.8) * 0.045;
    t3d.selRing.scale.set(srp, srp, 1);
    t3d.selRing.material.opacity = 0.62 + Math.sin(t * 2.8) * 0.2;
  }
  if (t3d.riverMesh) {
    var ripple = (riverLvl >= 1 && !reducedMotion) ? Math.sin(t * 4.2) * 0.055 : 0;
    t3d.riverMesh.position.y += ((riverLvl >= 1 ? 0.08 : -0.32) + ripple - t3d.riverMesh.position.y) * 0.08;
    t3d.riverMesh.material.color.setHex(riverLvl >= 1 ? 0x2c6b78 : 0x2379b5);
    if (riverLvl >= 1 && !reducedMotion) t3d.riverMesh.scale.set(1 + Math.sin(t * 2.5) * 0.012, 1, 1 + Math.cos(t * 2.1) * 0.012);
    else t3d.riverMesh.scale.set(1, 1, 1);
  }
  if (t3d.millSlitMat) {
    t3d.millSlitMat.emissiveIntensity = reducedMotion ? 0.85 : (0.55 + Math.sin(t * 1.6) * 0.3);
  }
  if (t3d.plazaLampMat) {
    t3d.plazaLampMat.emissiveIntensity = reducedMotion ? 1.65 : (1.55 + Math.sin(t * 1.1) * 0.14);
  }
  if (t3d.fordShimmer) {
    if (riverLvl >= 1) {
      t3d.fordShimmer.material.opacity = reducedMotion ? 0.55 : (0.35 + Math.sin(t * 4.5) * 0.28);
      var fs = reducedMotion ? 1 : (1 + Math.sin(t * 3.2) * 0.08);
      t3d.fordShimmer.scale.set(fs, fs, 1);
    } else {
      t3d.fordShimmer.material.opacity = 0;
    }
  }
  if (t3d.genLampMat) {
    t3d.genLampMat.emissiveIntensity = (lampState !== "ok" && !reducedMotion)
      ? (Math.sin(t * 14) > 0.15 ? 1.85 : 0.35)
      : 1.0;
  }
}
function getSignposts(){
  var out = {};
  Object.keys(townSignposts).forEach(function(k){
    out[k] = { nodeId: townSignposts[k].nodeId, text: townSignposts[k].text, createdAt: townSignposts[k].createdAt };
  });
  return out;
}
function sanitizeSignText(raw){
  var s = String(raw == null ? "" : raw).replace(/[\r\n\t]+/g, " ").trim();
  s = s.replace(/char_secrets?/gi, "").trim();
  return Array.from(s).slice(0, 15).join("");
}
function placeSignpost(nodeId, rawText){
  var nid = String(nodeId || (typeof selectedNodeId !== "undefined" ? selectedNodeId : "n_plaza"));
  if (typeof NODE_POS !== "undefined" && !NODE_POS[nid]) return { ok:false, error:"未知节点" };
  var text = sanitizeSignText(rawText);
  if (!text) return { ok:false, error:"请输入 1–15 字路牌内容" };
  townSignposts[nid] = { nodeId: nid, text: text, createdAt: Date.now() };
  if (typeof t3d !== "undefined") syncSignpost3D(t3d);
  renderSignpostPanel();
  return { ok:true, nodeId: nid, text: text };
}
function removeSignpost(nodeId){
  var nid = String(nodeId || "");
  if (!townSignposts[nid]) return false;
  delete townSignposts[nid];
  if (signpostLabels[nid]) {
    if (signpostLabels[nid].parentNode) signpostLabels[nid].parentNode.removeChild(signpostLabels[nid]);
    delete signpostLabels[nid];
  }
  if (typeof t3d !== "undefined") syncSignpost3D(t3d);
  renderSignpostPanel();
  return true;
}
function syncSignpost3D(ctx){
  var overlay = document.getElementById("t3d-overlay");
  Object.keys(signpostLabels).forEach(function(k){
    if (!townSignposts[k]) {
      if (signpostLabels[k].parentNode) signpostLabels[k].parentNode.removeChild(signpostLabels[k]);
      delete signpostLabels[k];
    }
  });
  if (ctx && ctx.signGroup) {
    while (ctx.signGroup.children.length) ctx.signGroup.remove(ctx.signGroup.children[0]);
  }
  if (typeof THREE === "undefined" || typeof NODE_POS === "undefined") return;
  Object.keys(townSignposts).forEach(function(nid){
    var sp = townSignposts[nid], np = NODE_POS[nid];
    if (!sp || !np) return;
    if (ctx && ctx.signGroup) {
      var sg = new THREE.Group();
      sg.position.set(np.x + 1.05, np.y, np.z + 0.72);
      var post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.07, 1.15, 6),
        new THREE.MeshStandardMaterial({ color: 0x6c4c2f, roughness: 0.9 })
      );
      post.position.y = 0.57; sg.add(post);
      var board = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.36, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x9c7244, emissive: 0x3b2612, emissiveIntensity: 0.25, roughness: 0.85 })
      );
      board.position.y = 1.04; sg.add(board);
      var cap = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.14, 4),
        new THREE.MeshStandardMaterial({ color: 0xffd27d, emissive: 0xffaa33, emissiveIntensity: 0.7 })
      );
      cap.position.y = 1.32; cap.rotation.y = Math.PI / 4; sg.add(cap);
      ctx.signGroup.add(sg);
    }
    if (overlay) {
      var lbl = signpostLabels[nid];
      if (!lbl) {
        lbl = document.createElement("button");
        lbl.type = "button";
        lbl.className = "signpost-badge";
        lbl.setAttribute("data-sign-node", nid);
        lbl.addEventListener("click", function(ev){
          ev.stopPropagation();
          if (typeof selectNode === "function") selectNode(nid);
        });
        overlay.appendChild(lbl);
        signpostLabels[nid] = lbl;
      }
      lbl.innerHTML = "🪵 " + escFx(sp.text);
      lbl.title = nodeLabelFx(nid) + " · 自定义路牌";
    }
  });
}
function updateSignpostLabels(ctx, camera, w, h){
  if (!camera || typeof THREE === "undefined" || typeof NODE_POS === "undefined") return;
  if (!townProjVec) townProjVec = new THREE.Vector3();
  Object.keys(signpostLabels).forEach(function(nid){
    var el = signpostLabels[nid], np = NODE_POS[nid];
    if (!el || !np) return;
    townProjVec.set(np.x + 1.05, np.y + 1.62, np.z + 0.72);
    townProjVec.project(camera);
    el.style.left = (townProjVec.x * 0.5 + 0.5) * w + "px";
    el.style.top = (-townProjVec.y * 0.5 + 0.5) * h + "px";
    el.style.opacity = townProjVec.z < 1 ? "1" : "0";
  });
}
function renderSignpostPanel(){
  var list = document.getElementById("signpost-list");
  var hint = document.getElementById("signpost-target");
  var sel = (typeof selectedNodeId !== "undefined" && selectedNodeId) ? selectedNodeId : "n_plaza";
  if (hint) hint.textContent = "节点：" + nodeLabelFx(sel);
  if (!list) return;
  var keys = Object.keys(townSignposts);
  if (!keys.length) {
    list.innerHTML = '<li class="sub-empty">暂无自定义路牌（仅本地沙盒生效）</li>';
    return;
  }
  list.innerHTML = keys.map(function(nid){
    var sp = townSignposts[nid];
    return '<li class="signpost-row"><span><strong>' + escFx(nodeLabelFx(nid)) + '</strong> · ' + escFx(sp.text) +
      '</span><button type="button" class="signpost-rm" data-rm-sign="' + escFx(nid) + '" aria-label="移除路牌">移除</button></li>';
  }).join("");
}
