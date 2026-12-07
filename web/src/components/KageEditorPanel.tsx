import { assetUrl } from "../editor/assetUrl";
import { useEffect, useRef, useCallback, useState } from "react";

interface KageEditorPanelProps {
  /** 用户 Ctrl+S 保存时回传 KAGE 数据 */
  onGlyphSubmit: (data: { name: string; kageData: string; related: string }) => void;
  /** 初始 KAGE 数据 (编辑已有字形, 可为空打开空白编辑器) */
  initialData?: string;
  /** 初始字形名 */
  initialName?: string;
  /** 是否显示分界线 (宿主按钮控制) */
  showSplits?: boolean;
}

const GLYPHWIKI_HOST = "zhs.glyphwiki.org";

/** 获取 KAGE 引擎引用 (加载在 Editor.tsx 的 useEffect 中) */
function getKageEngine() {
  return (window as any).__kageEngine;
}

export default function KageEditorPanel({
  onGlyphSubmit,
  initialData,
  initialName,
  showSplits = true,
}: KageEditorPanelProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  /** 拖动后的 split 覆盖 (index → 份额 0..1) */
  /** 分界线覆盖: 键 `${nodeIndex}:${part}` → 局部坐标 0..200 */
  const splitOverrides = useRef<Record<string, number>>({});
  /** 包围腔覆盖: 节点 index → { rect, stretch } */
  const cavityOverrides = useRef<Record<string, {
    rect: { x1: number; y1: number; x2: number; y2: number };
    stretch?: { seamX: number; seamY: number; destX: number; destY: number };
    seams?: Array<{ seamX: number; seamY: number; destX: number; destY: number }>;
  }>>({});
  /** 每个包围节点已记录的接缝 (按角点), 拖动不同角点会累积成多条 D-S */
  const seamsRef = useRef<Record<string, Record<string, {
    seamX: number; seamY: number; destX: number; destY: number;
  }>>>({});
  /** 打开时的原始腔矩形 (cavity; 拖动与 D-S 的基准) */
  const baseCavity = useRef<Record<string, { x1: number; y1: number; x2: number; y2: number }>>({});
  /** 打开时的内部件矩形 (target), 由 cavity 的仿射变化带出来 */
  const baseTarget = useRef<Record<string, { x1: number; y1: number; x2: number; y2: number }>>({});
  const [loaded, setLoaded] = useState(false);

  // ============================================================
  // 构建初始 URL
  // ============================================================

  const buildUrl = useCallback(() => {
    const params = [`host=${GLYPHWIKI_HOST}`];
    if (initialData) {
      params.push(`data=${encodeURIComponent(initialData)}`);
    }
    // 把算符分界线位置传给编辑器 (v=x 竖线 / h=y 横线, 位置为 0..1 份额)
    const engine = getKageEngine();
    if (initialName && engine?.ready) {
      const sp = engine.composeSplits?.(initialName) as
        Array<{ index: number; opCp: number; axis: "x" | "y"; part: number;
                coord: number; lo: number; hi: number;
                rect: { x1: number; y1: number; x2: number; y2: number };
                b1Edge?: number; b2Edge?: number }> | null;
      if (sp && sp.length > 0) {
        // 字段顺序: 方向,坐标,rect(4),index,part,lo,hi,b1,b2
        const items = sp.map((x) => {
          const r = x.rect;
          const b1 = x.b1Edge !== undefined ? x.b1Edge.toFixed(2) : "";
          const b2 = x.b2Edge !== undefined ? x.b2Edge.toFixed(2) : "";
          return [
            x.axis === "x" ? "v" : "h",
            x.coord.toFixed(2),
            r.x1.toFixed(1), r.y1.toFixed(1), r.x2.toFixed(1), r.y2.toFixed(1),
            x.index, x.part,
            x.lo.toFixed(1), x.hi.toFixed(1),
            b1, b2,
          ].join(",");
        });
        if (items.length > 0) params.push(`splits=${items.join(";")}`);
      }
    }
    // 包围算符的腔矩形 (供编辑器画框/拖动)
    if (initialName && engine?.ready) {
      const cav = engine.composeCavities?.(initialName) as
        Array<{ index: number; target: { x1: number; y1: number; x2: number; y2: number };
                cavity: { x1: number; y1: number; x2: number; y2: number } | null }> | null;
      if (cav && cav.length > 0) {
        cav.forEach((c) => {
          // 用腔 (cavity) 当基准: 部件本身的框在合成时会被放大, 可能远超画布
          const base = c.cavity ?? c.target;
          baseCavity.current[`${c.index}`] = { ...base };
          baseTarget.current[`${c.index}`] = { ...c.target };
        });
        const items = cav.map((c) => {
          const base = c.cavity ?? c.target;
          return [
            base.x1.toFixed(1), base.y1.toFixed(1),
            base.x2.toFixed(1), base.y2.toFixed(1), c.index,
            c.target.x1.toFixed(1), c.target.y1.toFixed(1),
            c.target.x2.toFixed(1), c.target.y2.toFixed(1),
          ].join(",");
        });
        params.push(`cavities=${items.join(";")}`);
      }
    }
    return assetUrl(`/kage-editor/index.html#${params.join("&")}`);
  }, [initialData, initialName]);

  // ============================================================
  // postMessage 协议处理
  // ============================================================

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      const msg = event.data;
      if (!msg || typeof msg !== "object") return;

      switch (msg.type) {
        // ----- kage-editor 请求部件源数据 -----
        case "get-source": {
          const engine = getKageEngine();
          const data = engine?.getGlyphSource?.(msg.name) || null;
          iframeRef.current?.contentWindow?.postMessage(
            { type: "source-result", id: msg.id, data },
            "*"
          );
          break;
        }

        // ----- kage-editor 搜索部件名 -----
        case "search": {
          const engine = getKageEngine();
          const query = msg.query || "";
          console.log(`[KagePanel] search query: "${query}", engine ready: ${engine?.ready ?? false}, glyphs: ${engine?.ready ? "loaded" : "pending"}`);
          let data = "";
          if (engine?.ready) {
            data = engine.searchGlyphNames(query);
            console.log(`[KagePanel] search result length: ${data.length}`);
          } else {
            console.warn("[KagePanel] search: engine not ready yet");
          }
          iframeRef.current?.contentWindow?.postMessage(
            { type: "search-result", id: msg.id, data },
            "*"
          );
          break;
        }

        // ----- Ctrl+S 保存 -----
        case "glyph-submit": {
          // 编辑器里部件是 99 引用(整体); 存进文档前展开成笔画, 避免依赖解析问题
          const flat = getKageEngine()?.flattenKageData?.(msg.data || "") ?? (msg.data || "");
          onGlyphSubmit({
            name: msg.name || "",
            kageData: flat,
            related: msg.related || "u3013",
          });
          break;
        }

        // ----- 拖动分界线: 用新 split 重算, 再推回编辑器 -----
        case "split-drag": {
          const engine = getKageEngine();
          if (!engine?.ready || !initialName) break;
          const idx = Number(msg.index ?? 0);
          const part = Number(msg.part ?? -1);
          const coord = Number(msg.coord ?? 100);
          splitOverrides.current[`${idx}:${part}`] = coord;
          const data = engine.kageDataFromIdsHier?.(initialName, splitOverrides.current);
          if (data) {
            iframeRef.current?.contentWindow?.postMessage({ type: "set-data", data }, "*");
          }
          break;
        }

        // ----- 拖动腔: 用新矩形重算内部件, 再推回编辑器 -----
        case "cavity-drag": {
          const engine = getKageEngine();
          if (!engine?.ready || !initialName) break;
          const idx = Number(msg.index ?? 0);
          const r = msg.rect as { x1: number; y1: number; x2: number; y2: number } | undefined;
          if (!r) break;
          const key = `${idx}`;
          const base = baseCavity.current[key] ?? { ...r };
          const baseT = baseTarget.current[key] ?? { ...r };
          // 新腔 -> 内部件矩形: 把"腔的仿射变化"套到原 target 上
          const aff = (v: number, b1: number, b2: number, n1: number, n2: number) =>
            n1 + ((v - b1) * (n2 - n1)) / Math.max(1e-6, b2 - b1);
          const target = {
            x1: aff(baseT.x1, base.x1, base.x2, r.x1, r.x2),
            y1: aff(baseT.y1, base.y1, base.y2, r.y1, r.y2),
            x2: aff(baseT.x2, base.x1, base.x2, r.x1, r.x2),
            y2: aff(baseT.y2, base.y1, base.y2, r.y1, r.y2),
          };
          // D-S: 接缝 = 原始角点, 落点 = 新角点 (只看点, 不看内容)
          //   编码: S′ = S + 100;  D.x>100 ? D′=D+(−100,+100) : D′=D+(+100,+100)
          const corner = String(msg.corner ?? "");
          // 接缝点 = 原始角点; 落点 = 新角点 (未移动的轴用 100/100 表示恒等)
          const ID = 100;
          const px = corner.includes("l") ? base.x1 : corner.includes("r") ? base.x2 : ID;
          const nx = corner.includes("l") ? r.x1 : corner.includes("r") ? r.x2 : ID;
          const py = corner.includes("t") ? base.y1 : corner.includes("b") ? base.y2 : ID;
          const ny = corner.includes("t") ? r.y1 : corner.includes("b") ? r.y2 : ID;
          const movedX = Math.abs(nx - px) > 0.05;
          const movedY = Math.abs(ny - py) > 0.05;
          const seamX = movedX ? px : ID;
          const destX = movedX ? nx : ID;
          const seamY = movedY ? py : ID;
          const destY = movedY ? ny : ID;
          // 累积每个角的接缝: 拖不同角 = 多条 D-S (引擎会嵌套成合成字形)
          const perCorner = seamsRef.current[key] ?? (seamsRef.current[key] = {});
          if (movedX || movedY) {
            perCorner[corner] = { seamX, seamY, destX, destY };
          } else {
            delete perCorner[corner];
          }
          const seams = ["lt", "rt", "lb", "rb"]
            .map((c) => perCorner[c])
            .filter(Boolean) as Array<{ seamX: number; seamY: number; destX: number; destY: number }>;
          cavityOverrides.current[key] = {
            rect: target,
            ...(seams.length === 1 ? { stretch: seams[0] } : {}),
            ...(seams.length > 1 ? { seams } : {}),
          };
          // 拖动中由编辑器本地预览 (不改数据), 松手才整块重算
          if (msg.phase === "move") break;
          const data = engine.kageDataFromIdsHier?.(
            initialName, splitOverrides.current, cavityOverrides.current);
          if (data) {
            iframeRef.current?.contentWindow?.postMessage({ type: "set-data", data }, "*");
          }
          break;
        }

        // ----- Enter 改名通知 (暂不做实时处理) -----
        case "name-change":
          break;
      }
    };

    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [onGlyphSubmit, initialName]);

  // 分界线显示开关变化 → 通知编辑器
  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: "toggle-splits", visible: showSplits },
      "*",
    );
  }, [showSplits, loaded]);

  // ============================================================
  // iframe 加载完成后发送 set-name (如果有)
  // ============================================================

  const injectFontCss = useCallback(() => {
    try {
      const doc = iframeRef.current?.contentDocument;
      if (doc) {
        const style = doc.createElement("style");
        style.textContent = `
          body, button, input, select, textarea {
            font-size: 10px !important;
          }
          .cm-editor, .cm-content, .CodeMirror {
            font-size: 9px !important;
          }
        `;
        doc.head.appendChild(style);
      }
    } catch (_) { /* 跨域则忽略 */ }
  }, []);

  const handleLoad = useCallback(() => {
    setLoaded(true);
    injectFontCss();
    if (initialName && iframeRef.current?.contentWindow) {
      // 延迟发送: iframe onLoad 时 React 可能还没挂载, message listener 未注册
      setTimeout(() => {
        iframeRef.current?.contentWindow?.postMessage(
          { type: "set-name", name: initialName },
          "*"
        );
      }, 300);
    }
  }, [initialName, injectFontCss]);

  // ============================================================
  // 外部可以在 initialData 变化时重新加载 iframe
  // ============================================================

  const src = buildUrl();

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      {!loaded && (
        <div style={{
          padding: "12px", fontSize: "13px", color: "var(--text-muted)",
          textAlign: "center",
        }}>
          KAGE 编辑器加载中...
        </div>
      )}
      <iframe
        ref={iframeRef}
        src={src}
        onLoad={handleLoad}
        style={{
          flex: 1,
          border: "none",
          display: loaded ? "block" : "none",
          minHeight: 0,
        }}
        title="KAGE Glyph Editor"
      />
    </div>
  );
}
