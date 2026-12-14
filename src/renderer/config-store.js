/*
 * Copyright (c) 2026 Engine - MIT License
 */

import { bridge, log } from 'clover:renderer';

function isSameShallowConfig(a, b, keys) {
    if (a === b) return true;
    if (!a || !b) return false;
    for (const key of keys) {
        if (a[key] !== b[key]) return false;
    }
    return true;
}

/**
 * 创建跨窗口实时同步且带浅对比去重的插件配置控制器。
 * @param {{
 *   pluginId: string,
 *   channelName: string,
 *   defaults: Record<string, unknown>,
 *   normalizeConfig: (raw: unknown) => Record<string, unknown>,
 * }} options
 */
export function createConfigStore({ pluginId, channelName, defaults, normalizeConfig }) {
    const logger = log(pluginId);
    const api = bridge.plugin(pluginId);
    const listeners = new Set();
    const configKeys = Object.keys(defaults);
    let current = { ...defaults };
    let hasLoaded = false;
    let disposed = false;

    let channel = null;
    try {
        if (typeof BroadcastChannel === 'function' && channelName) {
            channel = new BroadcastChannel(channelName);
        }
    } catch {
        channel = null;
    }

    const notify = (next, force = false) => {
        const normalized = normalizeConfig(next);
        if (!force && hasLoaded && isSameShallowConfig(current, normalized, configKeys)) {
            return false;
        }
        hasLoaded = true;
        current = normalized;
        for (const fn of listeners) {
            try {
                fn(current);
            } catch (err) {
                logger.warn(`config listener error: ${err?.message ?? String(err)}`);
            }
        }
        return true;
    };

    const onBroadcast = (event) => {
        if (disposed || !event?.data || event.data.type !== 'config-update') return;
        notify(event.data.config);
    };

    if (channel) {
        channel.addEventListener('message', onBroadcast);
    }

    const syncFromMain = async () => {
        if (disposed) return current;
        try {
            const remote = await api.call('getConfig');
            notify(remote);
        } catch (err) {
            logger.warn(`getConfig failed: ${err?.message ?? String(err)}`);
        }
        return current;
    };

    const onWindowFocus = () => {
        void syncFromMain();
    };
    window.addEventListener('focus', onWindowFocus);

    const broadcastUpdate = (next) => {
        if (!channel || disposed) return;
        try {
            channel.postMessage({ type: 'config-update', config: next });
        } catch {
            // 忽略频道已关闭时的偶发异常
        }
    };

    return {
        get() {
            return current;
        },
        async load() {
            return syncFromMain();
        },
        async patch(partial) {
            const next = normalizeConfig(await api.call('patchConfig', partial));
            notify(next);
            broadcastUpdate(next);
            return next;
        },
        async reset() {
            const next = normalizeConfig(await api.call('resetConfig'));
            notify(next);
            broadcastUpdate(next);
            return next;
        },
        async getMeta() {
            return api.call('getMeta');
        },
        subscribe(listener, immediate = false) {
            listeners.add(listener);
            if (immediate) {
                listener(current);
            }
            return () => listeners.delete(listener);
        },
        dispose() {
            disposed = true;
            listeners.clear();
            window.removeEventListener('focus', onWindowFocus);
            if (channel) {
                channel.removeEventListener('message', onBroadcast);
                channel.close();
                channel = null;
            }
        },
    };
}
