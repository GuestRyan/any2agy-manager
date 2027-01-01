# 原生管理器 (`any2agy-manager`) 使用规则

- 本插件提供无活跃对话保护的热重载与重启命令行工具 `scripts/reload-cli.mjs`（无常驻 MCP，不占空闲上下文）。
- 常用命令（`node "%USERPROFILE%/.gemini/config/plugins/any2agy-manager/scripts/reload-cli.mjs" <子命令>`）：
  - `check`：检查当前所有活跃对话（含近期子会话）与后台服务状态。
  - `schedule --mode <plugins|page|app> --settle-sec 4 --timeout-sec 600 --reason "..."`：交由后台服务在全部对话空闲并稳定后自动执行重载/重启。
  - `reload --mode plugins --now --wait-ready`：立即热重载插件服务并等待新进程就绪（`page`/`app` 默认先核验无活跃对话，有活跃对话时拒绝并退出码 `2`）。
  - `status` / `cancel`：查看或取消等待中的自动重载/重启预约。
- 执行重启前优先使用 `schedule`，严禁在有其他活跃对话时擅自传 `--force`。
- `ANTIGRAVITY_CSRF_TOKEN` 与 `reload-bridge.json` 令牌仅限本机回环内存传递，严禁打印、写入日志或写入磁盘。
