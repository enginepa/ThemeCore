/*
 * Copyright (c) 2026 Engine - MIT License
 */

import { bridge, log, runtime, ui } from 'clover:renderer';
import { PLUGIN_ID, PLUGIN_META } from '../shared/constants.js';

const logger = log(PLUGIN_ID);

export function isThemePluginInfo(plugin) {
    if (!plugin || plugin.name === PLUGIN_ID) return false;
    const deps = Array.isArray(plugin.dependencies) ? plugin.dependencies : [];
    // 仅识别硬依赖 ThemeCore 的主题插件，排除 optionalDependencies（如功能扩展插件可选联动）
    if (deps.some((d) => d && d.name === PLUGIN_ID && !d.optional)) {
        return true;
    }
    return typeof plugin.name === 'string' && plugin.name.startsWith('QQ_');
}

function createHubButton(text, variant, onClick, disabled = false) {
    const btn = document.createElement('button');
    btn.type = 'button';
    const qVariant = variant === 'primary' ? 'q-button--primary' : 'q-button--secondary';
    btn.className = variant
        ? `q-button ${qVariant} ct-hub-btn ct-hub-btn--${variant}`
        : `q-button ${qVariant} ct-hub-btn`;
    const slot = document.createElement('span');
    slot.className = 'q-button__slot-warp';
    slot.textContent = text;
    btn.append(slot);
    btn.disabled = disabled;
    btn.addEventListener('click', onClick);
    return btn;
}

function createMetaItem(label, value) {
    const el = document.createElement('div');
    el.className = 'ct-hub-meta__item';

    const l = document.createElement('span');
    l.className = 'ct-hub-meta__label';
    l.textContent = label;

    const v = document.createElement('span');
    v.className = 'ct-hub-meta__value';
    if (value instanceof Node) {
        v.append(value);
    } else {
        v.textContent = String(value ?? '-');
    }

    el.append(l, v);
    return el;
}

/**
 * 串行执行互斥切换：先禁用其他已加载主题，再启用目标主题（若 targetId 为 null 则恢复原生 QQ 外观）。
 */
export async function switchThemeExclusive(targetId) {
    const plugins = await runtime.plugins();
    const themes = plugins.filter(isThemePluginInfo);

    // 1. 先卸载并禁用除目标外的所有已启用/已加载主题
    for (const theme of themes) {
        if (theme.id === targetId || theme.name === targetId) continue;
        if (theme.loaded || !theme.disabled) {
            const res = await runtime.disablePlugin(theme.id);
            if (!res?.ok) {
                return {
                    ok: false,
                    error: `停用 ${theme.name} 失败：${res?.error || '未知错误'}`,
                };
            }
        }
    }

    if (!targetId) {
        return { ok: true, active: null };
    }

    // 2. 启用目标主题
    const target = themes.find((t) => t.id === targetId || t.name === targetId);
    if (!target) {
        return { ok: false, error: `未找到主题插件：${targetId}` };
    }
    if (target.loaded && !target.disabled) {
        return { ok: true, active: target.name };
    }

    const res = await runtime.enablePlugin(target.id);
    if (!res?.ok) {
        return {
            ok: false,
            error: `启用 ${target.name} 失败：${res?.error || '未知错误'}`,
        };
    }
    return { ok: true, active: target.name };
}

/**
 * 向 CloverNT 设置面板注册「主题切换中心」设置页。
 */
