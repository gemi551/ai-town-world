// Roundtable — Status/search filters, keyboard navigation (/, j, k) & Markdown digest export
var rtStatusFilter = "all";
var rtSearchQuery = "";
var rtKbCardIdx = -1;

function rtCardStatusKey(c) {
  if (!c) return "discussing";
  var st = String(c.stage || "").toLowerCase();
  var inCd = c.cooldown_until && new Date(c.cooldown_until).getTime() > Date.now();
  if (st === "done" || st === "accepted") return "accepted";
  if (st === "tripped" || st === "blocked" || inCd || c.confidence_label === "可疑绿") return "blocked";
  return "discussing";
}

function rtCardMatchesFilter(c, msgs) {
  if (rtStatusFilter && rtStatusFilter !== "all" && rtCardStatusKey(c) !== rtStatusFilter) return false;
  var q = String(rtSearchQuery || "").trim().toLowerCase();
  if (!q) return true;
  var hay = [c.id, c.title, c.verdict, c.unresolved_dissent, c.stage, c.confidence_label].concat(
    (msgs || []).map(function(m){ return (m.author || "") + " " + (m.content || ""); })
  ).join(" ").toLowerCase();
  return hay.indexOf(q) >= 0;
}

function rtVisibleCards() {
  return Array.prototype.slice.call(document.querySelectorAll("#cards-container article.card"));
}

function rtStepActiveCard(delta) {
  var cards = rtVisibleCards();
  if (!cards.length) return;
  rtKbCardIdx = (rtKbCardIdx < 0) ? (delta > 0 ? 0 : cards.length - 1) : (rtKbCardIdx + delta + cards.length) % cards.length;
  cards.forEach(function(el, i){ el.classList.toggle("kb-active", i === rtKbCardIdx); });
  var cur = cards[rtKbCardIdx], cid = cur.getAttribute("data-card-id");
  var rm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (cur.scrollIntoView) cur.scrollView ? cur.scrollView() : cur.scrollIntoView({ behavior: rm ? "auto" : "smooth", block: "nearest" });
  var sel = document.getElementById("active-topic");
  if (sel && cid) sel.value = cid;
  if (typeof rtFocusTopicSeats === "function" && cid) rtFocusTopicSeats(cid);
}

function highlightTopicSeats(roles, ms) {
  if (typeof rtHighlightTopicSeats === "function") rtHighlightTopicSeats(roles, ms);
}

function initRtFilterAndKeys() {
  var bar = document.getElementById("rt-status-bar");
  var inp = document.getElementById("rt-search-input");
  if (bar) {
    bar.addEventListener("click", function(ev){
      var btn = ev.target.closest("[data-status-filter]");
      if (!btn) return;
      rtStatusFilter = btn.getAttribute("data-status-filter") || "all";
      rtKbCardIdx = -1;
      var all = bar.querySelectorAll("[data-status-filter]");
      for (var i = 0; i < all.length; i++) {
        var on = all[i] === btn;
        all[i].classList.toggle("active", on);
        all[i].setAttribute("aria-pressed", on ? "true" : "false");
      }
      if (lastBoardData) renderBoard(lastBoardData);
    });
  }
  if (inp) {
    inp.addEventListener("input", function(){
      rtSearchQuery = inp.value || "";
      rtKbCardIdx = -1;
      if (lastBoardData) renderBoard(lastBoardData);
    });
  }
  var cc = document.getElementById("cards-container");
  if (cc) {
    cc.addEventListener("click", function(ev){
      if (ev.target.closest("[data-rt-reset-filter]")) rtResetFilters();
    });
  }
  document.addEventListener("keydown", function(ev){
    var tag = (ev.target && ev.target.tagName) ? ev.target.tagName.toUpperCase() : "";
    var typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (ev.target && ev.target.isContentEditable);
    if (typing || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.key === "/") {
      if (inp) { ev.preventDefault(); inp.focus(); inp.select(); }
    } else if (ev.key === "j" || ev.key === "J") {
      ev.preventDefault(); rtStepActiveCard(1);
    } else if (ev.key === "k" || ev.key === "K") {
      ev.preventDefault(); rtStepActiveCard(-1);
    }
  });
}

