# 色彩与主题

颜色描述语义，不描述组件位置。业务代码使用 --xu-brand、--xu-text 等语义变量，不直接复制十六进制颜色。

## 语义角色

| Token | 用途 | 使用限制 |
| --- | --- | --- |
| --xu-canvas | 页面基底 | 大面积背景 |
| --xu-surface | 内容表面 | 表单、面板、对话框 |
| --xu-elevated | 次级层 | 控件底色与表头 |
| --xu-text | 主文本 | 标题、正文、输入值 |
| --xu-muted | 辅助文本 | 说明和元数据，仍须可读 |
| --xu-brand | 品牌文字与强调 | 不兼作错误提示 |
| --xu-brand-solid | 实心品牌填充 | 主按钮、选中开关与计数徽标 |
| --xu-brand-solid-hover | 实心品牌悬停 | 与 on-brand-solid 配对 |
| --xu-brand-solid-pressed | 实心品牌按下 | 与 on-brand-solid 配对 |
| --xu-on-brand-solid | 实心品牌上的文字 | 恒为 #ffffff，须与 brand-solid 系列成对使用 |
| --xu-brand-pressed | 品牌强调按下 | 与 on-brand 配对，兼容既有填充 |
| --xu-control-pressed | 次要操作按下 | 与 text 配对，保持边界可见 |
| --xu-on-brand | 品牌色上的文字 | 兼容既有 --xu-brand 填充 |
| --xu-control-border | 可交互边界 | 输入框和未选中的控件 |
| --xu-border | 装饰分隔 | 不承担唯一的控件识别 |
| --xu-focus | 键盘焦点 | 2 px 贴合控件边界的轮廓（-2 px 偏移） |
| --xu-shadow-color | 层级阴影基色 | 与 shadow-sm、shadow-md 和 shadow-lg 成对使用 |
| --xu-surface-tint | 半透明顶栏底色 | 用于粘性顶栏与毛玻璃背景 |

## 双主题

默认暗色曜石，允许用户切换至亮色宣纸。主题设置存于本地浏览器；存储不可用时继续正常工作。根元素使用 data-theme="dark" 或 data-theme="light"；导出的 tokens.css 默认暗色。

朱砂强调色分离为前景强调与实心填充两层语义：`--xu-brand`（亮色 `#be123c`／暗色 `#fb7185`）用于暗/亮表面上的前景文字、线性高亮与图标选中态，确保小面积文字可读；`--xu-brand-solid` / `--xu-brand-solid-hover` / `--xu-brand-solid-pressed` 与 `--xu-on-brand-solid`（暗色 `#dc1a45` → `#e11d48` → `#be123c`／亮色 `#be123c` → `#9f1239` → `#881337`，配纯白文字 `#ffffff`）用于主按钮、选中开关、复选框与计数徽标等实心填充，兼顾金石朱砂厚重感与 WCAG AA（≥ 4.5:1）对比度。既有 `--xu-on-brand`（暗色 `#18050a`／亮色 `#ffffff`）保留供 `--xu-brand` 填充向后兼容。

键盘焦点色与主题朱砂强调色统一（`--xu-focus`：暗色 `#fb7185`、亮色 `#be123c`），并采用贴合控件边界的 2 px 轮廓（`outline-offset: -2px`），避免在粘性顶栏或滚动容器中被裁切。实心品牌填充控件聚焦时改用 `--xu-on-brand-solid` 保证对比度，错误控件聚焦保留 `--xu-danger`。

## 状态配对

success / success-soft、warning / warning-soft、danger / danger-soft、info / info-soft 是文本与浅底配对。每项状态同时带文字和图形；不能只凭红绿区分。错误说明指向具体输入，警告保留继续或返回的路径。

## 对比度与验证

常规文字至少 4.5:1；大字号文字至少 3:1；承担识别的控件边界和焦点至少 3:1。本库 check 命令测量文本与 canvas、surface、elevated，以及按钮、状态、控件边界和焦点的已定义组合；结果在基础展厅显示。透明叠层、禁用状态和任意业务配色须单独验证。

参考：[WCAG 2.2 快速参考](https://www.w3.org/WAI/WCAG22/quickref/)。这些门槛是项目验收要求，自动颜色检查不等于整站获得认证。

## 禁用方式

- 不在业务组件中反转图片来模拟主题。
- 不用淡化透明度隐藏重要说明。
- 不把 --xu-border 用作输入框唯一边界。
- 不把品牌红同时用于普通链接、危险提示和全部图标。
