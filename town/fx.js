// AI Town — ambient node FX, 3D weather presets & custom wooden signposts
var townSignposts = {};
var signpostLabels = {};
var townProjVec = null;
var curWeatherPreset = "晴晨";

var WEATHER_PRESETS = {
  "晴晨": {
    key: "sunny",
    bg: "radial-gradient(ellipse at 50% 25%,#467860 0%,#1d362d 58%,#0d1714 100%)",
    fog: 0x263f34, fogD: 0.015,
    sunCol: 0xfff3cf, sunInt: 1.38,
    hemiS: 0xe6f6ff, hemiG: 0x2f4d39,
    winEm: 0.42, rain: false, fireflies: false, lampFlicker: false, forceFloodShimmer: false
  },
  "暴雨": {
    key: "storm",
    bg: "radial-gradient(ellipse at 50% 20%,#263947 0%,#121d26 58%,#070c11 100%)",
    fog: 0x1a2833, fogD: 0.032,
    sunCol: 0x8db4cc, sunInt: 0.72,
    hemiS: 0x5c7f96, hemiG: 0x18252d,
    winEm: 1.25, rain: true, fireflies: false, lampFlicker: false, forceFloodShimmer: true
  },
  "停电夜": {
    key: "blackout",
    bg: "radial-gradient(ellipse at 50% 30%,#141536 0%,#0b0d21 60%,#04050c 100%)",
    fog: 0x090b1f, fogD: 0.036,
    sunCol: 0x4b5d9e, sunInt: 0.34,
    hemiS: 0x2a3366, hemiG: 0x0a0d18,
    winEm: 1.95, rain: false, fireflies: true, lampFlicker: true, forceFloodShimmer: false
  }
};
var WEATHER_KEYS = ["晴晨", "暴雨", "停电夜"];

function escFx(s){
  if (typeof esc === "function") return esc(s);
  return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}
