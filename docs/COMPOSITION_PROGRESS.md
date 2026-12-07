# 部件比例研究：进度记录与当前决定

> 记录时间：本阶段结束。目的：把"比例/份额"这条研究线的**结论、数字、代码状态**固定下来，避免后续重做；并记录下一步要做的编辑器补偿功能。
>
> 一句话结论：**比例问题暂时冻结**。引擎回到"变体位移 + 自身尺寸比"的原算法；表/残差/网络的研究成果保留为实验产物，默认不参与合成。

---

## 1. 当前生效的算法（已回退）

`scripts/ids_anal.py` 的 `IDS(op, args, ratio=None, place="scale", clamp=False)`：

| 参数 | 默认 | 作用 | 状态 |
| --- | --- | --- | --- |
| `ratio` | `None` | 覆盖 ⿰⿱⿲⿳ 的 split（实验用） | 不影响默认路径 |
| `place` | `"scale"` | `"asis"` = 位置变体不再缩放 | 实验用，默认关闭 |
| `clamp` | **`False`** | 用 `width_range_table.json` 裁剪份额 | **已断开**（原为 True） |

因此默认行为 = **变体位移（-01…-06）+ 自身尺寸比 + 反解映射框**，与引入比例研究之前一致。已验证：

```
⿰口木  默认 x 26.9..187.2     clamp=True x 18.9..184.4   （确认 clamp 已不生效）
```

TS 侧（`web/src/editor/kageEngine.ts`）本来就没有接入这些实验，无需回退。

---

## 2. 研究结论（按可信度排序）

### 2.1 什么有效

| 方法 | LR（左右） | TB（上下） |
| --- | --- | --- |
| 引擎：变体自身尺寸比 | 0.0415 | 0.0656 |
| **k 表（设计者的框缩放因子）** | **0.0206** | **0.0477** |
| k 表 + 双侧残差 | **0.0140** | 0.0432 |
| 小样本干净子集：k 表 + 残差 | — | 0.0276 |

- `k = 映射框跨度 / 200`，是"设计者把这个部件在该角色下拉伸了多少"，比"部件自身尺寸"更本质；
- **k 表本身不需要模型**，几十 KB JSON；但需要"未覆盖部件退回尺寸比"的兜底（k=1 兜底会差很多）。

### 2.2 什么失败（不要再试）

| 想法 | 结果 |
| --- | --- |
| 伙伴相关的 k（幂律 `k∝(h伙伴/h自身)^α`） | α 越大越差 |
| 逐部件 k 对伙伴比回归 | 0.068，比引擎还差 |
| 总墨高守恒约束（min Σ(k−k₀)² s.t. Σh·k=S） | 与 k 表同值，无增益 |
| 预测"放置后墨高"而不是 k | 与 k 表数学等价 |
| 墨长^0.6 作为通用规则 | 0.076–0.083，比尺寸比差 |
| 分组（按中位尺寸聚类 6 组）裁剪 | 比不裁剪更差（+4.6%/+3.1%） |
| 中宫框/重心当约束 | 框是绕重心构造的，恒成立；重心不守恒 |
| 二阶矩各向异性解释"弱势" | 与随机部件无差异 |

### 2.3 为什么（方差分解，TB 9,083 样本）

| 量 | 总方差 | 部件身份解释 | 几何解释 |
| --- | --- | --- | --- |
| share | 0.0154 | 上件 75.8% / 下件 61.0% / 配对 91.6% | 高度比 61.9% |
| k1 | 0.0397 | 70.9% | 自身高度 40.5% / **伙伴高度 0.9%** |

**结论：这是"部件构形约定"（角色化），不是可归纳的几何规律。** 伙伴尺寸几乎不携带信息（0.9%），所以所有"伙伴依赖"的尝试必然失败。几何只在"未见过的部件"上有用（OOV 时引擎 0.058 好于表 0.074、网络 0.082）。

### 2.4 神经网络

