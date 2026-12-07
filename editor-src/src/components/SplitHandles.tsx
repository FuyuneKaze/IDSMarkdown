// SPDX-License-Identifier: GPL-3.0-only
//
// 本地改动 (dsh 项目): 可拖动的算符分界线 overlay
//
// 数据来源: URL 参数 splits=v|h,coord,x1,y1,x2,y2,index,part,lo,hi,b1,b2;...
//   · axis:               v=竖线(x), h=横线(y)
//   · coord:              分界线在**根坐标系**里的位置 (0..200)
//   · rect:               该节点所占矩形 (嵌套节点用它做坐标反变换)
//   · index/part:         引擎节点 index 与第几刀 (二元算符 part=-1; ⿲⿳ part=0/1)
//   · lo/hi:              该刀的允许范围 (拖动时 clamp)
//   · b1/b2:              (仅二元算符) 前件外沿/后件内沿, 供本地预览重算矩形
//
// 交互: 拖动正方形手柄 → 二元根节点走 SVG transform 本地预览 (零重算);
//      其它节点按 rAF 节流通知宿主重算; 松手 commit 一次, 落地数据。

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import args from '../args';

const ACCENT_YELLOW = '#FACC15';        // 手柄: 亮黄
const LINE_COLOR = 'rgba(250, 204, 21, 0.55)';  // 分界线: 低透明度黄, 不压字形
const HANDLE = 9;
const THROTTLE_MS = 33;

interface SplitEntry {
    axis: 'x' | 'y';
    coord: number;          // 根坐标 0..200
    rect: { x1: number; y1: number; x2: number; y2: number };
    index: number;          // 引擎节点 index
    part: number;           // -1 / 0 / 1
    lo: number;
    hi: number;
    b1?: number;
    b2?: number;
}

const parseSplits = (s: string): SplitEntry[] => {
    const out: SplitEntry[] = [];
    if (!s) return out;
    for (const item of s.split(';')) {
        const f = item.trim().split(',');
        if (f.length < 10) continue;
        const axis = f[0] === 'v' ? 'x' : 'y';
        const num = (i: number, d = NaN) => {
            const v = parseFloat(f[i]);
            return Number.isFinite(v) ? v : d;
        };
        const coord = num(1);
        const rect = { x1: num(2, 0), y1: num(3, 0), x2: num(4, 200), y2: num(5, 200) };
        const index = num(6, 0);
        const part = num(7, -1);
        const lo = num(8, 5);
        const hi = num(9, 195);
        if (!Number.isFinite(coord)) continue;
        const b1 = f.length > 10 ? num(10) : NaN;
        const b2 = f.length > 11 ? num(11) : NaN;
        out.push({
            axis, coord, rect, index, part, lo, hi,
            b1: Number.isFinite(b1) ? b1 : undefined,
            b2: Number.isFinite(b2) ? b2 : undefined,
        });
    }
    return out;
};

