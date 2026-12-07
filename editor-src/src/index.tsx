// SPDX-License-Identifier: GPL-3.0-only
// Copyright 2020, 2022  kurgm

import React from 'react';
import ReactDOM from 'react-dom/client';

import { Provider } from 'react-redux';

import store from './store';
import App from './App';
import reportWebVitals from './reportWebVitals';
import './i18n';

import './index.css';

// 本地改动 (dsh 项目): 宿主可以用 postMessage 实时替换字形
//   收 { type: 'set-data', data: '<KAGE>' } → 整块替换
import { parseGlyph } from './kageUtils/glyph';
import { editorActions } from './actions/editor';

let lastSetData = '';
window.addEventListener('message', (ev) => {
  const msg = ev.data;
  if (msg && msg.type === 'toggle-splits') {
    window.dispatchEvent(new CustomEvent('dsh-toggle-splits', { detail: msg.visible !== false }));
    return;
  }
  if (msg && msg.type === 'set-data' && typeof msg.data === 'string' && msg.data) {
    try {
      if (msg.data === lastSetData) return;
      lastSetData = msg.data;
      store.dispatch(editorActions.replaceGlyph(parseGlyph(msg.data)));
    } catch (e) {
      console.warn('[kage-editor] set-data failed', e);
    }
  }
});

const root = ReactDOM.createRoot(
  document.getElementById('root') as HTMLElement
);
root.render(
  <React.StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </React.StrictMode>
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();

// IDS 算符字体：复用宿主的同一份子集。
// **只作用在算符按钮上**（.idssym），绝不覆盖 body/input 的字体 ——
// 否则字宽变化会把原来紧凑的按钮条挤坏（实测会把四字提示挤换行）。
{
  const fontUrl = new URL("../fonts/ids-symbols.woff2", document.baseURI).href;
  const style = document.createElement("style");
  style.textContent =
    '@font-face{font-family:"IDS Symbols";' +
    `src:url("${fontUrl}") format("woff2");` +
    'unicode-range:U+2FF0-2FFF,U+31EF,U+1F504;font-display:swap}' +
    '.idssym{font-family:"IDS Symbols",inherit;font-feature-settings:normal}';
  document.head.appendChild(style);
}

// 旧构建产物里的模块级样式覆盖表（全局规则已进 src/index.css）。
// 必须晚于模块 CSS 加载，所以运行时 append。
{
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = new URL("kage-theme-restore.css", document.baseURI).href;
  document.head.appendChild(link);
}
