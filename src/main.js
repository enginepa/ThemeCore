/*
 * Copyright (c) 2026 Engine - MIT License
 */

import { definePlugin } from '@clovernt/sdk';
import { CT_ATTRS, PLUGIN_META } from './shared/constants.js';
import {
    isUtilityWindowOptions,
    resolveFallbackBgColor,
    shouldApplyMaterialToWindow,
} from './shared/window-rules.js';

const VALID_MATERIALS = new Set(['none', 'mica', 'tabbed', 'acrylic']);
const VALID_THEME_MODES = new Set(['auto', 'dark', 'light']);

function execSafe(wc, code) {
    if (!wc || wc.isDestroyed()) return;
    wc.executeJavaScript(code, true).catch(() => {});
}

function sanitizePrefix(prefix) {
    if (typeof prefix !== 'string') return '';
    return /^data-[a-z0-9-]+$/i.test(prefix) ? prefix : '';
}

function syncFocusAttrs(bw, focused, compatPrefix = '') {
    if (!bw || bw.isDestroyed() || !bw.webContents || bw.webContents.isDestroyed()) return;
    const val = focused ? 'true' : 'false';
    const stmts = [
        `document.documentElement.setAttribute(${JSON.stringify(CT_ATTRS.FOCUSED)}, '${val}')`,
    ];
    if (compatPrefix) {
        stmts.push(
            `document.documentElement.setAttribute(${JSON.stringify(`${compatPrefix}-focused`)}, '${val}')`,
        );
    }
    execSafe(bw.webContents, stmts.join(';'));
}

function clearFocusAttrs(bw, compatPrefix = '') {
    if (!bw || bw.isDestroyed() || !bw.webContents || bw.webContents.isDestroyed()) return;
    const stmts = [
        `document.documentElement.removeAttribute(${JSON.stringify(CT_ATTRS.FOCUSED)})`,
    ];
    if (compatPrefix) {
        stmts.push(
            `document.documentElement.removeAttribute(${JSON.stringify(`${compatPrefix}-focused`)})`,
        );
    }
    execSafe(bw.webContents, stmts.join(';'));
}

function syncMaterialAttrs(bw, material, compatPrefix = '', prevCompatPrefix = '') {
    if (!bw || bw.isDestroyed() || !bw.webContents || bw.webContents.isDestroyed()) return;
    const stmts = [];
    if (prevCompatPrefix && prevCompatPrefix !== compatPrefix) {
        stmts.push(
            `document.documentElement.removeAttribute(${JSON.stringify(`${prevCompatPrefix}-material`)})`,
            `document.documentElement.removeAttribute(${JSON.stringify(`${prevCompatPrefix}-focused`)})`,
        );
    }
    if (material && material !== 'none') {
        const safe = JSON.stringify(String(material));
        stmts.push(
            `document.documentElement.setAttribute(${JSON.stringify(CT_ATTRS.MATERIAL)}, ${safe})`,
        );
        if (compatPrefix) {
            stmts.push(
                `document.documentElement.setAttribute(${JSON.stringify(`${compatPrefix}-material`)}, ${safe})`,
            );
        }
    } else {
        stmts.push(
            `document.documentElement.removeAttribute(${JSON.stringify(CT_ATTRS.MATERIAL)})`,
        );
        if (compatPrefix) {
            stmts.push(
                `document.documentElement.removeAttribute(${JSON.stringify(`${compatPrefix}-material`)})`,
            );
        }
    }
    execSafe(bw.webContents, stmts.join(';'));
}

