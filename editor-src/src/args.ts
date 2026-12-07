// SPDX-License-Identifier: GPL-3.0-only
// Copyright 2020, 2022, 2025  kurgm
//
// 本地改动 (dsh 项目): 增加 splits 参数 —— 宿主把算符分界线位置通过 URL 传进来,
// 供 SplitHandles 组件绘制可拖动的分界线。格式: splits=v0.42;h0.55
// (v=竖线, 位置是 x/200; h=横线, 位置是 y/200)。

const args = new URLSearchParams(window.location.hash.slice(1));

let host = args.get('host');
let ssl = args.get('ssl') !== 'false';
const name = args.get('name');
const related = args.get('related') || 'u3013';
const edittime = args.get('edittime');
const data = args.get('data') || '';
const summary = args.get('summary') || '';
const splits = args.get('splits') || '';
// 包围算符的腔矩形: x1,y1,x2,y2,index;...
const cavities = args.get('cavities') || '';

export const gwHosts = [
    'glyphwiki.org',
    'en.glyphwiki.org',
    'ko.glyphwiki.org',
    'zhs.glyphwiki.org',
    'zht.glyphwiki.org',
    'non-ssl.glyphwiki.org',
];

if (!host && document.referrer) {
    try {
        const referrerUrl = new URL(document.referrer);
        if (gwHosts.includes(referrerUrl.host)) {
            host = referrerUrl.host;
            ssl = referrerUrl.protocol === 'https:';
        }
    } catch {
        // ignore invalid referrer
    }
}

if (!host && gwHosts.includes(window.location.host)) {
    host = window.location.host;
    ssl = window.location.protocol === 'https:';
}

if (!host || !gwHosts.includes(host)) {
    host = 'glyphwiki.org';
}

const sanitizedArgs = {
    host,
    ssl,
    name,
    related,
    edittime,
    data,
    summary,
    splits,
    cavities,
};

export default sanitizedArgs;
