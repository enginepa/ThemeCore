/*
 * Copyright (c) 2026 Engine - MIT License
 */

/**
 * 无视觉倾向的 QQNT 结构性避坑底座 CSS：
 * 仅在存在已激活主题（html[data-ct-active-theme]）时生效，绝不污染原生 QQ 外观；
 * 仅修复交互/布局硬伤，不硬编码任何颜色、字号或圆角风格。
 */
export function buildBaseFixesCss() {
    const scope = 'html[data-ct-active-theme]:not([data-ct-window="excluded"])';
    return `
/* 1. 保持虚拟列表隐藏原生滚动条，避免双滚动条 */
${scope} body .q-scroll-view.scroll-view--hide-scrollbar::-webkit-scrollbar,
${scope} body .v-list-area::-webkit-scrollbar {
    display: none !important;
}

/* 2. 空输入框抑制多余滚动条，防止中间点击死区与文本裁剪 */
${scope} body .ExEditor-qq-msg-editor.is-empty {
    overflow: hidden !important;
}

${scope} body .msg-input,
${scope} body .msg-input *:has(.ExEditor-qq-msg-editor) {
    flex: 1 1 0%;
    max-height: 100%;
    overflow: hidden;
}

/* 3. 隐藏无按钮的空弹窗底栏 */
${scope} body .q-dialog-footer:empty {
    display: none !important;
}

/* 4. 发送按钮禁用指针不波及下拉设置箭头 */
${scope} body .send-btn-wrap .send-setting__wrapper,
${scope} body .send-btn-wrap .send-setting__wrapper * {
    cursor: pointer !important;
}

/* 5. 侧栏「更多」与导航项 .q-badge 热区撑满与角标穿透 */
${scope} body .func-menu__item > .q-badge,
${scope} body .nav-item > .q-badge,
${scope} body .func-menu__item .update-badge,
${scope} body .func-menu__item .item-mail__activator-wrapper,
${scope} body .func-menu__item .sidebar-more-wrapper {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
}

${scope} body .func-menu__item .q-badge-sub,
${scope} body .nav-item .q-badge-sub {
    pointer-events: none;
}

/* 6. 群/好友通知卡片内嵌 .list-item 防框套框 */
${scope} body .sys-notify-card .list-item,
${scope} body .sys-notify-card .list-item__container,
${scope} body .sys-notify-card .list-item__content,
${scope} body .sys-notify-card .list-item__content:hover,
${scope} body .sys-notify-card .list-item__content:active {
    background-color: transparent !important;
    box-shadow: none !important;
}

/* 7. 设置页宿主容器在窄窗口下自适应收缩，避免 .setting-main__content 固定 1000px 导致右侧裁切 */
${scope} body .setting-layout .setting-main,
${scope} body .setting-main .clovernt-host-wrapper,
${scope} body .setting-main .clovernt-host-wrapper > .setting-main__content,
${scope} body .setting-main .clovernt-host-wrapper .clovernt-scroll-view,
${scope} body .setting-main .clovernt-host-wrapper .clovernt-panel,
${scope} body .setting-main .clovernt-host-wrapper .clovernt-page,
${scope} body .setting-main .clovernt-host-wrapper .clovernt-slot {
    max-width: 100% !important;
    min-width: 0 !important;
    box-sizing: border-box !important;
}

${scope} body .setting-main .clovernt-host-wrapper .clovernt-page,
${scope} body .setting-main .clovernt-host-wrapper .clovernt-slot {
    width: 100% !important;
}

${scope} body .setting-main .clovernt-host-wrapper > .setting-main__content {
    flex: 0 1 1000px !important;
    width: 100% !important;
}

${scope} body .setting-main .clovernt-panel .clovernt-row,
${scope} body .setting-main .clovernt-panel .clovernt-row__main {
    min-width: 0 !important;
}
`;
}

