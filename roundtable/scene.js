// Roundtable — 5-seat 3D pavilion, bubbles, WebGL recovery

document.getElementById("reply-form").addEventListener("submit", function(e){
  e.preventDefault();
  var btn = this.querySelector('button[type="submit"]');
  withBtnLock(btn, async function(){
    var toast = document.getElementById("reply-toast"), seat = currentSeat();
    var res = await rtPost("/api/board/reply", {
      card_id: document.getElementById("active-topic").value, role: seat.role, author: seat.name,
      kind: document.getElementById("reply-kind").value, content: document.getElementById("reply-content").value.trim(),
      raw_code: document.getElementById("reply-raw-code").value.trim() || undefined,
      idempotency_key: "web-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8)
    });
    if (!res.ok) { toast.className = "toast err"; toast.textContent = "发送失败：" + res.errorMsg; return; }
    toast.className = "toast"; toast.textContent = res.data.duplicate ? "已去重" : "已发布 seq #" + (res.data.message && res.data.message.seq);
    document.getElementById("reply-content").value = ""; document.getElementById("reply-raw-code").value = "";
    await fetchBoard();
  });
});

document.getElementById("dissent-form").addEventListener("submit", function(e){
  e.preventDefault();
  var btn = this.querySelector('button[type="submit"]');
  withBtnLock(btn, async function(){
    var toast = document.getElementById("dissent-toast"), seat = currentSeat();
    var res = await rtPost("/api/dissent", {
      card_id: document.getElementById("active-topic").value, author: seat.name,
      base_sha: document.getElementById("dissent-sha").value.trim(),
      anchor: document.getElementById("dissent-anchor").value.trim(),
      content: document.getElementById("dissent-content").value.trim()
    });
    if (!res.ok) { toast.className = "toast err"; toast.textContent = "提交失败：" + res.errorMsg; return; }
    toast.className = "toast"; toast.textContent = "异议已挂起：" + (res.data.dissent && res.data.dissent.id);
    document.getElementById("dissent-content").value = "";
    await fetchBoard();
  });
});

document.getElementById("claim-lease-btn").addEventListener("click", function(){
  withBtnLock(this, async function(){
    var toast = document.getElementById("lease-toast"), seat = currentSeat();
    var res = await rtPost("/api/lease/claim", {
      card_id: document.getElementById("active-topic").value, resident: seat.role,
      pending_patch_id: document.getElementById("lease-patch-id").value.trim() || undefined, ttl_seconds: 90
    });
    if (!res.ok) { toast.className = "toast err"; toast.textContent = "抢占失败：" + res.errorMsg; return; }
    toast.className = "toast"; toast.textContent = "已取得 90s 租约，截至 " + fmtTime(res.data.lease_until);
    await fetchBoard();
  });
});

document.getElementById("release-lease-btn").addEventListener("click", function(){
  withBtnLock(this, async function(){
    var toast = document.getElementById("lease-toast"), seat = currentSeat();
    var res = await rtPost("/api/lease/release", { resident: seat.role });
    if (!res.ok) { toast.className = "toast err"; toast.textContent = "释放失败：" + res.errorMsg; return; }
    toast.className = "toast"; toast.textContent = "已释放租约";
    await fetchBoard();
  });
});

document.getElementById("stage-form").addEventListener("submit", function(e){
  e.preventDefault();
  var btn = this.querySelector('button[type="submit"]');
  withBtnLock(btn, async function(){
    var toast = document.getElementById("stage-toast"), cid = document.getElementById("active-topic").value;
    var body = { stage: document.getElementById("stage-select").value, confidence_label: document.getElementById("stage-conf").value, test_mutated: Number(document.getElementById("stage-mutated").value) };
    var v = document.getElementById("stage-verdict").value.trim(); if (v) body.verdict = v;
    var sha = document.getElementById("stage-sha").value.trim(); if (sha) body.base_sha = sha;
    var rc = document.getElementById("stage-raw-code").value.trim(); if (rc) body.raw_code = rc;
    var res = await rtPost("/api/cards/" + encodeURIComponent(cid) + "/stage", body);
    if (!res.ok) { toast.className = "toast err"; toast.textContent = "更新失败：" + res.errorMsg; return; }
    toast.className = "toast"; toast.textContent = "已更新 " + cid + " → " + body.stage;
    await fetchBoard();
  });
});

