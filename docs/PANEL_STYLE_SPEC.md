# DSH2AGY 面板视觉与接入规范（`tcb-style-s19/1`）

本规范由 `any2agy-manager`（原生管理器）统一定义与运行期注入，用于约束所有接入原生管理器的 `*2agy-*` 插件以及第三方开发者面板。保持同一套规范文档、离线字体、运行时样式表、页面骨架与参考模板同源，可确保全部托管面板视觉完全一致、字体离线可用、滚动流畅且深浅主题对等。

## 1. 适用范围与侧栏隔离

- **仅由宿主托管入口**：未安装 `any2agy-manager` 时，插件不得在 Antigravity 左侧栏或右侧辅助栏暴露独立设置入口。
- **禁止独立声明**：
  - 禁止在工具 `_meta` 中声明 `com.google.antigravity/ui.entrypoints`（无论 `global` 或 `aux_pane`）。
  - 禁止在常驻 `sidecar.json` 中设置 `"has_web_ui": true` 或保留 `ui_config`；常驻后台服务仅负责后台守护职责（如悬浮挂件、本机回环网关）。
- **标准接入方式**：插件根目录提供 `native-panel.json` 声明面板元信息，并在 MCP 服务中提供 `ui://<id>/app.html` 资源供宿主读取与渲染。

## 2. 宿主注入机制与运行时协议

宿主在响应 `GET /panel/:id` 时，会自动在面板 HTML 的 `</head>` 之前插入以下节点（若缺少 `</head>` 则包入 `<head>` 或置于开头），不会改动原页面 `body` 与业务脚本：

1. `<meta name="dsh-native-panel-host" content="any2agy-manager/<version>">`
2. `<meta name="dsh-native-panel-style-spec" data-style-spec="tcb-style-s19" content="tcb-style-s19/1">`
3. `<style id="dsh-native-theme">`：包含离线 `@font-face`、深色/浅色 `TCB Style S19` 全量离散令牌、6 组 Mood 覆写规则、6px 细滚动条与标准 `.tcb-*` / `.dsnp-*` 组件样式（**零 `!important` 白名单劫持**）。
4. `<script id="dsh-native-host-bootstrap">`：执行以下初始化动作：
   - 同步 `document.documentElement.dataset` 字段：`styleSpec`（固定 `"tcb-style-s19"`）、`theme`（`"dark"` 或 `"light"`）、`mood`、`panelId`。
   - 挂载只读对象 `window.__DSH_NATIVE_PANELS_HOST__`，包含 `name`、`version`、`context` 与 `callBridge(method, params)`。
   - 监听父窗口 `message` 事件（`event.data.type === "dsh-native-panels:host-context"`），在宿主切换主题或上下文时自动更新根节点 CSS 变量与 `dataset`。

### `ui/initialize` 变量与注入样式的分工

- **MCP Apps 握手（`ui/initialize`）**：宿主仅通过 `hostContext.styles.variables` 下发官方 `@modelcontextprotocol/ext-apps` 白名单变量（`--color-*`、`--font-sans`、`--font-mono`、`--border-radius-*`、`--shadow-*`），保证通过严格的 Zod 枚举校验。
- **完整 `TCB Style S19` 扩展变量**：`--x-bg`、`--glass-*`、`--mood-*`、`--surface-*`、`--fs-*`、`--fw-*`、`--lh-*`、`--sp-*`、`--r-*`、`--z-*`、`--press-scale`、`--icon-stroke`、`--motion-scale`、`--ease-*` 与旧版兼容变量 `--pt-*` 均由 `<style id="dsh-native-theme">` 直接注入。

### 通过宿主调用 MCP 工具

```js
const host = window.__DSH_NATIVE_PANELS_HOST__;
const result = await host.callBridge('tools/call', {
  name: 'demo_get_status',
  arguments: {},
});
```

## 3. 离线西文字体规范

宿主在 `assets/fonts/` 中随包内置两份 Google Sans Flex 可变字体文件，通过 `data:font/woff2;base64,...` 内联注入 2 条 `@font-face` 规则：

- `font-family: "Google Sans Flex"`
- `font-style: normal`、`font-display: swap`、`font-weight: 1 1000`
- `format("woff2-variations")` 与对应 `unicode-range`

统一字体栈：

