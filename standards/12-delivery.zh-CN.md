# 开发交付与治理

设计标准是本仓库的产品内容，放在 standards/；本机计划、日志、截图和审计放在忽略目录。不要复制编译器仓库的本机 docs/ 作为公开设计文档。

## 单一来源

| 来源 | 生成或消费结果 |
| --- | --- |
| tokens/tokens.json | assets/tokens.css、原生 Styles／Editor／Chart／Frame 适配、基础展厅、对比度检查 |
| icons/catalog.json | SVG sprite、独立 SVG、检索展厅 |
| standards/index.json 与 Markdown | 文档导航、在线阅读和源码下载 |
| src/components.css | 可复用的参考组件样式 |
| components/index.json 与 Markdown | 独立组件契约、状态矩阵与验收 |
| src/interactions.js | 可卸载的行为控制器 |
| src/app.js | 展厅交互与页面模式 |

## 构建与使用

```sh
npm run check
npm run build
npm run dev
```

需要 Node.js 22 或以上，无外部运行依赖。dev 命令会先构建，默认 http://127.0.0.1:4173；端口可通过 PORT 指定。源码变化后重新构建并刷新。dist/ 可部署在静态主机根路径或子目录；内部资源使用相对路径，路由使用 hash。

接入应用时复制 dist/assets/tokens.css 和 components.css，并按需引入 dist/assets/icons.svg；组件样式并不自带对话框、表单或路由行为，需使用原生语义并实现产品状态。dist/tokens/tokens.json 可供设计工具转换，当前为本项目自定义扁平结构，不宣称兼容 DTCG 文件格式。

## 版本和兼容

本库独立版本由 package.json 管理，当前正式基线为 0.1.0。后续开发批次使用预发布版本，验收发布后再移除开发后缀。Token 删除、改名、语义变化和图标删除需迁移说明；新增保持现有契约。标准、资源和展厅在同一个 PR 更新，不能只更新截图。不得因此改动 XU 编译器版本。

## 协作

从最新 origin/dev 建立任务分支，验证后提交明确路径，推送并通过 PR 合入 dev。main 仅在获得发布授权并完成 dev 集成验证后推进。发布前核对目标分支、完整提交与验证结果；长期分支之间使用保留共同祖先的合并提交。CI 配置存在不代表分支保护已启用。

## 发布和回滚

CI 为 PR、dev 和 main 构建并验收；Pages 仅在 main 通过资源检查、浏览器行为和视觉回归后部署，PR 不具有 Pages 写权限。正式发布必须先取得授权并完成 dev 集成。部署入口是否可用以实际工作流成功和在线访问结果为准。失败通过修复 PR 或 revert PR 恢复并重新部署，不强推长期分支，不移动已发布标签。

每次构建同时输出 downloads/ 下的版本资源包、SHA256SUMS 和逐文件 manifest；资源包附许可、变更与迁移说明。消费者固定完整版本、来源提交及校验值，升级时核验并整套替换，保留旧包用于回退。

## 交付门槛

check 验证 Token 结构、定义配色组合、SVG 白名单、文档链接和构建资源。Playwright 在 Chromium、Firefox、WebKit 检查行为；axe 覆盖全部 18 个组件契约双主题窄屏，固定 Linux Chromium 基线检查视觉。人工另检导航、主题、屏幕阅读器与实际任务。记录实际检查范围，不以自动颜色检查替代完整可访问性验收。
