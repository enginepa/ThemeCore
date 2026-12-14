/*
 * Copyright (c) 2026 Engine - MIT License
 */

import { dom } from 'clover:renderer';

const GUILD_WEBVIEW_SELECTOR = 'webview#guild_web, webview.guild-webview';

/**
 * 统一管理腾讯频道 <webview> 的 CSS 注入、热更新与干净卸载。
 * 复用 CloverNT 共享 dom.observe，具备 getWebContentsId 就绪探测与空 CSS 自动清理。
 */
export function createGuildWebviewStylist() {
    let currentCss = '';
    let disposed = false;
    let stopObserve = null;

    /** @type {Map<HTMLElement, { key: string | null, injectedCss: string, seq: number, onReload: () => void }>} */
    const tracked = new Map();

    const syncWebview = async (webview, force = false) => {
        const state = tracked.get(webview);
        if (!state || disposed) return;
        if (typeof webview.insertCSS !== 'function') return;

        if (!force && state.key && state.injectedCss === currentCss) {
            return;
        }
        if (!currentCss && !state.key) {
            return;
        }

        const seq = ++state.seq;
        const prevKey = state.key;
        state.key = null;
        state.injectedCss = '';

        if (prevKey && typeof webview.removeInsertedCSS === 'function') {
            try {
                await webview.removeInsertedCSS(prevKey);
            } catch {
                // webview 可能已重载或尚未就绪，忽略旧 key 清理失败
            }
        }

        if (disposed || seq !== state.seq || tracked.get(webview) !== state || !currentCss) return;

        try {
            const targetCss = currentCss;
            const nextKey = await webview.insertCSS(targetCss);
            if (disposed || seq !== state.seq || tracked.get(webview) !== state) {
                if (nextKey && typeof webview.removeInsertedCSS === 'function') {
                    void webview.removeInsertedCSS(nextKey).catch(() => {});
                }
                return;
            }
            state.key = nextKey || null;
            state.injectedCss = state.key ? targetCss : '';
        } catch {
            // 等待 dom-ready 事件自动补注
        }
    };

    const detachWebview = (webview) => {
        const state = tracked.get(webview);
        if (!state) return;
        state.seq += 1;
        tracked.delete(webview);
        webview.removeEventListener('dom-ready', state.onReload);
        webview.removeEventListener('did-navigate', state.onReload);
        if (state.key && typeof webview.removeInsertedCSS === 'function') {
            void webview.removeInsertedCSS(state.key).catch(() => {});
        }
    };

    const attachWebview = (webview) => {
        if (!webview || tracked.has(webview) || disposed) return;
        const onReload = () => {
            const state = tracked.get(webview);
            if (state) {
                state.key = null;
                state.injectedCss = '';
            }
            void syncWebview(webview, true);
        };
        tracked.set(webview, { key: null, injectedCss: '', seq: 0, onReload });
        webview.addEventListener('dom-ready', onReload);
        webview.addEventListener('did-navigate', onReload);

        let alreadyReady = false;
        try {
            if (typeof webview.getWebContentsId === 'function') {
                alreadyReady = Number(webview.getWebContentsId()) > 0;
            }
        } catch {
            alreadyReady = false;
        }
        if (alreadyReady && currentCss) {
            void syncWebview(webview, true);
        }
    };

    const ensureObserver = () => {
        if (stopObserve || disposed) return;
        stopObserve = dom.observe(GUILD_WEBVIEW_SELECTOR, (webview) => {
            attachWebview(webview);
            return () => {
                detachWebview(webview);
            };
        });
    };

    const clear = () => {
        currentCss = '';
        stopObserve?.();
        stopObserve = null;
        for (const webview of [...tracked.keys()]) {
            detachWebview(webview);
        }
        tracked.clear();
    };

    return {
        update(css) {
            if (disposed) return;
            const nextCss = typeof css === 'string' ? css : '';
            if (!nextCss) {
                clear();
                return;
            }
            const changed = nextCss !== currentCss;
            currentCss = nextCss;
            ensureObserver();
            if (!changed) return;
            for (const webview of tracked.keys()) {
                void syncWebview(webview, false);
            }
        },
        clear,
        dispose() {
            if (disposed) return;
            disposed = true;
            clear();
        },
    };
}
