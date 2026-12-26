// AI Town — 3D relationship lines, intent guides, plan paths & signpost markers
function syncRelLines(){
  if (!t3d || !t3d.relGroup || !worldData || typeof THREE === "undefined") return;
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
    var ln = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(p1.x, p1.y, p1.z), new THREE.Vector3(p2.x, p2.y, p2.z)]),
      new THREE.LineBasicMaterial({ color:col, transparent:true, opacity:0.78 })
    );
    ln.userData = { a:a, b:b };
    t3d.relGroup.add(ln);
  }
  (worldData.characters || []).forEach(function(c){ if (c.friction_with) addRel(c.char_id, c.friction_with, 0xf85149); });
  (worldData.encounters || []).forEach(function(en){ if (en.actor_a && en.actor_b) addRel(en.actor_a, en.actor_b, 0x39c5cf); });
  updateRelLineFocus();
}
function updateRelLineFocus(){
  if (t3d && t3d.relGroup) {
    t3d.relGroup.children.forEach(function(ln){
      var u = ln.userData || {};
      ln.material.opacity = !followCharId ? 0.78 : ((u.a === followCharId || u.b === followCharId) ? 1.0 : 0.12);
    });
  }
  if (typeof applyBubbleAcoustics === "function") applyBubbleAcoustics(null);
}
function showIntentPreview(charId, toNodeId, ms){
  if (!t3d || !t3d.intentGroup || typeof THREE === "undefined") return;
  while (t3d.intentGroup.children.length) t3d.intentGroup.remove(t3d.intentGroup.children[0]);
  var cg = t3d.charGroups[charId], tp = NODE_POS[toNodeId]; if (!cg || !tp) return;
  intentFromChar = charId; intentTargetNode = toNodeId; intentPreviewUntil = Date.now() + (ms || 600);
  var ln = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(cg.position.x, 0.35, cg.position.z), new THREE.Vector3(tp.x, 0.35, tp.z)]),
    new THREE.LineDashedMaterial({ color:0xffd27d, dashSize:0.35, gapSize:0.2, transparent:true, opacity:0.95 })
  );
  ln.computeLineDistances(); t3d.intentGroup.add(ln);
  var ring = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.18, 24),
    new THREE.MeshBasicMaterial({ color:0xffd27d, transparent:true, opacity:0.85, side:THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI/2; ring.position.set(tp.x, Math.max(0.08, tp.y + 0.08), tp.z); t3d.intentGroup.add(ring);
}
function showPlanPath(nodePath){
  if (!t3d || !t3d.planGroup || typeof THREE === "undefined") return;
  while (t3d.planGroup.children.length) t3d.planGroup.remove(t3d.planGroup.children[0]);
  if (!Array.isArray(nodePath) || nodePath.length < 2) return;
  var pts = [];
  nodePath.forEach(function(nid){ var np = NODE_POS[nid]; if (np) pts.push(new THREE.Vector3(np.x, Math.max(0.28, np.y + 0.28), np.z)); });
  if (pts.length < 2) return;
  var ln = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineDashedMaterial({ color:0x7ee787, dashSize:0.42, gapSize:0.22, transparent:true, opacity:0.9 })
  );
  ln.computeLineDistances(); t3d.planGroup.add(ln);
  var dg = new THREE.SphereGeometry(0.11, 8, 8), dm = new THREE.MeshBasicMaterial({ color:0x39c5cf });
  pts.slice(1).forEach(function(pt){ var m = new THREE.Mesh(dg, dm); m.position.copy(pt); t3d.planGroup.add(m); });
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
