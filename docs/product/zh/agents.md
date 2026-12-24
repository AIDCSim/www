---
title: Agent 接入与 Rungent 助手
group: Agent 与集成
description: "通过工作台内置 Rungent 智算助手（⌘J）、⌘K 全局搜索、Streamable HTTP MCP（/mcp）、rungent-cli、skill.md 与个人访问令牌驱动 AIDCSim。"
order: 6
---

# Agent 接入与 Rungent 助手

## 基于 Rungent 的 Agent 原生架构

AIDCSim 基于 [rungent](https://rungent.dev) 与带 `x-rungent` 标注的 OpenAPI 3.1 目录（`/api/openapi.json`）构建。工作台内置 AI 助手侧栏、Streamable HTTP MCP 服务、`rungent-cli` 命令行、`/skill.md`、`/llms.txt` 与 `⌘K` 全局搜索共享同一套权限模型：所有操作均严格以当前登录客户账号身份执行，并由服务端校验 Ed25519 签名的 `Rungent-Assertion` 委托断言与防重放令牌。

## 核心接入入口

| 接入面 | 路径 / 快捷键 | 用途说明 |
|---|---|---|
| 工作台内置 AI 助手 | `/app`（`⌘J` / `Ctrl J`） | 自动感知当前屏幕三维数字孪生与仿真参数，支持文档引用 `[n]` 与写操作审批卡片 |
| 全局联合搜索 | `/app`（`⌘K` / `Ctrl K`） | 跨已保存方案、预设场景、GPU 架构、仿真视图与技术文档秒级检索跳转 |
| Streamable HTTP MCP | `https://aidcsim.com/mcp` | 使用个人访问令牌将 Claude Code、Cursor、Codex 等编码/科研 Agent 直接接入 |
| 命令行工具 CLI | `npx @rungent/cli login https://aidcsim.com` | 在终端与自动化脚本中运行耦合仿真、容量寻优与方案管理 |
| 动态 Agent Skill | `/skill.md` | 动态生成技能定义（携带 Bearer 令牌时输出当前租户完整可用工具清单） |
| 索引与全量语料 | `/llms.txt` · `/llms-full.txt` | 机器可读站点导航索引及全量中英文技术文档拼接纯文本 |
| 委托验签公钥集 | `/.well-known/rungent-keys.json` | 用于核验 `Rungent-Assertion` 请求签名与防篡改的 Ed25519 JWK 公钥 |

## 连接外部 Agent（MCP 与 CLI）

1. 在 `/login/` 登录客户账号并进入 `/app` 仿真工作台。
2. 打开右侧 AI 助手侧栏（`⌘J` / `Ctrl J`），点击顶部 **接入（Connect）** 按钮。
3. 生成个人访问令牌（`aidcsim_pat_...`），即可一键接入主流 Agent 与 CLI：

```bash
# Claude Code / Streamable HTTP MCP 接入
claude mcp add --transport http aidcsim https://aidcsim.com/mcp \
  --header "Authorization: Bearer aidcsim_pat_<您的令牌>"

# 终端 CLI (@rungent/cli) 登录与调用
npx @rungent/cli login https://aidcsim.com
rungent-cli preset list
rungent-cli sim run --preset-id changzhou_7_5mw_green
rungent-cli sim sizing --grid-points 7
```

> 如尚未开通企业专属工作台账号，请前往[申请开通](/apply/)提交规划算力规模与区域电网场景需求。

## HushSign 硬件根登录与 PAT 零明文托管

AIDCSim 原生集成 [HushSign](https://hushsign.com)（Apple Secure Enclave 硬件根身份与密钥保险库），提供免密生物识别登录与 Agent 令牌零暴露托管：

- **Sign in with HushSign（标准 OIDC 1.0 + PKCE）**：在 `/login/` 点击 **使用 HushSign 硬件登录**，即可使用 Mac Touch ID / Passkey 或手机扫码 Face ID 直接登录已开通的企业专属工作台。
- **个人访问令牌硬件托管（`hs://` 句柄）**：将工作台签发的 `aidcsim_pat_...` 令牌存入本机 HushSign 安全隔区（如 `hs://aidcsim_pat`），让 Claude Code、Cursor 与 `@rungent/cli` 调用 `/mcp` 时全程不在终端或配置文件落盘明文令牌。

## 开放操作目录（x-rungent）

所有工具严格隔离在当前登录租户的工作台作用域内；凡涉及写操作（`create`、`update`、`delete`）均强制弹出确认卡片或交互审批，未经用户批准不会修改任何数据：

| 操作名称 | HTTP 路由 | 类型 | CLI 命令 | 功能说明 |
|---|---|---|---|---|
| `whoami` | `GET /api/identity` | `read` | — | 解析当前登录用户、所属客户租户与语言偏好 |
| `search_workspace` | `GET /api/search` | `read` | `search <q>` | 检索已保存方案、工程预设、GPU 硬件、视图与合规政策 |
| `list_presets` | `GET /api/presets` | `read` | `preset list` | 列出当前租户工程场景预设及 GPU 集群硬件热力学画像 |
| `get_research_catalog` | `GET /api/research` | `read` | `research list` | 读取 650号文、GB/T 2589 政策红线、耦合方程与开源对标基准 |
| `run_simulation` | `POST /api/simulate` | `read` | `sim run` | 执行 15 分钟典型日、8,760h 全年合规与 1Hz 秒级瞬态联合仿真 |
| `optimize_pv_bess_sizing` | `POST /api/optimize-sizing` | `read` | `sim sizing` | 执行全年 8,760h 光伏 × 储能容量扫描，定位满足 650号文最低 LCOE 配比 |
| `generate_feasibility_report` | `POST /api/export/report` | `read` | `sim report` | 生成结构化 Markdown 可研论证、两高能评与绿电直连校核报告 |
| `list_saved_scenarios` | `GET /api/scenarios` | `read` | `scenario list` | 列出工作台已保存仿真方案及 PUE、绿电占比、LCOE 核心指标 |
| `get_saved_scenario` | `GET /api/scenarios/{scenario_id}` | `read` | `scenario get` | 按 ID 或方案名称读取已保存方案的完整参数与 KPI 明细 |
| `save_scenario` | `POST /api/scenarios` | `create` | `scenario save` | 保存命名仿真方案与 KPI 快照并联动打开（需用户确认） |
| `update_scenario` | `PATCH /api/scenarios/{scenario_id}` | `update` | `scenario update` | 更新已保存方案名称、备注或仿真参数并重算指标（需用户确认） |
| `delete_scenario` | `DELETE /api/scenarios/{scenario_id}` | `delete` | `scenario delete` | 从工作台删除指定已保存方案（高风险操作，需用户确认） |
