/*
 * Copyright (c) 2026 Engine - MIT License
 */

export const MATERIAL_WINDOW_KINDS = new Set([
    'main',
    'chat',
    'setting',
    'record',
    'forward',
    'contact-mgmt',
    'profile',
    'login',
    'guild',
]);

export const EXCLUDED_URL_PATTERNS = Object.freeze([
    'screenshot.html',
    'hiddenwindow.html',
    'screencapture',
    'imageviewer',
    'mediaviewer',
    'videoplayer',
]);

export const MATERIAL_EXCLUDED_URL_PATTERNS = Object.freeze([
    ...EXCLUDED_URL_PATTERNS,
    '#/blank',
    'tray',
]);

export function isExcludedRendererUrl(urlInput) {
    const lower = String(urlInput || '').toLowerCase();
    return EXCLUDED_URL_PATTERNS.some((pat) => lower.includes(pat));
}

export function isMaterialExcludedUrl(urlInput) {
    const lower = String(urlInput || '').toLowerCase();
    return MATERIAL_EXCLUDED_URL_PATTERNS.some((pat) => lower.includes(pat));
}

export function resolveSemanticWindowKind(info, doc) {
    const url = String(info?.url || '').toLowerCase();
    if (isExcludedRendererUrl(url)) return 'excluded';

    const winName = String(doc?.body?.getAttribute?.('window-name') || '').toLowerCase();
    if (winName === 'forwardmsgwindow' || url.includes('#/forward')) {
        return 'forward';
    }
    if (url.includes('#/tray-menu')) {
        return 'tray-menu';
    }
    if (url.includes('#/tray-notification')) {
        return 'tray-notification';
    }
    if (url.includes('#/contact') || doc?.querySelector?.('.contact-management')) {
        return 'contact-mgmt';
    }
    const kind = String(info?.kind || '').toLowerCase();
    if (kind && kind !== 'other') return kind;
    if (url.includes('#/main')) return 'main';
    if (url.includes('#/chat')) return 'chat';
    if (url.includes('#/setting')) return 'setting';
    if (url.includes('#/login')) return 'login';
    return 'other';
}

export function shouldApplyMaterialToWindow(win) {
    if (!win || !win.browserWindow || win.browserWindow.isDestroyed()) return false;
    const url = String(win.browserWindow.webContents?.getURL?.() || win.url || '');
    if (isMaterialExcludedUrl(url)) return false;
    if (!win.kind || win.kind === 'other') {
        const lower = url.toLowerCase();
        return (
            lower.includes('#/main') ||
            lower.includes('#/chat') ||
            lower.includes('#/setting') ||
            lower.includes('#/record') ||
            lower.includes('#/forward') ||
            lower.includes('#/contact') ||
            lower.includes('#/profile') ||
            lower.includes('#/login') ||
            lower.includes('#/guild')
        );
    }
    return MATERIAL_WINDOW_KINDS.has(win.kind);
}

export function isUtilityWindowOptions(options) {
    if (!options || typeof options !== 'object') return true;
    if (options.transparent === true) return true;
    if (options.fullscreen === true) return true;
    if (options.alwaysOnTop === true) return true;
    if (options.skipTaskbar === true) return true;
    if (options.focusable === false) return true;
    if (options.type === 'toolbar' || options.type === 'splash') return true;
    return false;
}

export function resolveFallbackBgColor(themeMode, nativeTheme) {
    if (themeMode === 'dark') return '#202020';
    if (themeMode === 'light') return '#F3F3F3';
    const isDark = nativeTheme?.shouldUseDarkColors !== false;
    return isDark ? '#202020' : '#F3F3F3';
}
