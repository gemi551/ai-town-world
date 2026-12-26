// AI Town — Upgraded 3D scene powered by modular town/assets/assembly.js & labels.js
function pointerToNDC(renderer, clientX, clientY) {
  var r = renderer.domElement.getBoundingClientRect();
  return new THREE.Vector2(
    ((clientX - r.left) / (r.width || window.innerWidth || 1)) * 2 - 1,
    -((clientY - r.top) / (r.height || window.innerHeight || 1)) * 2 + 1
  );
}

function tagSubtree(obj, key, val, hitList) {
  if (!obj || typeof obj.traverse !== "function") return;
  obj.traverse(function (o) {
    if (o.isMesh) {
      o.userData = o.userData || {};
      o.userData[key] = val;
      if (hitList && hitList.indexOf(o) === -1) hitList.push(o);
    }
  });
}

function resolveInfraState(wd) {
  var pwr = wd && Array.isArray(wd.resources)
    ? wd.resources.find(function (r) { return r.key === "power"; })
    : null;
  var raw = pwr && pwr.infra_lamp != null ? pwr.infra_lamp : (wd && wd.infra_lamp != null ? wd.infra_lamp : "ok");
  var st = String(raw);
  return { state: st, ok: st !== "down" && st !== "low" };
}

function applyInfraEdge(ok) {
  if (!t3d.rich || typeof t3d.rich.setInfraOk !== "function") return;
  if (t3d._lastInfraOk === ok) return;
  t3d._lastInfraOk = ok;
  t3d.rich.setInfraOk(ok);
}

function makeNodeLabel(overlay, id) {
  var l = document.createElement("div");
  l.className = "nlabel" + (id === selectedNodeId ? " sel" : "");
  l.innerHTML =
    esc(nodeZh(id)) +
    '<span class="ncnt" id="ncnt-' + safeId(id) + '">0</span>' +
    '<span class="fpcnt" id="fpcnt-' + safeId(id) + '" style="display:none;"></span>' +
    '<span class="v-badge" id="nvio-' + safeId(id) + '" style="display:none;"></span>';
  l.addEventListener("click", function (ev) {
    ev.stopPropagation();
    selectNode(id);
  });
  overlay.appendChild(l);
  return l;
}

function makeCharLabel(overlay, c, cvio) {
  var cl = document.createElement("div");
  cl.className = "clabel";
  var nameText = typeof charName === "function" ? charName(c.char_id) : "居民";
  cl.innerHTML =
    '<div class="cname" style="border-color:' +
    esc(c.badge_color || "#3b82f6") +
    ';">' +
    esc(nameText) +
    (cvio > 0 ? '<span class="v-badge">违' + cvio + "</span>" : "") +
    "</div>";
  cl.addEventListener("click", function (ev) {
    ev.stopPropagation();
    setFollow(c.char_id);
  });
  overlay.appendChild(cl);
  return cl;
}