- 在已知部件上：NN 略优于表（TB 0.0303 vs 0.0346；LR 上则表完胜）；
- 在 OOV 上：NN 明显更差（0.082 vs 0.058）；
- **融合（0.6·表 + 0.4·NN）**：全体 0.0373（引擎 0.0656），非 OOV 0.0276，OOV 0.0537；
- 差生（表误差最大 10%）上 NN 显著更好（0.136 → 0.077），即**误差互补**；
- 但 NN 训练在**有偏标签**上（扩充集用 ±16 近似墨迹盒，宓 0.322 vs 精确 0.276），数字需重跑才可信。

---

## 3. 数据资产

| 文件 | 内容 | 状态 |
| --- | --- | --- |
| `scripts/out_phase0_cjk_samples.csv` | 21,990 条（精确墨迹盒 strokic_boundary） | 可信 |
| `scripts/out_tb_expanded.csv` | 9,083 条 TB（IDS×dump，闭包解析，**±16 近似盒**） | 标签有偏差 |
| `scripts/out_phase0_cjk_refs.csv` | 528,285 条 99 引用 | 可信 |
| `scripts/out_tb_nn_recs.json` | 8,260 条逐样本预测（旧标签训练的 NN） | 需重跑 |
| `scripts/width_range_table.json` | 逐部件份额范围表 | **已断开** |
| `docs/layout_samples_audit.md` / `.schema.json` | Phase 0 审计报告/字段说明 | 可信 |
| `docs/phase0_visual/*.png` | 所有对照图（方法/扫描/极端/差生） | 参考 |

---

## 4. 下一步：KAGE 编辑器的补偿功能（用户提出的重点）

### 4.1 问题

把合成字送入 kage-editor 时，`kageDataFromIds()` 返回的是 **`getGlyphData()` 完全展开的笔画**（`kageEngine.ts:1398`），所以编辑器里看到的是几十根零散笔画；想调整某个部件的占比必须先把它的笔画一根根选出来。

### 4.2 目标

1. **部件是整体**：送进编辑器的数据保留 `99` 引用（一个部件 = 一条引用），编辑器按引用渲染成整体，选中/缩放一个部件就是一次操作；
2. **split 指示器**：画面上画一条可拖动的分界线（多级结构 = 多条），拖动即"一次性改变 split"，而不是分别调两边；
3. 之后：包围结构的比例操作（内件/外框）。

### 4.3 已确认的现状

- `web/public/kage-editor/` 是我们嵌入的 GPL 编辑器，源码在 `D:\kage-editor-master`；
- 编辑器通过 URL hash 的 `data=` 读初始数据（`args.ts:4`，`URLSearchParams(location.hash.slice(1))`）—— **只在加载时读一次**；
- 编辑器支持 `99` 引用（`SelectionInfo.tsx:141` 对 `strokeType === 99` 有专门处理），并且遇到未知部件会向宿主发 `get-source`（`KageEditorPanel.tsx:51` 已有处理），宿主用 `engine.getGlyphSource(name)` 提供；
- 目前**没有**运行期"替换数据"的消息协议 → 拖动 split 需要新增一条（`set-data`）。

### 4.4 实施计划

**第 1 步：分层输出（保留引用）**

- TS：在 `kageEngine.ts` 增加 `kageDataFromIdsHier(ids)`，返回 `{ rootName, rootData, deps: Record<name, data> }`：
  - `rootData` 由 `buildComposite()` 产出的**引用树**直接给出（不要再调 `getGlyphData`）；
  - `deps` = 每个被引用子字形的原始数据（`this.glyphData`）；
- `KageEditorPanel`：URL 带上根数据 + 把 `deps` 通过 `get-source` 协议按需提供（已有通道，只需让 `getGlyphSource` 能查到 deps 缓存）；
- 验收：编辑器里点一个部件 → 整体选中；缩放它只影响该部件。

**第 2 步：split 手柄**

