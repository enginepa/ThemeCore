# ThemeCore

QQNT 主题运行期前置底座与「主题切换中心」（CloverNT 纯 ESM 插件）。

## 核心职责

- **主进程 DWM 材质与焦点托管**：统一接管 `mica` / `tabbed` / `acrylic` / `none` 窗口材质、工具窗过滤、导航复核与卸载全量复原。
- **低频壳层语义标注（`data-ct-*`）**：在 `<html>` 与壳层节点维护窗口身份、明暗主题、焦点、材质、激活主题、壳层槽位、导航激活态、弹窗类型与图标位语义（绝不观察高频虚拟消息列表）。
- **结构性避坑底座（`base-fixes.css`）**：仅在存在已激活主题时生效，统一修复虚拟列表滚条、空输入框点击死区、`.q-badge` 热区塌陷、通知卡片框套框、空弹窗底栏等 QQNT 布局硬伤。
- **子主题运行时与频道桥**：通过 `window.__cloverThemeCore` 提供 `createConfigStore`、`registerTheme`（含频道 `<webview>` 注入与热卸载回收）与 `selectors` 常量表。
- **主题切换中心**：在「QQ 设置 → CloverNT → ThemeCore」自动发现所有基于 `ThemeCore` 的已安装主题，支持一键互斥无刷新热切换与恢复原生外观。

## 测试与部署

```powershell
npm test
```

部署至 `<CloverLoader 安装目录>\plugins\ThemeCore\`（仅复制 `clover.json`、`src/`、`LICENSE`、`README.md`），并在 CloverNT 插件管理中启用。
