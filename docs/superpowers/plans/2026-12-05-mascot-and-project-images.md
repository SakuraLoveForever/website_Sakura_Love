# 看板娘排版与作品图片更新 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 落实用户已批准的看板娘临时预览，并从作品对应仓库更新真实图片。
**Architecture:** 两个独立任务。沿用原生 CSS/DOM、现有图片列表和 GitHub 文件接口，不加依赖。
**Tech Stack:** Vanilla JavaScript/CSS、GitHub HTTP、Playwright。
**Spec:** 用户在当前对话批准的 tutu-alignment-preview.png；用户要求作品索引重新从相应仓库拉取最新图片。

## Global Constraints
- 保留当前未提交修改，只修改各自负责范围；不提交、不推送、不发布。
- 桌面优先，沿用 design-system/sakura-love/MASTER.md。截图只用 headless Playwright。
- 网站与 launcher/publish 对应文件字节一致。
- 不改看板娘模型、点击/拖动语义和作品分类、文案、站点布局。

## Review Focus
- 人物靠左右边界、尺寸 60/72/100/160 时两个按钮同列且可点击。
- 设置面板在调节尺寸时固定，不移动滑块下的操作目标。
- 当前比例与重置 100% 区分，关闭、Escape、焦点和拖动缩放保留。
- 图片来自对应项目默认分支最新截图，而非旧提交；记录精确来源和内容哈希。
- 所有作品图片正常解码、分页数量匹配，镜像一致。

## Task 1: 看板娘排版
Files: assets/editorial/tutu.js、launcher/publish/assets/editorial/tutu.js；新增 tests/tutu-alignment.spec.js；MASTER.md 增量规范。
- [ ] 编写实际 DOM 几何回归测试并确认旧版失败。
- [ ] 将两个 40px 圆按钮置于同侧同列，间距 8px；菜单与面板头部对齐，缩放按钮紧随其下。空间不足时选择可见侧并保持可达。
- [ ] 面板 280px、16px 内边距、关闭按钮 32px；底部 40px/1fr/40px 三列、36px 等高，重置显示“重置 100%”。不改已有行为。
- [ ] 同步镜像，运行专用回归及相关现有回归，生成桌面实拍截图。

## Task 2: 作品图片
Files: assets/projects/editorial/*、assets/editorial/site-data.js、对应 launcher/publish 副本；图片来源说明及 tests/editorial-homepage.spec.js 中必要的数量断言。
- [ ] 记录当前 10 个项目、19 张图片及来源；查询对应仓库默认分支、README 和截图目录。
- [ ] 下载最新对应截图，已有一致文件保留；补全 README 明确的项目界面图，不收录图标和无关图片。
- [ ] 同步精确来源及镜像。非仓库来源核对真实对应仓库；找不到截图则保留并说明，不生成或冒充新图。
- [ ] 对照远端内容哈希，检查本地解码、作品切换、轮播、桌面渲染；记录每项目更新/一致/未核实状态。

## Independent Acceptance
两项实现报告后，独立 reviewer 只读检查最终差异、运行相关检查并返回 PASS/FAIL/BLOCKED。

## 用户追加要求（2026-12-05）
- 看板娘无自定义位置时默认左下角：left:12px、bottom:12px；保持显式拖动位置的持久化恢复。
- 新增默认位置/刷新/已保存位置回归；左下角打开面板并缩放时，按钮对齐及可达性继续满足原标准。
- 此增量完成后由新 reviewer 验收最终看板娘版本，之前候选结果不作为最终 PASS。
