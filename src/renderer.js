/*
 * Copyright (c) 2026 Engine - MIT License
 */

import { bridge, dom, log, page } from 'clover:renderer';
import {
    API_VERSION,
    CT_ATTRS,
    CT_EVENTS,
    GLOBAL_KEY,
    PLAIN_BUBBLE_EXCLUSIONS,
    PLAIN_BUBBLE_EXCLUSIONS_NO_PERSONALIZATION,
    PLUGIN_ID,
    PLUGIN_META,
    SEMANTIC_WINDOW_KINDS,
    WINDOW_KIND_PRESETS,
    WINDOW_SELECTORS,
} from './shared/constants.js';
import {
    EXCLUDED_URL_PATTERNS,
    isExcludedRendererUrl,
} from './shared/window-rules.js';
import { buildBaseFixesCss, buildThemeHubSettingsCss } from './renderer/base-fixes.js';
import { createConfigStore } from './renderer/config-store.js';
import { createGuildWebviewStylist } from './renderer/guild-bridge.js';
import { createThemeRegistry } from './renderer/registry.js';
import { registerThemeHubSettingsPage } from './renderer/settings-page.js';
import { createSemanticTagger, resolveNativeDocumentTheme } from './renderer/tagger.js';

const logger = log(PLUGIN_ID);

export default function onLoad() {
    if (isExcludedRendererUrl(globalThis.location?.href)) {
        return () => {};
    }

    let unloaded = false;
    let stopRouteWatch = null;

    const tagger = createSemanticTagger();
    const registry = createThemeRegistry(tagger);

    const unregisterSettings = registerThemeHubSettingsPage();

    const styleBaseFixes = dom.injectStyle(buildBaseFixesCss(), {
        id: 'clover-theme-core-base-fixes',
        kinds: WINDOW_KIND_PRESETS.ALL,
    });

    const styleHubSettings = dom.injectStyle(buildThemeHubSettingsCss(), {
        id: 'clover-theme-core-hub-settings',
        kinds: WINDOW_KIND_PRESETS.SETTINGS,
    });

    const coreBridge = bridge.plugin(PLUGIN_ID);

    const publicApi = Object.freeze({
        version: PLUGIN_META.version,
        apiVersion: API_VERSION,
        attrs: CT_ATTRS,
        events: CT_EVENTS,
        selectors: Object.freeze({
            WINDOW_KIND_PRESETS,
            SEMANTIC_WINDOW_KINDS,
            WINDOW_SELECTORS,
            EXCLUDED_URL_PATTERNS,
            PLAIN_BUBBLE_EXCLUSIONS,
            PLAIN_BUBBLE_EXCLUSIONS_NO_PERSONALIZATION,
        }),
        isExcludedRendererUrl,
        resolveNativeDocumentTheme,
        createConfigStore,
        createGuildWebviewStylist,
        registerTheme: registry.registerTheme,
        setMaterialPolicy: registry.setMaterialPolicy,
        clearMaterialPolicy: registry.clearMaterialPolicy,
        getMaterialState: registry.getMaterialState,
        getActiveThemeId: registry.getActiveThemeId,
        listRegisteredThemes: registry.listRegisteredThemes,
        getState: tagger.getState,
        pickLocalImage: (opts) => coreBridge.call('pickLocalImage', opts || {}),
        readLocalImage: (filePath) => coreBridge.call('readLocalImage', filePath),
    });

    globalThis[GLOBAL_KEY] = publicApi;
    try {
        window.dispatchEvent(new CustomEvent(CT_EVENTS.READY, { detail: publicApi }));
    } catch {
        // ignore event dispatch errors
    }

    const cleanupAll = () => {
        if (unloaded) return;
        unloaded = true;
        stopRouteWatch?.();
        stopRouteWatch = null;
        unregisterSettings();
        registry.dispose();
        tagger.dispose();
        styleHubSettings();
        styleBaseFixes();
        if (globalThis[GLOBAL_KEY] === publicApi) {
            delete globalThis[GLOBAL_KEY];
        }
        logger.info('ThemeCore renderer unloaded cleanly');
    };

    void (async () => {
        try {
            const info = await page.whenReady();
            if (unloaded) return;
            if (isExcludedRendererUrl(info?.url)) {
                cleanupAll();
                return;
            }
            tagger.start(info);
            stopRouteWatch = page.onRouteChange(
                (nextInfo) => {
                    if (isExcludedRendererUrl(nextInfo?.url)) {
                        cleanupAll();
                        return;
                    }
                    tagger.updateWindow(nextInfo);
                },
                { immediate: false },
            );
            logger.info(`ThemeCore renderer ready on kind=${info?.kind}, route=${info?.route}`);
        } catch (err) {
            logger.error(`ThemeCore renderer init failed: ${err?.message ?? String(err)}`);
        }
    })();

    return cleanupAll;
}
