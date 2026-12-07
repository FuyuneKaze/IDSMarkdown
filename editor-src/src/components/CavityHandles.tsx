// SPDX-License-Identifier: GPL-3.0-only
//
// 本地改动 (dsh 项目): 包围算符的"腔"矩形叠加层
//
// 数据来源: URL 参数 cavities=x1,y1,x2,y2,index;... (根坐标系, 0..200)
// 交互: 拖 4 条边 / 4 个角 → 本地实时更新 → rAF 节流 postMessage:
//   { type: 'cavity-drag', index, rect, phase }   phase = 'move' | 'commit'
// 宿主用新腔重算内部件矩形, 再 set-data 回来。

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import args from '../args';

const ACCENT = 'rgba(250, 204, 21, 0.55)';  // 腔: 低透明度黄 (与分界线同色系)
const HANDLE_FILL = '#FACC15';  // 手柄: 与 split 手柄一致的黄色
const H = 8;

interface Rect { x1: number; y1: number; x2: number; y2: number }
interface CavEntry {
    index: number;
    rect: Rect;          // 腔 (拖动对象)
    target: Rect;        // 内部件矩形 (本地预览用基准)
}

const parseCavities = (s: string): CavEntry[] => {
    const out: CavEntry[] = [];
    if (!s) return out;
    for (const item of s.split(';')) {
        const f = item.trim().split(',').map((x) => parseFloat(x));
        if (f.length < 5 || f.some((x, i) => i < 5 && !Number.isFinite(x))) continue;
        const target: Rect = f.length >= 9 && f.slice(5, 9).every((x) => Number.isFinite(x))
            ? { x1: f[5], y1: f[6], x2: f[7], y2: f[8] }
            : { ...{ x1: f[0], y1: f[1], x2: f[2], y2: f[3] } };
        out.push({ rect: { x1: f[0], y1: f[1], x2: f[2], y2: f[3] }, index: f[4], target });
    }
    return out;
};

type DragKind = 'lt' | 'rt' | 'lb' | 'rb';   // 只暴露 4 个角 (D-S 的接缝点)

const CavityHandles = () => {
    const initial = useMemo(() => parseCavities(args.cavities), []);
    const baseRects = useRef<Record<number, Rect>>({});
    const [items, setItems] = useState<CavEntry[]>(initial);
    useEffect(() => {
        initial.forEach((e, i) => { baseRects.current[i] = { ...e.rect }; });
    }, [initial]);
    const [visible, setVisible] = useState(true);
    const dragRef = useRef<{ arrayIndex: number; kind: DragKind; svg: SVGSVGElement; start: Rect } | null>(null);
    const rafRef = useRef<number | null>(null);
    const lastSent = useRef(0);

    useEffect(() => {
        const onToggle = (evt: Event) => setVisible((evt as CustomEvent).detail !== false);
        window.addEventListener('dsh-toggle-splits', onToggle as EventListener);
        return () => window.removeEventListener('dsh-toggle-splits', onToggle as EventListener);
    }, []);

    const toGlyph = useCallback((svg: SVGSVGElement, x: number, y: number) => {
        const ctm = svg.getScreenCTM();
        if (!ctm) return null;
        const pt = svg.createSVGPoint();
        pt.x = x; pt.y = y;
        return pt.matrixTransform(ctm.inverse());
    }, []);

    const send = useCallback((e: CavEntry, corner: DragKind, phase: 'move' | 'commit') => {
        window.parent.postMessage(
            { type: 'cavity-drag', index: e.index, rect: e.rect, corner, phase }, '*');
    }, []);

    const down = useCallback((evt: React.PointerEvent, arrayIndex: number, kind: DragKind) => {
        const el = evt.currentTarget as unknown as { ownerSVGElement?: SVGSVGElement };
        const svg = el.ownerSVGElement ?? null;
        if (!svg) return;
        evt.stopPropagation();
        evt.preventDefault();
        (evt.currentTarget as Element).setPointerCapture?.(evt.pointerId);
        dragRef.current = { arrayIndex, kind, svg, start: { ...items[arrayIndex].rect } };
    }, [items]);

    const move = useCallback((evt: React.PointerEvent) => {
        const drag = dragRef.current;
        if (!drag) return;
        const p = toGlyph(drag.svg, evt.clientX, evt.clientY);
        if (!p) return;
        const MIN = 8;
        const r: Rect = { ...drag.start };
        const x = Math.min(200, Math.max(0, p.x));
        const y = Math.min(200, Math.max(0, p.y));
        // 只动被拖那个角的两条边
        if (drag.kind.includes('l')) r.x1 = Math.min(x, r.x2 - MIN);
        if (drag.kind.includes('r')) r.x2 = Math.max(x, r.x1 + MIN);
        if (drag.kind.includes('t')) r.y1 = Math.min(y, r.y2 - MIN);
        if (drag.kind.includes('b')) r.y2 = Math.max(y, r.y1 + MIN);
        const next: CavEntry = { ...items[drag.arrayIndex], rect: r };
        setItems((prev) => prev.map((e, i) => (i === drag.arrayIndex ? next : e)));
        if (rafRef.current !== null) return;
        rafRef.current = window.requestAnimationFrame(() => {
            rafRef.current = null;
            const now = performance.now();
            if (now - lastSent.current < 33) return;
            lastSent.current = now;
            send(next, drag.kind, 'move');
        });
    }, [items, toGlyph, send]);

    const up = useCallback((evt: React.PointerEvent) => {
        const drag = dragRef.current;
        if (!drag) return;
        dragRef.current = null;
        if (rafRef.current !== null) { window.cancelAnimationFrame(rafRef.current); rafRef.current = null; }
        (evt.currentTarget as Element).releasePointerCapture?.(evt.pointerId);
        const e = items[drag.arrayIndex];
        if (e) send(e, drag.kind, 'commit');
    }, [items, send]);

    if (!visible || items.length === 0) return null;

    return (
        <g className="cavity-handles">
            {items.map((e, ai) => {
                const { x1, y1, x2, y2 } = e.rect;
                const hs: Array<{ kind: DragKind; x: number; y: number }> = [
                    { kind: 'lt', x: x1, y: y1 }, { kind: 'rt', x: x2, y: y1 },
                    { kind: 'lb', x: x1, y: y2 }, { kind: 'rb', x: x2, y: y2 },
                ];
                return (
                    <g key={`cav-${e.index}-${ai}`}>
                        <rect x={x1} y={y1} width={x2 - x1} height={y2 - y1}
                            fill="none" stroke={ACCENT} strokeWidth={1.2}
                            strokeDasharray="5 4" opacity={0.9} />
                        {hs.map((h) => (
                            <rect key={h.kind}
                                x={h.x - H / 2} y={h.y - H / 2} width={H} height={H}
                                fill={HANDLE_FILL} stroke="#1d1d1d" strokeWidth={1}
                                style={{ cursor: 'nwse-resize' }}
                                onPointerDown={(ev) => down(ev, ai, h.kind)}
                                onPointerMove={move}
                                onPointerUp={up}
                                onPointerCancel={up}
                            />
                        ))}
                    </g>
                );
            })}
        </g>
    );
};

export default CavityHandles;