- 编辑器侧（`D:\kage-editor-master`）：新增一个 overlay 组件，画在画布坐标系里（沿用编辑器自身的 viewBox 变换），支持拖拽；
  - 数据来源：宿主在加载时通过 URL 参数（如 `splits=0.42,0.86`）或新消息 `set-splits` 告诉它各条分界线的位置与层级；
  - 拖拽时发 `{type: "split-drag", index, value}` 给宿主；
- 宿主侧：收到 `split-drag` → 用新 split 重新合成 → 发 `set-data` 给编辑器（需编辑器支持运行期替换，见下）；
- 若编辑器不支持运行期替换：先退化为"iframe 重新加载"（`data=` 变化），拖动结束时才重载（非逐帧）。

**第 3 步：包围比例**

- 参照 split 手柄，在包围结构的腔体边界上放可拖动框（内件的四边/或整体缩放），改动量对应内件的 `k` 与位置。

### 4.5 注意事项

- 编辑器是 GPL 项目，改它需要 **重新构建并同步** 到 `web/public/kage-editor/`（此前已有同步流程）；
- 拖动 split 时，引擎需要能"给定 split 重新布局"的入口：TS 侧目前只按自身尺寸比布局，需要把 `split` 作为可选输入（Python 侧已有 `ratio` 参数可参考）；
- 多级结构（⿰⿱ 嵌套）要按树逐层画 split 线，层级深的线可以淡化显示。

---

## 5. 若要重启比例研究

先做两件事，否则数字不可信：

1. 用 `stroke_outer.strokic_boundary` 重建扩充集标签（现在 ±16 近似，宓 0.322 vs 0.276）；
2. 在**干净子集**上分别报告三档：两侧已知 / 左(上)件 OOV / 右(下)件 OOV。

然后按此顺序：k 表 → k 表+残差 → 融合 → （仅当需要多候选）分位回归/Beta-MDN。

---

## 6. 相关脚本索引（研究期遗留）

| 脚本 | 用途 |
| --- | --- |
| `phase0_extract.py` / `phase0_audit2.py` | 99 引用审计、样本抽取 |
| `tb_expand.py` | 从 IDS 表 × dump 扩充 TB 标注 |
| `tb_final_expanded.py` / `tb_hybrid.py` | k 表 / 引擎兜底 / 残差的 CV |
| `tb_mlp.py` / `tb_nn_badcases.py` / `tb_blend_analysis.py` | 网络、差生、融合 |
| `tb_constrained.py` / `tb_ink_hypothesis.py` / `tb_k_partner_reg.py` | 失败方向（保留为反例） |
| `vis_*` 系列 | 各种对照图 |
| `sweep_central.py` / `box_smoothness_test.py` | 中宫框/重心性质 |## 7. kage 编辑器补偿（本轮实现）



### 7.1 部件整体化（已完成）

- `kageEngine.kageDataFromIdsHier()` 返回**保留 99 引用**的复合数据，编辑器里每个部件是一个整体可选中/缩放；
- `Editor.tsx` 的 idsGlyph / idsMark 分支改为"分层优先"（`glyphFontManager` 的渲染缓存是展开笔画，不能用于编辑）；
- `KageEditorPanel` 在 `glyph-submit` 时调 `flattenKageData()` 展开再入库（存笔画，避免依赖解析问题）。

### 7.2 split 分界线（已完成）

| 能力 | 位置 |
| --- | --- |
| 分界记录 `{index, axis, part, coord, lo, hi, rect, b1Edge, b2Edge}` | `kageEngine.composeSplits()` |
| 覆盖参数（局部坐标 0..200，clamp 到算法允许范围） | `layoutRects(opCp, boxes, override)` |
| 线/手柄叠加层（黄色 #FACC15 虚线 + 框外黄色方手柄） | `SplitHandles.tsx` |
| ⿲⿳ 两刀（part 0/1，范围 2..90 / 110..198） | 同上 |
| 二元根节点拖动 = **SVG transform 本地预览**（零重算） | `SplitHandles.applyBaked` + `Glyph.tsx` 的 `data-glyph-line` |
| 其它节点 = rAF 节流回传宿主重算 | `split-drag` 消息 |
| 显示开关 | 面板标题栏「⌗ 分界」→ `toggle-splits` 消息 |

