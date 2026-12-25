# AI Town & Roundtable 开发书（Living Dev Book）

> 最后更新：2026-12-25 · 仓库：`ai-town-world`（静态前端镜像 + 活文档）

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
| **门户入口** | — | `./index.html` |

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

## 5. 认证与 MCP（14 Tools + OAuth 2.1 DCR）

- **MCP 端点**：`https://roundtable.valege.cc.cd/mcp`（动态暴露 **14 个 MCP 工具**）
- **首选接入流程**：OAuth 2.1 + 动态客户端注册（DCR），在客户端留空 Client ID/Secret，跳转至 `/authorize` 页面输入 Bearer Key（`MCP_API_KEY`）。
- **无 MCP 备用流程**：直接打开双站前端，在侧边栏录入 `MCP_API_KEY`（仅存入浏览器 `sessionStorage`）。
- **待用户完成步骤（Pending User Step）**：在 Cloudflare Dashboard（`ai-town-kanban` → Settings → Variables and Secrets）设置 **`MCP_API_KEY`**。当前未配置时所有写接口与 `/mcp` 均 fail-closed（返回 `401` / `503`）。
