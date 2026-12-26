// AI Town — Resident follow card (概览 / 关系视角 tabs) & delegated follow switching
var followCardTab = "info";

function stepFollowChar(delta) {
  if (!worldData || !followCharId) return;
  var ids = (worldData.characters || []).map(function (x) { return x.char_id; }).filter(Boolean);
  if (ids.length <= 1) return;
  var idx = ids.indexOf(followCharId);
  var nextIdx = idx < 0 ? 0 : (idx + delta + ids.length) % ids.length;
  setFollow(ids[nextIdx]);
}

function renderFollowCard() {
  var fc = document.getElementById("follow-card");
  if (!followCharId || !worldData) {
    if (fc) fc.classList.remove("show");
    if (typeof updateRelLineFocus === "function") updateRelLineFocus();
    return;
  }
  if (typeof updateRelLineFocus === "function") updateRelLineFocus();
  var charList = worldData.characters || [];
  var c = charList.find(function (x) { return x.char_id === followCharId; });
  if (!c) { fc.classList.remove("show"); return; }

  var vio = getViolationsByTarget().byChar[c.char_id] || 0;
  var cn = c.current_node || c.home_node;
  function fLink(id) {
    return '<button type="button" class="fc-link" data-follow-char="' + esc(id) + '">' + esc(charName(id)) + '</button>';
  }

  var fr = c.friction_with ? (fLink(c.friction_with) + ' <span class="raw-id">' + esc(c.friction_with) + '</span>') : "无";
  var rtBadge = c.custom_routine
    ? ('<span class="v-badge" style="background:rgba(88,166,255,.2);color:#a5d6ff;border-color:rgba(88,166,255,.45);">' + esc(c.custom_routine.label) + '</span>')
    : "";
  var obsBadge = c.custom_obsession
    ? ' <span class="v-badge" style="background:rgba(163,113,247,.22);color:#e2ccff;border-color:rgba(163,113,247,.5);">自定义</span>'
    : "";

  var tabs = '<div class="fc-tabs" role="tablist">'
    + '<button type="button" class="fc-tab' + (followCardTab === "info" ? " active" : "") + '" data-fc-tab="info" role="tab" aria-selected="' + (followCardTab === "info") + '">概览</button>'
    + '<button type="button" class="fc-tab' + (followCardTab === "rel" ? " active" : "") + '" data-fc-tab="rel" role="tab" aria-selected="' + (followCardTab === "rel") + '">关系视角</button>'
    + '</div>';

  var body = "";
  if (followCardTab === "rel") {
    var rivals = [];
    if (c.friction_with) rivals.push(fLink(c.friction_with));
    charList.forEach(function (o) {
      if (o.char_id !== c.char_id && o.friction_with === c.char_id && o.char_id !== c.friction_with) {
        rivals.push(fLink(o.char_id) + '<span class="raw-id">(对方)</span>');
      }
    });
    var cf = (typeof getCustomFrictions === "function") ? getCustomFrictions() : [];
    var cEdges = cf.filter(function (e) { return e.from === c.char_id || e.to === c.char_id; })
      .map(function (e) { return fLink(e.from === c.char_id ? e.to : e.from); });
    var encs = (Array.isArray(worldData.encounters) ? worldData.encounters : []).filter(function (e) {
      return Array.isArray(e.participants) ? e.participants.indexOf(c.char_id) >= 0 : (e.actor_a === c.char_id || e.actor_b === c.char_id);
    }).slice(0, 3);
    var encHtml = encs.length ? encs.map(function (e) {
      var ps = Array.isArray(e.participants) ? e.participants : [e.actor_a, e.actor_b];
      var others = ps.filter(function (id) { return id && id !== c.char_id; }).map(fLink).join("/");
      return '<div class="fc-rel-row">' + (others || "未知") + ' @ ' + esc(nodeZh(e.node_id)) + '</div>';
    }).join("") : '<span class="sub-empty">暂无照面</span>';
    var ios = (Array.isArray(worldData.ious) ? worldData.ious : []).filter(function (x) {
      return x.debtor_id === c.char_id || x.creditor_id === c.char_id;
    }).slice(0, 3);
    var ioHtml = ios.length ? ios.map(function (x) {
      var dir = x.debtor_id === c.char_id ? ("欠 " + fLink(x.creditor_id)) : ("应收 " + fLink(x.debtor_id));
      return '<div class="fc-rel-row">' + dir + ' ' + esc(x.amount) + ' ' + esc(x.resource_key || "") + '</div>';
    }).join("") : '<span class="sub-empty">暂无欠条</span>';

    body = '<div class="fc-rel">'
      + '<div><span class="raw-id">摩擦对手：</span>' + (rivals.length ? rivals.join("、") : "无") + '</div>'
      + '<div><span class="raw-id">沙盒冲突边：</span>' + (cEdges.length ? cEdges.join("、") : "无") + '</div>'
      + '<div style="margin-top:3px;"><span class="raw-id">近期照面：</span>' + encHtml + '</div>'
      + '<div style="margin-top:3px;"><span class="raw-id">关联欠条：</span>' + ioHtml + '</div>'
      + '</div>';
  } else {
    body = '<div style="color:var(--muted);">职责：' + esc(charRoleZh(c.char_id, c.role)) + '</div>'
      + '<div style="color:var(--muted);">节点：' + esc(nodeZh(cn)) + ' · ' + esc(STATE_ZH[c.state] || c.state) + '</div>'
      + '<div>标志物：' + esc(c.prop) + '</div>'
      + '<div>执念：' + esc(c.obsession) + obsBadge + '</div>'
      + '<div>摩擦：' + fr + '</div>';
  }

  var navDis = charList.filter(function (x) { return x && x.char_id; }).length <= 1 ? ' disabled' : '';

  fc.classList.add("show");
  fc.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;gap:6px;">'
    + '<strong style="font-size:12px;"><span class="dot" style="display:inline-block;margin-right:5px;background:' + esc(c.badge_color) + ';box-shadow:none;"></span>'
    + esc(charName(c.char_id)) + ' <span class="raw-id">' + esc(c.char_id) + '</span>'
    + (vio > 0 ? '<span class="v-badge">违章 ' + vio + '</span>' : '') + rtBadge + '</strong>'
    + '<span style="display:inline-flex;gap:4px;align-items:center;">'
    + '<button type="button" class="pill" data-action="prev-char" aria-label="上一个角色" title="上一个角色 (←)" style="padding:1px 6px;font-size:10px;"' + navDis + '>←</button>'
    + '<button type="button" class="pill" data-action="next-char" aria-label="下一个角色" title="下一个角色 (→)" style="padding:1px 6px;font-size:10px;"' + navDis + '>→</button>'
    + '<button type="button" class="pill" data-action="unfollow" style="padding:1px 7px;font-size:10px;">退出跟随</button>'
    + '</span></div>'
    + tabs + body;
}

function wireFollowCard() {
  var fc = document.getElementById("follow-card");
  if (!fc) return;
  fc.addEventListener("click", function (ev) {
    if (ev.target.closest('[data-action="unfollow"]')) { setFollow(null); return; }
    if (ev.target.closest('[data-action="prev-char"]')) { stepFollowChar(-1); return; }
    if (ev.target.closest('[data-action="next-char"]')) { stepFollowChar(1); return; }
    var tabBtn = ev.target.closest("[data-fc-tab]");
    if (tabBtn) { followCardTab = tabBtn.getAttribute("data-fc-tab") || "info"; renderFollowCard(); return; }
    var fBtn = ev.target.closest("[data-follow-char]");
    if (fBtn) { setFollow(fBtn.getAttribute("data-follow-char")); return; }
    if (followCharId && !ev.target.closest("button") && typeof openQuickBar === "function") {
      openQuickBar("char", followCharId, ev.currentTarget);
    }
  });
  document.addEventListener("keydown", function (ev) {
    if (!followCharId || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
    var el = ev.target;
    if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/i.test(el.tagName || ""))) return;
    stepFollowChar(ev.key === "ArrowLeft" ? -1 : 1);
  });
}
