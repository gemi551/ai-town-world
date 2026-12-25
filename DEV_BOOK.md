# AI Town & Roundtable 开发书（Living Dev Book）

> 最后更新：2026-12-25 · 仓库：[https://github.com/gemi551/ai-town-world](https://github.com/gemi551/ai-town-world)（静态前端镜像 + 活文档）

## 1. 铁律与架构约束（Non-Negotiables）

- **严格云端（Strict Cloud-Only）**：全部运行在 Cloudflare 免费层 Workers（`ai-town-kanban`）+ D1（`ai-town-kanban`）。
- **零 R2 / 零付费附加项 / 零本地 PC**：不依赖 R2 对象存储，不接入或修改本地 Windows PC。
- **多项目 GitHub 命名规范**：同一 GitHub 账号下托管多个项目，本仓库及后续相关仓库统一采用清晰的项目前缀（如 **`ai-town-world`** / `ai-town-*`），避免与其他项目冲突。
- **不随意修改 Cloudflare DNS / 域名**：`roundtable.valege.cc.cd` 与 `town.valege.cc.cd` 已绑定，仅做静态前端镜像，不触碰 DNS 或域名配置。
- **安全边界**：零 `char_secrets`、零明文密钥、零真实 Token 入库。

## 2. 双域名与静态镜像布局

| 应用 | 线上域名（后端 + 主站） | 本仓库静态镜像 |
| --- | --- | --- |
| **AI Town（3D 小镇）** | `https://town.valege.cc.cd/` | `./town/index.html`（`/api/*` 指向 `https://town.valege.cc.cd/api/*`） |
| **AI Town Roundtable（圆桌会议）** | `https://roundtable.valege.cc.cd/` | `./roundtable/index.html`（`/api/*` 指向 `https://roundtable.valege.cc.cd/api/*`） |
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

## 5. Cycle 2 Live QA 验收结论：**`PASS`**

- **全部 5 项检查通过**（`PASS`）：
  - **`mcp_enabled_tools: 16`**
  - 核心数据表就绪：**`world_log` / `encounters` / `rumors`**
  - 设施状态：**`infra_lamp: "ok"`**
  - 安全审计：**`0` secret leaks**（零 `char_secrets`、零明文密钥）
- **静态镜像仓库**：[https://github.com/gemi551/ai-town-world](https://github.com/gemi551/ai-town-world)（public，GitHub Pages 就绪）

## 6. 迭代记录（Cycle 3 & Cycle 4）

- **Cycle 3（`town/index.html`）**：
  - 为 5 名 3D 居民增加柔和的呼吸起伏、轻微缩放与朝向/环顾 idle 动画。
  - 增加非侵入式 CORS / 网络异常降级横幅，直链 `https://town.valege.cc.cd/`。
  - 加固 `since_seq` 增量轮询：空 `entries: []` 不破坏 Live Ticker 与已有日志。
  - 修复 2D 降级卡片 `renderFallback2D()` 中的预存引号转义语法错误（`node --check` 通过）。
- **Cycle 4（`roundtable/index.html` + `index.html`）**：
  - 对 `roundtable/index.html` 内联 `<script>` 执行 `node --check` 语法审计（`rc=0`，零语法错误）。
  - 在圆桌页增加可关闭的 CORS / 网络降级横幅（检测 `https://roundtable.valege.cc.cd/api/health`，直链 `https://roundtable.valege.cc.cd/`）。
  - 为圆桌 5 名就座 3D 角色增强呼吸起伏、轻微转头与座位光环脉动呼吸效果。
  - 在门户 `index.html` 增加轻量只读状态徽章（圆桌 `在线 / auth` 与小镇 `在线 / river_level`，CORS 异常优雅降级）。
  - 全仓 4 文件（`index.html`、`town/index.html`、`roundtable/index.html`、`DEV_BOOK.md`）秘密扫描：**`0` leaks**。
- **剩余 P0 待办**：
  - 在 Cloudflare Dashboard（`ai-town-kanban` → Settings → Variables and Secrets）设置 **`MCP_API_KEY`**。
  - 密钥就绪后执行一轮**鉴权写入验证（authenticated write pass）**。

## 7. 认证与 MCP（OAuth 2.1 DCR）

- **MCP 端点**：`https://roundtable.valege.cc.cd/mcp`（动态工具数见上方 Cycle 2 Live QA：`mcp_enabled_tools: 16`）
- **首选接入流程**：OAuth 2.1 + 动态客户端注册（DCR），在客户端留空 Client ID/Secret，跳转至 `/authorize` 页面输入 Bearer Key（`MCP_API_KEY`）。
- **无 MCP 备用流程**：直接打开双站前端，在侧边栏录入 `MCP_API_KEY`（仅存入浏览器 `sessionStorage`）。
- 未配置 `MCP_API_KEY` 时，所有写接口与 `/mcp` 均 fail-closed（返回 `401` / `503`）。
