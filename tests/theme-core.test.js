/*
 * Copyright (c) 2026 Engine - MIT License
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
    API_VERSION,
    CT_ATTRS,
    CT_EVENTS,
    PLAIN_BUBBLE_EXCLUSIONS,
    PLUGIN_ID,
    SEMANTIC_WINDOW_KINDS,
    WINDOW_KIND_PRESETS,
    WINDOW_SELECTORS,
} from '../src/shared/constants.js';
import {
    isExcludedRendererUrl,
    isMaterialExcludedUrl,
    isUtilityWindowOptions,
    resolveFallbackBgColor,
    resolveSemanticWindowKind,
    shouldApplyMaterialToWindow,
} from '../src/shared/window-rules.js';
import {
    buildBaseFixesCss,
    buildThemeHubSettingsCss,
} from '../src/renderer/base-fixes.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function assertBalancedCss(css, label) {
    const stripped = css
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/"([^"\\]|\\.)*"/g, '""')
        .replace(/'([^'\\]|\\.)*'/g, "''");
    let depth = 0;
    for (const ch of stripped) {
        if (ch === '{') depth += 1;
        else if (ch === '}') depth -= 1;
        assert.ok(depth >= 0, `${label}: unexpected closing brace`);
    }
    assert.equal(depth, 0, `${label}: unclosed CSS brace`);
    assert.ok(!stripped.includes(':deep('), `${label}: invalid :deep()`);
}

test('clover.json manifest and all JS syntax checks pass', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'clover.json'), 'utf8'));
    assert.equal(manifest.name, PLUGIN_ID);
    assert.equal(manifest.type, 'js');
    assert.equal(manifest.format, 'esm');
    assert.ok(fs.existsSync(path.join(ROOT_DIR, manifest.entry)));
    assert.ok(fs.existsSync(path.join(ROOT_DIR, manifest.rendererEntry)));

    const walk = (dir, out = []) => {
        for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, ent.name);
            if (ent.isDirectory()) walk(full, out);
            else if (ent.name.endsWith('.js')) out.push(full);
        }
        return out;
    };
    const files = walk(path.join(ROOT_DIR, 'src'));
    assert.ok(files.length >= 10);
    for (const file of files) {
        execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    }
});

test('window rules exclude utility/screenshot/blank windows and classify semantic kinds', () => {
    assert.equal(isExcludedRendererUrl('app://./renderer/screenshot.html?id=0'), true);
    assert.equal(isExcludedRendererUrl('app://./renderer/hiddenWindow.html'), true);
    assert.equal(isExcludedRendererUrl('app://./renderer/index.html#/imageViewer'), true);
    assert.equal(isExcludedRendererUrl('app://./renderer/index.html#/main/message'), false);
    assert.equal(isExcludedRendererUrl('app://./renderer/index.html#/tray-menu'), false);
    assert.equal(isExcludedRendererUrl('app://./renderer/index.html#/tray-notification'), false);
    assert.equal(isMaterialExcludedUrl('app://./renderer/index.html#/blank'), true);
    assert.equal(isMaterialExcludedUrl('app://./renderer/index.html#/tray-menu'), true);
    assert.equal(isMaterialExcludedUrl('app://./renderer/index.html#/tray-notification'), true);

    assert.equal(
        resolveSemanticWindowKind({ kind: 'other', url: 'app://./renderer/index.html#/forward/123' }),
        'forward',
    );
    assert.equal(
        resolveSemanticWindowKind({ kind: 'other', url: 'app://./renderer/index.html#/tray-menu' }),
        'tray-menu',
    );
    assert.equal(
        resolveSemanticWindowKind({ kind: 'other', url: 'app://./renderer/index.html#/tray-notification' }),
        'tray-notification',
    );
    assert.equal(
        resolveSemanticWindowKind({ kind: 'other', url: 'app://./renderer/screenshot.html' }),
        'excluded',
    );
    assert.equal(
        resolveSemanticWindowKind({ kind: 'main', url: 'app://./renderer/index.html#/main/message' }),
        'main',
    );

    assert.equal(isUtilityWindowOptions({ transparent: true }), true);
    assert.equal(isUtilityWindowOptions({ skipTaskbar: true }), true);
    assert.equal(isUtilityWindowOptions({ width: 960, height: 640 }), false);

    assert.equal(
        shouldApplyMaterialToWindow({
            kind: 'main',
            url: 'app://./renderer/index.html#/main/message',
            browserWindow: { isDestroyed: () => false, webContents: { getURL: () => 'app://./renderer/index.html#/main/message' } },
        }),
        true,
    );
    assert.equal(
        shouldApplyMaterialToWindow({
            kind: 'other',
            url: 'app://./renderer/screenshot.html',
            browserWindow: { isDestroyed: () => false, webContents: { getURL: () => 'app://./renderer/screenshot.html' } },
        }),
        false,
    );

    assert.equal(resolveFallbackBgColor('dark'), '#202020');
    assert.equal(resolveFallbackBgColor('light'), '#F3F3F3');
});

test('base fixes CSS and hub settings CSS are valid and scoped cleanly', () => {
    const baseCss = buildBaseFixesCss();
    assertBalancedCss(baseCss, 'base-fixes');
    assert.ok(baseCss.includes(`html[${CT_ATTRS.ACTIVE_THEME}]:not([${CT_ATTRS.WINDOW}="excluded"])`));
    assert.ok(baseCss.includes('.ExEditor-qq-msg-editor.is-empty'));
    assert.ok(baseCss.includes('.q-dialog-footer:empty'));
    assert.ok(baseCss.includes('.sys-notify-card .list-item'));

    const hubCss = buildThemeHubSettingsCss();
    assertBalancedCss(hubCss, 'hub-settings');
    assert.ok(hubCss.includes('.ct-hub-page'));
});

test('shared constants expose expected contract fields', () => {
    assert.equal(API_VERSION, '1.0');
    assert.equal(CT_EVENTS.CHANGED, 'clover:theme:changed');
    assert.equal(CT_EVENTS.DISPOSED, 'clover:theme:disposed');
    assert.ok(PLAIN_BUBBLE_EXCLUSIONS.includes(':not(.container--personalization)'));
    assert.ok(WINDOW_KIND_PRESETS.CHAT.includes('other'));
});