export default definePlugin({
    onLoad(ctx) {
        const isWindowsUI = ctx.env.platform === 'windows' && ctx.env.hasUI;

        /** @type {Map<string, { material: string, themeMode: string, compatAttrPrefix: string }>} */
        const policies = new Map();
        let activeCompatPrefix = '';

        const materialState = {
            platformSupported: isWindowsUI,
            apiAvailable: false,
            activeMaterial: 'none',
            ownerTheme: null,
            appliedWindows: 0,
            lastError: null,
        };

        /** @type {Map<number, () => void>} */
        const windowCleanups = new Map();
        /** @type {Map<number, string>} */
        const windowBoundPrefixes = new Map();
        /** @type {Set<number>} */
        const materialAppliedWins = new Set();
        /** @type {Map<number, string>} */
        const lastWindowTarget = new Map();

        const getEffectivePolicy = () => {
            let latestOwner = null;
            let latestPolicy = null;
            for (const [owner, pol] of policies.entries()) {
                latestOwner = owner;
                latestPolicy = pol;
            }
            if (!latestPolicy) {
                return { owner: null, material: 'none', themeMode: 'auto', compatAttrPrefix: '' };
            }
            return { owner: latestOwner, ...latestPolicy };
        };

        const refreshMaterialCount = () => {
            materialState.appliedWindows = materialAppliedWins.size;
        };

        const applyMaterialToBw = (winId, bw, policy, prevCompatPrefix = '') => {
            if (!bw || bw.isDestroyed()) return false;
            const target = policy.material && policy.material !== 'none' ? policy.material : 'none';
            if (typeof bw.setBackgroundMaterial !== 'function') {
                materialState.apiAvailable = false;
                materialState.lastError = 'BrowserWindow.setBackgroundMaterial unavailable';
                syncMaterialAttrs(bw, 'none', policy.compatAttrPrefix, prevCompatPrefix);
                return false;
            }
            materialState.apiAvailable = true;
            try {
                if (target !== 'none') {
                    if (typeof bw.setBackgroundColor === 'function') {
                        bw.setBackgroundColor('#00000000');
                    }
                    bw.setBackgroundMaterial(target);
                    materialAppliedWins.add(winId);
                    lastWindowTarget.set(winId, target);
                    syncMaterialAttrs(bw, target, policy.compatAttrPrefix, prevCompatPrefix);
                } else {
                    bw.setBackgroundMaterial('none');
                    if (typeof bw.setBackgroundColor === 'function') {
                        bw.setBackgroundColor(
                            resolveFallbackBgColor(policy.themeMode, ctx.electron?.nativeTheme),
                        );
                    }
                    materialAppliedWins.delete(winId);
                    lastWindowTarget.delete(winId);
                    syncMaterialAttrs(bw, 'none', policy.compatAttrPrefix, prevCompatPrefix);
                }
                refreshMaterialCount();
                return true;
            } catch (err) {
                materialState.lastError = err?.message ?? String(err);
                syncMaterialAttrs(bw, 'none', policy.compatAttrPrefix, prevCompatPrefix);
                return false;
            }
        };

        const bindWindowFocus = (win) => {
            const bw = win?.browserWindow;
            if (!bw || bw.isDestroyed()) return;

            const pol = getEffectivePolicy();
            windowBoundPrefixes.set(win.id, pol.compatAttrPrefix);
            syncFocusAttrs(bw, bw.isFocused(), pol.compatAttrPrefix);
            if (windowCleanups.has(win.id)) return;

            const onFocus = () => syncFocusAttrs(bw, true, getEffectivePolicy().compatAttrPrefix);
            const onBlur = () => syncFocusAttrs(bw, false, getEffectivePolicy().compatAttrPrefix);
            bw.on('focus', onFocus);
            bw.on('blur', onBlur);

            const cleanup = () => {
                const boundPrefix = windowBoundPrefixes.get(win.id) || '';
                windowBoundPrefixes.delete(win.id);
                windowCleanups.delete(win.id);
                lastWindowTarget.delete(win.id);
                materialAppliedWins.delete(win.id);
                refreshMaterialCount();
                if (!bw.isDestroyed()) {
                    bw.off('focus', onFocus);
                    bw.off('blur', onBlur);
                    bw.off('closed', cleanup);
                    const prefixToClear = boundPrefix || activeCompatPrefix;
                    clearFocusAttrs(bw, prefixToClear);
                    syncMaterialAttrs(bw, 'none', prefixToClear);
                }
            };
            bw.once('closed', cleanup);
            windowCleanups.set(win.id, cleanup);
        };

        const syncWindowByNavigation = (win, forceDomAttr = false) => {
            const bw = win?.browserWindow;
            if (!bw || bw.isDestroyed()) return;
            const pol = getEffectivePolicy();
            const wanted = pol.material !== 'none' ? pol.material : 'none';

            if (shouldApplyMaterialToWindow(win)) {
                if (wanted !== 'none') {
                    if (lastWindowTarget.get(win.id) !== wanted) {
                        applyMaterialToBw(win.id, bw, pol);
                    } else if (forceDomAttr) {
                        syncMaterialAttrs(bw, wanted, pol.compatAttrPrefix);
                    }
                    bindWindowFocus(win);
                } else {
                    if (materialAppliedWins.has(win.id)) {
                        applyMaterialToBw(win.id, bw, pol);
                    } else if (forceDomAttr) {
                        syncMaterialAttrs(bw, 'none', pol.compatAttrPrefix);
                    }
                    windowCleanups.get(win.id)?.();
                }
            } else {
                if (materialAppliedWins.has(win.id)) {
                    applyMaterialToBw(win.id, bw, { ...pol, material: 'none' });
                } else if (forceDomAttr) {
                    syncMaterialAttrs(bw, 'none', pol.compatAttrPrefix);
                }
                windowCleanups.get(win.id)?.();
            }
        };

        const syncAllWindowsMaterial = (prevCompatPrefix = '') => {
            const pol = getEffectivePolicy();
            activeCompatPrefix = pol.compatAttrPrefix;
            materialState.ownerTheme = pol.owner;
            materialState.activeMaterial = isWindowsUI ? pol.material : 'none';
            if (!isWindowsUI) return;

            materialState.lastError = null;
            for (const win of ctx.windows.list()) {
                const bw = win?.browserWindow;
                if (!bw || bw.isDestroyed()) continue;
                if (shouldApplyMaterialToWindow(win)) {
                    if (pol.material !== 'none') {
                        applyMaterialToBw(win.id, bw, pol, prevCompatPrefix);
                        bindWindowFocus(win);
                    } else {
                        if (materialAppliedWins.has(win.id)) {
                            applyMaterialToBw(win.id, bw, pol, prevCompatPrefix);
                        } else if (prevCompatPrefix) {
                            syncMaterialAttrs(bw, 'none', '', prevCompatPrefix);
                        }
                        windowCleanups.get(win.id)?.();
                    }
                } else if (materialAppliedWins.has(win.id)) {
                    applyMaterialToBw(win.id, bw, { ...pol, material: 'none' }, prevCompatPrefix);
                    windowCleanups.get(win.id)?.();
                }
            }
            refreshMaterialCount();
        };

        if (isWindowsUI) {
            ctx.windows.onBeforeCreate((options) => {
                const pol = getEffectivePolicy();
                if (pol.material === 'none') return;
                if (isUtilityWindowOptions(options)) return;
                options.backgroundColor = '#00000000';
                options.backgroundMaterial = pol.material;
            });

            ctx.windows.onCreated((win) => {
                const bw = win?.browserWindow;
                if (!bw || bw.isDestroyed()) return;
                const pol = getEffectivePolicy();
                const url = String(bw.webContents?.getURL?.() || win.url || '');
                if (pol.material !== 'none' && url.includes('#/blank')) {
                    materialAppliedWins.add(win.id);
                    lastWindowTarget.set(win.id, pol.material);
                }
                syncWindowByNavigation(win, true);

                const wc = bw.webContents;
                const onFinishLoad = () => syncWindowByNavigation(win, true);
                const onInPageNav = () => syncWindowByNavigation(win, false);
                if (wc && !wc.isDestroyed()) {
                    wc.on('did-finish-load', onFinishLoad);
                    wc.on('did-navigate-in-page', onInPageNav);
                }
                return () => {
                    if (wc && !wc.isDestroyed()) {
                        wc.off('did-finish-load', onFinishLoad);
                        wc.off('did-navigate-in-page', onInPageNav);
                    }
                    windowCleanups.get(win.id)?.();
                };
            });
        }

        ctx.bridge.handle(
            'setMaterialPolicy',
            (payload) => {
                const themeId = typeof payload?.themeId === 'string' ? payload.themeId.trim() : '';
                if (!themeId) return { ...materialState };
                const prevPrefix = activeCompatPrefix;
                const material = VALID_MATERIALS.has(payload?.material) ? payload.material : 'none';
                const themeMode = VALID_THEME_MODES.has(payload?.themeMode) ? payload.themeMode : 'auto';
                const compatAttrPrefix = sanitizePrefix(payload?.compatAttrPrefix);

                if (material === 'none') {
                    policies.delete(themeId);
                } else {
                    policies.set(themeId, { material, themeMode, compatAttrPrefix });
                }
                syncAllWindowsMaterial(prevPrefix);
                return { ...materialState };
            },
            { exposure: 'renderer' },
        );

        ctx.bridge.handle(
            'clearMaterialPolicy',
            (themeId) => {
                if (typeof themeId === 'string' && themeId.trim()) {
                    const prevPrefix = activeCompatPrefix;
                    policies.delete(themeId.trim());
                    syncAllWindowsMaterial(prevPrefix);
                }
                return { ...materialState };
            },
            { exposure: 'renderer' },
        );

        ctx.bridge.handle(
            'getMaterialState',
            () => ({ ...materialState }),
            { exposure: 'renderer' },
        );

        ctx.bridge.handle(
            'getMeta',
            () => ({
                ...PLUGIN_META,
                cloverVersion: ctx.version,
                qqVersion: ctx.qqVersion,
                platform: ctx.env.platform,
                mode: ctx.env.mode,
                hasUI: ctx.env.hasUI,
                materialState: { ...materialState },
            }),
            { exposure: 'renderer' },
        );

        ctx.onUnload(() => {
            const prevPrefix = activeCompatPrefix;
            policies.clear();
            if (isWindowsUI) {
                for (const win of ctx.windows.list()) {
                    if (win?.browserWindow && !win.browserWindow.isDestroyed() && materialAppliedWins.has(win.id)) {
                        try {
                            applyMaterialToBw(
                                win.id,
                                win.browserWindow,
                                { material: 'none', themeMode: 'auto', compatAttrPrefix: '' },
                                prevPrefix,
                            );
                        } catch {
                            // ignore closing window errors
                        }
                    }
                }
                for (const cleanup of [...windowCleanups.values()]) {
                    cleanup();
                }
                materialAppliedWins.clear();
                lastWindowTarget.clear();
                windowBoundPrefixes.clear();
                refreshMaterialCount();
            }
            ctx.logger.info('ThemeCore main process unloaded cleanly');
        });

        ctx.logger.info(`ThemeCore v${PLUGIN_META.version} main process loaded (hasUI=${ctx.env.hasUI})`);
    },
});
