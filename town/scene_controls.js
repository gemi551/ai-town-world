(function (root) {
  "use strict";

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

    function endPointer(e) {
      delete activePointers[e.pointerId];
      try {
        if (wrap.hasPointerCapture && wrap.hasPointerCapture(e.pointerId)) {
          wrap.releasePointerCapture(e.pointerId);
        }
      } catch (err) {}
      var ids = Object.keys(activePointers);
      if (ids.length < 2) pinchStartDist = 0;
      if (ids.length === 0) t3d.dragging = false;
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
    }

    function onPointerMove(e) {
      if (activePointers[e.pointerId]) {
        activePointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      }
      var ids = Object.keys(activePointers);
      if (ids.length === 2 && pinchStartDist > 0) {
        var a = activePointers[ids[0]];
        var b = activePointers[ids[1]];
        t3d.tDist = Math.max(
          9.5,
          Math.min(44, pinchStartCamDist * (pinchStartDist / (Math.hypot(a.x - b.x, a.y - b.y) || 1)))
        );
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
      if (Math.hypot(e.clientX - t3d.dx, e.clientY - t3d.dy) > 5) t3d.moved = true;
      t3d.tYaw -= mx * 0.007;
      t3d.tPitch = Math.max(0.22, Math.min(1.24, t3d.tPitch + my * 0.006));
    }

    function onPointerUp(e) {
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
    }

    function onWheel(e) {
      e.preventDefault();
      t3d.tDist = Math.max(9.5, Math.min(44, t3d.tDist + e.deltaY * 0.012));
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
    window.addEventListener("resize", onResize);

    return {
      dispose: function () {
        wrap.removeEventListener("pointerdown", onPointerDown);
        wrap.removeEventListener("pointermove", onPointerMove);
        wrap.removeEventListener("pointerup", onPointerUp);
        wrap.removeEventListener("pointercancel", endPointer);
        wrap.removeEventListener("wheel", onWheel);
        window.removeEventListener("resize", onResize);
      }
    };
  }

  root.AiTownSceneControls = { bind: bind };
})(typeof globalThis !== "undefined" ? globalThis : window);