function buildRtDigestMd() {
  var d = (typeof lastRtBoardData !== "undefined" && lastRtBoardData) ? lastRtBoardData : { cards: [], dissents: [] };
  var cs = d.cards || [], ds = d.dissents || [];
  function clean(s){ return String(s == null ? "" : s).replace(/[\r\n]+/g, " ").replace(/[<>]/g, "").replace(/char_secrets?/gi, "").trim(); }
  var out = ["# Roundtable 交锋摘要", "", "> 生成时间：" + new Date().toISOString() + " · 议题 " + cs.length + " · 异议 " + ds.length + " · 最新 seq #" + (typeof lastSeq !== "undefined" ? lastSeq : 0), ""];
  if (!cs.length) { out.push("暂无议题数据（请先刷新同步圆桌）。"); return out.join("\n"); }
  cs.forEach(function(c){
    var ms = ((typeof lastRtBoardMsgs !== "undefined" && lastRtBoardMsgs[c.id]) || []).slice(-3);
    var cds = ds.filter(function(x){ return x.card_id === c.id; });
    var roles = {}; ms.forEach(function(m){ if (m && (m.role || m.author)) roles[m.role || m.author] = 1; });
    out.push("## " + clean(c.id) + " · " + clean(c.title));
    out.push("- 阶段：`" + clean(c.stage) + "` · 置信度：`" + clean(c.confidence_label || "unverified") + "` · 回复 " + (c.reply_count || 0) + "/" + (c.max_replies || 30) + (Object.keys(roles).length >= 2 ? " · 席位交锋中" : ""));
    if (cds.length) { out.push("- 未决异议（" + cds.length + "）："); cds.forEach(function(x){ out.push("  - " + clean(x.author) + ": " + clean(x.content).slice(0, 120)); }); }
    if (ms.length) { out.push("- 最新发言："); ms.forEach(function(m){ out.push("  - **" + clean(m.author) + "**: " + clean(m.content).slice(0, 140)); }); }
    out.push("");
  });
  return out.join("\n");
}

function wireRtDigestExport() {
  var btn = document.getElementById("rt-export-digest");
  if (!btn) return;
  btn.addEventListener("click", function(){
    try {
      var md = buildRtDigestMd();
      var u = URL.createObjectURL(new Blob([md], { type: "text/markdown;charset=utf-8" }));
      var a = document.createElement("a"); a.href = u; a.download = "roundtable-digest.md";
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function(){ URL.revokeObjectURL(u); }, 1000);
      var st = document.getElementById("sync-status"); if (st) st.textContent = "已导出 roundtable-digest.md";
    } catch (e) {
      var st2 = document.getElementById("sync-status"); if (st2) st2.textContent = "导出失败";
    }
  });
}

function rtResetFilters() {
  rtStatusFilter = "all";
  rtSearchQuery = "";
  rtKbCardIdx = -1;
  var inp = document.getElementById("rt-search-input");
  if (inp) inp.value = "";
  var bar = document.getElementById("rt-status-bar");
  if (bar) {
    var btns = bar.querySelectorAll("[data-status-filter]");
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute("data-status-filter") === "all";
      btns[i].classList.toggle("active", on);
      btns[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }
  if (lastBoardData) renderBoard(lastBoardData);
}

var RT_TOWN_NODES = { n_plaza: 1, n_pump: 1, n_gen: 1, n_granary: 1, n_bridge: 1, n_ford: 1, n_house_a: 1, n_house_b: 1, n_house_c: 1, n_mill: 1 };
var RT_TOWN_CHARS = { c_chen: 1, c_lin: 1, c_su: 1, c_zhou: 1, c_ye: 1 };
function rtTownBaseUrl() {
  var h = (typeof location !== "undefined" && location && location.hostname) ? String(location.hostname).toLowerCase() : "";
  return (h === "valege.cc.cd" || h.endsWith(".valege.cc.cd")) ? "https://town.valege.cc.cd/" : "../town/";
}
function linkifyTownTokens(raw) {
  var safe = esc(raw == null ? "" : raw);
  var base = rtTownBaseUrl();
  return safe.replace(/\b(n_(?:plaza|pump|gen|granary|bridge|ford|house_[abc]|mill)|c_(?:chen|lin|su|zhou|ye))\b/g, function(tok) {
    if (RT_TOWN_NODES[tok]) return '<a class="rt-deeplink" href="' + base + '?node=' + encodeURIComponent(tok) + '">' + tok + '</a>';
    if (RT_TOWN_CHARS[tok]) return '<a class="rt-deeplink rt-deeplink-char" href="' + base + '?char=' + encodeURIComponent(tok) + '">' + tok + '</a>';
    return tok;
  });
}
