# ThemeCore

QQNT 主题运行期底座与主题切换中心（CloverNT 纯 ESM 插件）。

## 功能

- **窗口过滤与 DWM 材质管理**：自动跳过截图、托盘等工具窗口；按子主题声明管理 Windows 11 窗口材质（`mica` / `tabbed` / `acrylic` / `none`），切换或卸载时恢复原状。
- **壳层语义标注（`data-ct-*`）**：在 `<html>` 与壳层节点维护窗口类型、明暗模式、焦点、激活主题及常用导航/弹窗槽位，不监听高频虚拟消息列表。
- **基础布局修正（`base-fixes.js`）**：仅在存在已激活主题时生效，修复虚拟列表双滚动条、空输入框点击死区、角标热区、通知卡片嵌套边框、空弹窗底栏与窄窗口设置页溢出。
- **子主题运行时与频道样式桥**：通过 `window.__cloverThemeCore` 提供 `createConfigStore`、`registerTheme`（含频道 `<webview>` 注入与卸载清理）和 `selectors` 常量。
- **主题切换中心**：在「QQ 设置 → CloverNT → ThemeCore」列出已安装的主题插件，支持互斥切换与恢复原生外观。

## 测试与安装

```powershell
npm test
```

将 Release 中的 `ThemeCore` 目录放入 `<CloverNT 安装目录>\plugins\ThemeCore\`（本地开发同步时仅保留 `clover.json`、`src/`、`LICENSE`、`README.md`），在 CloverNT 插件管理中启用即可。
