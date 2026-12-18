/*
 * Copyright (c) 2026 Engine - MIT License
 */

import { dom } from 'clover:renderer';
import {
    CT_ATTRS,
    FUNCBAR_ICON_ID_MAP,
    NATIVE_SETTING_NAV_MAP,
    NATIVE_SETTING_SECTION_MAP,
    SHELL_ICON_HREF_MAP,
} from '../shared/constants.js';
import { resolveSemanticWindowKind } from '../shared/window-rules.js';

export function resolveNativeDocumentTheme(doc = document) {
    const body = doc?.body;
    if (!body) return 'light';
    const qTheme = body.getAttribute('q-theme');
    if (qTheme === 'dark' || body.classList.contains('q-theme-tokens-dark')) {
        return 'dark';
    }
    return 'light';
}

function detectIconSemantic(el) {
    if (!el || el.nodeType !== 1) return null;
    if (el.id && Object.hasOwn(FUNCBAR_ICON_ID_MAP, el.id)) {
        return { id: FUNCBAR_ICON_ID_MAP[el.id], mode: 'mask' };
    }
    const useEl = el.querySelector?.('use');
    if (useEl) {
        const href =
            useEl.getAttribute('href') ||
            useEl.getAttribute('xlink:href') ||
            '';
        for (const [needle, semanticId] of Object.entries(SHELL_ICON_HREF_MAP)) {
            if (href.includes(needle)) {
                const isDual = Boolean(el.querySelector?.('.tab-item-img-highlight'));
                const isDirect = el.tagName?.toLowerCase() === 'svg';
                return {
                    id: semanticId,
                    mode: isDual ? 'dual' : isDirect ? 'direct' : 'mask',
                };
            }
        }
    }
    return null;
}

function isNavItemActive(el) {
    if (!el) return false;
    if (el.classList?.contains('nav-item-active')) return true;
    if (el.classList?.contains('active')) return true;
    if (el.getAttribute?.('aria-selected') === 'true') return true;
    if (el.getAttribute?.('data-active') === 'true') return true;
    if (el.querySelector?.('.tab-item-mask.is-active')) return true;
    return false;
}

/**
 * 负责维护 <html> 环境态与低频壳层语义标注（绝不观察高频消息/会话虚拟列表）。
 */