document.getElementById("card-form").addEventListener("submit", function(e){
  e.preventDefault();
  var btn = this.querySelector('button[type="submit"]');
  withBtnLock(btn, async function(){
    var toast = document.getElementById("card-toast");
    var res = await rtPost("/api/board/card", {
      title: document.getElementById("card-title").value.trim(),
      stage: document.getElementById("card-stage").value,
      max_replies: Number(document.getElementById("card-max-replies").value || 30),
      unresolved_dissent: document.getElementById("card-dissent").value.trim()
    });
    if (!res.ok) { toast.className = "toast err"; toast.textContent = "创建失败：" + res.errorMsg; return; }
    toast.className = "toast"; toast.textContent = "已创建 " + (res.data.card && res.data.card.id);
    document.getElementById("card-title").value = ""; document.getElementById("card-dissent").value = "";
    await fetchBoard();
  });
});


var RT_SEATS = [
  { role: "laozhou", name: "老周", color: "#58a6ff", hex: 0x58a6ff, angle: -Math.PI * 0.5 },
  { role: "aye", name: "阿野", color: "#3fb950", hex: 0x3fb950, angle: -Math.PI * 0.5 + (Math.PI * 2) * 0.2 },
  { role: "xiaoqing", name: "小晴", color: "#d29922", hex: 0xd29922, angle: -Math.PI * 0.5 + (Math.PI * 2) * 0.4 },
  { role: "observer", name: "主持人", color: "#a371f7", hex: 0xa371f7, angle: -Math.PI * 0.5 + (Math.PI * 2) * 0.6 },
  { role: "qa_reviewer", name: "验收官", color: "#39c5cf", hex: 0x39c5cf, angle: -Math.PI * 0.5 + (Math.PI * 2) * 0.8 }
];
var rtWorldState = { riverLevel: 0, spotlight: "", latestMsg: null, boardMessages: [] };
var rt3d = {
  ready: false, fallback: false, contextLost: false, rafId: null, autoRotate: true, userDragging: false, dragMoved: false,
  yaw: 0.45, pitch: 0.48, dist: 10.6,
  targetYaw: 0.45, targetPitch: 0.48, targetDist: 10.6,
  pointerX: 0, pointerY: 0, downX: 0, downY: 0,
  scene: null, camera: null, renderer: null, orb: null, orbLight: null, orbRing: null,
  avatars: {}, labelEls: {}, raycaster: null, hitTargets: []
};


function rtInitFallback2D(reason) {
  rt3d.fallback = true;
  var fb = document.getElementById("rt3d-fallback");
  if (fb) fb.classList.add("show");
  if (reason) rtShowFbReason(reason);
  var ring = document.getElementById("rt3d-ring2d");
  if (!ring || ring.querySelector(".rt3d-seat2d")) {
    rtUpdateSeatHighlights();
    rtSyncOrbVisual();
    return;
  }
  for (var i = 0; i < RT_SEATS.length; i++) {
    var s = RT_SEATS[i];
    var wrap = document.createElement("div");
    wrap.className = "rt3d-seat2d";
    wrap.style.left = (50 + Math.cos(s.angle) * 48) + "%";
    wrap.style.top = (50 + Math.sin(s.angle) * 48) + "%";
    wrap.innerHTML = '<div class="rt3d-name" style="border-color:' + s.color + ';"><span class="rt3d-dot" style="background:' + s.color + ';"></span>' + esc(s.name) + '</div>';
    (function(seat){
      wrap.addEventListener("click", function(){ rtSelectSeat(seat.role, seat.name); });
    })(s);
    ring.appendChild(wrap);
    rt3d.labelEls[s.role] = wrap;
  }
  rtUpdateSeatHighlights();
  rtSyncOrbVisual();
}

