/*
 * Copyright (c) 2026 Engine - MIT License
 */

import { bridge, dom, log, page } from 'clover:renderer';
import { CT_ATTRS, CT_EVENTS, PLUGIN_ID } from '../shared/constants.js';
import { isExcludedRendererUrl, resolveSemanticWindowKind } from '../shared/window-rules.js';
import { createGuildWebviewStylist } from './guild-bridge.js';

const logger = log(PLUGIN_ID);

function buildHideNativeSettingsCss(keys) {
    if (!Array.isArray(keys) || keys.length === 0) return '';
    const selectors = [];
    for (const raw of keys) {
        if (typeof raw !== 'string') continue;
        const key = raw.trim();
        if (!/^[a-z0-9-]+$/i.test(key)) continue;
        selectors.push(
            `html[${CT_ATTRS.WINDOW}="setting"] [${CT_ATTRS.SETTING_NAV}="${key}"]`,
            `html[${CT_ATTRS.WINDOW}="setting"] [${CT_ATTRS.SETTING_SECTION}="${key}"]`,
        );
    }
    if (selectors.length === 0) return '';
    return `${selectors.join(',\n')} {\n    display: none !important;\n}\n`;
}

/**
 * 子主题注册中心：
 * - 统一接管排除页早退、page.whenReady、按 kinds 批量注入/热更新/逆序清理样式槽位
 * - 统一托管频道 <webview> 样式桥与主进程 DWM 材质策略
 * - 精确按 themeId 追踪与回收资源，防止子主题热卸载时残留状态
 */