export function createSemanticTagger() {
    let disposed = false;
    let themeOverride = null;
    let currentWindowKind = 'other';
    let currentTheme = 'light';

    /** @type {Array<() => void>} */
    const cleanups = [];
    /** @type {Set<Element>} */
    const taggedNodes = new Set();
    /** @type {Set<(state: { windowKind: string, theme: string }) => void>} */
    const listeners = new Set();
    /** @type {MutationObserver | null} */
    let bodyThemeObserver = null;
    /** @type {MutationObserver | null} */
    let navAttrObserver = null;
    /** @type {WeakSet<Element>} */
    const observedNavContainers = new WeakSet();
    let shellTaggingStarted = false;

    const emitChange = () => {
        const snap = { windowKind: currentWindowKind, theme: currentTheme };
        for (const fn of listeners) {
            try {
                fn(snap);
            } catch {
                // ignore listener errors
            }
        }
    };

    const setTrackedAttr = (el, attr, value) => {
        if (!el || disposed) return;
        if (value === null || value === undefined || value === '') {
            el.removeAttribute(attr);
        } else if (el.getAttribute(attr) !== String(value)) {
            el.setAttribute(attr, String(value));
            taggedNodes.add(el);
        }
    };

    const syncDocumentTheme = () => {
        if (disposed) return;
        const next =
            themeOverride === 'dark' || themeOverride === 'light'
                ? themeOverride
                : resolveNativeDocumentTheme(document);
        const changed = next !== currentTheme;
        currentTheme = next;
        const root = document.documentElement;
        if (root && root.getAttribute(CT_ATTRS.THEME) !== next) {
            root.setAttribute(CT_ATTRS.THEME, next);
        }
        if (changed) emitChange();
    };

    const syncWindowKind = (pageInfo) => {
        if (disposed) return;
        const next = resolveSemanticWindowKind(pageInfo, document);
        const changed = next !== currentWindowKind;
        currentWindowKind = next;
        const root = document.documentElement;
        if (root && root.getAttribute(CT_ATTRS.WINDOW) !== next) {
            root.setAttribute(CT_ATTRS.WINDOW, next);
        }
        if (changed) emitChange();
    };

    const syncNavActiveStates = () => {
        if (disposed) return;
        const items = document.querySelectorAll(
            '.sidebar .nav .nav-item, .sidebar .func-menu .func-menu__item, .setting-tab .nav-bar .nav-item',
        );
        for (const item of items) {
            if (isNavItemActive(item)) {
                setTrackedAttr(item, CT_ATTRS.NAV_ACTIVE, 'true');
            } else {
                item.removeAttribute(CT_ATTRS.NAV_ACTIVE);
            }
        }
    };

    const startShellTagging = () => {
        if (disposed || shellTaggingStarted) return;
        shellTaggingStarted = true;
        document.documentElement?.setAttribute(CT_ATTRS.ROOT_READY, '1');
        syncDocumentTheme();

        if (document.body && !bodyThemeObserver) {
            bodyThemeObserver = new MutationObserver(() => {
                syncDocumentTheme();
            });
            bodyThemeObserver.observe(document.body, {
                attributes: true,
                attributeFilter: ['q-theme', 'class'],
            });
        }

        const slotRules = [
            ['.window-control-area, .titlebar .window-controls-container', 'window-controls'],
            ['.global-container > .topbar, .topbar.container-topbar', 'topbar'],
            ['.sidebar.container-sidebar, .sidebar-nav', 'sidebar'],
            ['.panel-header.chat-header-native, .chat-header, .forward-title-bar', 'chat-header'],
            ['.contact-top-bar', 'search-bar'],
        ];

        for (const [selector, slotName] of slotRules) {
            const stop = dom.observe(selector, (el) => {
                setTrackedAttr(el, CT_ATTRS.SLOT, slotName);
                return () => {
                    el.removeAttribute(CT_ATTRS.SLOT);
                    taggedNodes.delete(el);
                };
            });
            cleanups.push(stop);
        }

        // 弹窗有/无标题区分（仅监听 .q-dialog 挂载，低频）
        const stopDialog = dom.observe('.q-dialog', (dialogEl) => {
            const hasTitle = Boolean(
                dialogEl.querySelector('.q-dialog-header .q-dialog-window-title, .q-dialog-header .title, .q-dialog-header h1, .q-dialog-header h2, .q-dialog-header h3, .q-dialog-header h4'),
            );
            setTrackedAttr(dialogEl, CT_ATTRS.DIALOG, hasTitle ? 'titled' : 'untitled');
            return () => {
                dialogEl.removeAttribute(CT_ATTRS.DIALOG);
                taggedNodes.delete(dialogEl);
            };
        });
        cleanups.push(stopDialog);

        // 低频壳层图标位语义标注（导航项、聊天输入工具栏、顶栏功能按钮）
        const stopIcons = dom.observe(
            '.sidebar .nav .nav-item, .sidebar .func-menu .func-menu__item, .chat-func-bar [id^="id-func-bar-"], .chat-header .func-bar-top .bar-icon, .chat-header .func-bar-native .bar-icon',
            (el) => {
                const info = detectIconSemantic(el);
                if (info) {
                    setTrackedAttr(el, CT_ATTRS.ICON, info.id);
                    setTrackedAttr(el, CT_ATTRS.ICON_MODE, info.mode);
                }
                return () => {
                    el.removeAttribute(CT_ATTRS.ICON);
                    el.removeAttribute(CT_ATTRS.ICON_MODE);
                    taggedNodes.delete(el);
                };
            },
        );
        cleanups.push(stopIcons);

        // 导航栏激活态聚合（支持同窗与动态重建的多个侧栏/设置栏容器）
        const attachNavObserver = (container) => {
            syncNavActiveStates();
            if (!container) return;
            if (!navAttrObserver) {
                navAttrObserver = new MutationObserver(() => {
                    syncNavActiveStates();
                });
            }
            if (!observedNavContainers.has(container)) {
                observedNavContainers.add(container);
                navAttrObserver.observe(container, {
                    subtree: true,
                    attributes: true,
                    attributeFilter: ['class', 'aria-selected', 'data-active'],
                });
            }
        };

        const stopNavContainer = dom.observe(
            '.sidebar.container-sidebar, .setting-tab .nav-bar',
            (container) => {
                attachNavObserver(container);
                return () => {
                    syncNavActiveStates();
                };
            },
        );
        cleanups.push(stopNavContainer);

        // 设置窗口原生导航项与分节语义标注（供子主题声明式屏蔽无效/冲突项）
        const stopSettingNavs = dom.observe('.setting-tab .nav-bar .nav-item', (navEl) => {
            const label = navEl.textContent?.trim() || '';
            const key = NATIVE_SETTING_NAV_MAP[label];
            if (key) {
                setTrackedAttr(navEl, CT_ATTRS.SETTING_NAV, key);
            }
            return () => {
                navEl.removeAttribute(CT_ATTRS.SETTING_NAV);
                taggedNodes.delete(navEl);
            };
        });
        cleanups.push(stopSettingNavs);

        const stopSettingSections = dom.observe('.setting-main .setting-item-title', (titleEl) => {
            const label = titleEl.textContent?.trim() || '';
            const key = NATIVE_SETTING_SECTION_MAP[label];
            const taggedSiblings = [];
            if (key) {
                setTrackedAttr(titleEl, CT_ATTRS.SETTING_SECTION, key);
                const nextEl = titleEl.nextElementSibling;
                if (nextEl && !nextEl.classList.contains('setting-item-title')) {
                    const effectiveKey =
                        key === 'other' && nextEl.textContent?.includes('透明效果')
                            ? 'transparency'
                            : key;
                    setTrackedAttr(nextEl, CT_ATTRS.SETTING_SECTION, effectiveKey);
                    taggedSiblings.push(nextEl);
                    if (effectiveKey === 'transparency') {
                        // 若「其他」分组仅含透明效果一项，同步标注标题便于整组隐藏
                        setTrackedAttr(titleEl, CT_ATTRS.SETTING_SECTION, 'transparency');
                    }
                }
            }
            return () => {
                titleEl.removeAttribute(CT_ATTRS.SETTING_SECTION);
                taggedNodes.delete(titleEl);
                for (const s of taggedSiblings) {
                    s.removeAttribute(CT_ATTRS.SETTING_SECTION);
                    taggedNodes.delete(s);
                }
            };
        });
        cleanups.push(stopSettingSections);
    };

    return {
        start(pageInfo) {
            if (disposed) return;
            syncWindowKind(pageInfo);
            if (currentWindowKind === 'excluded') return;
            startShellTagging();
        },
        updateWindow(pageInfo) {
            if (disposed) return;
            syncWindowKind(pageInfo);
            if (currentWindowKind !== 'excluded' && !shellTaggingStarted) {
                startShellTagging();
            }
        },
        setThemeOverride(mode) {
            themeOverride = mode === 'dark' || mode === 'light' ? mode : null;
            syncDocumentTheme();
        },
        setActiveThemeAttr(themeId) {
            if (disposed) return;
            if (themeId) {
                document.documentElement?.setAttribute(CT_ATTRS.ACTIVE_THEME, String(themeId));
            } else {
                document.documentElement?.removeAttribute(CT_ATTRS.ACTIVE_THEME);
            }
        },
        getState() {
            return {
                windowKind: currentWindowKind,
                theme: currentTheme,
            };
        },
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        dispose() {
            if (disposed) return;
            disposed = true;
            listeners.clear();
            bodyThemeObserver?.disconnect();
            bodyThemeObserver = null;
            navAttrObserver?.disconnect();
            navAttrObserver = null;
            while (cleanups.length > 0) {
                const fn = cleanups.pop();
                try {
                    fn?.();
                } catch {
                    // ignore
                }
            }
            const clearAttrs = (el) => {
                try {
                    el.removeAttribute(CT_ATTRS.SLOT);
                    el.removeAttribute(CT_ATTRS.NAV_ACTIVE);
                    el.removeAttribute(CT_ATTRS.DIALOG);
                    el.removeAttribute(CT_ATTRS.ICON);
                    el.removeAttribute(CT_ATTRS.ICON_MODE);
                    el.removeAttribute(CT_ATTRS.SETTING_NAV);
                    el.removeAttribute(CT_ATTRS.SETTING_SECTION);
                } catch {
                    // ignore
                }
            };
            for (const el of taggedNodes) {
                clearAttrs(el);
            }
            taggedNodes.clear();
            const leftovers = document.querySelectorAll(
                `[${CT_ATTRS.SLOT}],[${CT_ATTRS.NAV_ACTIVE}],[${CT_ATTRS.DIALOG}],[${CT_ATTRS.ICON}],[${CT_ATTRS.ICON_MODE}],[${CT_ATTRS.SETTING_NAV}],[${CT_ATTRS.SETTING_SECTION}]`,
            );
            for (const el of leftovers) {
                clearAttrs(el);
            }
            const root = document.documentElement;
            if (root) {
                root.removeAttribute(CT_ATTRS.ROOT_READY);
                root.removeAttribute(CT_ATTRS.WINDOW);
                root.removeAttribute(CT_ATTRS.THEME);
                root.removeAttribute(CT_ATTRS.ACTIVE_THEME);
            }
        },
    };
}