const SplitHandles = () => {
    const initial = useMemo(() => parseSplits(args.splits), []);
    const [splits, setSplits] = useState<SplitEntry[]>(initial);
    const [visible, setVisible] = useState(true);
    const dragRef = useRef<{
        arrayIndex: number;
        entry: SplitEntry;
        svg: SVGSVGElement;
        baked?: Array<{ el: SVGGElement; oldRect: { x1: number; y1: number; x2: number; y2: number } }>;
    } | null>(null);
    const lastSent = useRef(0);
    const pendingRaf = useRef<number | null>(null);

    useEffect(() => {
        const onToggle = (evt: Event) => setVisible((evt as CustomEvent).detail !== false);
        window.addEventListener('dsh-toggle-splits', onToggle as EventListener);
        return () => window.removeEventListener('dsh-toggle-splits', onToggle as EventListener);
    }, []);

    const toGlyphCoord = useCallback((svg: SVGSVGElement, clientX: number, clientY: number) => {
        const ctm = svg.getScreenCTM();
        if (!ctm) return null;
        const pt = svg.createSVGPoint();
        pt.x = clientX; pt.y = clientY;
        return pt.matrixTransform(ctm.inverse());
    }, []);

    /** 根坐标 → 该节点自身局部坐标 (0..200) */
    const toLocal = useCallback((e: SplitEntry, rootPos: number): number => {
        const span = e.axis === 'x' ? e.rect.x2 - e.rect.x1 : e.rect.y2 - e.rect.y1;
        const origin = e.axis === 'x' ? e.rect.x1 : e.rect.y1;
        if (e.index === 0 || span <= 1e-6) return rootPos;
        return ((rootPos - origin) * 200) / span;
    }, []);

    /** 局部坐标 → 根坐标 */
    const toRoot = useCallback((e: SplitEntry, local: number): number => {
        const span = e.axis === 'x' ? e.rect.x2 - e.rect.x1 : e.rect.y2 - e.rect.y1;
        const origin = e.axis === 'x' ? e.rect.x1 : e.rect.y1;
        if (e.index === 0 || span <= 1e-6) return local;
        return origin + (local * span) / 200;
    }, []);

    const send = useCallback((e: SplitEntry, local: number, phase: 'move' | 'commit') => {
        window.parent.postMessage(
            { type: 'split-drag', index: e.index, part: e.part, axis: e.axis, coord: local, phase },
            '*',
        );
    }, []);

    const handleDown = useCallback((evt: React.PointerEvent, arrayIndex: number) => {
        const el = evt.currentTarget as unknown as { ownerSVGElement?: SVGSVGElement };
        const svg = el.ownerSVGElement ?? null;
        if (!svg) return;
        evt.stopPropagation();
        evt.preventDefault();
        (evt.currentTarget as Element).setPointerCapture?.(evt.pointerId);
        const entry = splits[arrayIndex];
        dragRef.current = { arrayIndex, entry, svg };
    }, [splits]);

    const handleMove = useCallback((evt: React.PointerEvent) => {
        const drag = dragRef.current;
        if (!drag) return;
        const p = toGlyphCoord(drag.svg, evt.clientX, evt.clientY);
        if (!p) return;
        const rootPos = drag.entry.axis === 'x' ? p.x : p.y;
        const local = Math.min(drag.entry.hi, Math.max(drag.entry.lo, toLocal(drag.entry, rootPos)));
        const next: SplitEntry = { ...drag.entry, coord: toRoot(drag.entry, local) };
        setSplits((prev) => prev.map((s, i) => (i === drag.arrayIndex ? next : s)));

        // 统一走"请宿主重算": 拖动中的几何与松手后完全一致
        // (之前用 <g> transform 缩放轮廓, 视觉上像"机械缩放", 与最终结果会有出入)
        if (pendingRaf.current !== null) return;
        pendingRaf.current = window.requestAnimationFrame(() => {
            pendingRaf.current = null;
            const now = performance.now();
            if (now - lastSent.current < THROTTLE_MS) return;
            lastSent.current = now;
            send(drag.entry, local, 'move');
        });
    }, [toGlyphCoord, toLocal, toRoot, send]);

    const finishDrag = useCallback((evt: React.PointerEvent) => {
        const drag = dragRef.current;
        if (!drag) return;
        dragRef.current = null;
        if (pendingRaf.current !== null) {
            window.cancelAnimationFrame(pendingRaf.current);
            pendingRaf.current = null;
        }
        (evt.currentTarget as Element).releasePointerCapture?.(evt.pointerId);
        const e = splits[drag.arrayIndex];
        if (!e) return;
        send(e, toLocal(e, e.coord), 'commit');
    }, [splits, toLocal, send]);

    if (!visible || splits.length === 0) return null;

    let vCount = 0;
    let hCount = 0;
    const endPos = (n: number) => (n % 2 === 0 ? -14 - Math.floor(n / 2) * 10 : 214 + Math.floor(n / 2) * 10);

    return (
        <g className="split-handles">
            {splits.map((s, arrayIndex) => {
                const isX = s.axis === 'x';
                const pos = s.coord;
                const slot = isX ? vCount++ : hCount++;
                const edge = endPos(slot);
                const hx = isX ? pos : edge;
                const hy = isX ? edge : pos;
                return (
                    <g key={`${s.index}-${s.part}-${arrayIndex}`}>
                        {isX ? (
                            <line x1={pos} y1={0} x2={pos} y2={200}
                                stroke={LINE_COLOR} strokeWidth={1.3}
                                strokeDasharray="7 4" opacity={0.9} />
                        ) : (
                            <line x1={0} y1={pos} x2={200} y2={pos}
                                stroke={LINE_COLOR} strokeWidth={1.3}
                                strokeDasharray="7 4" opacity={0.9} />
                        )}
                        <rect
                            x={hx - HANDLE / 2} y={hy - HANDLE / 2}
                            width={HANDLE} height={HANDLE}
                            fill={ACCENT_YELLOW} stroke="#1d1d1d" strokeWidth={1}
                            style={{ cursor: isX ? 'ew-resize' : 'ns-resize' }}
                            onPointerDown={(e) => handleDown(e, arrayIndex)}
                            onPointerMove={handleMove}
                            onPointerUp={finishDrag}
                            onPointerCancel={finishDrag}
                        />
                    </g>
                );
            })}
        </g>
    );
};

export default SplitHandles;
