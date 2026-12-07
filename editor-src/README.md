> editor-src/README.md
# kage-editor 源码（本地改动版）

本目录是 [kage-editor](https://github.com/kurgm/kage-editor)（kurgm, GPL-3.0-only）的**本地改动副本**，
用于本项目（IDSMarkdown）的编辑器补偿功能。许可证见 `COPYING`。

## 改动内容

| 文件 | 改动 |
| --- | --- |
| `src/args.ts` | 新增 URL 参数 `splits=`、`cavities=`（宿主下发叠加层数据） |
| `src/components/SplitHandles.tsx` | **新增**：算符分界线 + 框外方形手柄；拖动 rAF 节流回传宿主 |
| `src/components/CavityHandles.tsx` | **新增**：包围腔（cavity）方框 + 4 个角点手柄（D-S 点） |
| `src/components/GlyphArea.tsx` | 挂载上面两个叠加层 |
| `src/components/Glyph.tsx` | 每条线的 `<g>` 加 `data-glyph-line`（供定位） |
| `src/actions/editor.ts`、`src/reducers/editor.ts` | 新增 `replaceGlyph`（宿主 `set-data` 整块替换用） |
| `src/index.tsx` | 监听 `set-data` / `toggle-splits` 消息 |
| `index.html` | 注入了 `./kage-theme-restore.css`（**构建会丢掉手写 link**，由同步脚本补） |

## 构建与同步

```powershell
# 1) 构建
cd editor-src
npm install      # 首次
npm run build

# 2) 同步到网页产物（会注入主题还原 CSS、清理旧 hash）
powershell -File ..\web\analysis\sync_kage_editor.ps1 -SkipBuild
```

产物落在 `web/public/kage-editor/`，由 Vite 原样拷进 `dist/`。

## 消息协议（宿主 ↔ 编辑器）

| 方向 | 消息 | 说明 |
| --- | --- | --- |
| 编辑器 → 宿主 | `{type:"split-drag", index, part, axis, coord, phase}` | `phase` = `move` / `commit` |
| 编辑器 → 宿主 | `{type:"cavity-drag", index, rect, corner, phase}` | `rect` 为腔矩形（0..200） |
| 编辑器 → 宿主 | `{type:"get-source", name, id}` | 缺部件时按名索取 |
| 宿主 → 编辑器 | `{type:"set-data", data}` | 整块替换字形（KAGE 数据） |
| 宿主 → 编辑器 | `{type:"toggle-splits", visible}` | 叠加层显示开关 |

## 上游同步

本目录不是 git submodule。上游更新时手动比对合并即可；本地改动集中在上表文件，
`git log --oneline -- editor-src` 可看历次改动。
