# any2agy-manager（原生管理器）

> 版本 `1.3.0` | Node.js `>=20` | 零第三方依赖

Antigravity 原生管理器：把本机 MCP App（如 Agy-DSH通信、记忆库、小江挂件）从远程沙箱搬到本机回环页面，预热后台服务，并在主窗口提供统一的侧栏入口、设置页与插件管理。

## 核心功能

- 自动发现本机插件目录里的面板清单，未提供清单时保留三款内建兼容面板（`pilot`、`memory`、`xiaojiang`）。
- 统一界面：离线字体、深浅主题、6 色配色、单焦点主卡、细线分隔与清晰的主次按钮层级，支持 `data-motion="full|subtle|off"` 与 `--motion-scale` 动效速度。
- 标题栏热重载按钮：左键热重载插件服务与面板，右键菜单只保留重载服务、刷新界面与重启 Antigravity 三项。
- 无活跃对话自动重启 CLI：通过 `scripts/reload-cli.mjs` 检查活跃会话并预约在全部对话空闲后自动重载或重启。
- 内建「原生管理器」界面：侧栏与 Antigravity 设置窗口均可进入，集中管理热重载开关、重载动作、周额度重置自动续跑、面板启停与目录重扫。
- 侧栏隔离：各托管插件不单独暴露侧边栏设置入口，由原生管理器统一接管。
- 双模传输：优先连接上游共享 HTTP 桥，中断或未就绪时自动回退私有子进程，恢复后自动切回。
- 内置迁移 Skill：`skills/dsh2agy-migrate/SKILL.md` 提供「查重 → 可行性 → 最小适配 → 对接验收」四步流程。
- 兼容旧名：自动发现、自身更新与事件读取同时兼容 `dsh2agy-native-panels` 旧名与旧数据路径。

## 安装方式

1. 确认已安装 Node.js `>=20`，无需安装任何第三方依赖。
2. 在插件源码目录运行 `npm test` 确认测试通过。
3. 将插件目录同步到 Antigravity 插件目录，排除 `.git`、`.mcp-trash`、`node_modules`（测试目录按需排除）：

```powershell
robocopy "<插件源码目录>" "$env:USERPROFILE\.gemini\config\plugins\any2agy-manager" /E /XD .git .mcp-trash node_modules tests
```

   `robocopy` 退出码 `0`–`7` 均表示同步成功。
4. 重新加载 Antigravity 或使用标题栏热重载按钮重载插件服务，随后在侧栏或 Antigravity 设置窗口打开「原生管理器」。
5. 从旧版升级时，新目录名固定为 `any2agy-manager`；旧目录可保留用于回退，事件桥会同时双写新旧两处数据路径。

## 开发者对接

- 目录结构、HTTP 接口、生命周期钩子、面板清单示例、第三方样式对接与测试部署详见 [docs/DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md)。
- 面板视觉与动效规范详见 [docs/PANEL_STYLE_SPEC.md](docs/PANEL_STYLE_SPEC.md)。
- 架构组成与 v1.2.0 改名兼容说明详见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。
- 最小可运行示例见 `examples/panel-starter/`；迁移流程见 `skills/dsh2agy-migrate/SKILL.md`。
- 无活跃对话自动重载与重启命令见 `scripts/reload-cli.mjs`（`check` / `schedule` / `reload` / `status` / `cancel`）。
