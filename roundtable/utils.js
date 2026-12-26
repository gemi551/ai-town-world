// Roundtable — Status/search filters, keyboard navigation (/, j, k) & Markdown digest export
var rtStatusFilter = "all";
var rtSearchQuery = "";
var rtKbCardIdx = -1;

function parseUtcMs(raw) {
  if (typeof raw === "number" && isFinite(raw)) return raw;
  if (typeof raw !== "string") return NaN;
  var s = raw.trim();
  if (!s) return NaN;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(s)) s = s.replace(" ", "T");
  if (!/[Zz]$|[+-]\d{2}:?\d{2}$/.test(s)) s += "Z";
  return Date.parse(s);
}
if (typeof globalThis !== "undefined") globalThis.parseUtcMs = parseUtcMs;

function rtCardStatusKey(c) {
  if (!c) return "discussing";
  var st = String(c.stage || "").toLowerCase();
  var inCd = parseUtcMs(c.cooldown_until) > Date.now();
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
  if (cur.scrollIntoView) cur.scrollIntoView({ behavior: rm ? "auto" : "smooth", block: "nearest" });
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
    inp.addEventListener("keydown", function(ev){
      if (ev.key !== "Escape") return;
      ev.preventDefault();
      if (inp.value || rtSearchQuery) {
        inp.value = "";
        rtSearchQuery = "";
        rtKbCardIdx = -1;
        if (lastBoardData) renderBoard(lastBoardData);
      }
      inp.blur();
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
  function clipSafe(s, n){ var t = clean(s); if (t.length <= n) return t; var end = n; if (end > 0 && /[a-zA-Z0-9_]/.test(t.charAt(end - 1))) { while (end < t.length && /[a-zA-Z0-9_]/.test(t.charAt(end))) end++; } var o = t.slice(0, end); return (o.match(/`/g) || []).length % 2 === 1 ? o + "`" : o; }
  var out = ["# Roundtable 交锋摘要", "", "> 生成时间：" + new Date().toISOString() + " · 议题 " + cs.length + " · 异议 " + ds.length + " · 最新 seq #" + (typeof lastSeq !== "undefined" ? lastSeq : 0), ""];
  if (!cs.length) { out.push("暂无议题数据（请先刷新同步圆桌）。"); return out.join("\n"); }
  cs.forEach(function(c){
    var ms = ((typeof lastRtBoardMsgs !== "undefined" && lastRtBoardMsgs[c.id]) || []).slice(-3);
    var cds = ds.filter(function(x){ return x.card_id === c.id; });
    var roles = {}; ms.forEach(function(m){ if (m && (m.role || m.author)) roles[m.role || m.author] = 1; });
    out.push("## " + clean(c.id) + " · " + formatTownTokensMd(clean(c.title)));
    out.push("- 阶段：`" + clean(c.stage) + "` · 置信度：`" + clean(c.confidence_label || "unverified") + "` · 回复 " + (c.reply_count || 0) + "/" + (c.max_replies || 30) + (Object.keys(roles).length >= 2 ? " · 席位交锋中" : ""));
    if (cds.length) { out.push("- 未决异议（" + cds.length + "）："); cds.forEach(function(x){ out.push("  - " + clean(x.author) + ": " + formatTownTokensMd(clipSafe(x.content, 120))); }); }
    if (ms.length) { out.push("- 最新发言："); ms.forEach(function(m){ out.push("  - **" + clean(m.author) + "**: " + formatTownTokensMd(clipSafe(m.content, 140))); }); }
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

var RT_TOWN_NODES = {
  n_plaza: "公告广场",
  n_pump: "河畔水泵站",
  n_gen: "山脊发电棚",
  n_granary: "南岸粮仓",
  n_bridge: "窄木桥",
  n_ford: "易淹浅滩",
  n_house_a: "柳影小屋",
  n_house_b: "石台民居",
  n_house_c: "灯巷人家",
  n_mill: "旧山谷磨坊"
};
var RT_TOWN_CHARS = {
  c_chen: "陈工",
  c_lin: "林伯",
  c_su: "苏姨",
  c_zhou: "周账房",
  c_ye: "阿野"
};
var RT_TOWN_TOKEN_RE = null;

function rtEscapeRe(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function rtMergeTokenMap(target, src) {
  if (!src || typeof src !== "object") return;
  var keys = Object.keys(src);
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    if (!k) continue;
    var v = src[k];
    target[k] = (typeof v === "string" && v.trim()) ? v.trim() : k;
  }
}
function rtRebuildTownTokenRe() {
  var g = typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : null);
  if (g) {
    if (g.RT_EXTRA_NODES) rtMergeTokenMap(RT_TOWN_NODES, g.RT_EXTRA_NODES);
    if (g.RT_EXTRA_CHARS) rtMergeTokenMap(RT_TOWN_CHARS, g.RT_EXTRA_CHARS);
  }
  var keys = Object.keys(RT_TOWN_NODES).concat(Object.keys(RT_TOWN_CHARS));
  var uniq = {};
  var list = [];
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    if (!uniq[k]) { uniq[k] = 1; list.push(k); }
  }
  list.sort(function(a, b) { return b.length - a.length; });
  var parts = list.map(rtEscapeRe);
  parts.push("(?:n|c)_[a-zA-Z0-9_]+");
  RT_TOWN_TOKEN_RE = new RegExp("\\b(" + parts.join("|") + ")\\b", "g");
}
function registerTownTokens(nodes, chars) {
  rtMergeTokenMap(RT_TOWN_NODES, nodes);
  rtMergeTokenMap(RT_TOWN_CHARS, chars);
  rtRebuildTownTokenRe();
  return { nodes: RT_TOWN_NODES, chars: RT_TOWN_CHARS };
}
if (typeof globalThis !== "undefined") {
  globalThis.registerTownTokens = registerTownTokens;
}
rtRebuildTownTokenRe();

function rtTownBaseUrl() {
  var h = (typeof location !== "undefined" && location && location.hostname) ? String(location.hostname).toLowerCase() : "";
  return (h === "valege.cc.cd" || h.endsWith(".valege.cc.cd")) ? "https://town.valege.cc.cd/" : "../town/";
}
function linkifyTownTokens(raw) {
  var safe = esc(raw == null ? "" : raw);
  var base = rtTownBaseUrl();
  if (!RT_TOWN_TOKEN_RE) rtRebuildTownTokenRe();
  return safe.split(/(`[^`]*`)/g).map(function(seg, i) {
    if (i % 2 === 1) return seg;
    return seg.replace(RT_TOWN_TOKEN_RE, function(tok) {
      var nodeLabel = RT_TOWN_NODES[tok];
      if (nodeLabel) {
        return '<a class="rt-deeplink" href="' + base + '?node=' + encodeURIComponent(tok) + '" title="' + esc(tok) + '">' + esc(nodeLabel) + '</a>';
      }
      var charLabel = RT_TOWN_CHARS[tok];
      if (charLabel) {
        return '<a class="rt-deeplink rt-deeplink-char" href="' + base + '?char=' + encodeURIComponent(tok) + '" title="' + esc(tok) + '">' + esc(charLabel) + '</a>';
      }
      if (tok.indexOf("n_") === 0) {
        return '<a class="rt-deeplink" href="' + base + '?node=' + encodeURIComponent(tok) + '" title="' + esc(tok) + '">' + esc(tok) + '</a>';
      }
      if (tok.indexOf("c_") === 0) {
        return '<a class="rt-deeplink rt-deeplink-char" href="' + base + '?char=' + encodeURIComponent(tok) + '" title="' + esc(tok) + '">' + esc(tok) + '</a>';
      }
      return tok;
    });
  }).join("");
}

function formatTownTokensMd(raw) {
  var text = String(raw == null ? "" : raw);
  var base = rtTownBaseUrl();
  if (!RT_TOWN_TOKEN_RE) rtRebuildTownTokenRe();
  return text.split(/(`[^`]*`)/g).map(function(seg, i) {
    if (i % 2 === 1) return seg;
    return seg.replace(RT_TOWN_TOKEN_RE, function(tok) {
      var nodeLabel = RT_TOWN_NODES[tok];
      if (nodeLabel) return "[" + nodeLabel + "](" + base + "?node=" + encodeURIComponent(tok) + ")";
      var charLabel = RT_TOWN_CHARS[tok];
      if (charLabel) return "[" + charLabel + "](" + base + "?char=" + encodeURIComponent(tok) + ")";
      if (tok.indexOf("n_") === 0) return "[" + tok + "](" + base + "?node=" + encodeURIComponent(tok) + ")";
      if (tok.indexOf("c_") === 0) return "[" + tok + "](" + base + "?char=" + encodeURIComponent(tok) + ")";
      return tok;
    });
  }).join("");
}
function labelTownTokensText(raw) {
  var text = String(raw == null ? "" : raw);
  if (!RT_TOWN_TOKEN_RE) rtRebuildTownTokenRe();
  return text.split(/(`[^`]*`)/g).map(function(seg, i) {
    if (i % 2 === 1) return seg;
    return seg.replace(RT_TOWN_TOKEN_RE, function(tok) {
      return RT_TOWN_NODES[tok] || RT_TOWN_CHARS[tok] || tok;
    });
  }).join("");
}
if (typeof globalThis !== "undefined") {
  globalThis.formatTownTokensMd = formatTownTokensMd;
  globalThis.labelTownTokensText = labelTownTokensText;
  globalThis.buildRtDigestMd = buildRtDigestMd;
}