function rtInitThree() {
  var wrap = document.getElementById("rt3d-canvas-wrap");
  var overlay = document.getElementById("rt3d-overlay");
  if (!wrap || !overlay || typeof THREE === "undefined") { rtInitFallback2D(); return; }
  try {
    var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(wrap.clientWidth || 800, wrap.clientHeight || 420);
    renderer.shadowMap.enabled = false;
    wrap.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x16141a, 0.036);

    var camera = new THREE.PerspectiveCamera(42, (wrap.clientWidth || 800) / (wrap.clientHeight || 420), 0.1, 80);

    var hemi = new THREE.HemisphereLight(0xffe9c2, 0x1d2738, 0.95);
    scene.add(hemi);
    var key = new THREE.DirectionalLight(0xffcf87, 1.0);
    key.position.set(6, 11, 7);
    scene.add(key);
    var rim = new THREE.DirectionalLight(0x58a6ff, 0.45);
    rim.position.set(-7, 5, -6);
    scene.add(rim);

    var ground = new THREE.Mesh(
      new THREE.CylinderGeometry(18, 18, 0.4, 24),
      new THREE.MeshStandardMaterial({ color: 0x18231f, roughness: 0.95, metalness: 0.02 })
    );
    ground.position.y = -0.35;
    scene.add(ground);

    var river = new THREE.Mesh(
      new THREE.RingGeometry(8.2, 10.6, 36),
      new THREE.MeshStandardMaterial({ color: 0x1a4e6b, roughness: 0.35, metalness: 0.25, side: THREE.DoubleSide })
    );
    river.rotation.x = -Math.PI / 2;
    river.position.y = -0.14;
    scene.add(river);

    var hillMat = new THREE.MeshStandardMaterial({ color: 0x222d2a, roughness: 0.95, flatShading: true });
    for (var h = 0; h < 10; h++) {
      var ha = (h / 10) * Math.PI * 2 + 0.15;
      var hr = 13.5 + (h % 3) * 1.8;
      var hh = 2.1 + (h % 4) * 0.9;
      var hill = new THREE.Mesh(new THREE.ConeGeometry(2.6 + (h % 2), hh, 6), hillMat);
      hill.position.set(Math.cos(ha) * hr, hh * 0.5 - 0.25, Math.sin(ha) * hr);
      scene.add(hill);
    }

    var deck = new THREE.Mesh(
      new THREE.CylinderGeometry(5.1, 5.4, 0.24, 8),
      new THREE.MeshStandardMaterial({ color: 0x4b3525, roughness: 0.85, metalness: 0.05 })
    );
    deck.position.y = -0.05;
    scene.add(deck);

    var deckTrim = new THREE.Mesh(
      new THREE.CylinderGeometry(5.2, 5.2, 0.08, 8),
      new THREE.MeshStandardMaterial({ color: 0x6e4f35, roughness: 0.78 })
    );
    deckTrim.position.y = 0.05;
    scene.add(deckTrim);

    var postMat = new THREE.MeshStandardMaterial({ color: 0x5c3f28, roughness: 0.8 });
    for (var p = 0; p < 6; p++) {
      var pa = (p / 6) * Math.PI * 2 + Math.PI / 6;
      var post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.8, 6), postMat);
      post.position.set(Math.cos(pa) * 4.55, 1.9, Math.sin(pa) * 4.55);
      scene.add(post);
      var lantern = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.18, 0),
        new THREE.MeshStandardMaterial({ color: 0xffd27d, emissive: 0xffa833, emissiveIntensity: 0.9, roughness: 0.3 })
      );
      lantern.position.set(Math.cos(pa) * 4.2, 3.25, Math.sin(pa) * 4.2);
      scene.add(lantern);
    }
    var beamRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.55, 0.11, 6, 12),
      postMat
    );
    beamRing.rotation.x = Math.PI / 2;
    beamRing.position.y = 3.72;
    scene.add(beamRing);

    var tableTop = new THREE.Mesh(
      new THREE.CylinderGeometry(2.05, 2.0, 0.16, 24),
      new THREE.MeshStandardMaterial({ color: 0x7b5435, roughness: 0.65, metalness: 0.06 })
    );
    tableTop.position.y = 0.95;
    scene.add(tableTop);

    var tableRim = new THREE.Mesh(
      new THREE.TorusGeometry(2.04, 0.055, 8, 28),
      new THREE.MeshStandardMaterial({ color: 0x9c6d44, roughness: 0.55 })
    );
    tableRim.rotation.x = Math.PI / 2;
    tableRim.position.y = 0.98;
    scene.add(tableRim);

    var tablePed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.55, 0.92, 10),
      new THREE.MeshStandardMaterial({ color: 0x4f3622, roughness: 0.85 })
    );
    tablePed.position.y = 0.48;
    scene.add(tablePed);

    var orbBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.52, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: 0x2c3444, roughness: 0.4, metalness: 0.6 })
    );
    orbBase.position.y = 1.07;
    scene.add(orbBase);

    var orbMat = new THREE.MeshStandardMaterial({
      color: 0x39c5cf, emissive: 0x39c5cf, emissiveIntensity: 1.15, roughness: 0.18, metalness: 0.15, transparent: true, opacity: 0.9
    });
    var orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), orbMat);
    orb.position.y = 1.56;
    scene.add(orb);

    var orbRingMat = new THREE.MeshBasicMaterial({ color: 0x39c5cf, transparent: true, opacity: 0.55 });
    var orbRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.018, 6, 32), orbRingMat);
    orbRing.rotation.x = Math.PI * 0.42;
    orbRing.position.y = 1.56;
    scene.add(orbRing);

    var orbLight = new THREE.PointLight(0x39c5cf, 2.2, 8.5);
    orbLight.position.set(0, 1.85, 0);
    scene.add(orbLight);

    var raycaster = new THREE.Raycaster();
    var hitTargets = [];
    for (var i = 0; i < RT_SEATS.length; i++) {
      var s = RT_SEATS[i];
      var r = 2.98;
      var ax = Math.cos(s.angle) * r;
      var az = Math.sin(s.angle) * r;

      var group = new THREE.Group();
      group.position.set(ax, 0, az);
      group.lookAt(0, 0, 0);

      var ringMat = new THREE.MeshStandardMaterial({
        color: s.hex, emissive: s.hex, emissiveIntensity: 0.25, transparent: true, opacity: 0.35, side: THREE.DoubleSide
      });
      var ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.7, 24), ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = 0.09;
      group.add(ringMesh);

      var stool = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.32, 0.48, 8),
        new THREE.MeshStandardMaterial({ color: 0x3c2c1f, roughness: 0.85 })
      );
      stool.position.y = 0.3;
      group.add(stool);

      var back = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.46, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x4b3625, roughness: 0.82 })
      );
      back.position.set(0, 0.74, -0.32);
      group.add(back);

      var bodyGroup = new THREE.Group();
      bodyGroup.position.y = 0.56;

      var torsoMat = new THREE.MeshStandardMaterial({ color: s.hex, roughness: 0.5, metalness: 0.1 });
      var torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.31, 0.66, 10), torsoMat);
      torso.position.y = 0.35;
      torso.userData = { seatRole: s.role, seatName: s.name };
      bodyGroup.add(torso);
      hitTargets.push(torso);

      var armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.32, 4, 6), torsoMat);
      armL.position.set(-0.26, 0.42, 0.18);
      armL.rotation.x = Math.PI * 0.36;
      bodyGroup.add(armL);
      var armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.32, 4, 6), torsoMat);
      armR.position.set(0.26, 0.42, 0.18);
      armR.rotation.x = Math.PI * 0.36;
      bodyGroup.add(armR);

      var headGroup = new THREE.Group();
      headGroup.position.y = 0.88;
      var head = new THREE.Mesh(
        new THREE.SphereGeometry(0.23, 14, 12),
        new THREE.MeshStandardMaterial({ color: 0xf4dcc4, roughness: 0.65 })
      );
      head.userData = { seatRole: s.role, seatName: s.name };
      headGroup.add(head);
      hitTargets.push(head);

      var badge = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.08, 0),
        new THREE.MeshStandardMaterial({ color: s.hex, emissive: s.hex, emissiveIntensity: 0.7 })
      );
      badge.position.set(0, 0.31, 0);
      headGroup.add(badge);
      bodyGroup.add(headGroup);

      group.add(bodyGroup);
      scene.add(group);

      rt3d.avatars[s.role] = { group: group, bodyGroup: bodyGroup, headGroup: headGroup, ringMat: ringMat, phase: i * 1.1 };

      var lbl = document.createElement("div");
      lbl.className = "rt3d-label";
      lbl.innerHTML = '<div class="rt3d-name" style="border-color:' + s.color + ';"><span class="rt3d-dot" style="background:' + s.color + ';"></span>' + esc(s.name) + '</div>';
      (function(seat){
        lbl.addEventListener("click", function(ev){ ev.stopPropagation(); rtSelectSeat(seat.role, seat.name); });
      })(s);
      overlay.appendChild(lbl);
      rt3d.labelEls[s.role] = lbl;
    }

    rt3d.scene = scene; rt3d.camera = camera; rt3d.renderer = renderer;
    rt3d.orb = orb; rt3d.orbLight = orbLight; rt3d.orbRing = orbRing;
    rt3d.raycaster = raycaster; rt3d.hitTargets = hitTargets;
    rt3d.ready = true;

    wrap.addEventListener("pointerdown", function(e) {
      rt3d.userDragging = true; rt3d.dragMoved = false;
      rt3d.pointerX = e.clientX; rt3d.pointerY = e.clientY;
      rt3d.downX = e.clientX; rt3d.downY = e.clientY;
      if (wrap.setPointerCapture) try { wrap.setPointerCapture(e.pointerId); } catch(err){}
    });
    wrap.addEventListener("pointermove", function(e) {
      if (!rt3d.userDragging) return;
      var dx = e.clientX - rt3d.pointerX, dy = e.clientY - rt3d.pointerY;
      rt3d.pointerX = e.clientX; rt3d.pointerY = e.clientY;
      if (Math.hypot(e.clientX - rt3d.downX, e.clientY - rt3d.downY) > 5) rt3d.dragMoved = true;
      rt3d.targetYaw -= dx * 0.0075;
      rt3d.targetPitch = Math.max(0.22, Math.min(1.18, rt3d.targetPitch + dy * 0.006));
    });
    wrap.addEventListener("pointerup", function(e) {
      if (!rt3d.userDragging) return;
      rt3d.userDragging = false;
      if (!rt3d.dragMoved) {
        var rect = renderer.domElement.getBoundingClientRect();
        var ndc = new THREE.Vector2(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -((e.clientY - rect.top) / rect.height) * 2 + 1
        );
        rt3d.raycaster.setFromCamera(ndc, camera);
        var hits = rt3d.raycaster.intersectObjects(rt3d.hitTargets, false);
        if (hits.length > 0 && hits[0].object.userData && hits[0].object.userData.seatRole) {
          rtSelectSeat(hits[0].object.userData.seatRole, hits[0].object.userData.seatName);
        }
      }
    });
    wrap.addEventListener("wheel", function(e) {
      e.preventDefault();
      rt3d.targetDist = Math.max(6.2, Math.min(15.5, rt3d.targetDist + e.deltaY * 0.005));
    }, { passive: false });

    document.getElementById("rt3d-reset-cam").addEventListener("click", function() {
      rt3d.targetYaw = 0.45; rt3d.targetPitch = 0.48; rt3d.targetDist = 10.6;
    });
    document.getElementById("rt3d-toggle-rot").addEventListener("click", function() {
      rt3d.autoRotate = !rt3d.autoRotate;
      this.textContent = "自动环绕：" + (rt3d.autoRotate ? "开" : "关");
    });

    function onResize() {
      var w = wrap.clientWidth || 800, h = wrap.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    window.addEventListener("resize", onResize);

    var projVec = new THREE.Vector3();
    function animate(tMs) {
      if (rt3d.contextLost) { rt3d.rafId = null; return; }
      rt3d.rafId = requestAnimationFrame(animate);
      var t = (tMs || 0) * 0.001;
      if (rt3d.autoRotate && !rt3d.userDragging && !rtReducedMotion) rt3d.targetYaw += 0.0012;
      rt3d.yaw += (rt3d.targetYaw - rt3d.yaw) * 0.08;
      rt3d.pitch += (rt3d.targetPitch - rt3d.pitch) * 0.08;
      rt3d.dist += (rt3d.targetDist - rt3d.dist) * 0.08;

      var cx = Math.cos(rt3d.pitch) * Math.sin(rt3d.yaw) * rt3d.dist;
      var cy = Math.sin(rt3d.pitch) * rt3d.dist + 0.9;
      var cz = Math.cos(rt3d.pitch) * Math.cos(rt3d.yaw) * rt3d.dist;
      camera.position.set(cx, cy, cz);
      camera.lookAt(0, 1.05, 0);

      if (rtReducedMotion) {
        orb.rotation.y = 0;
        orb.rotation.x = 0;
        orb.position.y = 1.56;
        orbRing.rotation.z = 0;
        orbRing.position.y = 1.56;
        orb.scale.set(1, 1, 1);
      } else {
        orb.rotation.y = t * 0.65;
        orb.rotation.x = Math.sin(t * 0.8) * 0.2;
        orb.position.y = 1.56 + Math.sin(t * 1.8) * 0.05;
        orbRing.rotation.z = -t * 0.9;
        orbRing.position.y = orb.position.y;
        var pulse = rtWorldState.spotlight ? (1 + Math.sin(t * 5) * 0.14) : (Number(rtWorldState.riverLevel || 0) >= 1 ? 1 + Math.sin(t * 3.5) * 0.09 : 1);
        orb.scale.set(pulse, pulse, pulse);
      }

      var speakingRole = rtMatchSeatRole(rtWorldState.latestMsg);
      var w = wrap.clientWidth || 800, h = wrap.clientHeight || 420;
      for (var i = 0; i < RT_SEATS.length; i++) {
        var s = RT_SEATS[i], av = rt3d.avatars[s.role];
        var isSpeak = speakingRole === s.role && !!rtWorldState.latestMsg;
        var breath = rtReducedMotion ? 0 : Math.sin(t * 1.7 + av.phase);
        av.bodyGroup.position.y = 0.56 + (rtReducedMotion ? 0 : (isSpeak ? Math.abs(Math.sin(t * 4.5)) * 0.08 : breath * 0.028));
        av.headGroup.rotation.x = rtReducedMotion ? 0 : (isSpeak ? Math.sin(t * 6.5) * 0.14 : Math.sin(t * 1.15 + av.phase) * 0.045);
        av.headGroup.rotation.y = rtReducedMotion ? 0 : (isSpeak ? Math.sin(t * 2.2) * 0.08 : Math.sin(t * 0.6 + av.phase * 1.4) * 0.12);
        var sScale = rtReducedMotion ? 1 : (isSpeak ? (1 + Math.sin(t * 5.0) * 0.04) : (1 + breath * 0.018));
        av.bodyGroup.scale.set(sScale, sScale, sScale);
        if (!isSpeak && av.ringMat) {
          var isMeSeat = currentSeat().role === s.role;
          var rPulse = rtReducedMotion ? 0.5 : (Math.sin(t * 1.5 + av.phase) * 0.5 + 0.5);
          av.ringMat.emissiveIntensity = (isMeSeat ? 0.8 : 0.22) + rPulse * 0.24;
          av.ringMat.opacity = (isMeSeat ? 0.68 : 0.26) + rPulse * 0.1;
        }

        projVec.set(av.group.position.x, isSpeak ? 2.28 : 2.1, av.group.position.z);
        projVec.project(camera);
        var lx = (projVec.x * 0.5 + 0.5) * w;
        var ly = (-projVec.y * 0.5 + 0.5) * h;
        var el = rt3d.labelEls[s.role];
        if (el) {
          el.style.left = lx + "px";
          el.style.top = ly + "px";
          el.style.zIndex = isSpeak ? "12" : "5";
          el.style.opacity = projVec.z < 1 ? "1" : "0";
        }
      }
      renderer.render(scene, camera);
    }
    renderer.domElement.addEventListener("webglcontextlost", function(e) {
      e.preventDefault();
      rt3d.contextLost = true;
      if (rt3d.rafId) { cancelAnimationFrame(rt3d.rafId); rt3d.rafId = null; }
      var fb = document.getElementById("rt3d-fallback");
      if (fb) fb.classList.add("show");
      if (!rt3d.fallback) rtInitFallback2D();
    }, false);
    renderer.domElement.addEventListener("webglcontextrestored", function() {
      rt3d.contextLost = false;
      var fb = document.getElementById("rt3d-fallback");
      if (fb) fb.classList.remove("show");
      if (!rt3d.rafId) rt3d.rafId = requestAnimationFrame(animate);
    }, false);
    rtUpdateSeatHighlights();
    rtSyncOrbVisual();
    rt3d.rafId = requestAnimationFrame(animate);
  } catch (err) {
    rtInitFallback2D();
  }
}
