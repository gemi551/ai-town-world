var $id = function(x) { return document.getElementById(x); };
var $val = function(x) { var e = $id(x); return e ? e.value.trim() : ""; };
var on = function(id, ev, fn) { var e = $id(id); if (e) e.addEventListener(ev, fn); return e; };
var $txt = function(id, v) { var e = $id(id); if (e) e.textContent = v; };
var setToast = function(id, msg, err) {
  var t = $id(id);
  if (t) { t.className = err ? "toast err" : "toast"; t.textContent = msg; }
};
var lastRtBoardMsgs = {}, lastRtBoardData = null, replyQuote = null, didInitialScroll = false;
var SEAT_META = {
  laozhou: { name: "老周", glyph: "周" },
  aye: { name: "阿野", glyph: "野" },
  xiaoqing: { name: "小晴", glyph: "晴" },
  observer: { name: "主持人", glyph: "主" },
  qa_reviewer: { name: "验收官", glyph: "验" }
};
var rtAct = function() { return typeof AiTownRoundtableActions !== "undefined" ? AiTownRoundtableActions : null; };
var _l=globalThis.labelTownTokensText||function(s){return s;};

function _utcMs(iso) {
  if (typeof parseUtcMs === "function") return parseUtcMs(iso);
  var s = String(iso || "").trim();
  if (!s) return NaN;
  if (!/(?:Z|[+-]\d{2}:?\d{2})$/i.test(s)) s = s.replace(" ", "T") + "Z";
  return Date.parse(s);
}
function fmtTime(iso) {
  if (!iso) return "";
  try { var ms = _utcMs(iso); return isFinite(ms) ? new Date(ms).toLocaleTimeString("zh-CN", { hour12: false, hour: "2-digit", minute: "2-digit" }) : iso; }
  catch (e) { return iso; }
}
function fmtLeaseLeft(iso) {
  if (!iso) return "";
  var ms = _utcMs(iso) - Date.now();
  return !isFinite(ms) || ms <= 0 ? "" : Math.ceil(ms / 1000) + "s";
}
function seatRoleFor(msg) {
  if (!msg) return "observer";
  var r = String(msg.role || "").toLowerCase();
  if (SEAT_META[r]) return r;
  var a = String(msg.author || ""), keys = Object.keys(SEAT_META);
  for (var i = 0; i < keys.length; i++) if (a.indexOf(SEAT_META[keys[i]].name) >= 0) return keys[i];
  return "observer";
}
function msgMatchesSeat(m, f) { return !f || f === "all" || seatRoleFor(m) === f; }
function rtFocusTopicSeats(cardId) {
  if (typeof rtHighlightTopicSeats !== "function") return;
  if (!cardId || cardId === "all") { rtHighlightTopicSeats(null, 0); return; }
  var roleMap = {};
  (lastRtBoardMsgs[cardId] || []).forEach(function(m) { roleMap[seatRoleFor(m)] = true; });
  rtHighlightTopicSeats(Object.keys(roleMap), 5000);
}
function currentSeat() {
  var c = $val("custom-seat-name");
  return c ? { role: activeSeat.role || "observer", name: c } : activeSeat;
}
function saveSeat() {
  try { localStorage.setItem(SEAT_KEY, JSON.stringify({ role: activeSeat.role, name: activeSeat.name, custom: $val("custom-seat-name") })); } catch (e) {}
  updateSeatUI();
}
function updateSeatUI() {
  var cs = currentSeat(), lbl = $id("seat-current-label"), cv = $val("custom-seat-name");
  if (lbl) lbl.textContent = cs.name + " (" + cs.role + ")";
  var btns = document.querySelectorAll(".seat-btn");
  for (var i = 0; i < btns.length; i++) btns[i].classList.toggle("active", btns[i].dataset.role === activeSeat.role && !cv);
}
function autoGrowTextarea(el) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = Math.min(180, Math.max(44, el.scrollHeight)) + "px";
}
function saveDraft() { var ta = $id("reply-content"); if (ta) try { localStorage.setItem(RT_DRAFT_KEY, ta.value); } catch (e) {} }
function restoreDraft() {
  var ta = $id("reply-content");
  if (!ta) return;
  try { var d = localStorage.getItem(RT_DRAFT_KEY); if (d) { ta.value = d; autoGrowTextarea(ta); } } catch (e) {}
}
function clearReplyQuote() { replyQuote = null; var b = $id("reply-quote-bar"); if (b) b.hidden = true; }
function setReplyQuote(msg) {
  if (!msg) return;
  var txt = String(msg.content || "");
  replyQuote = { reply_to_seq: msg.seq, author: msg.author || msg.role, card_id: msg.card_id, preview: txt.replace(/\s+/g, " ").slice(0, 42) };
  var bar = $id("reply-quote-bar"), tx = $id("reply-quote-text"), sel = $id("active-topic"), ta = $id("reply-content");
  if (tx) tx.textContent = "回复 #" + replyQuote.reply_to_seq + " " + replyQuote.author + "：" + _l(replyQuote.preview) + (txt.length > 42 ? "…" : "");
  if (bar) bar.hidden = false;
  if (sel && msg.card_id) sel.value = msg.card_id;
  if (ta) ta.focus();
}
function scrollChatBottom(force) {
  var s = $id("chat-stream");
  if (s && (force || (s.scrollHeight - s.scrollTop - s.clientHeight) < 160)) s.scrollTop = s.scrollHeight;
}
function extractRefCue(msg) {
  var rs = msg.reply_to_seq ?? msg.reply_to ?? null;
  if (rs !== null && rs !== "") return "回复 #" + esc(rs);
  var m = String(msg.content || "").match(/(回应[^：:，,。]{1,22}|seq\s*#\s*\d+)/i);
  return m ? esc(m[1]) : "";
}
function renderTopicBar(cards) {
  var bar = $id("topic-bar");
  if (!bar) return;
  var html = '<button type="button" class="topic-chip' + (topicFilter === "all" ? " active" : "") + '" role="tab" aria-selected="' + (topicFilter === "all") + '" data-topic-chip="all">全部频道</button>';
  cards.forEach(function(c) {
    var onC = topicFilter === c.id, lbl = String(c.title || c.id).replace(/^Round\s+/i, "R").slice(0, 22);
    html += '<button type="button" class="topic-chip' + (onC ? " active" : "") + '" role="tab" aria-selected="' + onC + '" data-topic-chip="' + esc(c.id) + '" title="' + esc(c.title) + '">' + esc(lbl) + " (" + (c.reply_count || 0) + ")</button>";
  });
  bar.innerHTML = html;
}
function renderChatStream(data, msgsBy, disBy) {
  var stream = $id("chat-stream");
  if (!stream) return;
  var prevNear = (stream.scrollHeight - stream.scrollTop - stream.clientHeight) < 140;
  var q = typeof rtSearchQuery !== "undefined" ? String(rtSearchQuery || "").trim().toLowerCase() : "";
  var cs = currentSeat(), cards = data.cards || [];
  var vis = topicFilter === "all" ? cards : cards.filter(function(c) { return c.id === topicFilter; });
  var total = 0, latestSeq = 0, msgBySeq = {}, chunks = [];
  (data.messages || []).forEach(function(m) {
    var s = Number(m.seq || 0);
    if (s > 0) msgBySeq[s] = m;
    if (s > latestSeq) latestSeq = s;
  });
  vis.forEach(function(c) {
    var flt = (msgsBy[c.id] || []).filter(function(m) {
      if (!msgMatchesSeat(m, seatFilter)) return false;
      return !q || [m.author, m.content, m.raw_code, c.title, c.id].join(" ").toLowerCase().indexOf(q) >= 0;
    });
    var dList = (disBy[c.id] || []).filter(function(d) {
      return !q || [d.author, d.content, d.anchor].join(" ").toLowerCase().indexOf(q) >= 0;
    });
    if (!flt.length && !dList.length && (seatFilter !== "all" || q)) return;
    chunks.push('<div class="topic-divider"><span>' + esc(_l(c.title || c.id)) + "</span></div>");
    flt.forEach(function(m) {
      total++;
      var role = seatRoleFor(m), meta = SEAT_META[role] || SEAT_META.observer;
      var isLoc = !!(m.local_only || m._source === "local" || m.source === "local");
      var isMe = role === cs.role && (m.author === cs.name || isLoc);
      var isLatest = Number(m.seq || 0) === latestSeq && latestSeq > 0;
      var rSeq = m.reply_to_seq ?? m.reply_to ?? null, refHtml = "";
      if (rSeq !== null && rSeq !== "") {
        var om = msgBySeq[Number(rSeq)], ot = om ? String(om.content || "").replace(/\s+/g, " ") : "";
        var rLbl = om ? ("↩ #" + esc(rSeq) + " " + esc(om.author || om.role || "席位") + ": " + esc(_l(ot).slice(0, 36)) + (ot.length > 36 ? "…" : "")) : ("↩ 引用 #" + esc(rSeq));
        refHtml = '<button type="button" class="rt-reply-preview" data-jump-seq="' + esc(rSeq) + '">' + rLbl + "</button>";
      } else {
        var cue = extractRefCue(m);
        if (cue) refHtml = '<div class="b-ref-cue">↩ ' + cue + "</div><br/>";
      }
      var srcTag = isLoc ? '<span class="b-src is-local">本地</span>' : (m._source === "d1" ? '<span class="b-src is-d1">D1</span>' : "");
      var recBtn = isLoc ? '<button type="button" class="b-recall-btn" data-recall-key="' + esc(m.idempotency_key || m.seq) + '">撤回</button>' : "";
      var body = typeof linkifyTownTokens === "function" ? linkifyTownTokens(m.content) : esc(m.content);
      chunks.push(
        '<div class="bubble-row' + (isMe ? " is-me" : "") + (isLatest ? " is-latest" : "") + '" data-seq="' + esc(m.seq) + '">' +
        '<div class="avatar ' + esc(role) + '" aria-hidden="true">' + esc(meta.glyph) + '</div><div class="bubble-wrap"><div class="bubble-meta">' +
        '<span class="b-author">' + esc(m.author || meta.name) + '</span>' +
        '<span class="b-kind ' + esc(m.kind || "") + '">' + esc(KIND_LABEL[m.kind] || m.kind || "发言") + '</span>' +
        '<span class="b-seq">#' + esc(m.seq) + '</span>' +
        (topicFilter === "all" ? '<span class="b-topic">' + esc(c.id) + '</span>' : "") +
        srcTag + '<span>' + esc(fmtTime(m.created_at)) + '</span>' +
        '<button type="button" class="b-reply-btn" data-reply-seq="' + esc(m.seq) + '" data-reply-card="' + esc(c.id) + '">引用回复</button>' + recBtn +
        '</div><div class="bubble ' + esc(role) + ' kind-' + esc(m.kind || "debate") + '">' + refHtml + body + '</div></div></div>'
      );
    });
    dList.forEach(function(d) {
      total++;
      chunks.push(
        '<div class="dissent-bubble"><div class="dissent-head"><span>⚠ 异议</span><span>' + esc(d.author || "席位") +
        '</span><span>@' + esc(d.anchor || "main") + '</span></div><div>' +
        (typeof linkifyTownTokens === "function" ? linkifyTownTokens(d.content) : esc(d.content)) + '</div></div>'
      );
    });
  });
  stream.innerHTML = total ? chunks.join("") : '<div class="empty-chat">当前筛选条件下暂无发言。切换席位或清空搜索框查看全部对话。</div>';
  if (!didInitialScroll || prevNear) { didInitialScroll = true; scrollChatBottom(true); }
}
function renderEngCards(cards) {
  var box = $id("cards-container");
  if (!box) return;
  if (!cards.length) { box.innerHTML = '<div class="side-note">暂无议题记录。</div>'; return; }
  box.innerHTML = cards.map(function(c) {
    return '<div class="eng-card"><div class="eng-card-title">' + esc(c.id) + " · " + esc(c.confidence_label || "真绿") + " (" + (c.reply_count || 0) + "/" + (c.max_replies || 30) + ')</div><div class="v1-fields">' +
      '<div class="vf"><div class="vf-label">verdict</div><div class="vf-val">' + esc(_l(c.verdict || "待定")) + '</div></div>' +
      '<div class="vf"><div class="vf-label">base_sha</div><div class="vf-val">' + esc(c.base_sha || "未绑定") + '</div></div>' +
      '<div class="vf"><div class="vf-label">test_mutated</div><div class="vf-val">' + (c.test_mutated ? "1 (已改)" : "0 (只读)") + '</div></div>' +
      '<div class="vf"><div class="vf-label">raw_code</div><div class="vf-val">' + esc(c.raw_code || "无") + '</div></div>' +
      '</div><div class="steps">' + renderSteps(c.stage) + '</div></div>';
  }).join("");
}
function updateLeaseCountdowns() {
  var pill = $id("lease-live-pill");
  if (!pill || !lastBoardData) return;
  var holders = [];
  (lastBoardData.residents || []).forEach(function(r) {
    var left = r.lease_card_id && r.lease_until ? fmtLeaseLeft(r.lease_until) : "";
    if (left) holders.push(r.display_name + " · " + r.lease_card_id + " (" + left + ")");
  });
  pill.classList.toggle("held", holders.length > 0);
  pill.textContent = holders.length ? holders.join(" | ") : "当前无活跃租约";
}
function renderBoard(data) {
  lastBoardData = data;
  lastSeq = data.latest_seq || 0;
  var mr = data.morning_report || {};
  $txt("brief-fixed", mr.fixed || "—"); $txt("brief-stopped", mr.stopped || "—"); $txt("brief-budget", mr.budget_and_confidence || "—");
  applyRtAuthGuard();
  var rp = $id("resident-pills");
  if (rp) rp.innerHTML = (data.residents || []).map(function(r) { return '<span class="pill ' + esc(r.status) + '"><span class="dot"></span>' + esc(r.display_name) + "</span>"; }).join("") + '<span class="pill">#' + lastSeq + "</span>";
  var cards = data.cards || [], sel = $id("active-topic");
  if (sel) {
    var pv = sel.value;
    sel.innerHTML = cards.map(function(c) { return '<option value="' + esc(c.id) + '">' + esc(c.id) + " · " + esc(String(c.title || "").slice(0, 20)) + "</option>"; }).join("");
    if (pv && cards.some(function(c) { return c.id === pv; })) sel.value = pv;
    else if (topicFilter !== "all") sel.value = topicFilter;
    else if (cards.length) sel.value = cards[cards.length - 1].id;
  }
  var msgsBy = {}, disBy = {}, allMsgs = data.messages || [];
  allMsgs.forEach(function(m) { (msgsBy[m.card_id] = msgsBy[m.card_id] || []).push(m); });
  (data.dissents || []).forEach(function(d) { (disBy[d.card_id] = disBy[d.card_id] || []).push(d); });
  lastRtBoardMsgs = msgsBy; lastRtBoardData = data;
  var sc = { all: allMsgs.length, laozhou: 0, aye: 0, xiaoqing: 0, observer: 0, qa_reviewer: 0 };
  allMsgs.forEach(function(m) { sc[seatRoleFor(m)] = (sc[seatRoleFor(m)] || 0) + 1; });
  Object.keys(sc).forEach(function(k) { var ce = $id("sfc-" + k); if (ce) ce.textContent = String(sc[k]); });
  var pNote = $id("rt-progress-note");
  if (pNote) pNote.textContent = "共 " + cards.length + " 频道 · " + allMsgs.length + " 条发言 · " + (data.dissents || []).length + " 条异议 · 最新 #" + lastSeq;
  renderTopicBar(cards);
  renderChatStream(data, msgsBy, disBy);
  renderEngCards(cards);
  updateLeaseCountdowns();
  try {
    var sorted = allMsgs.slice().sort(function(a, b) { return Number(b.seq || 0) - Number(a.seq || 0); });
    if (sorted.length && typeof rtWorldState !== "undefined") rtWorldState.latestMsg = sorted[0];
  } catch (e) {}
  if (typeof rtUpdateSeatHighlights === "function") rtUpdateSeatHighlights();
  updateRtSyncBadge();
}
function submitChatReply() {
  var ta = $id("reply-content");
  if (!$id("reply-form") || !ta || !ta.value.trim()) return;
  withBtnLock($id("send-msg-btn"), async function() {
    var seat = currentSeat();
    var res = await rtPost("/api/board/reply", {
      card_id: $id("active-topic").value, role: seat.role, author: seat.name,
      kind: $id("reply-kind").value, reply_to_seq: replyQuote ? replyQuote.reply_to_seq : null,
      content: ta.value.trim(), raw_code: $val("reply-raw-code") || undefined,
      idempotency_key: "web-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8)
    });
    if (!res.ok) { setToast("reply-toast", "发送失败：" + res.errorMsg, true); return; }
    setToast("reply-toast", res.data.duplicate ? "已去重" : "已发送 #" + (res.data.message && res.data.message.seq));
    if (replyQuote && replyQuote.card_id && topicFilter !== "all" && topicFilter !== replyQuote.card_id) topicFilter = replyQuote.card_id;
    ta.value = ""; autoGrowTextarea(ta); saveDraft(); clearReplyQuote();
    if ($id("reply-raw-code")) $id("reply-raw-code").value = "";
    await fetchBoard(); scrollChatBottom(true); if (ta && !document.hidden) ta.focus();
  });
}

(function bindEvents() {
  on("reply-form", "submit", function(e) { e.preventDefault(); submitChatReply(); });
  var ta = $id("reply-content");
  if (ta) {
    ta.addEventListener("input", function() { autoGrowTextarea(ta); saveDraft(); });
    ta.addEventListener("keydown", function(e) { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); submitChatReply(); } else if (e.key === "Escape" && replyQuote) { e.preventDefault(); clearReplyQuote(); } });
  }
  on("reply-quote-cancel", "click", clearReplyQuote);

  var stream = $id("chat-stream");
  if (stream) {
    stream.addEventListener("click", function(ev) {
      var rb = ev.target.closest("[data-recall-key]");
      if (rb) {
        var rkey = rb.getAttribute("data-recall-key"), act = rtAct();
        var toastFn = function(msg) { setToast("reply-toast", msg); };
        if(act&&act.recallMessage){var rr=act.recallMessage(rkey,{recall:typeof recallLocalMessage==="function"?recallLocalMessage:null,refresh:fetchBoard,toast:toastFn}),rem=rr&&rr.ok&&rr.removed,rta=rem&&rem.content?$id("reply-content"):null;if(rta){if(!rta.value.trim()){rta.value=rem.content;autoGrowTextarea(rta);saveDraft();rta.focus();}else toastFn("已保留现有草稿，未覆盖");}}
        return;
      }
      var jb = ev.target.closest("[data-jump-seq]");
      if (jb) {
        var jseq = jb.getAttribute("data-jump-seq"), act2 = rtAct();
        var ensure = function(s) {
          var tm = lastBoardData && (lastBoardData.messages || []).find(function(m) { return String(m.seq) === String(s); });
          var hadSeat = seatFilter !== "all";
          if (topicFilter !== "all" || hadSeat || (typeof rtSearchQuery !== "undefined" && rtSearchQuery)) {
            topicFilter = tm ? tm.card_id : "all";
            seatFilter = "all";
            if(hadSeat){var sb=$id("seat-filter-bar"),bs=sb?sb.querySelectorAll("[data-seat-filter]"):[];for(var bi=0;bi<bs.length;bi++){var onA=bs[bi].getAttribute("data-seat-filter")==="all";bs[bi].classList.toggle("active",onA);bs[bi].setAttribute("aria-pressed",onA?"true":"false");}setToast("reply-toast","已重置席位筛选为全部以定位引用");}
            if (typeof rtSearchQuery !== "undefined") rtSearchQuery = "";
            var sEl = $id("rt-search-input"); if (sEl) sEl.value = "";
            if (lastBoardData) renderBoard(lastBoardData);
          }
        };
        if (act2 && act2.jumpToSeq) act2.jumpToSeq(jseq, { stream: stream, ensureVisible: ensure, highlightClass: "rt-reply-highlight" });
        return;
      }
      var btn = ev.target.closest("[data-reply-seq]");
      if (!btn || !lastBoardData) return;
      var seq = Number(btn.getAttribute("data-reply-seq"));
      var msg = (lastBoardData.messages || []).find(function(m) { return Number(m.seq) === seq; });
      if (msg) setReplyQuote(msg);
    });
  }

  on("jump-bottom-btn", "click", function() { scrollChatBottom(true); });
  on("topic-bar", "click", function(ev) {
    var chip = ev.target.closest("[data-topic-chip]");
    if (!chip) return;
    topicFilter = chip.getAttribute("data-topic-chip") || "all";
    if (topicFilter !== "all" && $id("active-topic")) $id("active-topic").value = topicFilter;
    if (lastBoardData) renderBoard(lastBoardData);
    scrollChatBottom(true); rtFocusTopicSeats(topicFilter);
  });
  var sBar = $id("seat-filter-bar");
  if (sBar) sBar.addEventListener("click", function(ev) {
    var btn = ev.target.closest("[data-seat-filter]");
    if (!btn) return;
    seatFilter = btn.getAttribute("data-seat-filter") || "all";
    var all = sBar.querySelectorAll("[data-seat-filter]");
    for (var i = 0; i < all.length; i++) {
      var isOn = all[i] === btn;
      all[i].classList.toggle("active", isOn);
      all[i].setAttribute("aria-pressed", isOn ? "true" : "false");
    }
    if (lastBoardData) renderBoard(lastBoardData);
  });

  var apiInp = $id("rt-api-base-input");
  if (apiInp) apiInp.value = getRtApiBase();
  on("rt-api-save-btn", "click", function() { if (apiInp) { setRtApiBase(apiInp.value); updateRtSyncBadge(); fetchBoard(); } });

  var dForm = on("dissent-form", "submit", function(e) {
    e.preventDefault();
    withBtnLock(dForm.querySelector('button[type="submit"]'), async function() {
      var seat = currentSeat();
      var res = await rtPost("/api/dissent", { card_id: $id("active-topic").value, author: seat.name, base_sha: $val("dissent-sha"), anchor: $val("dissent-anchor"), content: $val("dissent-content") });
      setToast("dissent-toast", res.ok ? "已挂起异议：" + (res.data.dissent && res.data.dissent.id) : "失败：" + res.errorMsg, !res.ok);
      if (res.ok) { $id("dissent-content").value = ""; await fetchBoard(); scrollChatBottom(true); }
    });
  });
  on("claim-lease-btn", "click", function() {
    withBtnLock(this, async function() {
      var res = await rtPost("/api/lease/claim", { card_id: $id("active-topic").value, resident: currentSeat().role, pending_patch_id: $val("lease-patch-id") || undefined, ttl_seconds: 90 });
      setToast("lease-toast", res.ok ? "已抢占 90s 租约" : "失败：" + res.errorMsg, !res.ok);
      if (res.ok) await fetchBoard();
    });
  });
  on("release-lease-btn", "click", function() {
    withBtnLock(this, async function() {
      var res = await rtPost("/api/lease/release", { resident: currentSeat().role });
      setToast("lease-toast", res.ok ? "已释放租约" : "失败：" + res.errorMsg, !res.ok);
      if (res.ok) await fetchBoard();
    });
  });
  var stForm = on("stage-form", "submit", function(e) {
    e.preventDefault();
    withBtnLock(stForm.querySelector('button[type="submit"]'), async function() {
      var cid = $id("active-topic").value, body = { stage: $id("stage-select").value, confidence_label: $id("stage-conf").value, test_mutated: Number($id("stage-mutated").value) };
      if ($val("stage-verdict")) body.verdict = $val("stage-verdict");
      if ($val("stage-sha")) body.base_sha = $val("stage-sha");
      if ($val("stage-raw-code")) body.raw_code = $val("stage-raw-code");
      var res = await rtPost("/api/cards/" + encodeURIComponent(cid) + "/stage", body);
      setToast("stage-toast", res.ok ? "已更新 " + cid : "失败：" + res.errorMsg, !res.ok);
      if (res.ok) await fetchBoard();
    });
  });
  var cForm = on("card-form", "submit", function(e) {
    e.preventDefault();
    withBtnLock(cForm.querySelector('button[type="submit"]'), async function() {
      var res = await rtPost("/api/board/card", { title: $val("card-title"), stage: $id("card-stage").value, max_replies: Number($id("card-max-replies").value || 30), unresolved_dissent: $val("card-dissent") });
      setToast("card-toast", res.ok ? "已创建频道 " + (res.data.card && res.data.card.id) : "失败：" + res.errorMsg, !res.ok);
      if (res.ok) { $id("card-title").value = ""; $id("card-dissent").value = ""; await fetchBoard(); }
    });
  });

  try {
    var saved = JSON.parse(localStorage.getItem(SEAT_KEY) || "null");
    if (saved && saved.role) {
      activeSeat = { role: saved.role, name: saved.name || saved.role };
      if (saved.custom && $id("custom-seat-name")) $id("custom-seat-name").value = saved.custom;
    }
  } catch (e) {}
  updateSeatUI(); restoreDraft();

  document.querySelectorAll(".seat-btn").forEach(function(btn) {
    btn.addEventListener("click", function() {
      activeSeat = { role: this.dataset.role, name: this.dataset.name };
      if ($id("custom-seat-name")) $id("custom-seat-name").value = "";
      saveSeat(); if (lastBoardData) renderBoard(lastBoardData);
    });
  });
  on("custom-seat-name", "input", saveSeat);
  document.querySelectorAll(".tab").forEach(function(tab) {
    tab.addEventListener("click", function() {
      document.querySelectorAll(".tab, .tab-pane").forEach(function(el) { el.classList.remove("active"); });
      this.classList.add("active"); if ($id(this.dataset.tab)) $id(this.dataset.tab).classList.add("active");
    });
  });

  var clrBtn = $id("rt-clear-local-btn");
  if (clrBtn) clrBtn.addEventListener("click", function() {
    var doClear = function() { clearLocalOverlay(); setToast("rt-local-toast", "已清空本地新增消息。"); fetchBoard(); };
    var act = rtAct();
    if (act && act.confirmClearLocal) act.confirmClearLocal(clrBtn, doClear);
  });

  on("poll-toggle-btn", "click", function() {
    pollEnabled = !pollEnabled;
    this.textContent = pollEnabled ? "自动刷新：开 (8s)" : "自动刷新：已暂停";
    updateRtSyncBadge(); if (pollEnabled) { fetchBoard(); startPoll(); } else stopPoll();
  });
  on("refresh-now-btn", "click", fetchBoard);
  var d3 = on("rt3d-drawer", "toggle", function() { if (d3.open) { rtEnsureThreeAndInit(); fetchWorld(); } });
  on("rt3d-retry-btn", "click", rtEnsureThreeAndInit);
})();

