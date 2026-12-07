// SPDX-License-Identifier: GPL-3.0-only
// Copyright 2020, 2022, 2023, 2025  kurgm

import { useEffect } from 'react';

import args from '../args';

import { useAppSelector } from '../hooks';
import { submitGlyphSelector } from '../selectors/submitGlyph';
import { unparseGlyph } from '../kageUtils/glyph';

const SubmitForm = () => {
  const glyphName = useAppSelector((state) => state.glyphName);
  const exitEvent = useAppSelector((state) => state.exitEvent);
  const glyph = useAppSelector(submitGlyphSelector);
  useEffect(() => {
    if (exitEvent) {
      // 通过 WebView2 发送 KAGE 数据到 Qt 主机
      const chw = (window as any).chrome?.webview;
      if (chw) {
        chw.postMessage(JSON.stringify({
          type: 'glyph-submit',
          name: glyphName,
          data: unparseGlyph(glyph),
          related: args.related,
        }));
      }
      // iframe postMessage (IDS Markdown Editor 集成)
      else if (window.parent !== window) {
        window.parent.postMessage({
          type: 'glyph-submit',
          name: glyphName,
          data: unparseGlyph(glyph),
          related: args.related,
        }, '*');
      }
    }
  }, [exitEvent]);
  return null;
};

export default SubmitForm;