function ensureNodeAnchors(scene, overlay, hitNodes) {
  var ids = Object.keys(NODE_POS || {});
  for (var i = 0; i < ids.length; i++) {
    var id = ids[i];
    if (!t3d.nodeGroups[id]) {
      var p = NODE_POS[id];
      var g = new THREE.Group();
      g.name = "node_anchor_" + id;
      g.position.set(p.x, p.y, p.z);
      // Invisible pickup sphere so nodes without rich house meshes remain clickable
      var hit = new THREE.Mesh(
        new THREE.SphereGeometry(id === "n_bridge" || id === "n_ford" ? 1.5 : 1.15, 10, 8),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.userData.nodeId = id;
      g.add(hit);
      hitNodes.push(hit);
      scene.add(g);
      t3d.nodeGroups[id] = g;
    }
    if (!t3d.nodeLabels[id]) {
      t3d.nodeLabels[id] = makeNodeLabel(overlay, id);
    }
  }
}

function initThree() {
  var wrap = document.getElementById("t3d-wrap"),
    overlay = document.getElementById("t3d-overlay");
  if (!wrap || !overlay || typeof THREE === "undefined") {
    var fb0 = document.getElementById("t-fallback");
    if (fb0) fb0.classList.add("show");
    showFbReason("Three.js 未就绪，已切换 2D 视图。");
    renderFallback2D();
    return;
  }
  try {
    var renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "default",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (renderer.shadowMap) {
      renderer.shadowMap.enabled = true;
      if (THREE.PCFSoftShadowMap !== undefined) renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    wrap.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    scene.background = new THREE.Color(0xcde2f2);
    scene.fog = new THREE.FogExp2(0xd8e8f4, 0.0085);

    var camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.15, 220);
    var hemi = new THREE.HemisphereLight(0xf6f9ff, 0x6f7f58, 0.85);
    scene.add(hemi);
    var sun = new THREE.DirectionalLight(0xfff1d6, 1.15);
    sun.position.set(22, 34, 18);
    scene.add(sun);

    var hitNodes = [];
    t3d.nodeGroups = t3d.nodeGroups || {};
    t3d.nodeLabels = t3d.nodeLabels || {};
    t3d.charGroups = t3d.charGroups || {};
    t3d.charLabels = t3d.charLabels || {};
    t3d.hitChars = t3d.hitChars || [];
    t3d.rich = null;
    t3d.smartLabelsFn = null;

    var fpGroup = new THREE.Group();
    scene.add(fpGroup);
    t3d.fpGroup = fpGroup;
    var relGroup = new THREE.Group();
    scene.add(relGroup);
    t3d.relGroup = relGroup;
    var intentGroup = new THREE.Group();
    scene.add(intentGroup);
    t3d.intentGroup = intentGroup;
    var planGroup = new THREE.Group();
    scene.add(planGroup);
    t3d.planGroup = planGroup;
    var signGroup = new THREE.Group();
    scene.add(signGroup);
    t3d.signGroup = signGroup;

    var fordShimmer = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.5, 24),
      new THREE.MeshBasicMaterial({ color: 0x39c5cf, transparent: true, opacity: 0, side: THREE.DoubleSide })
    );
    fordShimmer.rotation.x = -Math.PI / 2;
    var fordPos = (NODE_POS && NODE_POS.n_ford) || { x: 2.2, y: 0, z: 0 };
    fordShimmer.position.set(fordPos.x, 0.16, fordPos.z);
    scene.add(fordShimmer);
    t3d.fordShimmer = fordShimmer;

    var selRing = new THREE.Mesh(
      new THREE.RingGeometry(1.45, 1.72, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd27d, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    selRing.rotation.x = -Math.PI / 2;
    var initNp = (NODE_POS && (NODE_POS[selectedNodeId] || NODE_POS.n_plaza)) || { x: 0, y: 0, z: 0 };
    selRing.position.set(initNp.x, Math.max(0.08, initNp.y + 0.12), initNp.z);
    scene.add(selRing);
    t3d.selRing = selRing;

    t3d.scene = scene;
    t3d.camera = camera;
    t3d.renderer = renderer;
    t3d.sunLight = sun;
    t3d.hemiLight = hemi;
    t3d.hitNodes = hitNodes;
    t3d.raycaster = new THREE.Raycaster();
    t3d.ready = true;

    // Ensure labels & clickable anchors exist right away
    ensureNodeAnchors(scene, overlay, hitNodes);

    // Mount rich modular valley assets & anti-overlap label layout dynamically
    var lastRiverLvl = -1;

    Promise.all([
      import("./assets/assembly.js"),
      import("./assets/labels.js"),
    ])
      .then(function (mods) {
        var assemblyMod = mods[0];
        var labelsMod = mods[1];
        if (labelsMod && typeof labelsMod.updateSmartLabels === "function") {
          t3d.smartLabelsFn = labelsMod.updateSmartLabels;
        }
        if (assemblyMod && typeof assemblyMod.mountRichValleyScene === "function") {
          var rich = assemblyMod.mountRichValleyScene(THREE, scene, renderer, { waterY: -0.18 });
          t3d.rich = rich;

          // Map rich node groups & make meshes pickable
          if (rich.nodes) {
            Object.keys(rich.nodes).forEach(function (nid) {
              var entry = rich.nodes[nid];
              var grp = entry && (entry.group || entry);
              if (grp) {
                t3d.nodeGroups[nid] = grp;
                tagSubtree(grp, "nodeId", nid, hitNodes);
                if (NODE_POS && NODE_POS[nid]) {
                  NODE_POS[nid].x = grp.position.x;
                  NODE_POS[nid].y = grp.position.y;
                  NODE_POS[nid].z = grp.position.z;
                }
              }
            });
          }
          if (rich.bridge) {
            t3d.nodeGroups.n_bridge = rich.bridge;
            tagSubtree(rich.bridge, "nodeId", "n_bridge", hitNodes);
          }

          // Map rich character rigs so syncTown3D drives movement/labels seamlessly
          if (rich.residents) {
            Object.keys(rich.residents).forEach(function (cid, idx) {
              var rig = rich.residents[cid];
              if (!rig || !rig.root) return;
              rig.root.userData.tx = rig.root.position.x;
              rig.root.userData.tz = rig.root.position.z;
              rig.root.userData.ph = idx * 1.1;
              rig.root.userData.rig = rig;
              tagSubtree(rig.root, "charId", cid, t3d.hitChars);
              t3d.charGroups[cid] = rig.root;
            });
          }

          // Expose riverMesh reference for legacy weather/fx hooks if needed
          if (rich.water && rich.water.mesh) t3d.riverMesh = rich.water.mesh;

          t3d.disposeRich = function () {
            if (t3d._fpGeo) { t3d._fpGeo.dispose(); t3d._fpGeo = null; }
            if (t3d._fpMat) { t3d._fpMat.dispose(); t3d._fpMat = null; }
            t3d._lastInfraOk = null;
            if (t3d.rich && typeof t3d.rich.dispose === "function") {
              t3d.rich.dispose();
              t3d.rich = null;
            }
          };

          syncTown3D();
        }
      })
      .catch(function (err) {
        console.warn("[scene] rich assets load warning:", err);
      });

    if (typeof applyPalette === "function" && typeof curPalette !== "undefined") applyPalette(curPalette);
    if (typeof initWeatherFX === "function") initWeatherFX(t3d);
    if (typeof applyWeatherPreset === "function") {
      applyWeatherPreset(typeof curWeatherPreset !== "undefined" ? curWeatherPreset : "晴晨", t3d);
    }

    function endPointer(e) {
      delete activePointers[e.pointerId];
      try {
        if (wrap.hasPointerCapture && wrap.hasPointerCapture(e.pointerId)) wrap.releasePointerCapture(e.pointerId);
      } catch (err) {}
      var ids = Object.keys(activePointers);
      if (ids.length < 2) pinchStartDist = 0;
      if (ids.length === 0) t3d.dragging = false;
    }

    wrap.addEventListener("pointerdown", function (e) {
      activePointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      try {
        wrap.setPointerCapture(e.pointerId);
      } catch (err) {}
      var ids = Object.keys(activePointers);
      if (ids.length === 2) {
        var a = activePointers[ids[0]],
          b = activePointers[ids[1]];
        pinchStartDist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        pinchStartCamDist = t3d.tDist;
        t3d.dragging = false;
        t3d.moved = true;
        return;
      }
      t3d.dragging = true;
      t3d.moved = false;
      t3d.px = e.clientX;
      t3d.py = e.clientY;
      t3d.dx = e.clientX;
      t3d.dy = e.clientY;
    });

    wrap.addEventListener("pointermove", function (e) {
      if (activePointers[e.pointerId]) activePointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(activePointers);
      if (ids.length === 2 && pinchStartDist > 0) {
        var a = activePointers[ids[0]],
          b = activePointers[ids[1]];
        t3d.tDist = Math.max(9.5, Math.min(44, pinchStartCamDist * (pinchStartDist / (Math.hypot(a.x - b.x, a.y - b.y) || 1))));
        return;
      }
      if (!t3d.dragging) {
        t3d.raycaster.setFromCamera(pointerToNDC(renderer, e.clientX, e.clientY), camera);
        wrap.style.cursor =
          t3d.raycaster.intersectObjects(t3d.hitChars, false).length ||
          t3d.raycaster.intersectObjects(t3d.hitNodes, false).length
            ? "pointer"
            : "grab";
        return;
      }
      var mx = e.clientX - t3d.px,
        my = e.clientY - t3d.py;
      t3d.px = e.clientX;
      t3d.py = e.clientY;
      if (Math.hypot(e.clientX - t3d.dx, e.clientY - t3d.dy) > 5) t3d.moved = true;
      t3d.tYaw -= mx * 0.007;
      t3d.tPitch = Math.max(0.22, Math.min(1.24, t3d.tPitch + my * 0.006));
    });

    wrap.addEventListener("pointerup", function (e) {
      var wasTap = t3d.dragging && !t3d.moved && Object.keys(activePointers).length <= 1;
      endPointer(e);
      if (!wasTap) return;
      t3d.raycaster.setFromCamera(pointerToNDC(renderer, e.clientX, e.clientY), camera);
      var chHits = t3d.raycaster.intersectObjects(t3d.hitChars, false);
      if (chHits.length && chHits[0].object.userData.charId) {
        setFollow(chHits[0].object.userData.charId);
        return;
      }
      var nHits = t3d.raycaster.intersectObjects(t3d.hitNodes, false);
      if (nHits.length && nHits[0].object.userData.nodeId) {
        selectNode(nHits[0].object.userData.nodeId);
        return;
      }
      setFollow(null);
    });

    wrap.addEventListener("pointercancel", endPointer);
    wrap.addEventListener(
      "wheel",
      function (e) {
        e.preventDefault();
        t3d.tDist = Math.max(9.5, Math.min(44, t3d.tDist + e.deltaY * 0.012));
      },
      { passive: false }
    );
    window.addEventListener("resize", function () {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    var proj = new THREE.Vector3();

    function animate(ms) {
      if (t3d.contextLost) {
        t3d.rafId = null;
        return;
      }
      t3d.rafId = requestAnimationFrame(animate);
      var t = (ms || 0) * 0.001;

      if (t3d.autoRotate && !t3d.dragging && !followCharId && !townReducedMotion) t3d.tYaw += 0.0012;
      t3d.yaw += (t3d.tYaw - t3d.yaw) * 0.08;
      t3d.pitch += (t3d.tPitch - t3d.pitch) * 0.08;
      t3d.dist += (t3d.tDist - t3d.dist) * 0.08;

      var tLX = 0,
        tLY = 1.0,
        tLZ = 0.6;
      if (followCharId && t3d.charGroups[followCharId]) {
        var fg = t3d.charGroups[followCharId];
        tLX = fg.position.x;
        tLY = fg.position.y + 1.05;
        tLZ = fg.position.z;
      }
      t3d.lookX += (tLX - t3d.lookX) * 0.07;
      t3d.lookY += (tLY - t3d.lookY) * 0.07;
      t3d.lookZ += (tLZ - t3d.lookZ) * 0.07;

      var ed = followCharId ? Math.min(t3d.dist, 13.5) : t3d.dist;
      camera.position.set(
        t3d.lookX + Math.cos(t3d.pitch) * Math.sin(t3d.yaw) * ed,
        t3d.lookY + Math.sin(t3d.pitch) * ed,
        t3d.lookZ + Math.cos(t3d.pitch) * Math.cos(t3d.yaw) * ed
      );
      camera.lookAt(t3d.lookX, t3d.lookY, t3d.lookZ);

      var riverLvl = worldData ? Number(worldData.river_level || 0) : 0;
      var infra = resolveInfraState(worldData);
      var lampState = infra.state;

      if (t3d.rich) {
        if (riverLvl !== lastRiverLvl && typeof t3d.rich.setRiverLevel === "function") {
          lastRiverLvl = riverLvl;
          t3d.rich.setRiverLevel(riverLvl);
        }
        applyInfraEdge(infra.ok);
        if (typeof t3d.rich.update === "function" && !townReducedMotion) t3d.rich.update(t);
      }
      if (typeof updateAmbientFX === "function") updateAmbientFX(t3d, t, riverLvl, lampState, townReducedMotion);

      if (t3d.intentGroup && t3d.intentGroup.children.length) {
        if (Date.now() > intentPreviewUntil) {
          while (t3d.intentGroup.children.length) t3d.intentGroup.remove(t3d.intentGroup.children[0]);
        } else if (!townReducedMotion && t3d.intentGroup.children[1]) {
          var ip = 1 + Math.sin(t * 8) * 0.12;
          t3d.intentGroup.children[1].scale.set(ip, ip, 1);
        }
      }

      // Smoothly move residents & drive rich rig walk animations
      var lr = townReducedMotion ? 1 : 0.08;
      for (var cid in t3d.charGroups) {
        var cg = t3d.charGroups[cid];
        var dx = (cg.userData.tx ?? cg.position.x) - cg.position.x;
        var dz = (cg.userData.tz ?? cg.position.z) - cg.position.z;
        var distStep = Math.hypot(dx, dz);
        cg.position.x += dx * lr;
        cg.position.z += dz * lr;
        if (t3d.rich && typeof t3d.rich.sampleGroundY === "function") {
          cg.position.y = t3d.rich.sampleGroundY(cg.position.x, cg.position.z);
        }
        cg.userData.speed = distStep > 0.04 ? Math.min(2.0, distStep * 1.4) : 0;

        if (distStep > 0.04) {
          var diff = Math.atan2(dx, dz) - cg.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          cg.rotation.y += townReducedMotion ? diff : diff * 0.12;
          cg.userData.idleYaw = cg.rotation.y;
        }
      }

      // Update anti-overlap Chinese labels
      var w = window.innerWidth,
        h = window.innerHeight;
      if (t3d.smartLabelsFn) {
        var entries = [];
        for (var nid in t3d.nodeGroups) {
          var ng = t3d.nodeGroups[nid];
          var el = t3d.nodeLabels[nid];
          if (!el || !ng) continue;
          el.classList.toggle("flooded", riverLvl >= 1 && nid === "n_ford");
          entries.push({
            el: el,
            worldPos: ng.position,
            label: nodeZh(nid),
            kind: "node",
            priority: nid === selectedNodeId ? 72 : 50,
            anchorYOffset: nid === "n_gen" ? 3.5 : nid === "n_mill" ? 3.6 : 3.0,
          });
        }
        for (var chId in t3d.charGroups) {
          var cg2 = t3d.charGroups[chId];
          var cl2 = t3d.charLabels[chId];
          if (!cl2 || !cg2) continue;
          entries.push({
            el: cl2,
            worldPos: cg2.position,
            label: charName(chId),
            kind: "resident",
            residentId: chId,
            followed: chId === followCharId,
            priority: chId === followCharId ? 100 : 35,
            anchorYOffset: 2.05,
          });
        }
        t3d.smartLabelsFn(THREE, camera, entries, wrap);
      } else {
        for (var nid2 in t3d.nodeGroups) {
          var np2 = t3d.nodeGroups[nid2].position;
          proj.set(np2.x, np2.y + 3.0, np2.z).project(camera);
          var el2 = t3d.nodeLabels[nid2];
          if (el2) {
            el2.style.transform =
              "translate3d(" + (proj.x * 0.5 + 0.5) * w + "px," + (-proj.y * 0.5 + 0.5) * h + "px,0) translate(-50%,-100%)";
            el2.style.opacity = proj.z < 1 ? "1" : "0";
          }
        }
      }
      if (typeof updateSignpostLabels === "function") updateSignpostLabels(t3d, camera, w, h);

      renderer.render(scene, camera);
    }

    renderer.domElement.addEventListener(
      "webglcontextlost",
      function (e) {
        e.preventDefault();
        t3d.contextLost = true;
        if (t3d.rafId) {
          cancelAnimationFrame(t3d.rafId);
          t3d.rafId = null;
        }
        var fb = document.getElementById("t-fallback");
        if (fb) fb.classList.add("show");
        showFbReason("WebGL 上下文丢失，已临时切换 2D 节点视图。");
        renderFallback2D();
      },
      false
    );
    renderer.domElement.addEventListener(
      "webglcontextrestored",
      function () {
        t3d.contextLost = false;
        var fb = document.getElementById("t-fallback");
        if (fb) fb.classList.remove("show");
        showFbReason("");
        if (!t3d.rafId) t3d.rafId = requestAnimationFrame(animate);
      },
      false
    );

    if (typeof syncSignpost3D === "function") syncSignpost3D(t3d);
    t3d.rafId = requestAnimationFrame(animate);
    syncTown3D();
  } catch (err) {
    var fbErr = document.getElementById("t-fallback");
    if (fbErr) fbErr.classList.add("show");
    showFbReason("3D 初始化失败 (" + String((err && (err.message || err.name)) || "unknown").slice(0, 80) + ")，已切换 2D 视图。");
    renderFallback2D();
  }
}

function syncTown3D() {
  if (!t3d.ready || !worldData) return;
  applyInfraEdge(resolveInfraState(worldData).ok);

  var counts = {};
  (worldData.characters || []).forEach(function (c) {
    var nid = c.current_node || c.home_node || "n_plaza";
    counts[nid] = (counts[nid] || 0) + 1;
  });
  var vioData = getViolationsByTarget(),
    fpByNode = getFootprintsByNode();
  for (var nid in NODE_POS) {
    var ce = document.getElementById("ncnt-" + safeId(nid));
    if (ce) ce.textContent = String(counts[nid] || 0);
    var fpe = document.getElementById("fpcnt-" + safeId(nid));
    if (fpe) {
      var fn = fpByNode[nid] || 0;
      fpe.style.display = fn > 0 ? "inline-block" : "none";
      fpe.textContent = "迹" + fn;
    }
    var nve = document.getElementById("nvio-" + safeId(nid));
    if (nve) {
      var vn = vioData.byNode[nid] || 0;
      nve.style.display = vn > 0 ? "inline-block" : "none";
      nve.textContent = "违" + vn;
    }
  }

  if (t3d.fpGroup) {
    while (t3d.fpGroup.children.length) t3d.fpGroup.remove(t3d.fpGroup.children[0]);
    if (!t3d._fpGeo) t3d._fpGeo = new THREE.CircleGeometry(0.11, 10);
    if (!t3d._fpMat) t3d._fpMat = new THREE.MeshBasicMaterial({ color: 0xa371f7 });
    Object.keys(fpByNode).forEach(function (fid) {
      var np = NODE_POS[fid];
      if (!np) return;
      var total = Math.min(6, fpByNode[fid]);
      for (var d = 0; d < total; d++) {
        var ang = (d / Math.max(1, total)) * Math.PI * 2,
          dot = new THREE.Mesh(t3d._fpGeo, t3d._fpMat);
        dot.rotation.x = -Math.PI / 2;
        dot.position.set(np.x + Math.cos(ang) * 1.35, Math.max(0.08, np.y + 0.1), np.z + Math.sin(ang) * 1.35);
        t3d.fpGroup.add(dot);
      }
    });
  }

  var seen = {},
    overlay = document.getElementById("t3d-overlay");
  (worldData.characters || []).forEach(function (c) {
    var cid = c.char_id;
    var nid = c.current_node || c.home_node || "n_plaza",
      np = NODE_POS[nid] || NODE_POS.n_plaza || { x: 0, z: 0 };
    var k = seen[nid] || 0;
    seen[nid] = k + 1;
    var ang = k * 2.1 + 0.4;
    var baseR = ((t3d.rich && t3d.rich.nodeClearance && t3d.rich.nodeClearance[nid]) || 1.85) + 0.45 + (k > 0 ? 0.5 : 0);
    var tx = np.x + Math.cos(ang) * baseR;
    var tz = np.z + Math.sin(ang) * baseR;
    var cvio = vioData.byChar[cid] || 0;

    var cg = t3d.charGroups[cid];
    if (cg) {
      cg.userData.tx = tx;
      cg.userData.tz = tz;
    }
    if (!t3d.charLabels[cid] && overlay) {
      t3d.charLabels[cid] = makeCharLabel(overlay, c, cvio);
    } else if (t3d.charLabels[cid]) {
      var nmEl = t3d.charLabels[cid].querySelector(".cname");
      if (nmEl) {
        nmEl.innerHTML =
          esc(charName(cid)) + (cvio > 0 ? '<span class="v-badge">违' + cvio + "</span>" : "");
      }
    }
  });

  var bubbleByChar = {};
  rumorMetaByChar = {};
  (worldData.rumors || []).forEach(function (rm) {
    var txt = String((rm && rm.summary) || "").slice(0, 15);
    if (!txt) return;
    var cid = rm.author_id || rm.char_id || "c_ye";
    bubbleByChar[cid] = { text: txt, cls: "cbubble" };
    rumorMetaByChar[cid] = Object.assign({ type: "rumor", summary: txt }, rm);
  });
  (worldData.encounters || []).forEach(function (en) {
    var txt = String((en && en.summary) || "").slice(0, 15);
    if (!txt) return;
    var cid = en.actor_a || en.char_id || "c_chen";
    bubbleByChar[cid] = { text: txt, cls: "cbubble friction" };
    rumorMetaByChar[cid] = {
      type: "encounter",
      summary: txt,
      author_id: cid,
      source_id: en.actor_b || cid,
      distortion: 0,
      seq: en.seq || lastLogSeq,
      ttl_min: 30,
      kind: "whisper",
    };
  });
  (worldData.characters || []).forEach(function (ch) {
    if (!ch || !ch.custom_routine || bubbleByChar[ch.char_id]) return;
    var rl = String(ch.custom_routine.label || "").slice(0, 8);
    var rn = ch.custom_routine.target_node_id ? "·" + nodeZh(ch.custom_routine.target_node_id) : "";
    if (rl) bubbleByChar[ch.char_id] = { text: (rl + rn).slice(0, 15), cls: "cbubble routine" };
  });
  (worldData.characters || []).forEach(function (ch) {
    if (!ch || !ch.custom_obsession || !ch.obsession || bubbleByChar[ch.char_id]) return;
    bubbleByChar[ch.char_id] = { text: String(ch.obsession).slice(0, 14), cls: "cbubble routine" };
  });
  if (typeof applyBubbleAcoustics === "function") applyBubbleAcoustics(bubbleByChar);
  if (typeof syncRelLines === "function") syncRelLines();

  var rtCh = (worldData.characters || []).find(function (c) {
    return c.custom_routine && c.custom_routine.target_node_id && c.custom_routine.target_node_id !== c.current_node;
  });
  var intentCh =
    rtCh ||
    (worldData.characters || []).find(function (c) {
      return c.target_node_id && c.target_node_id !== c.current_node;
    });
  if (intentCh && typeof showIntentPreview === "function") {
    showIntentPreview(
      intentCh.char_id,
      rtCh ? rtCh.custom_routine.target_node_id : intentCh.target_node_id,
      rtCh ? 60000 : 600
    );
  }
}