export function createThemeRegistry(tagger) {
    const coreMainApi = bridge.plugin(PLUGIN_ID);
    let disposed = false;

    /** @type {Map<string, { id: string, enabled: boolean, dispose: () => void }>} */
    const activeThemes = new Map();
    let lastBroadcastActiveId = null;
    let lastBroadcastKey = '';

    const syncActiveThemeRoot = () => {
        let activeId = null;
        for (const [id, entry] of activeThemes.entries()) {
            if (entry.enabled) {
                activeId = id;
            }
        }
        tagger.setActiveThemeAttr(activeId);
        const state = tagger.getState();
        const nextKey = activeId ? `${activeId}|${state.windowKind}|${state.theme}` : '';
        try {
            if (activeId) {
                if (nextKey !== lastBroadcastKey) {
                    lastBroadcastActiveId = activeId;
                    lastBroadcastKey = nextKey;
                    window.dispatchEvent(
                        new CustomEvent(CT_EVENTS.CHANGED, {
                            detail: {
                                activeTheme: activeId,
                                ...state,
                            },
                        }),
                    );
                }
            } else if (lastBroadcastActiveId !== null) {
                lastBroadcastActiveId = null;
                lastBroadcastKey = '';
                window.dispatchEvent(new CustomEvent(CT_EVENTS.DISPOSED));
            }
        } catch {
            // ignore event dispatch errors on closing windows
        }
    };

    const setMaterialPolicy = async (themeId, policy) => {
        try {
            return await coreMainApi.call('setMaterialPolicy', {
                themeId,
                ...(policy || {}),
            });
        } catch (err) {
            logger.warn(`setMaterialPolicy(${themeId}) failed: ${err?.message ?? String(err)}`);
            return null;
        }
    };

    const clearMaterialPolicy = async (themeId) => {
        try {
            return await coreMainApi.call('clearMaterialPolicy', themeId);
        } catch {
            return null;
        }
    };

    const getMaterialState = async () => {
        try {
            return await coreMainApi.call('getMaterialState');
        } catch {
            return null;
        }
    };

    /**
     * 注册并挂载一个子主题的渲染层生命周期。
     * @param {string} themeId
     * @param {{
     *   configStore: ReturnType<import('./config-store.js').createConfigStore>,
     *   styles: Array<{ id: string, kinds?: readonly string[], build: (cfg: any, ctx: any) => string, staticCss?: string }>,
     *   guildCss?: (cfg: any, ctx: any) => string,
     *   materialPolicy?: (cfg: any) => { material: string, themeMode?: string, compatAttrPrefix?: string } | null,
     *   resolveThemeOverride?: (cfg: any) => 'dark' | 'light' | null,
     *   onReady?: (ctx: { info: any, windowKind: string, config: any }) => void,
     *   onApply?: (cfg: any, ctx: { windowKind: string, resolvedTheme: string, supportsGuild: boolean }) => void,
     *   onRouteChange?: (nextInfo: any, ctx: { windowKind: string, config: any }) => void,
     *   onDispose?: () => void,
     * }} spec
     */
    const registerTheme = (themeId, spec) => {
        if (disposed) return () => {};
        if (isExcludedRendererUrl(globalThis.location?.href)) {
            return () => {};
        }

        // 若同一 themeId 重复注册（如热重载边界），先清理旧实例
        if (activeThemes.has(themeId)) {
            activeThemes.get(themeId)?.dispose();
        }

        let themeUnloaded = false;
        let stopSubscribe = null;
        let stopRouteWatch = null;
        let stopTaggerWatch = null;
        let supportsGuild = false;
        let currentWindowKind = 'other';
        let lastMaterialKey = '';

        const guildStylist = spec.guildCss ? createGuildWebviewStylist() : null;
        const hideNativeHandle = spec.hideNativeSettings
            ? dom.injectStyle('', { id: `clover-theme-core-hide-native-${themeId}` })
            : null;
        const styleHandles = [];

        for (const slot of spec.styles || []) {
            const initialCss = typeof slot.staticCss === 'string' ? slot.staticCss : '';
            const opts = { id: slot.id };
            const handle = dom.injectStyle(initialCss, opts);
            styleHandles.push({ slot, handle });
        }

        const record = {
            id: themeId,
            enabled: false,
            dispose: () => cleanupTheme(),
        };
        activeThemes.set(themeId, record);

        const buildRuntimeCtx = () => ({
            windowKind: currentWindowKind,
            resolvedTheme: tagger.getState().theme,
            supportsGuild,
        });

        const syncGuild = (cfg) => {
            if (!guildStylist || themeUnloaded) return;
            if (supportsGuild) {
                guildStylist.update(spec.guildCss(cfg, buildRuntimeCtx()));
            } else {
                guildStylist.clear();
            }
        };

        const syncMaterial = (cfg) => {
            if (!spec.materialPolicy || themeUnloaded) return;
            const pol = spec.materialPolicy(cfg);
            const normalized = pol && cfg.enabled
                ? {
                    material: pol.material || 'none',
                    themeMode: pol.themeMode || 'auto',
                    compatAttrPrefix: pol.compatAttrPrefix || '',
                }
                : { material: 'none', themeMode: cfg?.themeMode || 'auto', compatAttrPrefix: pol?.compatAttrPrefix || '' };
            const key = JSON.stringify(normalized);
            if (key === lastMaterialKey) return;
            lastMaterialKey = key;
            void setMaterialPolicy(themeId, normalized);
        };

        const applyAll = (cfg) => {
            if (themeUnloaded || disposed) return;

            const isEnabled = Boolean(cfg?.enabled);
            const enabledChanged = record.enabled !== isEnabled;
            record.enabled = isEnabled;

            if (typeof spec.resolveThemeOverride === 'function') {
                tagger.setThemeOverride(isEnabled ? spec.resolveThemeOverride(cfg) : null);
            }

            const runtimeCtx = buildRuntimeCtx();
            for (const { slot, handle } of styleHandles) {
                const matchesKind =
                    !Array.isArray(slot.kinds) || slot.kinds.includes(currentWindowKind);
                if (typeof slot.build === 'function') {
                    handle.update(matchesKind ? slot.build(cfg, runtimeCtx) : '');
                } else if (typeof slot.staticCss === 'string') {
                    handle.update(matchesKind && cfg?.enabled ? slot.staticCss : '');
                }
            }

            syncGuild(cfg);
            syncMaterial(cfg);

            if (hideNativeHandle) {
                const keys = isEnabled && currentWindowKind === 'setting'
                    ? (typeof spec.hideNativeSettings === 'function'
                        ? spec.hideNativeSettings(cfg, runtimeCtx)
                        : spec.hideNativeSettings)
                    : [];
                hideNativeHandle.update(buildHideNativeSettingsCss(keys));
            }

            try {
                spec.onApply?.(cfg, runtimeCtx);
            } catch (err) {
                logger.warn(`[${themeId}] onApply error: ${err?.message ?? String(err)}`);
            }

            if (enabledChanged) {
                syncActiveThemeRoot();
            }
        };

        const cleanupTheme = () => {
            if (themeUnloaded) return;
            themeUnloaded = true;
            activeThemes.delete(themeId);

            stopTaggerWatch?.();
            stopTaggerWatch = null;
            stopRouteWatch?.();
            stopRouteWatch = null;
            stopSubscribe?.();
            stopSubscribe = null;

            if (typeof spec.resolveThemeOverride === 'function') {
                tagger.setThemeOverride(null);
            }

            if (spec.materialPolicy) {
                lastMaterialKey = '';
                void clearMaterialPolicy(themeId);
            }

            try {
                spec.onDispose?.();
            } catch (err) {
                logger.warn(`[${themeId}] onDispose error: ${err?.message ?? String(err)}`);
            }

            guildStylist?.dispose();
            try {
                hideNativeHandle?.();
            } catch {
                // ignore
            }

            for (let i = styleHandles.length - 1; i >= 0; i -= 1) {
                try {
                    styleHandles[i].handle();
                } catch {
                    // ignore
                }
            }
            styleHandles.length = 0;

            syncActiveThemeRoot();
            logger.info(`[${themeId}] theme unregistered cleanly via ThemeCore`);
        };

        void (async () => {
            try {
                const info = await page.whenReady();
                if (themeUnloaded || disposed) return;

                if (isExcludedRendererUrl(info?.url)) {
                    cleanupTheme();
                    return;
                }

                currentWindowKind = resolveSemanticWindowKind(info, document);
                supportsGuild = currentWindowKind === 'main' || currentWindowKind === 'guild';
                let lastTaggerState = tagger.getState();

                const initialCfg = await spec.configStore.load();
                if (themeUnloaded || disposed) return;

                try {
                    spec.onReady?.({
                        info,
                        windowKind: currentWindowKind,
                        config: initialCfg,
                    });
                } catch (err) {
                    logger.warn(`[${themeId}] onReady error: ${err?.message ?? String(err)}`);
                }

                applyAll(initialCfg);
                lastTaggerState = tagger.getState();
                stopSubscribe = spec.configStore.subscribe(applyAll);

                stopTaggerWatch = tagger.subscribe((nextState) => {
                    if (themeUnloaded || disposed) return;
                    const themeChanged = nextState.theme !== lastTaggerState.theme;
                    const kindChanged = nextState.windowKind !== lastTaggerState.windowKind;
                    lastTaggerState = { ...nextState };
                    if (kindChanged && nextState.windowKind !== currentWindowKind) {
                        currentWindowKind = nextState.windowKind;
                        supportsGuild = currentWindowKind === 'main' || currentWindowKind === 'guild';
                    }
                    if (themeChanged || kindChanged) {
                        applyAll(spec.configStore.get());
                        if (record.enabled) {
                            syncActiveThemeRoot();
                        }
                    }
                });

                stopRouteWatch = page.onRouteChange(
                    (nextInfo) => {
                        if (isExcludedRendererUrl(nextInfo?.url)) {
                            cleanupTheme();
                            return;
                        }
                        const prevKind = currentWindowKind;
                        const nextKind = resolveSemanticWindowKind(nextInfo, document);
                        const nextSupportsGuild = nextKind === 'main' || nextKind === 'guild';
                        const guildChanged = nextSupportsGuild !== supportsGuild;
                        currentWindowKind = nextKind;
                        supportsGuild = nextSupportsGuild;

                        const cfg = spec.configStore.get();
                        if (nextKind !== prevKind) {
                            applyAll(cfg);
                            if (record.enabled) {
                                syncActiveThemeRoot();
                            }
                        } else if (guildChanged) {
                            syncGuild(cfg);
                        }
                        try {
                            spec.onRouteChange?.(nextInfo, {
                                windowKind: currentWindowKind,
                                config: cfg,
                            });
                        } catch (err) {
                            logger.warn(`[${themeId}] onRouteChange error: ${err?.message ?? String(err)}`);
                        }
                    },
                    { immediate: false },
                );

                logger.info(`[${themeId}] renderer ready via ThemeCore (kind=${info?.kind}, route=${info?.route})`);
            } catch (err) {
                logger.error(`[${themeId}] renderer init failed: ${err?.message ?? String(err)}`);
            }
        })();

        return cleanupTheme;
    };

    return {
        registerTheme,
        setMaterialPolicy,
        clearMaterialPolicy,
        getMaterialState,
        getActiveThemeId() {
            for (const [id, entry] of activeThemes.entries()) {
                if (entry.enabled) return id;
            }
            return null;
        },
        listRegisteredThemes() {
            return [...activeThemes.keys()];
        },
        dispose() {
            if (disposed) return;
            disposed = true;
            for (const entry of [...activeThemes.values()]) {
                entry.dispose();
            }
            activeThemes.clear();
        },
    };
}
