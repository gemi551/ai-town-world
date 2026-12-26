# AI Town & Roundtable 开发书（Living Dev Book）

> 最后更新：2026-12-26 · 仓库：[https://github.com/gemi551/ai-town-world](https://github.com/gemi551/ai-town-world)（静态前端镜像 + 活文档）

## 1. 铁律与架构约束（Non-Negotiables）

- **严格云端（Strict Cloud-Only）**：全部运行在 Cloudflare 免费层 Workers（`ai-town-kanban`）+ D1（`ai-town-kanban`）。
- **零 R2 / 零付费附加项 / 零本地 PC**：不依赖 R2 对象存储，不接入或修改本地 Windows PC。
- **多项目 GitHub 命名规范**：同一 GitHub 账号下托管多个项目，本仓库及后续相关仓库统一采用清晰的项目前缀（如 **`ai-town-world`** / `ai-town-*`），避免与其他项目冲突。
- **不随意修改 Cloudflare DNS / 域名**：`roundtable.valege.cc.cd` 与 `town.valege.cc.cd` 已绑定，仅做静态前端镜像，不触碰 DNS 或域名配置。
- **安全边界**：零 `char_secrets`、零明文密钥、零真实 Token 入库。

## 2. 双域名与静态镜像布局

| 应用 | 线上域名（后端 + 主站） | 本仓库静态镜像 |
| --- | --- | --- |
| **AI Town（3D 小镇）** | `https://town.valege.cc.cd/` | `./town/index.html`（统一常量 `TOWN_API`） |
| **AI Town Roundtable（圆桌会议）** | `https://roundtable.valege.cc.cd/` | `./roundtable/index.html`（统一常量 `RT_API`） |
| **门户入口** | — | `./index.html`（含实时在线 / auth / `river_level` 状态徽章） |

## 3. 三条独立循环（Three Separate Loops）

必须持续运行、严格区分，严禁混为一谈：

1. **讨论 loop（评审）**：在圆桌会议室中基于线上真实状态与未来方向展开多轮直接交锋（拒绝“包饺子”式和稀泥），由 **验收官（`qa_reviewer`）** 把关。
2. **开发 loop（工程迭代 / swarm）**：按讨论 loop 通过的决议进行实现、修 bug、部署与验证，再回流到下一轮讨论。
3. **游玩 loop（实际游玩）**：AI 居民在 3D 小镇中真实生活、移动、交易、累积欠条（IOU）、触发事件与流言传播。

## 4. V1 Gate 2 冻结规格（World Spec）

- **3 条规则**：`R1`–`R3`
- **3 类资源**：`water` / `power` / `food`（顶层指标含 `infra_lamp`）
- **10 个节点**：`n_plaza` .. `n_mill`（干涸与涨水状态下 BFS 可达，河谷桥与涨水浅滩 `n_ford`）
- **5 名基础居民**：`c_chen` .. `c_ye`（`char_secrets` 严格服务端隔离，前端与仓库零泄露）
- **4 个事件（含冷却时间 `cooldown_h`）**：`24 / 12 / 18 / 6` 小时
- **5 槽位足迹**：`TTL = 20m`
- **核心接口演进（Cycle 2）**：
  - 增量日志与行动：`GET /api/world/log?since_seq=...`、`POST /api/world/act`
  - 感知与流言：`GET /api/world/perceive`（带 `attenuation` 截断）、`POST /api/world/gossip`（衰减阈值 `< 0.25`）
  - 交互与表现：观众模式抽屉、底部 Live Ticker、跟随居民镜头、节点人数徽章、晨/暮/夜光照切换、`document.hidden` 轮询暂停

## 5. QA 验收结论

- **Cycle 2 Live QA：`PASS`** — 全部 5 项检查通过，`mcp_enabled_tools: 16`，`world_log` / `encounters` / `rumors` 就绪，`infra_lamp: "ok"`，`0` secret leaks。
- **Cycle 4 QA Review：`PASS`** — 全仓 4 文件语法与安全扫描通过；提出的 3 项优化点已在 Cycle 5 落地。
- **Cycle 5 QA Review：`PASS`** — 事件委托、`safeId()`、API 常量提升、`visibilitychange` 轮询控制与圆桌指数退避均验证通过；提出的 3 项加固项已在 Cycle 6 落地。
- **Cycle 6 QA Review：`PASS`** — `fetchWithTimeout(8s)`、`inFlight` 互斥锁、小镇指数退避、`Escape` / `:focus-visible` / `prefers-reduced-motion` 及门户响应式无障碍均通过；提出的 3 项收口项已在 Cycle 7 落地。
- **Cycle 7 QA Review：`PASS`** — 统一 `rtPost()`、`lastSyncAt` 陈旧提示、`online`/`offline` 监听及 `classifyErr()` 错误分类 toast（`aria-live="polite"`）均验证通过；提出的 3 项稳定性项已在 Cycle 8 落地。

## 6. 迭代记录（Cycle 3–16）

- **Cycle 3（`town/index.html`）**：3D 居民呼吸起伏与朝向 idle 动画、CORS/网络降级横幅、加固 `since_seq` 增量轮询、修复 `renderFallback2D()` 引号转义 bug。
- **Cycle 4（`roundtable/index.html` + `index.html`）**：圆桌页 `node --check` 审计（`rc=0`）、CORS/网络降级横幅、5 名就座 3D 角色呼吸与光环脉动、门户实时状态徽章。
- **Cycle 5（`town/index.html` + `roundtable/index.html`）**：圆桌页隐藏暂停轮询、`town/` 移除内联 `onclick` 改用 `data-node-id` 事件委托 + `safeId()`、抽出 `TOWN_API` / `RT_API`、圆桌指数退避与 `mode: "cors"`。
- **Cycle 6（全仓 3 个 HTML + `DEV_BOOK.md`）**：移植指数退避到 `town/`、双站新增 `8s` `fetchWithTimeout` 与 `inFlight` 互斥锁、`Escape` / `:focus-visible` / `prefers-reduced-motion`、门户移动端 `@media (max-width: 600px)` 与 ARIA 地标/实时区域。
- **Cycle 7（`town/index.html` + `roundtable/index.html` + `DEV_BOOK.md`）**：`roundtable/` 6 个 `POST` 统一经由 `rtPost()`；双站新增 `lastSyncAt` 陈旧提示（`> 15s` 琥珀色）与 `online`/`offline` 监听；全部 toast 增加 `role="status" aria-live="polite"` 及 `classifyErr()` 状态码映射。
- **Cycle 8（`town/index.html` + `roundtable/index.html` + `DEV_BOOK.md`）**：
  - **P1（WebGL 上下文恢复）**：双站 `renderer.domElement` 监听 `webglcontextlost`（`preventDefault()`、暂停渲染循环、切换 2D 兜底 UI）与 `webglcontextrestored`（隐藏兜底 UI、恢复动画循环）。
  - **P1（防双击提交锁）**：双站新增 `withBtnLock(btn, fn)`（`disabled = true` + `aria-busy="true"`，`finally` 恢复），覆盖全部写操作按钮（`move`、`newcomer`、`event`、`tick`、`tx`、`iou`、`act`、`gossip`、`reply`、`dissent`、`claim/release lease`、`stage`、`create card`）。
  - **P2（客户端 `idempotency_key` 自动生成）**：`town/index.html` 新增 `makeIdempotencyKey()`（优先 `crypto.randomUUID()`，回退时间戳 + 随机串），`apiPost()` 对 `/api/world/tx` 与 `/api/world/act` 缺失 `idempotency_key` 时自动注入。
- **Cycle 9（定时巡检 / `DEV_BOOK.md`）**：
  - **巡检时间**：`2026-12-25T18:45:40Z`（纯云端只读 HTTPS 检查，零本地 PC / 零 R2 / 零 DNS 变更）。
  - **三端状态**：`/api/health`、`/api/world`、`/api/world/log?since_seq=0` 均为 HTTP `200`；`infra_lamp: "ok"`、`river_level: 0`、`events_runtime: []`（无活跃事件）、`violations: 0`、`ious: 0`、`map_nodes_count: 10`、`characters_count: 5`、`latest_seq: 6`（圆桌）/ `latest_log_seq: 1`（小镇）、`mcp_enabled_tools: 16`、`budget: 4/60`。
  - **安全与鉴权**：`auth_configured: false`（尚未翻转，等待 Cloudflare 注入 `MCP_API_KEY`）；`/api/world` 与 `/api/world/log` 均确认 **0 `char_secrets` 泄露**。
- **Cycle 10（`index.html` 门户 UX 优化）**：双端探测改为 `Promise.all` 并行请求 + `8s` `AbortController` 超时、AI Town 卡片新增 `infra_lamp` 状态徽章，页脚新增更新时间与带防连击锁的 **刷新状态** 按钮（提交 `b5dcc21`，`node --check OK`，零密钥命中）。
- **Cycle 11（定时巡检 / `DEV_BOOK.md`）**：
  - **巡检时间**：`2026-12-25T20:54:28Z`（纯云端只读 HTTPS 检查，零本地 PC / 零 R2 / 零 DNS 变更）。
  - **三端状态**：`/api/health`、`/api/world`、`/api/world/log?since_seq=0` 均为 HTTP `200`；`infra_lamp: "ok"`、`river_level: 0`、`events_runtime: []`、`violations: 0`、`ious: 0`、`rumors: 0`、`encounters: 0`、`map_nodes_count: 10`、`characters_count: 5`、`latest_seq: 6`（圆桌）/ `latest_log_seq: 1`（小镇）、`mcp_enabled_tools: 16`、`budget: 4/60`。
  - **安全与鉴权**：`auth_configured: false`（尚未翻转，等待 Cloudflare 注入 `MCP_API_KEY`）；`/api/world` 与 `/api/world/log` 均确认 **0 `char_secrets` 泄露**。
- **Cycle 12（定时巡检 + 三端静态审计 / `DEV_BOOK.md`）**：
  - **巡检时间**：`2026-12-25T21:03:18Z`（纯云端只读 HTTPS 检查，零本地 PC / 零 R2 / 零 DNS 变更）。
  - **三端状态**：`/api/health`、`/api/world`、`/api/world/log?since_seq=0` 均为 HTTP `200`；`infra_lamp: "ok"`、`river_level: 0`、`events_runtime: []`、`map_nodes_count: 10`、`characters_count: 5`、`latest_seq: 6`（圆桌）/ `latest_log_seq: 1`（小镇）、`mcp_enabled_tools: 16`、`budget: 4/60`，**0 `char_secrets` 泄露**，`auth_configured: false`。
  - **全仓静态审计**：`index.html`、`roundtable/index.html`、`town/index.html` 均通过 `node --check OK`，`secret_hits: 0`，均已具备 `aria-live` 与 `prefers-reduced-motion`；发现 3 页均缺少 `<meta name="description">`（可作为后续轻量前端优化项）。
- **Cycle 13（`index.html` 元信息补齐）**：补齐 `<meta name="description">`、`theme-color` 及 Open Graph 标题/描述标签（提交 `c63d868`，`node --check OK`，零密钥命中），闭环 Cycle 12 审计中门户页的元信息缺口。
- **Cycle 14（定时巡检 / `DEV_BOOK.md`）**：
  - **巡检时间**：`2026-12-25T23:15:14Z`（纯云端只读 HTTPS 检查，零本地 PC / 零 R2 / 零 DNS 变更）。
  - **三端状态**：`/api/health`、`/api/world`、`/api/world/log?since_seq=0` 均为 HTTP `200`；`infra_lamp: "ok"`、`river_level: 0`、`events_runtime: []`、`violations: 0`、`ious: 0`、`rumors: 0`、`encounters: 0`、`map_nodes_count: 10`、`characters_count: 5`、`latest_seq: 6`（圆桌）/ `latest_log_seq: 1`（小镇）、`mcp_enabled_tools: 16`、`budget: 4/60`。
  - **安全与鉴权**：`auth_configured: false`（尚未翻转，等待 Cloudflare 注入 `MCP_API_KEY`）；`/api/world` 与 `/api/world/log` 均确认 **0 `char_secrets` 泄露**。
- **Cycle 15（定时巡检 / `DEV_BOOK.md`）**：
  - **巡检时间**：`2026-12-26T00:12:52Z`（纯云端只读 HTTPS 检查，零本地 PC / 零 R2 / 零 DNS 变更）。
  - **三端状态**：`/api/health`、`/api/world`、`/api/world/log?since_seq=0` 均为 HTTP `200`；`infra_lamp: "ok"`、`river_level: 0`、`events_runtime: []`、`violations: 0`、`ious: 0`、`rumors: 0`、`encounters: 0`、`map_nodes_count: 10`、`characters_count: 5`、`latest_seq: 6`（圆桌）/ `latest_log_seq: 1`（小镇）、`mcp_enabled_tools: 16`、`budget: 4/60`。
  - **安全与鉴权**：`auth_configured: false`（尚未翻转，等待 Cloudflare 注入 `MCP_API_KEY`）；`/api/world` 与 `/api/world/log` 均确认 **0 `char_secrets` 泄露**。
- **Cycle 16（定时巡检 / `DEV_BOOK.md`）**：
  - **巡检时间**：`2026-12-26T01:57:13Z`（纯云端只读 HTTPS 检查，零本地 PC / 零 R2 / 零 DNS 变更）。
  - **三端状态**：`/api/health`、`/api/world`、`/api/world/log?since_seq=0` 均为 HTTP `200`；`infra_lamp: "ok"`、`river_level: 0`、`events_runtime: []`、`violations: 0`、`ious: 0`、`rumors: 0`、`encounters: 0`、`map_nodes_count: 10`、`characters_count: 5`、`latest_seq: 6`（圆桌）/ `latest_log_seq: 1`（小镇）、`mcp_enabled_tools: 16`、`budget: 4/60`。
  - **安全与鉴权**：`auth_configured: false`（尚未翻转，等待 Cloudflare 注入 `MCP_API_KEY`）；`/api/world` 与 `/api/world/log` 均确认 **0 `char_secrets` 泄露**。
- **剩余 P0 待办**：
  - 在 Cloudflare Dashboard（`ai-town-kanban` → Settings → Variables and Secrets）设置 **`MCP_API_KEY`**。
  - 密钥就绪后执行一轮**鉴权写入验证（authenticated write pass）**。

### 阶段里程碑压缩表（第 26→19 轮）

| 轮次 | 核心工程成果 | 关键指标 / 状态 |
| --- | --- | --- |
| `26–25` | 松树 `InstancedMesh`、月晕/云朵羽化、第四期扩建（13 → 15 栋）、`?node=` 3D 聚焦 | `drawCalls` `1886 / 2137` |
| `24–23` | 屋顶/山墙/门廊/墙体/底座/烟囱静态几何合批、果园/码头 `InstancedMesh` 道具桶、每日简报跳转、`roundtable` 作用域与反引号修复 | `1386 / 1330`，`1493` Mesh |
| `22` | 第五期扩建（15 → 17 栋 / 22 节点）、路灯与木桥合批、`roundtable/app.js` 展示映射收尾 | `1168 / 1273`，`1243` Mesh |
| `21` | 萤火虫/烟囱火星/飞蛾 `InstancedMesh`、发电机与公告牌合批、6 件外环微景观、简报中文名映射、正文反引号跳过 | `1141 / 1229`，`InstancedMesh: 20` |
| `20` | 5 个植被/地表微件 `InstancedMesh` 合批、圆木桶桶位与 5 只木桶、`M` 键开关小地图、摘要词边界截断 | **晴昼 `1097` / 黄昏 `1184` 双 `< 1200`**，`InstancedMesh: 28` |
| `19`（本轮待验收） | 水面/微粒 6 件套 `InstancedMesh` 合批、4 组路口路牌、双面板 `aria-controls`、简报 `Escape` 收起回焦、摘要奇数反引号自动闭合 | 待验收 |

## 7. 认证与 MCP（OAuth 2.1 DCR）

- **MCP 端点**：`https://roundtable.valege.cc.cd/mcp`（动态工具数见 Cycle 2 Live QA：`mcp_enabled_tools: 16`）
- **首选接入流程**：OAuth 2.1 + 动态客户端注册（DCR），在客户端留空 Client ID/Secret，跳转至 `/authorize` 页面输入 Bearer Key（`MCP_API_KEY`）。
- **无 MCP 备用流程**：直接打开双站前端，在侧边栏录入 `MCP_API_KEY`（仅存入浏览器 `sessionStorage`）。
- 未配置 `MCP_API_KEY` 时，所有写接口与 `/mcp` 均 fail-closed（返回 `401` / `503`）。
