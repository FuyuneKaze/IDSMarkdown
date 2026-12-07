// SPDX-License-Identifier: GPL-3.0-only
// Copyright 2020, 2022  kurgm

import { gwHosts } from "./args";

// Responses from GlyphWiki's API for glyphEditor lack headers required for cross-origin requests.
// We call GlyphWiki's API directly if it is same-origin (i.e. this app is deployed to GlyphWiki site),
// otherwise we call it via the reverse proxy that adds the 'Access-Control-Allow-Origin: *' header in the response.

const isSameOriginAPI = (
  ["http:", "https:"].includes(window.location.protocol) &&
  gwHosts.includes(window.location.host)
);

const apiUrlPrefix = isSameOriginAPI
  ? ''
  : 'https://asia-northeast1-ku6goma.cloudfunctions.net/gwproxy';

const isWebView2 = !!(window as any).chrome?.webview;

const callApi = async (path: string) => {
  const response = await fetch(apiUrlPrefix + path);
  if (!response.ok) {
    throw new Error('API error occurred');
  }
  return new URLSearchParams(await response.text());
};

let sourceRequestId = 0;

export const getSource = async (name: string) => {
  if (isWebView2) {
    const chw = (window as any).chrome?.webview;
    const id = ++sourceRequestId;
    return new Promise<string | null>((resolve) => {
      const handler = (event: any) => {
        const msg = event.data;  // PostWebMessageAsJson 已解析为对象
        if (msg.type === 'source-result' && msg.id === id) {
          chw.removeEventListener('message', handler);
          resolve(msg.data || null);
        }
      };
      chw.addEventListener('message', handler);
      chw.postMessage(JSON.stringify({
        type: 'get-source',
        name: name,
        id: id,
      }));
    });
  }
  // iframe postMessage (IDS Markdown Editor 集成)
  if (window.parent !== window) {
    const id = ++sourceRequestId;
    return new Promise<string | null>((resolve) => {
      const handler = (event: MessageEvent) => {
        const msg = event.data;
        if (msg?.type === 'source-result' && msg.id === id) {
          window.removeEventListener('message', handler);
          resolve(msg.data || null);
        }
      };
      window.addEventListener('message', handler);
      window.parent.postMessage({ type: 'get-source', name, id }, '*');
    });
  }
  const result = await callApi(`/get_source.cgi?name=${encodeURIComponent(name)}`);
  return result.get('data');
};

let searchRequestId = 0;

export const search = async (query: string) => {
  if (isWebView2) {
    const chw = (window as any).chrome?.webview;
    const id = ++searchRequestId;
    return new Promise<string>((resolve) => {
      const handler = (event: any) => {
        const msg = event.data;  // PostWebMessageAsJson 已解析为对象
        if (msg.type === 'search-result' && msg.id === id) {
          chw.removeEventListener('message', handler);
          resolve(msg.data);
        }
      };
      chw.addEventListener('message', handler);
      chw.postMessage(JSON.stringify({
        type: 'search',
        query: query,
        id: id,
      }));
    });
  }
  // iframe postMessage (IDS Markdown Editor 集成)
  if (window.parent !== window) {
    const id = ++searchRequestId;
    return new Promise<string>((resolve) => {
      const handler = (event: MessageEvent) => {
        const msg = event.data;
        if (msg?.type === 'search-result' && msg.id === id) {
          window.removeEventListener('message', handler);
          resolve(msg.data);
        }
      };
      window.addEventListener('message', handler);
      window.parent.postMessage({ type: 'search', query, id }, '*');
    });
  }
  const result = await callApi(`/search4ge.cgi?query=${encodeURIComponent(query)}`);
  return result.get('data')!;
};

export const getCandidate = async (name: string) => {
  if (isWebView2) return '';  // WebView2 嵌入模式禁用
  const result = await callApi(`/get_candidate.cgi?name=${encodeURIComponent(name)}`);
  return result.get('data')!;
};
