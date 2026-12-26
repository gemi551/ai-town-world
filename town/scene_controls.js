(function (root) {
  "use strict";

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function isEditable(el) {
    if (!el) return false;
    return !!(el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/i.test(el.tagName || ""));
  }

  function bind(opts) {
    var wrap = opts.wrap;
    var renderer = opts.renderer;
    var camera = opts.camera;
    var t3d = opts.t3d;
    var pointerToNDC = opts.pointerToNDC;
    var setFollow = opts.setFollow;
    var selectNode = opts.selectNode;

    var activePointers = {};
    var pinchStartDist = 0;
    var pinchStartCamDist = t3d && typeof t3d.tDist === "number" ? t3d.tDist : 0;
    var pinchMidX = 0;
    var pinchMidY = 0;
    var panning = false;

    function panBy(mx, my) {
      var yaw = t3d.tYaw || 0;
      var cy = Math.cos(yaw);
      var sy = Math.sin(yaw);
      var s = Math.max(0.015, (t3d.tDist || 22) * 0.0016);
      t3d.tLookX = clamp((t3d.tLookX || 0) + (-mx * cy - my * sy) * s, -32, 32);
      t3d.tLookZ = clamp((t3d.tLookZ || 0) + (mx * sy - my * cy) * s, -32, 32);
    }

    function endPointer(e) {
      delete activePointers[e.pointerId];
      try {
        if (wrap.hasPointerCapture && wrap.hasPointerCapture(e.pointerId)) {
          wrap.releasePointerCapture(e.pointerId);
        }
      } catch (err) {}
      var ids = Object.keys(activePointers);
      if (ids.length < 2) pinchStartDist = 0;
      if (ids.length === 0) {
        t3d.dragging = false;
        panning = false;
      }
    }

    function onPointerDown(e) {
      activePointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      try {
        wrap.setPointerCapture(e.pointerId);
      } catch (err) {}
      var ids = Object.keys(activePointers);
      if (ids.length === 2) {
        var a = activePointers[ids[0]];
        var b = activePointers[ids[1]];
        pinchStartDist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        pinchStartCamDist = t3d.tDist;
        pinchMidX = (a.x + b.x) * 0.5;
        pinchMidY = (a.y + b.y) * 0.5;
        t3d.dragging = false;
        panning = false;
        t3d.moved = true;
        return;
      }
      panning = e.button === 2 || e.button === 1 || (e.button === 0 && e.shiftKey);
      t3d.dragging = true;
      t3d.moved = panning;
      t3d.px = e.clientX;
      t3d.py = e.clientY;
      t3d.dx = e.clientX;
      t3d.dy = e.clientY;
    }

    function onPointerMove(e) {
      if (activePointers[e.pointerId]) {
        activePointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      }
      var ids = Object.keys(activePointers);
      if (ids.length === 2 && pinchStartDist > 0) {
        var a = activePointers[ids[0]];
        var b = activePointers[ids[1]];
        t3d.tDist = clamp(
          pinchStartCamDist * (pinchStartDist / (Math.hypot(a.x - b.x, a.y - b.y) || 1)),
          9.5,
          82
        );
        var mx2 = (a.x + b.x) * 0.5;
        var my2 = (a.y + b.y) * 0.5;
        panBy(mx2 - pinchMidX, my2 - pinchMidY);
        pinchMidX = mx2;
        pinchMidY = my2;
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
      var mx = e.clientX - t3d.px;
      var my = e.clientY - t3d.py;
      t3d.px = e.clientX;
      t3d.py = e.clientY;
      if (panning) {
        panBy(mx, my);
        t3d.moved = true;
        return;
      }
      if (Math.hypot(e.clientX - t3d.dx, e.clientY - t3d.dy) > 5) t3d.moved = true;
      t3d.tYaw -= mx * 0.007;
      t3d.tPitch = clamp(t3d.tPitch + my * 0.006, 0.22, 1.24);
    }

    function onPointerUp(e) {
      var wasTap = t3d.dragging && !t3d.moved && !panning && Object.keys(activePointers).length <= 1;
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
    }

    function onWheel(e) {
      e.preventDefault();
      t3d.tDist = clamp(t3d.tDist + e.deltaY * 0.012, 9.5, 82);
    }

    function onContextMenu(e) {
      e.preventDefault();
    }

    function onKeyDown(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var active = typeof document !== "undefined" ? document.activeElement : null;
      if (isEditable(active) || isEditable(e.target)) return;
      var k = e.key || "";
      var f = k === "w" || k === "W" || k === "ArrowUp" ? 1 : (k === "s" || k === "S" || k === "ArrowDown" ? -1 : 0);
      var r = k === "d" || k === "D" || k === "ArrowRight" ? 1 : (k === "a" || k === "A" || k === "ArrowLeft" ? -1 : 0);
      if (!f && !r) return;
      var s = 1.6, yaw = t3d.tYaw || 0, cy = Math.cos(yaw), sy = Math.sin(yaw);
      t3d.tLookX = clamp((t3d.tLookX || 0) + (-sy * f + cy * r) * s, -32, 32);
      t3d.tLookZ = clamp((t3d.tLookZ || 0) + (-cy * f - sy * r) * s, -32, 32);
    }

    function onResize() {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    }

    wrap.addEventListener("pointerdown", onPointerDown);
    wrap.addEventListener("pointermove", onPointerMove);
    wrap.addEventListener("pointerup", onPointerUp);
    wrap.addEventListener("pointercancel", endPointer);
    wrap.addEventListener("wheel", onWheel, { passive: false });
    wrap.addEventListener("contextmenu", onContextMenu);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);

    return {
      dispose: function () {
        wrap.removeEventListener("pointerdown", onPointerDown);
        wrap.removeEventListener("pointermove", onPointerMove);
        wrap.removeEventListener("pointerup", onPointerUp);
        wrap.removeEventListener("pointercancel", endPointer);
        wrap.removeEventListener("wheel", onWheel);
        wrap.removeEventListener("contextmenu", onContextMenu);
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("resize", onResize);
      }
    };
  }

  root.AiTownSceneControls = { bind: bind };
})(typeof globalThis !== "undefined" ? globalThis : window);
