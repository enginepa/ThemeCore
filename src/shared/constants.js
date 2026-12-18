/*
 * Copyright (c) 2026 Engine - MIT License
 */

export const PLUGIN_ID = 'ThemeCore';
export const API_VERSION = '1.0';
export const GLOBAL_KEY = '__cloverThemeCore';

export const PLUGIN_META = Object.freeze({
    id: PLUGIN_ID,
    name: 'ThemeCore',
    version: '1.0.1',
    apiVersion: API_VERSION,
    author: 'Engine',
    license: 'MIT',
    repoUrl: 'https://github.com/enginepa/ThemeCore',
});

export const CT_ATTRS = Object.freeze({
    ROOT_READY: 'data-ct-ready',
    WINDOW: 'data-ct-window',
    THEME: 'data-ct-theme',
    FOCUSED: 'data-ct-focused',
    MATERIAL: 'data-ct-material',
    ACTIVE_THEME: 'data-ct-active-theme',
    SLOT: 'data-ct-slot',
    NAV_ACTIVE: 'data-ct-nav-active',
    DIALOG: 'data-ct-dialog',
    ICON: 'data-ct-icon',
    ICON_MODE: 'data-ct-icon-mode',
});

export const CT_EVENTS = Object.freeze({
    READY: 'clover:themecore:ready',
    CHANGED: 'clover:theme:changed',
    DISPOSED: 'clover:theme:disposed',
});

export const SEMANTIC_WINDOW_KINDS = Object.freeze({
    MAIN: 'main',
    CHAT: 'chat',
    SETTING: 'setting',
    RECORD: 'record',
    FORWARD: 'forward',
    CONTACT_MGMT: 'contact-mgmt',
    PROFILE: 'profile',
    LOGIN: 'login',
    GUILD: 'guild',
    TRAY_MENU: 'tray-menu',
    TRAY_NOTIFICATION: 'tray-notification',
    OTHER: 'other',
    EXCLUDED: 'excluded',
});

export const WINDOW_SELECTORS = Object.freeze({
    MAIN: 'html[data-ct-window="main"]',
    CHAT: 'html[data-ct-window="chat"]',
    SETTING: 'html[data-ct-window="setting"]',
    RECORD: 'html[data-ct-window="record"]',
    FORWARD: 'html[data-ct-window="forward"]',
    CONTACT_MGMT: 'html[data-ct-window="contact-mgmt"]',
    TRAY_MENU: 'html[data-ct-window="tray-menu"]',
    TRAY_NOTIFICATION: 'html[data-ct-window="tray-notification"]',
});

export const WINDOW_KIND_PRESETS = Object.freeze({
    ALL: Object.freeze([
        'main',
        'chat',
        'setting',
        'record',
        'forward',
        'contact-mgmt',
        'profile',
        'login',
        'guild',
        'tray-menu',
        'tray-notification',
        'other',
    ]),
    MAIN_SHELL: Object.freeze(['main', 'chat']),
    CHAT: Object.freeze(['main', 'chat', 'record', 'forward', 'other']),
    FORWARD: Object.freeze(['forward', 'record', 'other']),
    TRAY_POPUPS: Object.freeze(['tray-menu', 'tray-notification', 'other']),
    PROFILE_CONTACTS: Object.freeze(['main', 'chat', 'profile', 'contact-mgmt', 'other']),
    MEDIA_DIALOGS: Object.freeze([
        'main',
        'chat',
        'record',
        'forward',
        'profile',
        'contact-mgmt',
        'setting',
        'other',
    ]),
    ICONS: Object.freeze(['main', 'chat', 'record', 'forward', 'contact-mgmt', 'setting', 'other']),
    SETTINGS: Object.freeze(['setting']),
    LOGIN: Object.freeze(['login']),
});

/**
 * 排除装扮、Ark、超级表情、商城表情、图片、Markdown 与文件卡片的纯文本气泡选择器后缀。
 */
export const PLAIN_BUBBLE_EXCLUSIONS =
    ':not(.container--personalization)' +
    ':not(.ark-msg-content-container)' +
    ':not(.mix-message__container--lottie-face)' +
    ':not(.mix-message__container--market-face)' +
    ':not(.mix-message__container--pic)' +
    ':not(.mix-message__container--struct-markdown)' +
    ':not(:has(.ark-view-message))' +
    ':not(:has(.forward-msg))' +
    ':not(:has(.mix-message__container--lottie-face))' +
    ':not(:has(.mix-message__container--market-face))' +
    ':not(:has(.mix-message__container--pic))' +
    ':not(:has(.mix-message__container--struct-markdown))' +
    ':not(:has(.normal-file))' +
    ':not(:has(.file-element))';

/**
 * 仅保留个人装扮气泡可选覆盖的版本（供允许覆盖装扮的主题使用）。
 */
export const PLAIN_BUBBLE_EXCLUSIONS_NO_PERSONALIZATION = PLAIN_BUBBLE_EXCLUSIONS.replace(
    ':not(.container--personalization)',
    '',
);

/**
 * QQNT 低频壳层常用图标位的语义映射表（仅用于壳层一次性标注，绝不触碰虚拟消息列表）。
 */
export const SHELL_ICON_HREF_MAP = Object.freeze({
    nav_message: 'nav.message',
    nav_contact: 'nav.contact',
    nav_qq_zone: 'nav.qzone',
    nav_channel: 'nav.guild',
    nav_super_member: 'nav.vip',
    nav_application: 'nav.apps',
    mail_24: 'nav.mail',
    mobile_phone_24: 'nav.phone',
    telephone_24: 'header.voice_call',
    video_on_24: 'header.video_call',
    group_video_24: 'header.group_video',
    share_screen_24: 'header.share_screen',
    group_application_24: 'header.group_apps',
    group_building_24: 'header.group_files',
    more_24: 'header.more',
});

export const FUNCBAR_ICON_ID_MAP = Object.freeze({
    'id-func-bar-expression': 'funcbar.emoji',
    'id-func-bar-screenshot': 'funcbar.screenshot',
    'id-func-bar-folder': 'funcbar.file',
    'id-func-bar-image': 'funcbar.image',
    'id-func-bar-lucky_money': 'funcbar.redpacket',
    'id-func-bar-microphone_on': 'funcbar.voice',
    'id-func-bar-audio-to-text': 'funcbar.audio_to_text',
    'id-func-bar-channel_robot': 'funcbar.robot',
    'id-func-bar-MessageRecord': 'funcbar.history',
});
