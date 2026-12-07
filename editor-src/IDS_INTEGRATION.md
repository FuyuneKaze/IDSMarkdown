# kage-editor iframe 集成改动记录

## 目的
让 kage-editor 在浏览器 iframe 中通过 `window.parent.postMessage` 与宿主通信，原 WebView2 通信不受影响。

## 改动摘要（共 3 文件，约 20 行）

### 1. `src/callapi.ts` — `getSource` + `search` 增加 iframe 分支
- `getSource`: 在 WebView2 分支之后，增加 `window.parent !== window` 判断，
  用 `window.parent.postMessage({ type: 'get-source', name, id }, '*')` 发送请求，
  通过 `window.addEventListener('message', ...)` 接收 `{ type: 'source-result', id, data }` 响应。
- `search`: 同上，消息类型为 `search` / `search-result`。

### 2. `src/components/SubmitForm.tsx` — `glyph-submit` 增加 iframe 分支
- 在 WebView2 分支的 `if (chw)` 后增加 `else if (window.parent !== window)`
- 用 `window.parent.postMessage({ type: 'glyph-submit', name, data, related }, '*')` 发送。

### 3. `src/components/EditorControls.tsx` — `name-change` + `set-name` 增加 iframe 分支
- `handleNameKeyDown`: 在 WebView2 分支后增加 `else if (window.parent !== window)`
- `useEffect` (set-name 监听): 增加 `window.addEventListener('message', ...)` 监听
  `{ type: 'set-name', name }`，通过 Redux `changeGlyphName` 更新。

## 构建
```bash
cd D:\kage-editor-master
npm run build
```
构建产物在 `build/`，复制到 IDS 编辑器的 `web/public/kage-editor/`。

## 宿主（IDS Markdown Editor）需要实现的 postMessage 协议

### 监听（Editor → Host）:
- `{ type: 'get-source', name, id }` → 查找部件的 KAGE 数据，返回 `{ type: 'source-result', id, data }`
- `{ type: 'search', query, id }` → 搜索部件名，返回 `{ type: 'search-result', id, data }`（tab 分隔）
- `{ type: 'name-change', name, data }` → 实时名称变更通知
- `{ type: 'glyph-submit', name, data, related }` → Ctrl+S 保存，获取编辑好的 KAGE 数据

### 发送（Host → Editor）:
- `{ type: 'set-name', name }` → 设置初始字形名称
- `{ type: 'source-result', id, data }` → 响应 get-source
- `{ type: 'search-result', id, data }` → 响应 search

## 兼容性
- 原有 `chrome.webview` (WebView2) 通信路径完全保留
- 新增的 `window.parent !== window` 分支仅在 iframe 嵌入时生效
- 直接打开（非 iframe）时，如果也不是 WebView2，行为不变（fallback 到 GlyphWiki HTTP API）

## 样式来源说明（**重要，改样式前必读**）

`D:\kage-editor-master` 这份源码**不是**产出 `web/public/kage-editor/` 旧版 dist 的那一份
（它是更早/上游版本，缺 `--color-accent-yellow`、`--color-accent-auxiline` 等定义，
按钮规则也不一样）。所以直接重建会丢掉用户调过的 11 处样式。

为不再发生这种事，样式按**两层**维护：

### 第一层：全局规则 → 直接改 `src/index.css`
已按旧版写回：
- `--color-bg: #1d1d1d`、`--color-accent-red: #0019cc`
- `--color-accent-yellow: #FACC15`（选中笔画 / 按钮 hover）
- `--color-accent-auxiline: #726100`（框选矩形 / 辅助线）
- `button,select,input`：无边框（`border: 0`）、底色 `fg 12%`、字色 `var(--color-fg)`、`padding: 0 5px`
- `button:hover/:active`：黄底深字
- **`button { }` 里只允许 `cursor: pointer`** —— 曾把 `background-color` 与 `color` 都设成
  `color-mix(fg 25%)`，导致未激活按钮**文字与底色相同、看不见**（2026-10 踩过）

### 第二层：模块级样式 → `public/kage-theme-restore.css`（覆盖表）
由旧 dist 反抽生成，类名哈希按当前构建重映射，运行时在模块 CSS 之后挂载。
`src/index.tsx` 里有对应 `document.head.appendChild(link)`。

⚠️ 改模块级样式时：
- 改 `.module.css` **会被覆盖表盖掉**；
- 正确做法是：**改覆盖表**，或先把覆盖表内容合并进各 `.module.css` 再删掉覆盖表。

### 本轮新增
- IDS 触发键 `.idsTrigger`：**与名称输入框同一行、窄下三角**（`width: 1.7em; height: 22px`），
  名称输入框 `max-width: 4.8em` 给它让位。**不要**再改成「独占一行/占满列宽」——
  试过：7em 列放不下输入框 + 宽按钮，按钮会被挤到屏幕外
- IDS 宫格键 `.idsCell`：40×40、字号 22px、底色 `fg 12%`（跟随主题变量）
- `.idsGrid` 必须是 `display:grid; grid-template-columns: repeat(6, 40px)` ——
  这条规则丢过一次，导致 17 个按钮排成一行、面板撑到屏幕外
- **不要**把 `IDS Symbols` 加进 `body/input/button` 的字体栈（曾因整体换字体把按钮条撑变形）；
  正确做法是前插到 `src/index.css` 现有字体栈最前面，靠 `@font-face` 的 `unicode-range` 限域
- 判定按钮可见性时**四条都要看**：`button` / `button:hover` / `button:active` / `button:disabled`
- 触摸支持：DOM 层鼠标事件全部改为 PointerEvent；`.glyphArea { touch-action: none }`
- 命名框 IDS 三角改为自绘下拉：始终列出 17 个算符、插入到光标处

> 补充（2026-10）：`button:disabled` 也曾被写成 25% 底 + 25% 字（同色）→ 撤销/重做等**未激活**按钮看不见字。现为 8% 底 + 45% 灰字。改按钮配色时**必须同时检查** `button` / `button:hover` / `button:active` / `button:disabled` 四条。