/**
 * ThemeCore「主题切换中心」设置页专属样式（仅注入 setting 窗口）。
 */
export function buildThemeHubSettingsCss() {
    return `
.ct-hub-page {
    display: flex;
    flex-direction: column;
    gap: 14px;
    width: 100%;
    min-width: 0;
    max-width: 100%;
    box-sizing: border-box;
    overflow-x: hidden;
}

.ct-hub-page .clovernt-row {
    min-width: 0;
    gap: 12px;
}

.ct-hub-page .clovernt-row__main {
    min-width: 0;
    flex: 1 1 0%;
}

.ct-hub-page .clovernt-row__tip {
    white-space: normal !important;
    overflow: visible !important;
    text-overflow: clip !important;
    line-height: 1.45;
    word-break: break-word;
}

.ct-hub-hero {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 16px;
    border-radius: var(--clovernt-radius-card, 10px);
    background: var(--fill_light_primary, rgba(127, 127, 127, 0.08));
    border: 1px solid var(--border_standard, rgba(127, 127, 127, 0.18));
}

.ct-hub-hero__badge {
    width: 44px;
    height: 44px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    font-size: 15px;
    letter-spacing: 0.5px;
    color: #ffffff;
    background: var(--brand_standard, #0099ff);
    flex-shrink: 0;
}

.ct-hub-hero__title {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    color: var(--text_primary, inherit);
}

.ct-hub-hero__sub {
    margin: 4px 0 0;
    font-size: 12px;
    color: var(--text_secondary, #888);
    line-height: 1.45;
}

.ct-hub-banner {
    padding: 10px 14px;
    border-radius: 8px;
    font-size: 12.5px;
    line-height: 1.5;
    border: 1px solid var(--border_standard, rgba(127, 127, 127, 0.18));
    background: var(--fill_light_primary, rgba(127, 127, 127, 0.06));
    color: var(--text_primary, inherit);
}

.ct-hub-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    flex-shrink: 0;
}

:where(.ct-hub-btn) {
    padding: 5px 12px;
    border-radius: 6px;
    border: 1px solid var(--border_standard, rgba(127, 127, 127, 0.25));
    background: var(--bg_middle_light, transparent);
    color: var(--text_primary, inherit);
    font-size: 12.5px;
    cursor: pointer;
    transition: opacity 0.12s ease, background-color 0.12s ease;
}

:where(.ct-hub-btn:hover:not(:disabled)) {
    background: var(--overlay_hover, rgba(127, 127, 127, 0.12));
}

:where(.ct-hub-btn--primary) {
    background: var(--brand_standard, #0099ff);
    border-color: var(--brand_standard, #0099ff);
    color: #ffffff;
}

:where(.ct-hub-btn--primary:hover:not(:disabled)) {
    opacity: 0.9;
    background: var(--brand_standard, #0099ff);
}

:where(.ct-hub-btn:disabled) {
    opacity: 0.5;
    cursor: not-allowed;
}

.ct-hub-meta {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
    gap: 8px 12px;
    padding: 12px 0;
    font-size: 12px;
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
}

.ct-hub-meta__item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    min-width: 0;
    padding: 7px 10px;
    border-radius: 6px;
    background: var(--fill_light_primary, rgba(127, 127, 127, 0.06));
    box-sizing: border-box;
}

.ct-hub-meta__item--full {
    grid-column: 1 / -1;
}

.ct-hub-meta__label {
    color: var(--text_secondary, #888);
    flex-shrink: 0;
}

.ct-hub-meta__value {
    color: var(--text_primary, inherit);
    font-weight: 500;
    text-align: right;
    min-width: 0;
    word-break: break-all;
}

.ct-hub-meta__link {
    color: var(--brand_standard, #0099ff);
    cursor: pointer;
    text-decoration: underline;
    text-underline-offset: 2px;
}

.ct-hub-meta__link:hover {
    opacity: 0.82;
}
`;
}
