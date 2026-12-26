// AI Town — Multi-step composable action chain planner & spatial acoustics
var PLAN_ACTIONS = [
  { id:"move", label:"移动", rule:null },
  { id:"fetch_water", label:"取水", rule:"R1 配额" },
  { id:"drop_note", label:"投纸条", rule:null },
  { id:"pledge_iou", label:"立欠条", rule:"R2 公示" },
  { id:"whisper", label:"耳语", rule:"R3 风声" },
  { id:"refute", label:"辟谣", rule:"R3 辟谣" }
];
var PLAN_ACTION_ZH = { move:"移动", fetch_water:"取水", drop_note:"投纸条", pledge_iou:"立欠条", whisper:"耳语", refute:"辟谣" };
var activePlan = { charId:"c_chen", steps:[], currentStep:0, status:"idle" };
var lastPlannerTrigger = null;

function getAcousticState(clarity){
  var c = Number(clarity);
  if (!isFinite(c)) c = 1;
  if (c >= 0.7) return { state:"clear", label:"清晰", cls:"ac-clear" };
  if (c >= 0.35) return { state:"partial", label:"半听清", cls:"ac-partial" };
  return { state:"muffled", label:"封门密谈", cls:"ac-muffled" };
}
function computeRumorClarity(rm, observerId, w){
  if (!rm) return 1;
  if (typeof rm.clarity === "number" && isFinite(rm.clarity)) return Math.max(0, Math.min(1, rm.clarity));
  var authorId = rm.author_id || rm.char_id || "";
  var dist = Number(rm.distortion || 0);
  var clarity = 0.9 - dist * 0.55;
  var nodes = (w && Array.isArray(w.map_nodes)) ? w.map_nodes : [];
  var chars = (w && Array.isArray(w.characters)) ? w.characters : [];
  var author = chars.find(function(x){ return x.char_id === authorId; });
  var rmNode = rm.node_id || (author && (author.current_node || author.home_node)) || "";
  if (rmNode === "n_mill") clarity -= 0.42;
  if (observerId && w) {
    var obs = chars.find(function(x){ return x.char_id === observerId; });
    var obsNode = obs && (obs.current_node || obs.home_node);
    if (obsNode && rmNode) {
      if (obsNode === rmNode) clarity += 0.25;
      else {
        var nd = nodes.find(function(n){ return n.node_id === obsNode; });
        var isNb = nd && Array.isArray(nd.neighbors) && nd.neighbors.indexOf(rmNode) >= 0;
        if (!isNb) clarity -= 0.28;
      }
    }
  }
  return Math.max(0.05, Math.min(1, Number(clarity.toFixed(2))));
}
function createPlan(charId, steps){
  var arr = Array.isArray(steps) ? steps.slice(0, 4) : [];
  if (arr.length < 2) {
    arr = [
      { action:"move", target_node_id:"n_bridge", note:"" },
      { action:"fetch_water", target_node_id:"n_pump", note:"" }
    ];
  }
  activePlan = {
    charId: charId || "c_chen",
    steps: arr.map(function(s, i){
      return {
        id: "st-" + (i + 1),
        action: PLAN_ACTION_ZH[s.action] ? s.action : "move",
        target_node_id: NODE_POS[s.target_node_id] ? s.target_node_id : "n_plaza",
        note: String(s.note || "").slice(0, 15)
      };
    }),
    currentStep: 0,
    status: "ready"
  };
  return activePlan;
}
function addPlanStep(action, targetNodeId, note){
  if (activePlan.steps.length >= 4) return false;
  activePlan.steps.push({
    id: "st-" + (activePlan.steps.length + 1),
    action: PLAN_ACTION_ZH[action] ? action : "move",
    target_node_id: NODE_POS[targetNodeId] ? targetNodeId : "n_plaza",
    note: String(note || "").slice(0, 15)
  });
  activePlan.status = "ready";
  renderPlannerUI();
  syncPlan3D();
  return true;
}
function replaceStep(index, newStep){
  if (index < 0 || index >= activePlan.steps.length) return false;
  var prev = activePlan.steps[index];
  activePlan.steps[index] = {
    id: prev.id,
    action: (newStep && PLAN_ACTION_ZH[newStep.action]) ? newStep.action : prev.action,
    target_node_id: (newStep && NODE_POS[newStep.target_node_id]) ? newStep.target_node_id : prev.target_node_id,
    note: (newStep && typeof newStep.note === "string") ? newStep.note.slice(0, 15) : prev.note
  };
  if (index < activePlan.currentStep) activePlan.currentStep = index;
  activePlan.status = "ready";
  renderPlannerUI();
  syncPlan3D();
  return true;
}
function cancelPlan(){
  activePlan.steps = [];
  activePlan.currentStep = 0;
  activePlan.status = "cancelled";
  if (typeof showPlanPath === "function") showPlanPath([]);
  renderPlannerUI();
}
function dryRunPlan(plan, w){
  var p = plan || activePlan;
  var world = w || worldData;
  if (!p || !Array.isArray(p.steps) || !p.steps.length) {
    return { ok:false, warnings:["未添加动作步骤"], rules:[], segments:[], nodePath:[], summary:"请先添加 2–4 步动作链" };
  }
  var chars = (world && Array.isArray(world.characters)) ? world.characters : [];
  var ch = chars.find(function(x){ return x.char_id === p.charId; });
  var curNode = (ch && (ch.current_node || ch.home_node)) || "n_plaza";
  var river = world ? Number(world.river_level || 0) : 0;
  var bridgeOcc = chars.filter(function(x){ return (x.current_node || x.home_node) === "n_bridge" && x.char_id !== p.charId; }).length;
  var warnings = [], ruleSet = {}, segments = [], nodePath = [curNode];
  for (var i = 0; i < p.steps.length; i++) {
    var st = p.steps[i];
    var res = dryRunRoute(curNode, st.target_node_id, world);
    segments.push({ step:i + 1, from:curNode, to:st.target_node_id, action:st.action, reachable:res.reachable, path:res.path });
    if (Array.isArray(res.rules)) res.rules.forEach(function(r){ ruleSet[r] = true; });
    if (st.action === "fetch_water") ruleSet["R1 配额"] = true;
    if (st.action === "pledge_iou") ruleSet["R2 公示"] = true;
    if (st.action === "whisper" || st.action === "refute") ruleSet["R3 风声"] = true;
    if (!res.reachable || res.blockedFord) {
      warnings.push("步骤" + (i + 1) + " 不可达(" + nodeZh(st.target_node_id) + (river >= 1 ? " 涨水封渡" : "") + ")");
    }
    if (Array.isArray(res.path) && res.path.length > 1) {
      var bridgeNode = (world && Array.isArray(world.map_nodes)) ? world.map_nodes.find(function(n){ return n && n.node_id === "n_bridge"; }) : null;
      var bridgeCap = (bridgeNode && Number.isFinite(Number(bridgeNode.capacity)) && Number(bridgeNode.capacity) >= 1) ? Number(bridgeNode.capacity) : 1;
      if (res.path.indexOf("n_bridge") >= 0 && bridgeOcc >= bridgeCap) {
        warnings.push("步骤" + (i + 1) + " 窄木桥已满(" + bridgeOcc + "/" + bridgeCap + "人)");
      }
      for (var k = 1; k < res.path.length; k++) nodePath.push(res.path[k]);
    } else if (st.target_node_id !== nodePath[nodePath.length - 1]) {
      nodePath.push(st.target_node_id);
    }
    curNode = st.target_node_id;
  }
  if (p.steps.length < 2) warnings.push("建议至少组合 2 步形成动作链");
  var rules = Object.keys(ruleSet);
  var ok = warnings.length === 0;
  var summary = ok
    ? ("✓ 整链预检通过(" + p.steps.length + "步)" + (rules.length ? " · " + rules.join("/") : ""))
    : ("⚠ " + warnings.join("；") + (rules.length ? " · " + rules.join("/") : ""));
  return { ok:ok, warnings:warnings, rules:rules, segments:segments, nodePath:nodePath, summary:summary };
}
function executePlanStepLocal(){
  if (!worldData || !activePlan.steps.length) return;
  if (activePlan.currentStep >= activePlan.steps.length) {
    activePlan.status = "ready";
    activePlan.currentStep = 0;
  }
  var idx = activePlan.currentStep;
  var st = activePlan.steps[idx];
  var dr = dryRunRoute(
    (((worldData.characters || []).find(function(x){ return x.char_id === activePlan.charId; }) || {}).current_node) || "n_plaza",
    st.target_node_id,
    worldData
  );
  if (!dr.reachable) {
    renderPlannerUI("⚠ 中断于步骤 " + (idx + 1) + "：" + dr.text, true);
    return;
  }
  var ch = (worldData.characters || []).find(function(x){ return x.char_id === activePlan.charId; });
  if (ch) {
    ch.current_node = st.target_node_id;
    ch.target_node_id = (idx + 1 < activePlan.steps.length) ? activePlan.steps[idx + 1].target_node_id : null;
  }
  if (st.action === "drop_note" || st.action === "whisper") {
    if (!worldData.rumors) worldData.rumors = [];
    worldData.rumors.push({
      id:"plan-" + Date.now(), author_id:activePlan.charId, source_id:activePlan.charId,
      node_id:st.target_node_id, distortion:st.action === "whisper" ? 0.25 : 0.08,
      seq:++lastLogSeq, ttl_min:30, kind:st.action === "whisper" ? "whisper" : "post",
      summary:String(st.note || (PLAN_ACTION_ZH[st.action] + "@" + nodeZh(st.target_node_id))).slice(0, 15)
    });
  } else if (st.action === "refute" && worldData.rumors && worldData.rumors.length) {
    worldData.rumors[0].kind = "refute";
    worldData.rumors[0].distortion = 0;
    worldData.rumors[0].summary = "已核实辟谣";
  } else if (st.action === "pledge_iou") {
    if (!worldData.ious) worldData.ious = [];
    worldData.ious.push({
      id:"iou-p-" + Date.now(), tx_id:"tx-p-" + (lastLogSeq + 1),
      debtor_id:activePlan.charId, creditor_id:"c_chen", resource_key:"water",
      amount:1, collateral:"木桥通行券", due_seq:lastLogSeq + 5, status:"pending"
    });
  }
  activePlan.currentStep = idx + 1;
  activePlan.status = activePlan.currentStep >= activePlan.steps.length ? "ready" : "running";
  renderTownData(worldData);
  renderPlannerUI(
    (authConfigured === false || demoMode ? "本地沙盒已执行 " : "已预演 ") +
    "步骤 " + (idx + 1) + "/" + activePlan.steps.length + "：" + PLAN_ACTION_ZH[st.action] + " → " + nodeZh(st.target_node_id),
    false
  );
  syncPlan3D();
}
function syncPlan3D(){
  if (typeof showPlanPath !== "function") return;
  if (!activePlan.steps.length || activePlan.status === "cancelled") { showPlanPath([]); return; }
  var dr = dryRunPlan(activePlan, worldData);
  showPlanPath(dr.nodePath);
}
function renderPlannerUI(overrideMsg, overrideWarn){
  var wrap = document.getElementById("planner-strip");
  if (!wrap) return;
  var head = document.getElementById("pl-title");
  if (head) head.textContent = "动作链规划 · " + charName(activePlan.charId) + " (" + activePlan.steps.length + "/4)";
  var list = document.getElementById("pl-steps");
  if (list) {
    if (!activePlan.steps.length) {
      list.innerHTML = '<div class="pl-empty">动作链已清空（点击“加步”重新组合 2–4 步）</div>';
    } else {
      list.innerHTML = activePlan.steps.map(function(st, i){
        var actOpts = PLAN_ACTIONS.map(function(a){
          return '<option value="' + esc(a.id) + '"' + (st.action === a.id ? " selected" : "") + '>' + esc(a.label) + '</option>';
        }).join("");
        var nodeOpts = Object.keys(NODE_POS).map(function(nid){
          return '<option value="' + esc(nid) + '"' + (st.target_node_id === nid ? " selected" : "") + '>' + esc(nodeZh(nid)) + '</option>';
        }).join("");
        var activeCls = (activePlan.status === "running" && i === activePlan.currentStep) ? " active" : (i < activePlan.currentStep ? " done" : "");
        return '<div class="pl-step' + activeCls + '" data-step-idx="' + i + '">' +
          '<span class="pl-num">' + (i + 1) + '</span>' +
          '<select class="pl-sel-act" data-step-idx="' + i + '" aria-label="步骤动作">' + actOpts + '</select>' +
          '<select class="pl-sel-node" data-step-idx="' + i + '" aria-label="目标节点">' + nodeOpts + '</select>' +
          '</div>';
      }).join("");
    }
  }
  var sum = document.getElementById("pl-summary");
  if (sum) {
    if (overrideMsg) {
      sum.textContent = overrideMsg;
      sum.classList.toggle("warn", !!overrideWarn);
    } else {
      var dr = dryRunPlan(activePlan, worldData);
      sum.textContent = dr.summary;
      sum.classList.toggle("warn", !dr.ok);
    }
  }
  var addBtn = document.getElementById("pl-add");
  if (addBtn) addBtn.disabled = activePlan.steps.length >= 4;
}
function openPlanner(charId, targetNodeId, trig){
  var wrap = document.getElementById("planner-strip");
  if (!wrap) return;
  if (trig) lastPlannerTrigger = trig;
  var cid = charId || followCharId || ((worldData && worldData.characters && worldData.characters[0] && worldData.characters[0].char_id) || "c_chen");
  var t1 = targetNodeId || selectedNodeId || "n_bridge";
  var t2 = t1 === "n_pump" ? "n_plaza" : "n_pump";
  if (activePlan.charId !== cid || !activePlan.steps.length) {
    createPlan(cid, [
      { action:"move", target_node_id:t1, note:"" },
      { action:t2 === "n_pump" ? "fetch_water" : "drop_note", target_node_id:t2, note:"" }
    ]);
  }
  wrap.hidden = false;
  renderPlannerUI();
  syncPlan3D();
}
function closePlanner(restore){
  var wrap = document.getElementById("planner-strip");
  if (wrap) wrap.hidden = true;
  if (restore && lastPlannerTrigger && lastPlannerTrigger.focus) lastPlannerTrigger.focus();
}
(function bindPlannerEvents(){
  var list = document.getElementById("pl-steps");
  if (list) {
    list.addEventListener("change", function(ev){
      var idx = Number(ev.target.getAttribute("data-step-idx"));
      if (!isFinite(idx)) return;
      if (ev.target.classList.contains("pl-sel-act")) replaceStep(idx, { action:ev.target.value });
      if (ev.target.classList.contains("pl-sel-node")) replaceStep(idx, { target_node_id:ev.target.value });
    });
  }
  var addBtn = document.getElementById("pl-add");
  if (addBtn) addBtn.addEventListener("click", function(){ addPlanStep("whisper", "n_plaza", "核对水电"); });
  var dryBtn = document.getElementById("pl-dryrun");
  if (dryBtn) dryBtn.addEventListener("click", function(){ var dr = dryRunPlan(activePlan, worldData); renderPlannerUI(dr.summary, !dr.ok); syncPlan3D(); });
  var runBtn = document.getElementById("pl-run");
  if (runBtn) runBtn.addEventListener("click", executePlanStepLocal);
  var clrBtn = document.getElementById("pl-cancel");
  if (clrBtn) clrBtn.addEventListener("click", cancelPlan);
  var clsBtn = document.getElementById("pl-close");
  if (clsBtn) clsBtn.addEventListener("click", function(){ closePlanner(true); });
})();
function applyBubbleAcoustics(bubbleByChar){
  Object.keys(t3d.charLabels).forEach(function(cid){
    var labelEl = t3d.charLabels[cid]; if (!labelEl) return;
    var ex = labelEl.querySelector(".cbubble"), info = bubbleByChar ? bubbleByChar[cid] : (rumorMetaByChar[cid] ? { text:rumorMetaByChar[cid].summary, cls:rumorMetaByChar[cid].type === "encounter" ? "cbubble friction" : "cbubble" } : null);
    if (info && info.text) {
      var rm = rumorMetaByChar[cid];
      var cl = typeof computeRumorClarity === "function" ? computeRumorClarity(rm, followCharId, worldData) : 1;
      var ac = typeof getAcousticState === "function" ? getAcousticState(cl) : { state:"clear", label:"清晰", cls:"ac-clear" };
      if (!ex) {
        ex = document.createElement("button"); ex.type = "button";
        ex.addEventListener("click", function(ev){ ev.stopPropagation(); if (typeof openRumorProvenance === "function") openRumorProvenance(cid, ex); });
        labelEl.appendChild(ex);
      }
      ex.className = info.cls + " " + ac.cls;
      ex.textContent = ac.state === "muffled" ? "封门密谈" : (ac.state === "partial" ? info.text.slice(0, 8) + "…" : info.text);
      ex.setAttribute("data-rumor-char", cid);
      ex.title = "声学:" + ac.label + " · 点击溯源";
    } else if (ex) ex.remove();
  });
}
function clearDemoVisualState(){
if (t3d.intentGroup) { while (t3d.intentGroup.children.length) t3d.intentGroup.remove(t3d.intentGroup.children[0]); }
if (t3d.planGroup) { while (t3d.planGroup.children.length) t3d.planGroup.remove(t3d.planGroup.children[0]); }
if (t3d.relGroup) { while (t3d.relGroup.children.length) t3d.relGroup.remove(t3d.relGroup.children[0]); }
if (t3d.charLabels) Object.keys(t3d.charLabels).forEach(function(cid){ var b = t3d.charLabels[cid] && t3d.charLabels[cid].querySelector(".cbubble"); if (b) b.remove(); });
if (t3d.riverMesh) { t3d.riverMesh.scale.set(1, 1, 1); t3d.riverMesh.material.color.setHex(0x2379b5); }
if (t3d.fordShimmer) t3d.fordShimmer.material.opacity = 0;
if (t3d.genLampMat) t3d.genLampMat.emissiveIntensity = 1.0;
}