export function registerThemeHubSettingsPage() {
    const { group, row, tag } = ui.components;
    const coreApi = bridge.plugin(PLUGIN_ID);

    return ui.registerSettingsPage({
        id: `${PLUGIN_ID}:settings`,
        plugin: PLUGIN_ID,
        title: '主题切换中心',
        description: '统一管理所有基于 ThemeCore 的 QQNT 主题，支持一键互斥无刷新热切换。',
        placement: 'panel',
        async render(container) {
            let disposed = false;
            let busy = false;
            let stopPluginsWatch = null;

            const renderContent = async () => {
                if (disposed) return;
                const [plugins, meta] = await Promise.all([
                    runtime.plugins().catch(() => []),
                    coreApi.call('getMeta').catch(() => ({ ...PLUGIN_META })),
                ]);
                if (disposed) return;

                const themes = plugins
                    .filter(isThemePluginInfo)
                    .sort((a, b) => a.name.localeCompare(b.name));
                const activeThemes = themes.filter((t) => t.loaded && !t.disabled);

                container.replaceChildren();

                const pageRoot = document.createElement('div');
                pageRoot.className = 'ct-hub-page';

                // Hero
                const hero = document.createElement('div');
                hero.className = 'ct-hub-hero';

                const badge = document.createElement('div');
                badge.className = 'ct-hub-hero__badge';
                badge.textContent = 'CT';

                const heroText = document.createElement('div');
                const titleEl = document.createElement('h3');
                titleEl.className = 'ct-hub-hero__title';
                titleEl.textContent = `ThemeCore v${PLUGIN_META.version} · 主题切换中心`;

                const subEl = document.createElement('p');
                subEl.className = 'ct-hub-hero__sub';
                subEl.textContent =
                    '统一承载 QQNT 语义标注、结构性避坑底座、DWM 材质托管与频道样式桥，支持多主题一键互斥热切换。';

                heroText.append(titleEl, subEl);
                hero.append(badge, heroText);
                pageRoot.append(hero);

                // 状态横幅
                const banner = document.createElement('div');
                banner.className = 'ct-hub-banner';
                if (activeThemes.length === 0) {
                    banner.textContent = '当前状态：原生 QQNT 外观（未启用任何主题插件）。';
                } else if (activeThemes.length === 1) {
                    banner.textContent = `当前激活主题：${activeThemes[0].name} v${activeThemes[0].version || '?'}（点击下方其他主题可一键无刷新切换）。`;
                } else {
                    banner.textContent = `检测到多个主题同时启用：${activeThemes.map((t) => t.name).join('、')}，建议点击下方任意主题执行互斥切换。`;
                }
                pageRoot.append(banner);

                const handleSwitch = async (targetId, label) => {
                    if (busy || disposed) return;
                    busy = true;
                    await renderContent();
                    try {
                        const res = await switchThemeExclusive(targetId);
                        if (!res.ok) {
                            logger.warn(res.error);
                            ui.toast(res.error, 'error');
                        } else if (targetId) {
                            ui.toast(`已切换至 ${label}`, 'success');
                        } else {
                            ui.toast('已恢复原生 QQNT 外观', 'info');
                        }
                    } catch (err) {
                        ui.toast(`切换失败：${err?.message ?? String(err)}`, 'error');
                    } finally {
                        busy = false;
                        if (!disposed) {
                            await renderContent();
                        }
                    }
                };

                // 主题列表
                const themeRows = themes.map((theme) => {
                    const isActive = Boolean(theme.loaded && !theme.disabled);
                    const usesCore = Array.isArray(theme.dependencies)
                        && theme.dependencies.some((d) => d?.name === PLUGIN_ID);

                    const actions = document.createElement('div');
                    actions.className = 'ct-hub-actions';

                    if (isActive) {
                        actions.append(
                            createHubButton(
                                '主题设置',
                                '',
                                () => ui.openSettings(theme.name),
                                busy,
                            ),
                            createHubButton(
                                '停用',
                                '',
                                () => void handleSwitch(null, '原生外观'),
                                busy,
                            ),
                        );
                    } else {
                        actions.append(
                            createHubButton(
                                busy ? '切换中...' : '切换启用',
                                'primary',
                                () => void handleSwitch(theme.id, theme.name),
                                busy,
                            ),
                        );
                    }

                    const statusTag = isActive
                        ? tag('已启用', 'ok')
                        : tag(usesCore ? '已接入 ThemeCore' : '未启用', 'muted');

                    return row({
                        title: [
                            `${theme.name} `,
                            theme.version ? tag(`v${theme.version}`, 'muted') : null,
                            ' ',
                            statusTag,
                        ],
                        tip: theme.description || 'QQNT 主题插件',
                        tail: actions,
                    });
                });

                if (themeRows.length === 0) {
                    themeRows.push(
                        row({
                            title: '未发现已安装的主题插件',
                            tip: '将基于 ThemeCore 的主题放入 plugins/ 目录并重载即可在此自动出现。',
                        }),
                    );
                }

                // 快捷恢复原生
                const nativeActions = document.createElement('div');
                nativeActions.className = 'ct-hub-actions';
                nativeActions.append(
                    createHubButton(
                        '恢复原生外观',
                        '',
                        () => void handleSwitch(null, '原生外观'),
                        busy || activeThemes.length === 0,
                    ),
                );
                themeRows.push(
                    row({
                        title: '原生 QQNT 外观',
                        tip: '停用当前激活的主题插件，立即恢复 QQNT 默认样式与系统窗口背景。',
                        tail: nativeActions,
                    }),
                );

                pageRoot.append(group('已安装主题', themeRows));

                // 运行态诊断与关于信息
                const matState = meta?.materialState || {};
                const repoLinkEl = document.createElement('span');
                repoLinkEl.className = 'ct-hub-meta__link';
                repoLinkEl.title = '点击复制 GitHub 仓库地址';
                repoLinkEl.textContent = PLUGIN_META.repoUrl;
                repoLinkEl.addEventListener('click', () => {
                    void navigator.clipboard
                        .writeText(PLUGIN_META.repoUrl)
                        .then(() => {
                            ui.toast('已复制 GitHub 仓库地址', 'success');
                        })
                        .catch(() => {
                            ui.toast('复制失败，请手动复制仓库链接', 'error');
                        });
                });

                const metaGrid = document.createElement('div');
                metaGrid.className = 'ct-hub-meta';
                metaGrid.append(
                    createMetaItem('ThemeCore API', `v${PLUGIN_META.apiVersion}`),
                    createMetaItem('CloverCore', meta?.cloverVersion || '-'),
                    createMetaItem('QQNT 版本', meta?.qqVersion || '-'),
                    createMetaItem(
                        'DWM 材质托管',
                        matState.activeMaterial && matState.activeMaterial !== 'none'
                            ? `${matState.activeMaterial} (${matState.ownerTheme || '-'}, ${matState.appliedWindows || 0} 窗)`
                            : '未启用',
                    ),
                    createMetaItem('插件作者', `${PLUGIN_META.author} (${PLUGIN_META.license})`),
                    createMetaItem('GitHub 仓库', repoLinkEl),
                );

                pageRoot.append(group('底座运行状态与关于', [metaGrid]));
                container.append(pageRoot);
            };

            stopPluginsWatch = runtime.onPluginsChange(() => {
                if (!busy && !disposed) {
                    void renderContent();
                }
            });

            await renderContent();

            return () => {
                disposed = true;
                stopPluginsWatch?.();
                stopPluginsWatch = null;
            };
        },
    });
}
