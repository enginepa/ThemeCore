# ThemeCore 前置插件开发规范

本插件位于 `D:\Project\CloverNT\ThemeCore`，遵守根工作区 `D:\Project\CloverNT\AGENTS.md` 与以下底座专属规范。

## 1. 架构定位与解耦红线
- **运行形态**：CloverNT 纯前端 + 主进程桥接 JS 插件（`type: "js"`, `format: "esm"`），零外部 npm 运行时依赖。
- **主题无关原则**：`ThemeCore` 是通用的 QQNT 主题运行期前置底座。**禁止**在源码、`clover.json` 或本规范中硬编码具体下游主题插件名称，**禁止**假设下游主题数量固定或为某一个主题编写专属特判逻辑。

## 2. 对外公共契约（`globalThis.__cloverThemeCore`）
本插件通过 `apiVersion: "1.0"` 向所有下游主题插件提供以下稳定接口与语义约束：
- **生命周期与配置**：`registerTheme`、`createConfigStore`、`createGuildWebviewStylist`、`getActiveThemeId`、`listRegisteredThemes`
- **窗口与 DWM 材质托管**：`setMaterialPolicy`、`clearMaterialPolicy`、`getMaterialState`、`isExcludedRendererUrl`、`resolveNativeDocumentTheme`
- **语义标注与选择器常量**：`attrs`（`CT_ATTRS`：`data-ct-*`）、`events`（`CT_EVENTS`：`clover:theme:changed` / `clover:theme:disposed`）、`selectors`（`WINDOW_KIND_PRESETS`、`SEMANTIC_WINDOW_KINDS`、`WINDOW_SELECTORS`、`EXCLUDED_URL_PATTERNS`、`PLAIN_BUBBLE_EXCLUSIONS`、`PLAIN_BUBBLE_EXCLUSIONS_NO_PERSONALIZATION`）、`getState`
- **公共结构性样式**：`base-fixes.js` 注入的跨主题结构避坑样式与主题中心设置页样式。

## 3. 前置变更与下游联动规范（强制）
凡在 `ThemeCore` 中**新增、修改或删减**公共契约、语义标注、窗口排除规则、DWM 材质行为或公共避坑样式，必须执行以下联动闭环，防止出现「前置已变而主题插件未同步」：

1. **动态发现下游主题**：在修改前或修改后，检索根工作区 `D:\Project\CloverNT\` 下所有在 `clover.json` 中声明 `"dependencies": { "ThemeCore": ... }` 的主题插件，不依赖记忆清单，确保新增主题插件也能被自动纳入同步范围。
2. **前置新增能力时**：
   - 检查所有已发现的下游主题插件是否存在对应的本地重复实现（如自建窗口排除、自建材质桥、自建 `data-ct-*` 标注或冗余避坑样式），并同步迁移或接入 `ThemeCore` 新能力；
   - 若新能力属于可选渐进增强，须在文档或契约注释中明确默认行为与接入条件，确保未立即接入的主题保持向后兼容。
3. **前置修改或删减能力时**：
   - 凡涉及 `globalThis.__cloverThemeCore` 导出签名、`CT_ATTRS` / `CT_EVENTS` 名称、`WINDOW_KIND_PRESETS`、`PLAIN_BUBBLE_EXCLUSIONS*` 或 DWM 材质策略语义的调整或移除，**必须**在同一任务内逐一核对并同步更新所有受影响的下游主题插件，禁止只改 `ThemeCore` 而留下静默失效或语义错配的下游实现；
   - 若改动前已确认受当前任务边界限制不能跨目录修改下游插件，须在交付说明中明确列出受影响主题路径、对应符号及待同步修改项。
4. **独立提交**：`ThemeCore` 与各个下游主题插件各自维护独立 Git 仓库，联动改动完成后须分别为每个仓库执行校验并独立提交。

## 4. 校验与部署
- **语法与清单校验**：对 `src/**/*.js` 全量执行 `node --check`，并校验 `clover.json` 合法性。
- **自动化测试**：执行 `node --test D:\Project\CloverNT\ThemeCore\tests\theme-core.test.js`，必须全部通过。
- **本地部署与热重载**：同步纯净运行时文件至 `D:\AppSuite\CloverLoader-Desktop-windows-x64\plugins\ThemeCore\`（排除 `.git/`、`tests/`、`package.json` 及临时文件），保持 `QQ.exe` 进程原状，通过热重载或 CDP 验证下游主题联动正常。
