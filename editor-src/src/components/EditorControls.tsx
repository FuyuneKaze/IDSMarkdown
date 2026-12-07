// SPDX-License-Identifier: GPL-3.0-only
// Copyright 2020, 2025  kurgm

import clsx from 'clsx/lite';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAppDispatch, useAppSelector } from '../hooks';
import { editorActions } from '../actions/editor';
import { selectActions } from '../actions/select';
import { undoActions } from '../actions/undo';
import { displayActions } from '../actions/display';
import { submitGlyphSelector } from '../selectors/submitGlyph';
import { unparseGlyph } from '../kageUtils/glyph';

import SelectionInfo from './SelectionInfo';
import SubmitPreview from './SubmitPreview';

import styles from './EditorControls.module.css';

interface EditorControlsProps {
  className?: string;
}

// 完整 IDS 算符表 (含镜像/旋转/减去), 供命名框右侧的下拉使用
const IDS_OPS = ['⿰','⿱','⿲','⿳','⿴','⿵','⿶','⿷','⿸','⿹','⿺','⿼','⿽','⿻','⿾','⿿','㇯'];

const EditorControls = (props: EditorControlsProps) => {
  const glyph = useAppSelector((state) => state.glyph);
  const selection = useAppSelector((state) => state.selection);
  const clipboard = useAppSelector((state) => state.clipboard);
  const freehandMode = useAppSelector((state) => state.freehandMode);
  const undoLength = useAppSelector((state) => state.undoStacks.undo.length);
  const redoLength = useAppSelector((state) => state.undoStacks.redo.length);

  const glyphName = useAppSelector((state) => state.glyphName);
  const submitGlyph = useAppSelector(submitGlyphSelector);

  const undoDisabled = undoLength === 0;
  const redoDisabled = redoLength === 0;
  const pasteDisabled = clipboard.length === 0;
  const decomposeDisabled = !selection.some((index) => glyph[index].value[0] === 99);

  const dispatch = useAppDispatch();
  const undo = useCallback(() => {
    dispatch(undoActions.undo());
  }, [dispatch]);
  const redo = useCallback(() => {
    dispatch(undoActions.redo());
  }, [dispatch]);
  const selectAll = useCallback(() => {
    dispatch(selectActions.selectAll());
  }, [dispatch]);
  const selectDeselected = useCallback(() => {
    dispatch(selectActions.selectDeselected());
  }, [dispatch]);
  const copy = useCallback(() => {
    dispatch(editorActions.copy());
  }, [dispatch]);
  const paste = useCallback(() => {
    dispatch(editorActions.paste());
  }, [dispatch]);
  const cut = useCallback(() => {
    dispatch(editorActions.cut());
  }, [dispatch]);
  const toggleFreehand = useCallback(() => {
    dispatch(editorActions.toggleFreehand());
  }, [dispatch]);
  const decompose = useCallback(() => {
    dispatch(editorActions.decomposeSelected());
  }, [dispatch]);
  const options = useCallback(() => {
    dispatch(displayActions.openOptionModal());
  }, [dispatch]);
  const finishEdit = useCallback((evt: React.MouseEvent) => {
    dispatch(editorActions.finishEdit(evt.nativeEvent));
  }, [dispatch]);
  const nameInputRef = useRef<HTMLInputElement>(null);
  // 命名框右侧的 IDS 算符下拉: **始终**列出全部算符, 点一下插到光标处。
  // （原来是 <datalist>, 会按已输入内容过滤, 且选中会覆盖整个名称 —— 不适合作插入用）
  const [idsOpen, setIdsOpen] = useState(false);
  // 下拉用 fixed 定位: 面板区域有 overflow 裁剪, 绝对定位会被下面部件区盖住
  const idsTriggerRef = useRef<HTMLButtonElement>(null);
  const [idsPos, setIdsPos] = useState<{ left: number; top: number } | null>(null);
  const openIdsMenu = useCallback(() => {
    const r = idsTriggerRef.current?.getBoundingClientRect();
    if (r) {
      const w = Math.min(300, window.innerWidth - 12);
      const left = Math.min(Math.max(6, r.left), Math.max(6, window.innerWidth - w - 6));
      const top = Math.min(r.bottom + 4, window.innerHeight - 120);
      setIdsPos({ left, top });
    }
    setIdsOpen((v) => !v);
  }, []);
  const insertIdsOp = useCallback((op: string) => {
    const el = nameInputRef.current;
    const cur = glyphName ?? '';
    const start = el?.selectionStart ?? cur.length;
    const end = el?.selectionEnd ?? start;
    const next = cur.slice(0, start) + op + cur.slice(end);
    dispatch(editorActions.changeGlyphName(next));
    setIdsOpen(false);
    requestAnimationFrame(() => {
      el?.focus();
      const caret = start + op.length;
      try { el?.setSelectionRange(caret, caret); } catch { /* ignore */ }
    });
  }, [dispatch, glyphName]);
  const changeGlyphName = useCallback((evt: React.ChangeEvent<HTMLInputElement>) => {
    dispatch(editorActions.changeGlyphName(evt.target.value));
  }, [dispatch]);
  const handleNameKeyDown = useCallback((evt: React.KeyboardEvent<HTMLInputElement>) => {
    if (evt.key === 'Enter') {/*回车发送 */
      evt.preventDefault();
      const chw = (window as any).chrome?.webview;
      if (chw) {
        chw.postMessage(JSON.stringify({
          type: 'name-change',
          name: glyphName,
          data: unparseGlyph(submitGlyph),
        }));
      }
      // iframe postMessage (IDS Markdown Editor 集成)
      else if (window.parent !== window) {
        window.parent.postMessage({
          type: 'name-change',
          name: glyphName,
          data: unparseGlyph(submitGlyph),
        }, '*');
      }
      nameInputRef.current?.blur();
    }
  }, [glyphName, submitGlyph]);

  useEffect(() => {
    const chw = (window as any).chrome?.webview;
    // WebView2 模式: 监听 chrome.webview 消息
    if (chw) {
      const handler = (event: any) => {
        const msg = event.data;  // PostWebMessageAsJson 已解析为对象
        if (msg.type === 'set-name') {
          dispatch(editorActions.changeGlyphName(msg.name));
        }
      };
      chw.addEventListener('message', handler);
      return () => {
        chw.removeEventListener('message', handler);
      };
    }
    // iframe 模式 (IDS Markdown Editor 集成): 监听 window message
    if (window.parent !== window) {
      const handler = (event: MessageEvent) => {
        const msg = event.data;
        if (msg?.type === 'set-name') {
          dispatch(editorActions.changeGlyphName(msg.name));
        }
      };
      window.addEventListener('message', handler);
      return () => {
        window.removeEventListener('message', handler);
      };
    }
  }, [dispatch]);

  const { t } = useTranslation();
  return (
    <div className={clsx(styles.editorControls, props.className)}>
      <SelectionInfo className={styles.selectControl} />
      <div className={styles.controlButtons}>
        <button
          disabled={undoDisabled}
          onClick={undo}
        >
          {t('undo')}
        </button>
        <button
          disabled={redoDisabled}
          onClick={redo}
        >
          {t('redo')}
        </button>
        <button
          disabled={glyph.length === 0}
          onClick={selectAll}
        >
          {t('select all')}
        </button>
        <button
          disabled={glyph.length === 0}
          onClick={selectDeselected}
        >
          {t('invert selection')}
        </button>
        <button
          disabled={selection.length === 0}
          onClick={copy}
        >
          {t('copy')}
        </button>
        <button
          disabled={pasteDisabled}
          onClick={paste}
        >
          {t('paste')}
        </button>
        <button
          disabled={selection.length === 0}
          onClick={cut}
        >
          {t('cut')}
        </button>
        <button
          onClick={toggleFreehand}
        >
          {freehandMode ? t('end freehand') : t('start freehand')}
        </button>
        <button
          disabled={decomposeDisabled}
          onClick={decompose}
        >
          {t('decompose')}
        </button>
        <button
          onClick={options}
        >
          {t('options')}
        </button>
      </div>
      <div className={styles.preview}>
        <label className={styles.nameEdit}>
          <input
            type="text"
            ref={nameInputRef}/*发送名称 */
            value={glyphName}
            onChange={changeGlyphName}
            onKeyDown={handleNameKeyDown}
            placeholder='字形名称'
          />
               <button
               type="button"
               ref={idsTriggerRef}
               className={"idssym " + styles.idsTrigger}
               onClick={openIdsMenu}
               title="插入 IDS 算符"
               >⿻▾</button>
               {idsOpen && (
               <div className={styles.idsMenu} style={idsPos ? { left: idsPos.left, top: idsPos.top } : undefined}>
               <div className={styles.idsGrid}>
               {IDS_OPS.map((op) => (
               <button
               key={op}
               type="button"
               className={"idssym " + styles.idsCell}
               onClick={() => insertIdsOp(op)}
               >{op}</button>
               ))}
               </div>
               </div>
               )}
        </label>
        <SubmitPreview className={styles.previewThumbnail} />
        <button onClick={finishEdit}>
          {t('finish edit')}
        </button>
      </div>
    </div>
  );
};

export default EditorControls;
