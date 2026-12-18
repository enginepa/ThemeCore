# ThemeCore

QQNT 主题运行期底座与主题切换中心（CloverNT 纯 ESM 插件）。

## 功能

- **窗口过滤与 DWM 材质管理**：自动跳过截图、托盘等工具窗口；按子主题声明管理 Windows 11 窗口材质（`mica` / `tabbed` / `acrylic` / `none`），切换或卸载时恢复原状。
- **壳层语义标注（`data-ct-*`）**：在 `<html>` 与壳层节点维护窗口类型、明暗模式、焦点、激活主题、设置页导航/分区语义槽位（`data-ct-setting-nav` / `data-ct-setting-section`）及第三方侧栏入口约定（`data-ct-sidebar-entry` / `data-ct-sidebar-active`），不监听高频虚拟消息列表。
- **声明式原生设置项隐藏（`hideNativeSettings`）**：子主题注册时可声明需要隐藏的冲突原生 QQ 设置项（如 `super-palette`、`appearance`、`topbar-tools`、`personalized`、`transparency`），停用或热卸载时自动恢复。
- **本地图片读取桥（`pickLocalImage` / `readLocalImage`）**：通过主进程 Bridge 安全弹出文件选择器并读取 PNG / JPG / WebP / GIF 为 Data URL（单张上限 12MB），供子主题聊天壁纸使用。
- **基础布局修正（`base-fixes.js`）**：仅在存在已激活主题时生效，修复虚拟列表双滚动条、空输入框点击死区、角标热区、通知卡片嵌套边框、空弹窗底栏与窄窗口设置页溢出。
- **主题切换中心**：在「QQ 设置 → CloverNT → ThemeCore」列出已安装的主题插件，支持互斥切换与恢复原生外观。

## 测试与安装

```powershell
npm test
```

将 Release 中的 `ThemeCore` 目录放入 `<CloverNT 安装目录>\plugins\ThemeCore\`（本地开发同步时仅保留 `clover.json`、`src/`、`LICENSE`、`README.md`），在 CloverNT 插件管理中启用即可。
