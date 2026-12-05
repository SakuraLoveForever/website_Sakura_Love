# Music Library Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development or superpowers:executing-plans to implement these scoped tasks.

**Goal:** 落实批准的音乐收藏预览、Re:0图片及共享歌单，并清理仓库生成物后推送。
**Architecture:** 原生音频与现有解析/频谱库不变，新增番剧分类和角色独立浏览状态。生成物与源码分离。
**Tech Stack:** HTML/CSS/JavaScript、Playwright、PowerShell/.NET既有构建。
**Spec:** `docs/superpowers/specs/2026-12-05-music-library.md`。

## Global Constraints
遵循spec的数据接口、桌面尺寸、原始音频保留、dirty保护和推送限制。实施者不提交推送。使用headless Playwright，不用computer-use。

## Review Focus
- 左侧番剧选择更新右侧浮动角色栏与下方歌单；搜索不错误启动播放。
- Re:0切换角色保持当前曲目、进度及播放状态，图片和曲目来源清晰。
- 实际音频可解码、来源匹配；Memento未有真实来源时不得伪造可播放完成。
- 冷启动/快速切歌、歌词/频谱标签、循环及音量行为无回归。
- 清理不丢用户修改或真实素材；全新检出安装依赖后可运行当前测试与生成发布副本。

## Task 1 UI and interactions
Own index.html, assets/editorial/app.js, music.css, editorial.css/music-specific theme rules as needed, motion.js/music-specific selectors, relevant current tests, MASTER.md music section. Not site-data/catalog/assets images/package/README/ignore.
- [ ] 保存基线、先写新失败测试。
- [ ] 使用spec数据接口实现已批准视觉与交互，复用现有音频引擎。
- [ ] 更新因明确UI变化而过期的当前Editorial测试，不调整无关断言。
- [ ] 检查三尺寸、三主题、输入及错误/空态，截图并测试。

## Task 2 Data and media
Own site-data.js music fields only, music catalog data, new Re:0 image directory and source manifest, necessary new audio/metadata and own data tests.
- [ ] 检查所有角色番剧映射，整理musicSeries。
- [ ] 将用户7张图按原图复制入有序资源目录，记录SHA256与来源。
- [ ] 核对三首现有音频和Memento官方来源，实现共享四首歌单；不覆盖原音频。
- [ ] 测试图片/音频解码、数据引用、曲目唯一性，记录实际完成和阻塞。

## Task 3 Repository hygiene
Own .gitignore, README.md, package scripts/config only for reproducible current tests/publish, generated-file index removals, artifact archiving. Not implementation files.
- [ ] 根据只读审计备份精确范围，确保外部归档路径可验证。
- [ ] 停止跟踪node_modules、launcher/bin/obj/publish、历史artifacts和缓存；保留本地运行能力。根散落截图和repomix归档。
- [ ] 当前测试若依赖publish镜像，提供源码同步/生成命令，不依赖已被忽略的陈旧副本。
- [ ] 更新README实际入口与开发/测试/发布步骤；明确旧API测试与当前活动测试范围，不偷偷删除测试。
- [ ] 校验ignored生成物不入提交、源码资源完备、生成/测试可重跑。

## Acceptance and delivery
- [ ] 新 reviewer 独立审查完整最终候选并运行当前测试，PASS才交付。
- [ ] 主代理核对暂存范围/敏感内容/远端分支，提交并普通推送origin/main；复核远端HEAD和部署结果。
