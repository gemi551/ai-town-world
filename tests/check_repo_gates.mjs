// Zero-dependency engineering gate for gemi551/ai-town-world
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.argv[2] ? path.resolve(process.argv[2]) : process.cwd();
const MAX_BYTES = 25600;
const CHAR_SECRET_ALLOW = new Set([
  "tests/validate_world.mjs",
  "tests/check_repo_gates.mjs",
  "town/snapshots.js",
  "town/panels.js",
  "town/fx.js",
  "roundtable/utils.js",
]);
const SECRET_PATTERNS = [
  /MCP_API_KEY\s*=\s*['"][^'"]+['"]/,
  /\bsk-[A-Za-z0-9]{20,}\b/,
  /\bghp_[A-Za-z0-9]{20,}\b/,
  /\bAKIA[0-9A-Z]{16}\b/,
];
const CTRL_RE = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/;
const ONCLICK_RE = /\bonclick\s*=/i;
const BARE_API_RE = /\b(?:fetch|fetchWithTimeout|apiPost)\s*\(\s*['"]\/api\/|(?:href|src)\s*=\s*['"]\/api\//;
const LOCAL_REF_RE = /<(?:script[^>]+src|link[^>]+href)\s*=\s*['"]([^'"]+)['"]/gi;

function collectTargets() {
  const out = [];
  const topHtml = path.join(ROOT, "index.html");
  if (fs.existsSync(topHtml)) out.push("index.html");
  for (const dir of ["town", "roundtable"]) {
    const full = path.join(ROOT, dir);
    if (!fs.existsSync(full)) continue;
    for (const ent of fs.readdirSync(full, { withFileTypes: true })) {
      if (ent.isFile()) out.push(path.join(dir, ent.name).replace(/\\/g, "/"));
    }
  }
  return out.sort();
}

function collectJsFiles(dir, base = dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === ".git" || ent.name === "node_modules") continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) collectJsFiles(full, base, out);
    else if (/\.(?:js|mjs)$/i.test(ent.name)) out.push(path.relative(base, full).replace(/\\/g, "/"));
  }
  return out.sort();
}

const files = collectTargets();
const jsFiles = collectJsFiles(ROOT);
const failures = [];
let checked = 0;
let syntaxChecked = 0;

if (!files.length) failures.push(`no target files found under ${ROOT}`);

for (const rel of files) {
  const abs = path.join(ROOT, rel);
  const buf = fs.readFileSync(abs);
  const text = buf.toString("utf8");
  checked++;

  if (buf.length > MAX_BYTES) failures.push(`[size] ${rel}: ${buf.length} B > ${MAX_BYTES} B`);
  if (CTRL_RE.test(text)) failures.push(`[ctrl] ${rel}: contains stray control character`);
  if (ONCLICK_RE.test(text)) failures.push(`[onclick] ${rel}: contains inline onclick=`);
  if (BARE_API_RE.test(text)) failures.push(`[bare_api] ${rel}: contains bare relative /api/ call`);
  for (const re of SECRET_PATTERNS) {
    if (re.test(text)) failures.push(`[secret] ${rel}: matched secret pattern ${re}`);
  }
  if (!CHAR_SECRET_ALLOW.has(rel) && /char_secrets?/i.test(text)) {
    failures.push(`[char_secrets] ${rel}: unexpected char_secret(s) reference`);
  }
  if (rel.endsWith(".html")) {
    let m;
    LOCAL_REF_RE.lastIndex = 0;
    while ((m = LOCAL_REF_RE.exec(text)) !== null) {
      const raw = m[1].trim();
      if (!raw || /^(?:https?:|\/\/|data:|#)/i.test(raw)) continue;
      const clean = raw.split(/[?#]/)[0];
      if (!clean) continue;
      const resolved = clean.startsWith("/")
        ? path.join(ROOT, clean.slice(1))
        : path.resolve(path.dirname(abs), clean);
      if (!fs.existsSync(resolved)) failures.push(`[ref] ${rel}: broken local path "${raw}"`);
    }
  }
}

for (const rel of jsFiles) {
  syntaxChecked++;
  try {
    execFileSync(process.execPath, ["--check", path.join(ROOT, rel)], { stdio: "pipe" });
  } catch (err) {
    failures.push(`[syntax] ${rel}: ${String(err.stderr || err.message).trim().split("\n")[0]}`);
  }
}


const debatesPath = path.join(ROOT, "roundtable", "debates.json");
if (fs.existsSync(debatesPath)) {
  try {
    const dj = JSON.parse(fs.readFileSync(debatesPath, "utf8"));
    if (!Array.isArray(dj.cards) || !Array.isArray(dj.messages)) {
      failures.push("[debates] roundtable/debates.json must contain cards[] and messages[]");
    }
  } catch (err) {
    failures.push(`[debates] invalid JSON in roundtable/debates.json: ${err.message}`);
  }
}
for (const rtFile of ["roundtable/index.html", "roundtable/app.js", "roundtable/api.js"]) {
  const p = path.join(ROOT, rtFile);
  if (fs.existsSync(p) && /MCP_API_KEY/.test(fs.readFileSync(p, "utf8"))) {
    failures.push(`[no_mcp] ${rtFile}: stale MCP_API_KEY reference`);
  }
}

if (failures.length) {
  console.error(`GATE FAIL (${failures.length} issue(s) across ${checked} file(s), ${syntaxChecked} JS/MJS):`);
  for (const f of failures) console.error("  - " + f);
  process.exit(1);
}
console.log(`GATE PASS: ${checked} file(s) checked, ${syntaxChecked} JS/MJS syntax-checked (size<=${MAX_BYTES}B, ctrl=0, onclick=0, secret=0, bare_api=0, refs=ok)`);
