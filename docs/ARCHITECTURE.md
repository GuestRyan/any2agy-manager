# 原生管理器架构与 v1.2.0 迁移说明

## 架构组成

- **宿主机（sidecars/native-panels + lib）**：常驻 Node 进程，负责插件目录扫描、面板发现（声明式 `native-panel.json` 与内建兼容定义）、MCP 进程池、回环 HTTP 服务、CDP 注入与原生设置窗口接管。
- **数据传输**：优先复用上游共享 HTTP 桥（`native-bridge.json`），不可用时回退私有 stdio 子进程。
- **界面层**：`lib/host-settings-page.mjs` 与 `lib/ui-protocol.mjs` 输出内建「原生管理器」界面，统一使用 TCB_Style_S1 语义类、离线字体与 6 色 Mood；通过根元素 `data-motion` 与 CSS 变量 `--motion-scale` 控制动效。
- **事件总线**：`lib/event-bus.mjs` 持久化生命周期事件，发布方写入 `event-bridge.json` 并向消费方提供钩子。

## v1.2.0 改名与兼容

| 项目 | 旧值（1.1.x） | 新值（1.2.0） |
| --- | --- | --- |
| 插件名 / 包名 | `dsh2agy-native-panels` | `any2agy-manager` |
| 显示名 | 原生面板宿主 / 面板设置 | 原生管理器 |
| 插件数据目录 | `~/.gemini/antigravity/plugin_data/dsh2agy-native-panels` | `~/.gemini/antigravity/plugin_data/any2agy-manager` |
| 安装目录 | `~/.gemini/config/plugins/dsh2agy-native-panels` | `~/.gemini/config/plugins/any2agy-manager` |

- 事件桥主写新路径并双写旧路径，旧消费端仍可读取；读取端按「新路径优先、旧路径回退」解析。
- 插件更新器保留旧来源键并新增 `any2agy-manager`，`*2agy-*` 匹配规则同时识别新旧名字；`SELF_PLUGIN_IDS` 用于自更新判定。
- 旧安装目录升级前应先备份到 `D:\Code\backup\`，再同步新目录；不改动旧目录可见状态，由新目录接管加载。
- 瞬态与动态动效统一改用 `html[data-motion="full|subtle|off"]` 与 `--motion-scale`，清理残留的浏览器媒体查询。
