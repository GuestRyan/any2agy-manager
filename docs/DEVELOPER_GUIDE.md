# any2agy-manager 开发者指南

> 版本 `1.3.0` | Node.js `>=20` | 零第三方依赖

本文件承接原 README 中面向开发者的详细说明：目录结构、HTTP 接口、生命周期事件、面板清单示例、第三方样式对接与测试部署。

## 目录结构

```text
plugin.json                        插件清单（name=any2agy-manager）
package.json                       包定义（npm test）
sidecars/native-panels/            常驻后台服务入口与配置
lib/                               注册表、进程池、回环 HTTP、CDP 注入与协议桥
docs/PANEL_STYLE_SPEC.md           统一面板视觉规范（TCB Style S19）、变量与侧栏隔离规范
docs/ARCHITECTURE.md               架构组成与 v1.2.0 改名/兼容说明
examples/panel-starter/            零依赖参考面板模板（native-panel.json + app.html）
skills/dsh2agy-migrate/SKILL.md    DSH → AGY 四阶段迁移 Skill
assets/                            插件与后备面板图标、离线字体
tests/                             单元、集成与 Chromium E2E 测试
```

## 常用 HTTP 接口（仅监听 `127.0.0.1`，需 `?token=`）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/healthz` | 宿主与进程池健康状态（`service` 为 `any2agy-manager`） |
| `GET` | `/api/panels` | 列出已发现面板及公开状态 |
| `GET` | `/api/panels/:id/status` | 查询单个面板状态 |
| `POST` | `/api/panels/:id/refresh` | 刷新面板快照 / HTML |
| `POST` | `/api/bridge` | 转发 MCP App JSON-RPC 调用 |
| `GET` | `/panel/:id` | 返回注入宿主桥脚本的回环 HTML iframe |
| `GET` | `/api/interfaces` | 查询宿主版本、接口、模式与预留钩子 |
| `POST` | `/api/registry/rescan` | 立即重扫插件目录并热更新 |
| `POST` | `/api/reload` | 触发热重载（`mode`: `plugins` / `page` / `app`，支持页面 `?token=` 或 `reload-bridge.json` Bearer 令牌） |
| `GET` / `POST` / `DELETE` | `/api/reload/schedule` | 查询、预约或取消无活跃对话自动重载/重启（仅限回环 `LS` 地址，令牌仅存内存） |
| `GET` / `PUT` | `/api/config` | 读取或更新宿主配置（含 `titlebarReload` 与 `autoResumeOnWeeklyReset` 开关） |
| `GET` | `/api/auto-resume` | 读取周额度重置自动续跑状态摘要 |
| `POST` | `/api/auto-resume/report` | 上报触发额度限制的会话任务 |
| `POST` | `/api/auto-resume/ack` | 确认自动续跑执行结果 |
| `POST` | `/api/auto-resume/trigger` | 立即执行一次周额度与转录扫描检测 |
| `POST` | `/api/auto-resume/quota-push` | 接收渲染层推送的额度快照并触发检测 |
| `POST` / `GET` | `/api/events/:hook` | 生命周期事件总线（`onPilotDispatch` 等），支持专用 Bearer 令牌与 `?token=` 鉴权 |
| `GET` | `/api/events` | 读取全部生命周期事件最新状态 |
| `GET` | `/host/settings` | 宿主内建「原生管理器」界面（`TCB Style S19`，单焦点主卡、`data-motion` 与 `--motion-scale`） |

支持钩子：`onContextChange`、`onQuotaReset`、`onSessionStart`、`onThemeChange`、`onCostTick`、`onBranchChange`、`onPilotDispatch`。

无活跃对话自动重载/重启 CLI：`node scripts/reload-cli.mjs <check|schedule|reload|status|cancel>`（`--mode plugins|page|app`、`--settle-sec`、`--timeout-sec`、`--wait-ready`、`--force`）。`page` 与 `app` 模式的 `reload` 默认先通过 `ConversationService` 核验活跃对话（含近期子会话），存在活跃会话或无法核验时拒绝执行并返回退出码 `2`。

## 面板清单示例（`native-panel.json`）

```json
{
  "schemaVersion": 1,
  "id": "demo",
  "title": "示例面板",
  "order": 40,
  "icon": "assets/logo.svg",
  "capabilities": ["mcp-app", "shared-bridge"],
  "integration": {
    "dshPlugin": "dsh-demo",
    "mode": "hybrid",
    "minNode": ">=20",
    "dataDir": "~/.gemini/antigravity/plugin_data/dsh2agy-demo",
    "reservedHooks": ["onSessionStart", "onThemeChange"]
  },
  "mcp": {
    "command": "node",
    "args": ["dist/mcp-server.mjs"],
    "env": {}
  },
  "panel": {
    "resourceUri": "ui://demo/app.html",
    "resourceUriFallback": null,
    "initTool": "demo_open_ui",
    "initArgs": {},
    "mood": "blue",
    "styleSpec": "tcb-style-s19",
    "bridgeFile": "~/.gemini/antigravity/plugin_data/dsh2agy-demo/native-bridge.json"
  }
}
```

## 第三方开发者样式对接

无需独立安装样式包。直接复制 `examples/panel-starter/` 下的 `native-panel.json` 与 `app.html` 到你的插件目录，并对照 [PANEL_STYLE_SPEC.md](PANEL_STYLE_SPEC.md) 配置 `mood`、使用 `.tcb-*` / `.dsnp-*` 语义类与 CSS 变量即可获得统一的离线字体、深浅主题与三层玻璃材质。动效通过根元素 `data-motion="full|subtle|off"` 与 `--motion-scale` 统一控制，不使用浏览器媒体查询门控。

## 测试与部署

```bash
npm test
```

将插件目录（排除 `.git`、`.mcp-trash`、`node_modules`，按需排除 `tests`）同步到 `~/.gemini/config/plugins/any2agy-manager` 即可加载。旧目录名 `dsh2agy-native-panels` 保留只读兼容：`event-bus` 同步写入新路径 `~/.gemini/antigravity/plugin_data/any2agy-manager/event-bridge.json` 并双写旧路径 `dsh2agy-native-panels/event-bridge.json`；`dsh2agy-xiaojiang/lib/pilot-events.mjs` 与 `agy-dsh-pilot/src/panel-events.mjs` 优先读取新路径，不存在时回退旧路径。插件自身发现与更新同时识别新旧名字（`SELF_PLUGIN_IDS`），托管插件匹配规则为 `*2agy-*`。
