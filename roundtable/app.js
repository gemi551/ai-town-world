var $id = function(x) { return document.getElementById(x); };
var lastRtBoardMsgs = {};
var lastRtBoardData = null;
var replyQuote = null;
var didInitialScroll = false;

var SEAT_META = {
  laozhou: { name: "老周", glyph: "周" },
  aye: { name: "阿野", glyph: "野" },
  xiaoqing: { name: "小晴", glyph: "晴" },
  observer: { name: "主持人", glyph: "主" },
  qa_reviewer: { name: "验收官", glyph: "验" }
};

function fmtTime(iso) {
  if (!iso) return "";
  try { return new Date(iso).toLocaleTimeString("zh-CN", { hour12: false, hour: "2-digit", minute: "2-digit" }); }
  catch (e) { return iso; }
}

function fmtLeaseLeft(iso) {
  if (!iso) return "";
  var ms = new Date(iso).getTime() - Date.now();
  if (!isFinite(ms) || ms <= 0) return "";
  return Math.ceil(ms / 1000) + "s";
}

function seatRoleFor(msg) {
  if (!msg) return "observer";
  var r = String(msg.role || "").toLowerCase();
  if (SEAT_META[r]) return r;
  var a = String(msg.author || "");
  var keys = Object.keys(SEAT_META);
  for (var i = 0; i < keys.length; i++) {
    if (a.indexOf(SEAT_META[keys[i]].name) >= 0) return keys[i];
  }
  return "observer";
}

function msgMatchesSeat(m, filterRole) {
  if (!filterRole || filterRole === "all") return true;
  return seatRoleFor(m) === filterRole;
}

function rtFocusTopicSeats(cardId) {
  if (typeof rtHighlightTopicSeats !== "function") return;
  if (!cardId || cardId === "all") { rtHighlightTopicSeats(null, 0); return; }
  var msgs = lastRtBoardMsgs[cardId] || [];
  var roleMap = {};
  msgs.forEach(function(m) { roleMap[seatRoleFor(m)] = true; });
  rtHighlightTopicSeats(Object.keys(roleMap), 5000);
}

function currentSeat() {
  var customEl = $id("custom-seat-name");
  var custom = customEl ? customEl.value.trim() : "";
  if (custom) return { role: activeSeat.role || "observer", name: custom };
  return activeSeat;
}

function saveSeat() {
  var customEl = $id("custom-seat-name");
  try {
    localStorage.setItem(SEAT_KEY, JSON.stringify({
      role: activeSeat.role,
      name: activeSeat.name,
      custom: customEl ? customEl.value.trim() : ""
    }));
  } catch (e) {}
  updateSeatUI();
}

function updateSeatUI() {
  var cs = currentSeat();
  var lbl = $id("seat-current-label");
  if (lbl) lbl.textContent = cs.name + " (" + cs.role + ")";
  var customVal = $id("custom-seat-name") ? $id("custom-seat-name").value.trim() : "";
  var btns = document.querySelectorAll(".seat-btn");
  for (var i = 0; i < btns.length; i++) {
    btns[i].classList.toggle("active", btns[i].dataset.role === activeSeat.role && !customVal);
  }
}

function autoGrowTextarea(el) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = Math.min(180, Math.max(44, el.scrollHeight)) + "px";
}

function saveDraft() {
  var ta = $id("reply-content");
  if (!ta) return;
  try { localStorage.setItem(RT_DRAFT_KEY, ta.value); } catch (e) {}
}

function restoreDraft() {
  var ta = $id("reply-content");
  if (!ta) return;
  try {
    var d = localStorage.getItem(RT_DRAFT_KEY);
    if (d) { ta.value = d; autoGrowTextarea(ta); }
  } catch (e) {}
}

function clearReplyQuote() {
  replyQuote = null;
  var bar = $id("reply-quote-bar");
  if (bar) bar.hidden = true;
}