- `--font-sans`：`"Google Sans Flex", "Noto Sans SC", "PingFang SC", "Microsoft YaHei UI", sans-serif`
- `--font-mono`：`"Google Sans Flex", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`
- 禁止引用 `"Google Sans Flex Variable"`、`"Inter"` 或任何外网字体 CDN。
- 全局启用 `font-synthesis: none`；所有数字、配额、时间、编号与计数启用 `font-variant-numeric: tabular-nums`。

## 4. 核心设计决策与 CSS 变量速查表

### 4.1 纯净画布与材质预算

- **纯净画布**：暗色 `#0b0f17`、浅色 `#f1f5fb`。严禁全页极光光斑（`dsnpAuroraDrift`、`hs-aurora`、`hs-orb`、`body::before` 径向光晕）。
- **克制模糊预算**：`backdrop-filter: blur(16px)` 仅用于全宽吸顶顶栏（Tier 1），`blur(18px)` 仅用于浮窗/对话框/Toast（Tier 3）；内容卡片（Tier 2）严禁使用 `backdrop-filter`。

### 4.2 离散阶梯令牌（S19）

| 类别 | 令牌 |
| --- | --- |
| 字号 | `--fs-xs: 11px`、`--fs-sm: 12px`、`--fs-base: 13px`、`--fs-md: 15px`、`--fs-lg: 18px`、`--fs-xl: 22px`、`--fs-2xl: 28px` |
| 字重 | `--fw-regular: 400`、`--fw-medium: 550`、`--fw-semibold: 600`、`--fw-bold: 700` |
| 行高 | `--lh-tight: 1.25`、`--lh-base: 1.5`、`--lh-relaxed: 1.65` |
| 间距 | `--sp-1: 4px`、`--sp-2: 8px`、`--sp-3: 12px`、`--sp-4: 16px`、`--sp-5: 20px`、`--sp-6: 24px` |
| 圆角 | `--r-xs: 6px`、`--r-sm: 8px`、`--r-md: 12px`、`--r-lg: 16px`、`--r-full: 9999px` |
| 层级 | `--z-sticky: 20`、`--z-dropdown: 40`、`--z-modal: 60`、`--z-popover: 80`、`--z-toast: 100` |
| 交互 | `--press-scale: 0.96`、`--icon-stroke: 1.75`、`--motion-scale: 1` |

### 4.3 基础色板与三层玻璃

| 变量名 | 深色（默认） | 浅色（`html[data-theme="light"]`） | 说明 |
| --- | --- | --- | --- |
| `--x-bg` | `#0b0f17` | `#f1f5fb` | 页面底色 |
| `--text` | `#e6edf3` | `#161c26` | 主文本 |
| `--muted` | `#8b95a5` | `#61728a` | 次要说明 |
| `--surface-hover` | `rgba(255, 255, 255, 0.06)` | `rgba(15, 23, 42, 0.05)` | 悬停浅填充 |
| `--surface-subtle` | `rgba(148, 163, 184, 0.08)` | `rgba(15, 23, 42, 0.04)` | 辅助底色 |
| `--mood-rim` | `rgba(255, 255, 255, 0.14)` | `rgba(255, 255, 255, 0.84)` | 顶部细高光 |
| `--mood-accent-border` | `color-mix(in srgb, var(--mood-accent) 44%, transparent)` | 同左 | 强调描边 |
| `--glass-rail` | `rgba(17, 24, 39, 0.72)` | `rgba(255, 255, 255, 0.74)` | Tier 1 顶栏 |
| `--glass-card` | `linear-gradient(180deg, rgba(22, 29, 41, 0.90), rgba(14, 19, 28, 0.93))` | `linear-gradient(180deg, rgba(255, 255, 255, 0.94), rgba(246, 249, 255, 0.88))` | Tier 2 卡片 |
| `--glass-popover` | `rgba(20, 26, 36, 0.84)` | `rgba(255, 255, 255, 0.86)` | Tier 3 浮层 |
| `--input-bg` | `rgba(12, 16, 24, 0.74)` | `rgba(255, 255, 255, 0.86)` | 输入框/标签底 |
| `--input-border` | `rgba(255, 255, 255, 0.10)` | `rgba(15, 23, 42, 0.12)` | 输入框/标签边 |

## 5. 6 组 Mood 强调色与清单声明

保留各插件辨识色，仅用于顶栏圆点、激活标签、选中开关、聚焦环与实心主按钮，外壳与控件几何 100% 一致：

```json
"panel": {
  "resourceUri": "ui://example/app.html",
  "initTool": "example_open_ui",
  "mood": "blue",
  "styleSpec": "tcb-style-s19"
}
```