### 7.3 包围：D-S 点拖动（已完成）

**交互模型（点驱动，不看内容）**

- 只暴露腔框的 **4 个角点**（不再有 4 个边手柄）；
- 每个角点就是 D-S 的**接缝点**：拖动它 = 一条竖缝 + 一条横缝；
- **内部件**：只是矩形覆盖 ⇒ 仿射缩放，不做布局重算；
- **外部件**：按「原始角点 → 新角点」实时做 1 次 D-S（`99:Sx:Sy:…:name:Dx:Dy`）；
- 原始腔矩形在面板打开时记下来（`baseCavity`），所以**拖回原位可完全还原**。

**编码（栏位顺序按规范，之前搞反过）**

规范里 99 行的栏位是：

```
99 : Dx : Dy : x1 : y1 : x2 : y2 : name [ : 0 : Sx : Sy ]
```

- **第 2/3 栏 = 点D**（目标），第 10/11 栏 = 点S（缝）；第 9 栏未规定，写 0；
- 8 栏（无第 10/11 栏）时点S 固定为 (0,0) ⇒ S′=100；
- 解码：D′ = D + (D.x>100 ? −100 : +100, +100)，S′ = S + 100。

对应本项目的编码（kage-bundle 的实际实现）：

| 情况 | 发出的栏位 | 说明 |
| --- | --- | --- |
| 自定义缝 | `99:(destX+100):(destY−100):rect:name:0:(seamX−100):(seamY−100)` | destX+100 > 100 ⇒ 引擎解成 destX−100 |
| 缝在中心 | `99:(destX−100):(destY−100):rect:name` | 8 栏，S′ 自动 = 100 |

**基准 = 腔（cavity），不是部件自身的框**

合成阶段会把部件框放大以协调字形，`target` 经常远超画布（实测 `⿵力丶` target x=−7.7..217，
`⿴囗㐅` target x=−30.4..230.7），直接拿它画框/当基准会得到一个"大得离谱"的框。
所以叠加层与拖动基准一律用 `plan.cavity`（腔，落在画面内），内部件矩形由
「原腔 → 新腔」的仿射变化从原 `target` 推出来。

**夹紧范围 = 画布 [0,200] ∩ 容器墨迹框**：
- 墨迹框更大时（合成阶段被放大过，可能跑到窗口外）以**画布为准** —— 缝/落点和用户拖的点都留在可见范围；
- 墨迹框更小时以**墨迹框**为准 —— 落点跑出去会让那一段映射变成减函数（Python 端 忽/鼻 的反向拉伸即此）。

**旧版为什么完全没效果**：把 S 写在 1/2 栏、D 写在 9/10 栏，顺序反了 ⇒ 引擎解出的缝与落点都是 0，
等于不拉伸；所以拖点时只有内部件在动、外框纹丝不动。

验证（`⿴囗木`，base = [42.27, 35.24, 168.96, 166.41]）：

| 操作 | 容器件引用 |
| --- | --- |
| 拉到 (30,25) | `99:-57.73:-64.76:0:0:200:200:u56d7:-70:-75` |
| 推到 (185,180) | `99:68.96:66.41:0:0:200:200:u56d7:285:80` |
| 拉回原位 | `99:0:0:0:0:200:200:u56d7:0:0` （完全还原） |

**旧版为何"抽搐"**：之前是每帧拿 `surroundPlan` 重新算 target 再对比取"位移更大的墙"作缝，
多面同时变化时缝会在两面之间跳变；现在缝 = 固定的原始角点，拖动单调可逆。