function nodeLabelFx(nid){
  if (typeof nodeZh === "function") return nodeZh(nid);
  return (typeof NODE_ZH !== "undefined" && NODE_ZH[nid]) ? NODE_ZH[nid] : String(nid || "");
}
function initWeatherFX(ctx){
  if (!ctx || !ctx.scene || typeof THREE === "undefined") return;
  if (!ctx.rainGroup) {
    var rg = new THREE.Group();
    var rGeo = new THREE.BufferGeometry();
    var rCount = 96;
    var rPos = new Float32Array(rCount * 6);
    for (var i = 0; i < rCount; i++) {
      var rx = ((i * 73) % 32) - 16;
      var ry = ((i * 41) % 14) + 0.5;
      var rz = ((i * 59) % 24) - 12;
      var o = i * 6;
      rPos[o] = rx; rPos[o+1] = ry; rPos[o+2] = rz;
      rPos[o+3] = rx - 0.12; rPos[o+4] = ry - 0.9; rPos[o+5] = rz;
    }
    rGeo.setAttribute("position", new THREE.BufferAttribute(rPos, 3));
    var rMat = new THREE.LineBasicMaterial({ color: 0xaad6f5, transparent: true, opacity: 0.42 });
    var rLines = new THREE.LineSegments(rGeo, rMat);
    rg.add(rLines);
    rg.visible = false;
    ctx.scene.add(rg);
    ctx.rainGroup = rg;
    ctx.rainLines = rLines;
  }
  if (!ctx.fireflyGroup) {
    var fg = new THREE.Group();
    var fGeo = new THREE.BufferGeometry();
    var fCount = 32;
    var fPos = new Float32Array(fCount * 3);
    var fBase = [];
    for (var j = 0; j < fCount; j++) {
      var fx = Math.sin(j * 2.3) * 10;
      var fy = 0.8 + (j % 5) * 0.42;
      var fz = Math.cos(j * 1.9) * 8;
      fPos[j*3] = fx; fPos[j*3+1] = fy; fPos[j*3+2] = fz;
      fBase.push([fx, fy, fz, j * 0.7]);
    }
    fGeo.setAttribute("position", new THREE.BufferAttribute(fPos, 3));
    var fMat = new THREE.PointsMaterial({ color: 0xffe48a, size: 0.22, transparent: true, opacity: 0.78 });
    var fPts = new THREE.Points(fGeo, fMat);
    fPts.userData = { base: fBase };
    fg.add(fPts);
    fg.visible = false;
    ctx.scene.add(fg);
    ctx.fireflyGroup = fg;
    ctx.fireflyPts = fPts;
  }
}
function applyWeatherPreset(name, ctx){
  var pName = WEATHER_PRESETS[name] ? name : "晴晨";
  curWeatherPreset = pName;
  var p = WEATHER_PRESETS[pName];
  var vp = document.getElementById("viewport");
  if (vp) vp.style.background = p.bg;
  if (document.body) document.body.classList.toggle("weather-blackout", pName === "停电夜");
  var pills = document.querySelectorAll(".weather-pill");
  for (var i = 0; i < pills.length; i++) {
    var active = pills[i].getAttribute("data-weather") === pName;
    pills[i].classList.toggle("active", active);
    pills[i].setAttribute("aria-pressed", active ? "true" : "false");
  }
  var target = ctx || (typeof t3d !== "undefined" ? t3d : null);
  if (target && target.ready && target.scene) {
    initWeatherFX(target);
    target.scene.fog.color.setHex(p.fog);
    target.scene.fog.density = p.fogD;
    target.sunLight.color.setHex(p.sunCol);
    target.sunLight.intensity = p.sunInt;
    target.hemiLight.color.setHex(p.hemiS);
    target.hemiLight.groundColor.setHex(p.hemiG);
    target.winMat.emissiveIntensity = p.winEm;
    if (target.rainGroup) target.rainGroup.visible = !!p.rain;
    if (target.fireflyGroup) target.fireflyGroup.visible = !!p.fireflies;
  }
  return pName;
}
function updateAmbientFX(ctx, t, riverLvl, lampState, reducedMotion){
  if (!ctx) return;
  var wp = WEATHER_PRESETS[curWeatherPreset] || WEATHER_PRESETS["晴晨"];
  if (ctx.selRing && !reducedMotion) {
    var srp = 1 + Math.sin(t * 2.8) * 0.045;
    ctx.selRing.scale.set(srp, srp, 1);
    ctx.selRing.material.opacity = 0.62 + Math.sin(t * 2.8) * 0.2;
  }
  if (ctx.riverMesh) {
    var effFlood = riverLvl >= 1 || wp.forceFloodShimmer;
    var ripple = (effFlood && !reducedMotion) ? Math.sin(t * 4.2) * 0.055 : 0;
    ctx.riverMesh.position.y += ((riverLvl >= 1 ? 0.08 : -0.32) + ripple - ctx.riverMesh.position.y) * 0.08;
    ctx.riverMesh.material.color.setHex(wp.forceFloodShimmer ? 0x265d73 : (riverLvl >= 1 ? 0x2c6b78 : 0x2379b5));
    if (effFlood && !reducedMotion) ctx.riverMesh.scale.set(1 + Math.sin(t * 2.5) * 0.012, 1, 1 + Math.cos(t * 2.1) * 0.012);
    else ctx.riverMesh.scale.set(1, 1, 1);
  }
  if (ctx.millSlitMat) {
    ctx.millSlitMat.emissiveIntensity = reducedMotion ? 0.85 : (0.55 + Math.sin(t * 1.6) * 0.3);
  }
  if (ctx.plazaLampMat) {
    if (wp.lampFlicker) {
      ctx.plazaLampMat.emissiveIntensity = reducedMotion ? 1.1 : (0.75 + Math.abs(Math.sin(t * 9.5)) * 1.25);
    } else {
      ctx.plazaLampMat.emissiveIntensity = reducedMotion ? 1.65 : (1.55 + Math.sin(t * 1.1) * 0.14);
    }
  }
  if (ctx.fordShimmer) {
    if (riverLvl >= 1 || wp.forceFloodShimmer) {
      ctx.fordShimmer.material.opacity = reducedMotion ? 0.55 : (0.35 + Math.sin(t * 4.5) * 0.28);
      var fs = reducedMotion ? 1 : (1 + Math.sin(t * 3.2) * 0.08);
      ctx.fordShimmer.scale.set(fs, fs, 1);
    } else {
      ctx.fordShimmer.material.opacity = 0;
    }
  }
  if (ctx.genLampMat) {
    ctx.genLampMat.emissiveIntensity = ((lampState !== "ok" || wp.lampFlicker) && !reducedMotion)
      ? (Math.sin(t * 14) > 0.15 ? 1.85 : 0.35)
      : 1.0;
  }
  if (ctx.rainGroup) {
    ctx.rainGroup.visible = !!wp.rain;
    if (wp.rain && ctx.rainLines && !reducedMotion) {
      var rp = ctx.rainLines.geometry.attributes.position;
      for (var i = 0; i < rp.count; i += 2) {
        var y = rp.getY(i) - 0.38;
        if (y < 0.2) y = 13.5;
        rp.setY(i, y);
        rp.setY(i + 1, y - 0.9);
      }
      rp.needsUpdate = true;
    }
  }
  if (ctx.fireflyGroup) {
    ctx.fireflyGroup.visible = !!wp.fireflies;
    if (wp.fireflies && ctx.fireflyPts && !reducedMotion) {
      var fp = ctx.fireflyPts.geometry.attributes.position;
      var base = ctx.fireflyPts.userData.base;
      for (var j = 0; j < base.length; j++) {
        var b = base[j];
        fp.setXYZ(j, b[0] + Math.sin(t * 0.7 + b[3]) * 0.45, b[1] + Math.sin(t * 1.4 + b[3]) * 0.22, b[2] + Math.cos(t * 0.6 + b[3]) * 0.45);
      }
      fp.needsUpdate = true;
      ctx.fireflyPts.material.opacity = 0.45 + Math.sin(t * 2.2) * 0.32;
    } else if (ctx.fireflyPts) {
      ctx.fireflyPts.material.opacity = 0.68;
    }
  }
}
function getSignposts(){
  var out = {};
  Object.keys(townSignposts).forEach(function(k){
    out[k] = { nodeId: townSignposts[k].nodeId, text: townSignposts[k].text, createdAt: townSignposts[k].createdAt };
  });
  return out;
}
function setSignpostsBulk(map){
  townSignposts = {};
  Object.keys(signpostLabels).forEach(function(k){
    if (signpostLabels[k].parentNode) signpostLabels[k].parentNode.removeChild(signpostLabels[k]);
    delete signpostLabels[k];
  });
  if (map && typeof map === "object") {
    Object.keys(map).forEach(function(nid){
      if (typeof NODE_POS !== "undefined" && !NODE_POS[nid]) return;
      var val = typeof map[nid] === "string" ? map[nid] : (map[nid] && map[nid].text);
      var txt = sanitizeSignText(val);
      if (txt) townSignposts[nid] = { nodeId: nid, text: txt, createdAt: Date.now() };
    });
  }
  if (typeof t3d !== "undefined") syncSignpost3D(t3d);
  if (typeof renderSignpostPanel === "function") renderSignpostPanel();
}
function sanitizeSignText(raw){
  var s = String(raw == null ? "" : raw).replace(/[\x00-\x1f\x7f\r\n\t]+/g, " ").trim();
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
  if (typeof renderSignpostPanel === "function") renderSignpostPanel();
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
  if (typeof renderSignpostPanel === "function") renderSignpostPanel();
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