| `mood` | 深色主色 | 浅色主色 | 内置默认归属 |
| --- | --- | --- | --- |
| `blue` | `#60a5fa` | `#2563eb` | 原生管理器、小江挂件（及默认兜底） |
| `indigo` | `#4a82ff` | `#023591` | Agy-DSH通信（`pilot`） |
| `emerald` | `#57B87A` | `#1f7340` | 记忆库（`memory`） |
| `rose` | `#ff859d` | `#be123c` | 媒体、审批与校验 |
| `amber` | `#fb923c` | `#b84705` | WorkBuddy（`workbuddy`） |
| `slate` | `#cbd5e1` | `#475569` | 中性工具 |

## 6. 标准页面骨架与 `.tcb-*` / `.dsnp-*` 语义类

所有托管面板统一采用以下骨架与组件契约（`.tcb-*` 与 `.dsnp-*` 同源互为别名，零 `!important` 劫持）：

| 类名 | 规格要点 |
| --- | --- |
| `.tcb-shell` / `.dsnp-shell` | `display: flex; flex-direction: column; min-height: 100vh;` |
| `.tcb-topbar` / `.dsnp-topbar` | 全宽吸顶、`min-height: 56px; padding: 12px 20px;`、`--glass-rail` + `blur(16px)` |
| `.tcb-brand-dot` / `.dsnp-brand-dot` | `8px × 8px` 圆形，`background: var(--mood-accent)` |
| `.tcb-stage` / `.dsnp-stage` | 主滚动区，`overflow-y: auto; scrollbar-gutter: stable; padding: 16px 20px 24px;` |
| `.tcb-card` / `.dsnp-card` | `border-radius: 12px; padding: 16px;`、静止无入场/悬停位移；可交互卡加 `.tcb-card-interactive` 仅轻亮边框 |
| `.tcb-popover` / `.dsnp-popover` | 浮层/Toast/对话框，`border-radius: 12px;`、`blur(18px)` |
| `.tcb-btn` / `.dsnp-btn` | `height: 30px; padding: 0 12px; border-radius: 8px;`、悬停零位移仅 `--surface-hover` + 强调描边、按下 `scale(0.96)` |
| `.tcb-btn-sm` / `.dsnp-btn-sm` | `height: 26px; padding: 0 9px; border-radius: 6px; font-size: 11px;` |
| `.tcb-btn-primary` / `.dsnp-btn-primary` | 实心 `--mood-btn-bg`、白字，每屏最多 1 个主 CTA |
| `.tcb-btn-danger` / `.dsnp-btn-danger` | 危险语义色按钮 |
| `.tcb-tabs` / `.dsnp-tabs` + `.tcb-tab` | 胶囊分段条 + 激活态 `--mood-accent-soft` |
| `.tcb-switch` | `38px × 22px` 开关、`16px` 圆滑块、`translateX(16px)`、开启态 `var(--mood-accent)` |
| `.tcb-toggle-chip` | `height: 28px; padding: 0 10px; border-radius: 8px;` |
| `.tcb-input` / `.dsnp-input` | `min-height: 32px; padding: 0 10px; border-radius: 8px;` |
| `.tcb-badge` / `.dsnp-badge` | `height: 22px; padding: 0 8px; border-radius: 9999px; tabular-nums` |
| `.tcb-row` | `display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 32px;` |

## 7. 动效硬约束与反漂移规则

- **卡片静止**：禁止 `dsnpCardEnter` 入场弹跳与 `:hover { transform: translateY(...) }`。
- **按钮零位移悬停**：禁止悬停 `translateY(-2.5px)` / `translateY(-1px)`、扫光 `::after`、波纹 `.hs-ripple`、磁吸弹簧 JS 或 `brightness(1.10)`；统一按下 `transform: scale(0.96)`。
- **硬禁令**：严禁 `transition: all`、`scale(0)`、`ease-in`、`@media (prefers-reduced-motion: reduce)`；统一使用 `html[data-motion="full|subtle|off"]`。
- **双主题对等**：面板自身 `:root` 必须同时提供 `html[data-theme="light"]` 对等变量，严禁暗色硬编码与末尾 `!important` 反覆盖补丁。
- **跨面板自动化门禁**：提交前运行 `npm test`（含 `tests/panel-style-consistency.test.mjs`），确保全部面板与规范零漂移。