### 7.4 多缝 D-S（嵌套合成，已实现）

`D:\kage-editor-master` 已 `git init`，每次改动单独提交；构建用
`powershell -File web/analysis/sync_kage_editor.ps1`（会自动注入 `kage-theme-restore.css` 的 link —— 直接拷 build/index.html 会丢主题）。

### 7.5 编辑器源码版本管理（已纳入本仓库）

一行 99 只能带一对 S/D，所以"同一轴两面同时动"要用**嵌套合成**：

```
G1 = 99(D1):rect:name:0:S1      ← 只含一条引用行的临时字形
G2 = 99(D2):rect:G1:0:S2        ← 根节点引用 G1
```

- `kageEngine.wrapWithSeam(innerName, seam)`：把一条 D-S 包成一个临时字形
  （`_cNNN`），写进 `glyphData` 并 `loadGlyph`，编辑器可经 `get-source` 拿到；
- 包围分支：`seams` 数组里**除最后一条**外的每条各包一层，最后一条直接挂在容器件引用上；
- 宿主面板：按**角点**累积接缝（`seamsRef[node][corner]`），拖不同角自动变成多条；
  拖回原位则删除该角的接缝 ⇒ 可逐条撤销、可完全还原；
- 临时字形名会出现在数据里（`_c001` 等），面板的 `get-source` 已能解析。

实测（`⿴囗木`，左上外扩 + 右下外扩两条缝）：

```
[0] 99:260.25:61.25:0:0:200:200:_c001:0:54.25:56.25
[1] 99:0:0:35.88:29.48:176.59:172.31:u6728   ← 内部件
```

### 7.6 包围腔拖动（旧记录，已被 7.3 取代）

- 引擎：`composeCavities()` 返回每个包围节点的 `target / cavity / basis`；
  `kageDataFromIdsHier(ids, splitShares, cavityRects)` 支持按节点覆盖内部件矩形；
- 编辑器：`CavityHandles.tsx` 画低透明度黄虚线腔 + 4 个角点手柄（D-S 点），拖动 rAF 节流回传；
- **外框跟随**：腔的某一面移动时，容器件做 **1 次 D-S**（`99:Sx:Sy:…:name:Dx:Dy`）
  - 缝 = 旧墙面位置（`S = seam − 100`）
  - 落点 = 新墙面位置（`dest < 100 ? dest − 100 : dest + 100`）
  - 一个 D-S 对同时含一条竖缝和一条横缝 ⇒ 边拖动（单轴）和角拖动（双轴）都能表达；
  - 同一轴两面同时移动需要两个缝 ⇒ 目前取位移更大的一面（后续用嵌套合成支持）。

**源码位置**：`editor-src/`（kage-editor 副本，GPL-3.0-only，含本地改动说明）。

- 之前源码只在 `D:\kage-editor-master`（本地 git、无 remote），GitHub 上只能看到构建产物，
  所以"线上看不到功能更新"；
- 现在副本纳入本仓库并随 `public/main` 推送，改动集中在
  `args.ts` / `SplitHandles.tsx` / `CavityHandles.tsx` / `GlyphArea.tsx` / `Glyph.tsx` /
  `actions|reducers/editor.ts` / `index.tsx` / `index.html`；
- 构建 + 同步：`cd editor-src && npm install && npm run build`，然后
  `powershell -File web/analysis/sync_kage_editor.ps1 -SkipBuild`（会自动补主题 CSS link、清旧 hash）。

**部署链路**：`.github/workflows/deploy.yml` 在 push 到 `main` 时用 `GHPAGES=1 npm run build`
构建 `web/dist` 并 `deploy-pages`。`gh-pages` 分支是早期的遗留产物分支，已不参与自动部署。

**拖动实时性**：split 与腔的拖动都改为"每次 move 回传宿主重算"（33ms 节流），
拖动中的几何与松手后完全一致；不再用 `<g> transform` 做轮廓缩放预览。