function setReplyQuote(msg) {
  if (!msg) return;
  replyQuote = { reply_to_seq: msg.seq, author: msg.author || msg.role, card_id: msg.card_id, preview: String(msg.content || "").replace(/\s+/g, " ").slice(0, 42) };
  var bar = $id("reply-quote-bar"), tx = $id("reply-quote-text");
  if (tx) tx.textContent = "回复 #" + replyQuote.reply_to_seq + " " + replyQuote.author + "：" + replyQuote.preview + (String(msg.content || "").length > 42 ? "…" : "");
  if (bar) bar.hidden = false;
  var sel = $id("active-topic");
  if (sel && msg.card_id) sel.value = msg.card_id;
  var ta = $id("reply-content");
  if (ta) ta.focus();
}

function scrollChatBottom(force) {
  var stream = $id("chat-stream");
  if (!stream) return;
  if (force || (stream.scrollHeight - stream.scrollTop - stream.clientHeight) < 160) {
    stream.scrollTop = stream.scrollHeight;
  }
}

function extractRefCue(msg) {
  var rs = msg.reply_to_seq ?? msg.reply_to ?? null;
  if (rs !== null && rs !== "") return "回复 #" + esc(rs);
  var txt = String(msg.content || "");
  var m = txt.match(/(回应[^：:，,。]{1,22}|seq\s*#\s*\d+)/i);
  return m ? esc(m[1]) : "";
}

function renderTopicBar(cards) {
  var bar = $id("topic-bar");
  if (!bar) return;
  var html = '<button type="button" class="topic-chip' + (topicFilter === "all" ? " active" : "") + '" role="tab" aria-selected="' + (topicFilter === "all") + '" data-topic-chip="all">全部频道</button>';
  cards.forEach(function(c) {
    var on = topicFilter === c.id;
    var label = String(c.title || c.id).replace(/^Round\s+/i, "R").slice(0, 22);
    html += '<button type="button" class="topic-chip' + (on ? " active" : "") + '" role="tab" aria-selected="' + on + '" data-topic-chip="' + esc(c.id) + '" title="' + esc(c.title) + '">' + esc(label) + " (" + (c.reply_count || 0) + ")</button>";
  });
  bar.innerHTML = html;
}

function renderChatStream(data, msgsBy, disBy) {
  var stream = $id("chat-stream");
  if (!stream) return;
  var prevNearBottom = (stream.scrollHeight - stream.scrollTop - stream.clientHeight) < 140;
  var q = (typeof rtSearchQuery !== "undefined" ? String(rtSearchQuery || "").trim().toLowerCase() : "");
  var cs = currentSeat();
  var cardsArr = data.cards || [];
  var visibleCards = topicFilter === "all" ? cardsArr : cardsArr.filter(function(c) { return c.id === topicFilter; });
  var totalShown = 0;
  var latestGlobalSeq = 0, msgBySeq = {};
  (data.messages || []).forEach(function(m) {
    var s = Number(m.seq || 0);
    if (s > 0) msgBySeq[s] = m;
    if (s > latestGlobalSeq) latestGlobalSeq = s;
  });

  var chunks = [];
  visibleCards.forEach(function(c) {
    var allMsgs = msgsBy[c.id] || [];
    var filtered = allMsgs.filter(function(m) {
      if (!msgMatchesSeat(m, seatFilter)) return false;
      if (!q) return true;
      var hay = [m.author, m.content, m.raw_code, c.title, c.id].join(" ").toLowerCase();
      return hay.indexOf(q) >= 0;
    });
    var dList = (disBy[c.id] || []).filter(function(d) {
      if (!q) return true;
      return [d.author, d.content, d.anchor].join(" ").toLowerCase().indexOf(q) >= 0;
    });
    if (!filtered.length && !dList.length && (seatFilter !== "all" || q)) return;

    chunks.push('<div class="topic-divider"><span>' + esc(c.title || c.id) + "</span></div>");

    filtered.forEach(function(m) {
      totalShown++;
      var role = seatRoleFor(m);
      var meta = SEAT_META[role] || SEAT_META.observer;
      var isMe = role === cs.role && (m.author === cs.name || m._source === "local");
      var isLatest = Number(m.seq || 0) === latestGlobalSeq && latestGlobalSeq > 0;
      var rSeq = m.reply_to_seq ?? m.reply_to ?? null;
      var refHtml = "";
      if (rSeq !== null && rSeq !== "") {
        var om = msgBySeq[Number(rSeq)], ot = om ? String(om.content || "").replace(/\s+/g, " ") : "";
        var rLbl = om ? ("↩ #" + esc(rSeq) + " " + esc(om.author || om.role || "席位") + ": " + esc(ot.slice(0, 36)) + (ot.length > 36 ? "…" : "")) : ("↩ 引用 #" + esc(rSeq));
        refHtml = '<button type="button" class="rt-reply-preview" data-jump-seq="' + esc(rSeq) + '">' + rLbl + "</button>";
      } else {
        var refCue = extractRefCue(m);
        if (refCue) refHtml = '<div class="b-ref-cue">↩ ' + refCue + "</div><br/>";
      }
      var srcTag = m._source === "local" ? '<span class="b-src">本地</span>' : (m._source === "d1" ? '<span class="b-src" style="color:#7ee787;">D1</span>' : "");
      var bodyHtml = typeof linkifyTownTokens === "function" ? linkifyTownTokens(m.content) : esc(m.content);
      chunks.push(
        '<div class="bubble-row' + (isMe ? " is-me" : "") + (isLatest ? " is-latest" : "") + '" data-seq="' + esc(m.seq) + '">' +
        '<div class="avatar ' + esc(role) + '" aria-hidden="true">' + esc(meta.glyph) + "</div>" +
        '<div class="bubble-wrap">' +
          '<div class="bubble-meta">' +
            '<span class="b-author">' + esc(m.author || meta.name) + "</span>" +
            '<span class="b-kind ' + esc(m.kind || "") + '">' + esc(KIND_LABEL[m.kind] || m.kind || "发言") + "</span>" +
            '<span class="b-seq">#' + esc(m.seq) + "</span>" +
            (topicFilter === "all" ? '<span class="b-topic">' + esc(c.id) + "</span>" : "") +
            srcTag +
            '<span>' + esc(fmtTime(m.created_at)) + "</span>" +
            '<button type="button" class="b-reply-btn" data-reply-seq="' + esc(m.seq) + '" data-reply-card="' + esc(c.id) + '">引用回复</button>' +
          "</div>" +
          '<div class="bubble ' + esc(role) + " kind-" + esc(m.kind || "debate") + '">' +
            refHtml +
            bodyHtml +
          "</div>" +
        "</div>" +
        "</div>"
      );
    });

    dList.forEach(function(d) {
      totalShown++;
      var dBody = typeof linkifyTownTokens === "function" ? linkifyTownTokens(d.content) : esc(d.content);
      chunks.push(
        '<div class="dissent-bubble">' +
          '<div class="dissent-head"><span>⚠ 异议</span><span>' + esc(d.author || "席位") + "</span><span>@" + esc(d.anchor || "main") + "</span></div>" +
          "<div>" + dBody + "</div>" +
        "</div>"
      );
    });
  });

  if (!totalShown) {
    stream.innerHTML = '<div class="empty-chat">当前筛选条件下暂无发言。切换席位或清空搜索框查看全部对话。</div>';
  } else {
    stream.innerHTML = chunks.join("");
  }

  if (!didInitialScroll) {
    didInitialScroll = true;
    scrollChatBottom(true);
  } else if (prevNearBottom) {
    scrollChatBottom(true);
  }
}

function renderEngCards(cards) {
  var box = $id("cards-container");
  if (!box) return;
  if (!cards.length) {
    box.innerHTML = '<div class="side-note">暂无议题记录。</div>';
    return;
  }
  box.innerHTML = cards.map(function(c) {
    return '<div class="eng-card">' +
      '<div class="eng-card-title">' + esc(c.id) + " · " + esc(c.confidence_label || "真绿") + " (" + (c.reply_count || 0) + "/" + (c.max_replies || 30) + ")</div>" +
      '<div class="v1-fields">' +
        '<div class="vf"><div class="vf-label">verdict</div><div class="vf-val">' + esc(c.verdict || "待定") + "</div></div>" +
        '<div class="vf"><div class="vf-label">base_sha</div><div class="vf-val">' + esc(c.base_sha || "未绑定") + "</div></div>" +
        '<div class="vf"><div class="vf-label">test_mutated</div><div class="vf-val">' + (c.test_mutated ? "1 (已改)" : "0 (只读)") + "</div></div>" +
        '<div class="vf"><div class="vf-label">raw_code</div><div class="vf-val">' + esc(c.raw_code || "无") + "</div></div>" +
      "</div>" +
      '<div class="steps">' + renderSteps(c.stage) + "</div>" +
    "</div>";
  }).join("");
}

function updateLeaseCountdowns() {
  var pill = $id("lease-live-pill");
  if (!pill || !lastBoardData) return;
  var holders = [];
  (lastBoardData.residents || []).forEach(function(r) {
    if (r.lease_card_id && r.lease_until) {
      var left = fmtLeaseLeft(r.lease_until);
      if (left) holders.push(r.display_name + " · " + r.lease_card_id + " (" + left + ")");
    }
  });
  pill.classList.toggle("held", holders.length > 0);
  pill.textContent = holders.length ? holders.join(" | ") : "当前无活跃租约";
}

function renderBoard(data) {
  lastBoardData = data;
  lastSeq = data.latest_seq || 0;
  var mr = data.morning_report || {};
  if ($id("brief-fixed")) $id("brief-fixed").textContent = mr.fixed || "—";
  if ($id("brief-stopped")) $id("brief-stopped").textContent = mr.stopped || "—";
  if ($id("brief-budget")) $id("brief-budget").textContent = mr.budget_and_confidence || "—";

  applyRtAuthGuard();
  var rp = $id("resident-pills");
  if (rp) {
    rp.innerHTML = (data.residents || []).map(function(r) {
      return '<span class="pill ' + esc(r.status) + '"><span class="dot"></span>' + esc(r.display_name) + "</span>";
    }).join("") + '<span class="pill">#' + lastSeq + "</span>";
  }

  var cardsArr = data.cards || [];
  var sel = $id("active-topic");
  if (sel) {
    var pv = sel.value;
    sel.innerHTML = cardsArr.map(function(c) {
      return '<option value="' + esc(c.id) + '">' + esc(c.id) + " · " + esc(String(c.title || "").slice(0, 20)) + "</option>";
    }).join("");
    if (pv && cardsArr.some(function(c) { return c.id === pv; })) sel.value = pv;
    else if (topicFilter !== "all") sel.value = topicFilter;
    else if (cardsArr.length) sel.value = cardsArr[cardsArr.length - 1].id;
  }

  var msgsBy = {}, disBy = {};
  var allMsgsArr = data.messages || [];
  allMsgsArr.forEach(function(m) { (msgsBy[m.card_id] = msgsBy[m.card_id] || []).push(m); });
  (data.dissents || []).forEach(function(d) { (disBy[d.card_id] = disBy[d.card_id] || []).push(d); });
  lastRtBoardMsgs = msgsBy;
  lastRtBoardData = data;

  var seatCounts = { all: allMsgsArr.length, laozhou: 0, aye: 0, xiaoqing: 0, observer: 0, qa_reviewer: 0 };
  allMsgsArr.forEach(function(m) { seatCounts[seatRoleFor(m)] = (seatCounts[seatRoleFor(m)] || 0) + 1; });
  Object.keys(seatCounts).forEach(function(k) {
    var ce = $id("sfc-" + k);
    if (ce) ce.textContent = String(seatCounts[k]);
  });

  var pNote = $id("rt-progress-note");
  if (pNote) {
    pNote.textContent = "共 " + cardsArr.length + " 频道 · " + allMsgsArr.length + " 条发言 · " + (data.dissents || []).length + " 条异议 · 最新 #" + lastSeq;
  }

  renderTopicBar(cardsArr);
  renderChatStream(data, msgsBy, disBy);
  renderEngCards(cardsArr);
  updateLeaseCountdowns();
  try {
    var sorted = allMsgsArr.slice().sort(function(a, b) { return Number(b.seq || 0) - Number(a.seq || 0); });
    if (sorted.length && typeof rtWorldState !== "undefined") rtWorldState.latestMsg = sorted[0];
  } catch (e) {}
  if (typeof rtUpdateSeatHighlights === "function") rtUpdateSeatHighlights();
  updateRtSyncBadge();
}

function submitChatReply() {
  var form = $id("reply-form");
  if (!form) return;
  var ta = $id("reply-content");
  if (!ta || !ta.value.trim()) return;
  var btn = $id("send-msg-btn");
  withBtnLock(btn, async function() {
    var toast = $id("reply-toast"), seat = currentSeat();
    var res = await rtPost("/api/board/reply", {
      card_id: $id("active-topic").value,
      role: seat.role,
      author: seat.name,
      kind: $id("reply-kind").value,
      reply_to_seq: replyQuote ? replyQuote.reply_to_seq : null,
      content: ta.value.trim(),
      raw_code: $id("reply-raw-code").value.trim() || undefined,
      idempotency_key: "web-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8)
    });
    if (!res.ok) {
      if (toast) { toast.className = "toast err"; toast.textContent = "发送失败：" + res.errorMsg; }
      return;
    }
    if (toast) {
      toast.className = "toast";
      toast.textContent = res.data.duplicate ? "已去重" : "已发送 #" + (res.data.message && res.data.message.seq);
    }
    ta.value = "";
    autoGrowTextarea(ta);
    saveDraft();
    clearReplyQuote();
    if ($id("reply-raw-code")) $id("reply-raw-code").value = "";
    await fetchBoard();
    scrollChatBottom(true);
  });
}

(function bindEvents() {
  var replyForm = $id("reply-form");
  if (replyForm) replyForm.addEventListener("submit", function(e) { e.preventDefault(); submitChatReply(); });

  var ta = $id("reply-content");
  if (ta) {
    ta.addEventListener("input", function() { autoGrowTextarea(ta); saveDraft(); });
    ta.addEventListener("keydown", function(e) {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        submitChatReply();
      }
    });
  }

  var qCancel = $id("reply-quote-cancel");
  if (qCancel) qCancel.addEventListener("click", clearReplyQuote);

  var stream = $id("chat-stream");
  if (stream) {
    stream.addEventListener("click", function(ev) {
      var jb = ev.target.closest("[data-jump-seq]");
      if (jb) {
        var t = stream.querySelector('.bubble-row[data-seq="' + jb.getAttribute("data-jump-seq") + '"]');
        if (t) {
          t.scrollIntoView({ behavior: "smooth", block: "center" });
          t.classList.remove("rt-reply-highlight");
          t.classList.add("rt-reply-highlight");
          setTimeout(function() { t.classList.remove("rt-reply-highlight"); }, 1800);
        }
        return;
      }
      var btn = ev.target.closest("[data-reply-seq]");
      if (!btn || !lastBoardData) return;
      var seq = Number(btn.getAttribute("data-reply-seq"));
      var msg = (lastBoardData.messages || []).find(function(m) { return Number(m.seq) === seq; });
      if (msg) setReplyQuote(msg);
    });
  }

  var jumpBtn = $id("jump-bottom-btn");
  if (jumpBtn) jumpBtn.addEventListener("click", function() { scrollChatBottom(true); });

  var tBar = $id("topic-bar");
  if (tBar) {
    tBar.addEventListener("click", function(ev) {
      var chip = ev.target.closest("[data-topic-chip]");
      if (!chip) return;
      topicFilter = chip.getAttribute("data-topic-chip") || "all";
      if (topicFilter !== "all" && $id("active-topic")) $id("active-topic").value = topicFilter;
      if (lastBoardData) renderBoard(lastBoardData);
      scrollChatBottom(true);
      rtFocusTopicSeats(topicFilter);
    });
  }

  var sBar = $id("seat-filter-bar");
  if (sBar) {
    sBar.addEventListener("click", function(ev) {
      var btn = ev.target.closest("[data-seat-filter]");
      if (!btn) return;
      seatFilter = btn.getAttribute("data-seat-filter") || "all";
      var all = sBar.querySelectorAll("[data-seat-filter]");
      for (var i = 0; i < all.length; i++) {
        var on = all[i] === btn;
        all[i].classList.toggle("active", on);
        all[i].setAttribute("aria-pressed", on ? "true" : "false");
      }
      if (lastBoardData) renderBoard(lastBoardData);
    });
  }

  var apiInp = $id("rt-api-base-input");
  var apiSave = $id("rt-api-save-btn");
  if (apiInp) apiInp.value = getRtApiBase();
  if (apiSave && apiInp) {
    apiSave.addEventListener("click", function() {
      setRtApiBase(apiInp.value);
      updateRtSyncBadge();
      fetchBoard();
    });
  }

  var dForm = $id("dissent-form");
  if (dForm) dForm.addEventListener("submit", function(e) {
    e.preventDefault();
    withBtnLock(dForm.querySelector('button[type="submit"]'), async function() {
      var toast = $id("dissent-toast"), seat = currentSeat();
      var res = await rtPost("/api/dissent", {
        card_id: $id("active-topic").value, author: seat.name,
        base_sha: $id("dissent-sha").value.trim(), anchor: $id("dissent-anchor").value.trim(),
        content: $id("dissent-content").value.trim()
      });
      if (toast) {
        toast.className = res.ok ? "toast" : "toast err";
        toast.textContent = res.ok ? "已挂起异议：" + (res.data.dissent && res.data.dissent.id) : "失败：" + res.errorMsg;
      }
      if (res.ok) { $id("dissent-content").value = ""; await fetchBoard(); scrollChatBottom(true); }
    });
  });

  if ($id("claim-lease-btn")) $id("claim-lease-btn").addEventListener("click", function() {
    withBtnLock(this, async function() {
      var toast = $id("lease-toast"), seat = currentSeat();
      var res = await rtPost("/api/lease/claim", { card_id: $id("active-topic").value, resident: seat.role, pending_patch_id: $id("lease-patch-id").value.trim() || undefined, ttl_seconds: 90 });
      if (toast) { toast.className = res.ok ? "toast" : "toast err"; toast.textContent = res.ok ? "已抢占 90s 租约" : "失败：" + res.errorMsg; }
      if (res.ok) await fetchBoard();
    });
  });

  if ($id("release-lease-btn")) $id("release-lease-btn").addEventListener("click", function() {
    withBtnLock(this, async function() {
      var toast = $id("lease-toast"), seat = currentSeat();
      var res = await rtPost("/api/lease/release", { resident: seat.role });
      if (toast) { toast.className = res.ok ? "toast" : "toast err"; toast.textContent = res.ok ? "已释放租约" : "失败：" + res.errorMsg; }
      if (res.ok) await fetchBoard();
    });
  });

  var stForm = $id("stage-form");
  if (stForm) stForm.addEventListener("submit", function(e) {
    e.preventDefault();
    withBtnLock(stForm.querySelector('button[type="submit"]'), async function() {
      var toast = $id("stage-toast"), cid = $id("active-topic").value;
      var body = { stage: $id("stage-select").value, confidence_label: $id("stage-conf").value, test_mutated: Number($id("stage-mutated").value) };
      if ($id("stage-verdict").value.trim()) body.verdict = $id("stage-verdict").value.trim();
      if ($id("stage-sha").value.trim()) body.base_sha = $id("stage-sha").value.trim();
      if ($id("stage-raw-code").value.trim()) body.raw_code = $id("stage-raw-code").value.trim();
      var res = await rtPost("/api/cards/" + encodeURIComponent(cid) + "/stage", body);
      if (toast) { toast.className = res.ok ? "toast" : "toast err"; toast.textContent = res.ok ? "已更新 " + cid : "失败：" + res.errorMsg; }
      if (res.ok) await fetchBoard();
    });
  });

  var cForm = $id("card-form");
  if (cForm) cForm.addEventListener("submit", function(e) {
    e.preventDefault();
    withBtnLock(cForm.querySelector('button[type="submit"]'), async function() {
      var toast = $id("card-toast");
      var res = await rtPost("/api/board/card", {
        title: $id("card-title").value.trim(), stage: $id("card-stage").value,
        max_replies: Number($id("card-max-replies").value || 30), unresolved_dissent: $id("card-dissent").value.trim()
      });
      if (toast) { toast.className = res.ok ? "toast" : "toast err"; toast.textContent = res.ok ? "已创建频道 " + (res.data.card && res.data.card.id) : "失败：" + res.errorMsg; }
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
  updateSeatUI();
  restoreDraft();

  document.querySelectorAll(".seat-btn").forEach(function(btn) {
    btn.addEventListener("click", function() {
      activeSeat = { role: this.dataset.role, name: this.dataset.name };
      if ($id("custom-seat-name")) $id("custom-seat-name").value = "";
      saveSeat();
      if (lastBoardData) renderBoard(lastBoardData);
    });
  });
  if ($id("custom-seat-name")) $id("custom-seat-name").addEventListener("input", saveSeat);

  document.querySelectorAll(".tab").forEach(function(tab) {
    tab.addEventListener("click", function() {
      var target = this.dataset.tab;
      document.querySelectorAll(".tab, .tab-pane").forEach(function(el) { el.classList.remove("active"); });
      this.classList.add("active");
      if ($id(target)) $id(target).classList.add("active");
    });
  });

  if ($id("rt-clear-local-btn")) $id("rt-clear-local-btn").addEventListener("click", function() {
    clearLocalOverlay();
    var lt = $id("rt-local-toast");
    if (lt) { lt.className = "toast"; lt.textContent = "已清空本地新增消息。"; }
    fetchBoard();
  });

  if ($id("poll-toggle-btn")) $id("poll-toggle-btn").addEventListener("click", function() {
    pollEnabled = !pollEnabled;
    this.textContent = pollEnabled ? "自动刷新：开 (8s)" : "自动刷新：已暂停";
    updateRtSyncBadge();
    if (pollEnabled) { fetchBoard(); startPoll(); } else { stopPoll(); }
  });
  if ($id("refresh-now-btn")) $id("refresh-now-btn").addEventListener("click", fetchBoard);

  var d3 = $id("rt3d-drawer");
  if (d3) d3.addEventListener("toggle", function() { if (d3.open) { rtEnsureThreeAndInit(); fetchWorld(); } });
  if ($id("rt3d-retry-btn")) $id("rt3d-retry-btn").addEventListener("click", rtEnsureThreeAndInit);
})();

document.addEventListener("visibilitychange", function() {
  if (document.hidden) stopPoll();
  else if (pollEnabled && !rtOffline) fetchBoard().then(scheduleNextPoll);
});
window.addEventListener("offline", function() { rtOffline = true; stopPoll(); updateRtSyncBadge(); });
window.addEventListener("online", function() { rtOffline = false; updateRtSyncBadge(); if (pollEnabled && !document.hidden) fetchBoard().then(scheduleNextPoll); });
setInterval(function() { if (!document.hidden) updateLeaseCountdowns(); }, 1000);

if (typeof initRtFilterAndKeys === "function") initRtFilterAndKeys();
if (typeof wireRtDigestExport === "function") wireRtDigestExport();
updateRtSyncBadge();
fetchBoard().then(scheduleNextPoll);
