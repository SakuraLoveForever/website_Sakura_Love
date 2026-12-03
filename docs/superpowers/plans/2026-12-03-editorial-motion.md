# Editorial Motion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 在现有页面增加高级动效和顺滑反馈，不改变内容与功能。
**Architecture:** 使用已有原生浏览器动画能力，以小型 motion 模块/CSS 增量实现，app.js 仅增加必要的刷新挂钩。所有资源同步启动器镜像。
**Tech Stack:** Vanilla JavaScript, CSS, Web Animations, IntersectionObserver, View Transitions, Playwright.
**Spec:** `design-system/sakura-love/MASTER.md`

## Global Constraints

保留全部既有未提交改动；不引入框架或新运行时库；不改内容资产、3D/音频引擎和旧主题实现；不提交/推送/发布；不使用 computer-use。

## Review Focus

- 减少动态效果在动画途中切换：所有本次新增动画取消、内容可见。
- 快速点击项目/分类：最终预览与最后选中项一致。
- 动效中键盘聚焦：焦点与命中区域不被隐藏或覆盖。
- 指针移出、页面失焦、触摸：跟随效果复位且无常驻 RAF。
- 启动器/子目录运行：相对资源加载与镜像字节一致。

## Task 1 — Tests, implementation and integration

**Files:** create `assets/editorial/motion.js`, `assets/editorial/motion.css`, `tests/editorial-motion.spec.js`; minimally modify `assets/editorial/app.js`, `assets/editorial/editorial.css`, `index.html`; mirror changed runtime files in `launcher/publish/`.

- [x] Read spec and snapshot baseline in `%TEMP%/sakura-motion-baseline-20261203`.
- [x] Write focused browser tests for visible effects and the five review-focus cases. Run tests first and record missing-feature failures.
- [x] Implement the specified reveal/feedback effects, keeping motion ownership clear and reduced-motion lifecycle complete.
- [x] Run `npx playwright test tests/editorial-motion.spec.js tests/editorial-homepage.spec.js tests/editorial-spectrum.spec.js tests/music-api.spec.js --workers=1 --retries=0 --reporter=line` with temporary output directory.
- [x] Capture desktop screenshots, inspect actual rendering, compare mirrored files, report exact changed files and untested items.

## Task 2 — Independent acceptance

- [x] Fresh reviewer reads full candidate including untracked files against baseline snapshot and spec.
- [x] Reviewer runs focused tests and additional relevant read-only browser probes. Returns PASS / FAIL / BLOCKED with evidence.
- [x] Rework confirmed issues via implementer, at most three independent review rounds. Deliver only after current candidate PASS.

Baseline: homepage + music-api suites passed 8/8 before changes. Existing unrelated legacy tests reflect older layouts and are not acceptance for this increment.

## Review 1 rework — stable hitboxes

Independent review 1: FAIL. The original Pages gallery assertion repeatedly stayed at image 1 after a native next-button click. Do not replace its checks with waits: failure-followup stayed at image 1 for another 550ms without reclicking.

Native capture evidence (`artifacts/motion-20261203/native-candidate-3-126.json`): pointerdown hit `preview-next` at y835.26 while the button started at y815.51; pointerup at the same coordinates hit `preview-gallery` after the button moved to y800.50, with scrollY unchanged. `focusin` cancelled the translated ancestor reveal between down and up. Baseline native A/B passed 10/10; candidate 9/10, with this captured failure.

Correction: translate only noninteractive section headings; content blocks and category-button staggers fade opacity without moving their hitboxes. Keep immediate keyboard reveal, interruption, reduced motion and every existing regression assertion.

Failing-first test: `tests/editorial-motion.spec.js` native-press regression pauses a real reveal at 80ms and clicks near the lower button edge. Before correction, focus moved the gallery button from y792.98 to y784.50 (8.48px), failing the fixed-position assertion. It also covers staggered category rows and explicitly verifies computed system media before and after runtime reduced-motion switching.

Implementer verification after correction: native-press test 1/1 PASS, repeated 5/5 PASS. First combined run 21/22: website spectrum first low peak returned null; this test and the audio engine were not changed and causation remains unverified. The next unchanged combined run passed 22/22 in 59.4s. Preserve all previous failed runs; independent review is still required.

## Review 2 — final acceptance

Fresh independent reviewer: **PASS**. The unchanged full four-suite command passed **22/22 in 57.4s**, with `--workers=1 --retries=0`. All six frozen candidate hashes matched before/after verification; five runtime mirror files were byte-identical.

Additional independent headless probes passed: 30 rapid category/project changes maintained exact name, description, image and link; no motion-module RAF during 1.1 seconds idle; synthetic visibility hiding cleared pointer effects and tagged animations; View Transitions-disabled fallback worked and stopped under runtime system reduced motion; keyboard focus outline remained visible; no page errors. Own 1440px hero/work screenshots were inspected without new clipping or overlap.

Main agent rechecked six hashes, five mirrors and local preview HTTP 200 after review. No implementation or test changes followed acceptance. This document update records results only.

Not verified: Firefox/WebKit, physical touch devices or frame rate, real OS background switching, external mascot loading, deployment and native launcher executable. Earlier spectrum timing failures remain recorded above; neither the audio engine nor its tests were changed. No commit, push or publication.