document.addEventListener("visibilitychange", function() {
  if (document.hidden) stopPoll();
  else if (pollEnabled && !rtOffline) fetchBoard().then(scheduleNextPoll);
});
window.addEventListener("offline", function() { rtOffline = true; stopPoll(); updateRtSyncBadge(); });
window.addEventListener("online", function() { rtOffline = false; updateRtSyncBadge(); if (pollEnabled && !document.hidden) fetchBoard().then(scheduleNextPoll); });
var leaseTimer=null;function startLeaseTimer(){if(leaseTimer===null)leaseTimer=setInterval(function(){if(!document.hidden)updateLeaseCountdowns();},1000);}function stopLeaseTimer(){if(leaseTimer!==null){clearInterval(leaseTimer);leaseTimer=null;}}startLeaseTimer();window.addEventListener("pagehide",function(){stopLeaseTimer();stopPoll();});window.addEventListener("pageshow",function(e){if(e&&e.persisted){startLeaseTimer();if(pollEnabled&&!rtOffline&&!document.hidden)scheduleNextPoll();}});
if (typeof initRtFilterAndKeys === "function") initRtFilterAndKeys();
if (typeof wireRtDigestExport === "function") wireRtDigestExport();
updateRtSyncBadge();
fetchBoard().then(scheduleNextPoll);
