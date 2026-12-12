<div align="center">

<br />

# SAKURA LOVE

**Midnight Vinyl Gallery** — 电影暗房美学与封面动态取色个人主页

[在线访问](https://sakuraloveforever.github.io/website_Sakura_Love/) &nbsp;·&nbsp; 零构建原生架构 &nbsp;·&nbsp; GitHub Pages 静态部署

<br />

</div>

---

## 设计与体验

基于 **电影暗房 × 黑胶唱片机** 视觉语言打造，以纯原生浏览器能力与本地化开源组件构建，零前端构建工具与外部 CDN 运行依赖。

| 模块 | 核心特性 |
| :--- | :--- |
| **封面动态取色与听音室** | 收录 12 部番剧、18 位角色、51 首本地曲目（逐字 / 逐行全量歌词）与 60 张 LANCZOS WebP 展陈图；`fast-average-color` 随当前播放封面实时演算暗房氛围光，与首页黑胶唱盘联动，支持实时频谱、沉浸模式与歌单浮层。 |
| **作品画廊** | 10 个桌面工具、Web 站点与浏览器脚本项目，支持分类筛选、原生 `<dialog>` 详情视图与 PhotoSwipe 5 无损缩放灯箱。 |
| **全局交互** | `Ctrl + K` 唤醒 Fuse.js 全站模糊检索面板；点击背景任意位置触发语录浮现；内置可控 Live2D「草莓兔兔」桌宠伴游。 |
| **平台原生优先** | 采用 CSS `@layer` 分层样式、原生 `<dialog>`、Popover API 与 ES Modules；全部依赖、音画与字体资源均托管于本地仓库。 |

---

## 目录结构

```text
index.html                    主入口页面（Midnight Vinyl Gallery）
assets/vinyl/                 原生模块化运行时、设计令牌与分层样式（见下文）
assets/editorial/             全站作品/经历/曲库数据（site-data.js）与 Live2D 控制
assets/vendor/                本地化托管的 MIT / Apache-2.0 / ISC 第三方开源库与许可
assets/music/ & lyrics/       51 首本地可播音源、catalog.json 与同步歌词 JSON 缓存
assets/backgrounds/           角色高清原图
assets/music-artwork/         WebP 展陈图及生成清单（manifest.json）
assets/projects/editorial/    作品画廊精选截图
server.js                     本地零依赖静态与 MIME 服务（含 .mjs / WebP 支持）
tools/                        WebP 展陈图构建、歌词同步与静态发布脚本
tests/midnight-vinyl.spec.js   全站布局、取色、播放、歌词、Live2D 与画册轮换验收
tests/vinyl-runtime.spec.js   模块加载、键盘焦点、搜索、失败/空态与静态路径回归
tests/vinyl-experience.spec.js 通用色板、桌面布局与界面交互验收
launcher/                     可选 Windows .NET 10 桌面启动器工程
```

---

## 运行时边界

保留零构建、原生 ES Modules 和单页静态部署，不迁移框架、不增加运行时依赖。`app.js` 仅装配模块与真实内容计数：

```text
app.js
├─ shell.js       偏好持久化、原生弹窗、导航、旧锚点与本地头像
├─ gallery.js     作品筛选、多图详情、键盘预览与经历筛选
├─ commands.js    Fuse.js 全站检索、组合框选中态与输入法友好的键盘操作
├─ studio.js      曲库、单一 HTMLAudioElement、播放控制、歌单与沉浸模式
│  ├─ artwork.js  独立画册、预热、交叉淡入、3 秒自动轮换与首页联动
│  └─ spectrum.js 唯一音频源的分析支路、audioMotion / Canvas 与离屏停绘
├─ lightbox.js    按需加载本地 PhotoSwipe、异步取消、错误反馈与焦点恢复
└─ dom.js         通用 DOM、图标、动效偏好查询与轻量反馈
```

模块通过工厂参数和小接口协作，不使用全局状态容器或循环依赖。既有 `ambient.js`、`lyrics.js`、`quotes.js`、`site-data.js` 和 Live2D 控制保持原有公开接口。画册切换不改音源，歌词与频谱仍由同一播放器驱动；图片灯箱首次打开前不加载 PhotoSwipe 脚本。

所有本地资源与模块使用相对路径；静态站点仍需 HTTP 服务，不直接以 `file://` 打开 ES Modules。Node 服务与 Windows 启动器源码都声明 `.mjs` JavaScript MIME 和 `.woff2` 字体 MIME。修改启动器源码后须在有 .NET 10 SDK 的环境重新发布，`prepare:publish` 只同步网页资源，不生成或更新 EXE。

## 验收入口

`npm test` / `npm run test:current` 默认面向当前 Midnight Vinyl 页面，并准备本地静态镜像。浏览器测试清单统一维护在 `test:browser`，`test:current` 与 `test:ui` 共用它，覆盖全站、运行时、通用色板/交互与音乐 API。仓库检查同时逐字节比对现役 `assets/vinyl/` JS/CSS 与生成副本。历史 editorial 页面测试保留在 `npm run test:legacy`；`npm run test:all` 可显式运行整个历史集合。历史用例包含旧布局及旧曲库数量预期，不代表当前页面的验收契约。

---

## 本地运行与维护

需要 **Node.js 20+**（生成 WebP 展陈图需 Python Pillow）。

```powershell
# 安装与启动本地服务（默认 http://127.0.0.1:8000）
npm ci
npm start

# 当前版本完整验收（先同步静态副本，再执行仓库及浏览器检查）
npm test

# 单独执行仓库规范检查
npm run test:repo

# 当前界面的交互式测试面板
npm run test:ui
```

<details>
<summary>常用资源构建与同步命令</summary>

```powershell
python tools/prepare-music-artwork.py   # 基于原图生成 2560px LANCZOS WebP 展陈图
npm run refresh:lyrics                  # 同步或补全本地逐字 / 逐行歌词缓存
npm run prepare:publish                 # 生成独立静态发布副本至 launcher/publish/
```

</details>

---

## 开源致谢与许可

| 依赖 | 用途 | 许可 |
| :--- | :--- | :--- |
| [fast-average-color](https://github.com/fast-average-color/fast-average-color) | 封面动态取色与氛围光演算 | MIT |
| [PhotoSwipe 5](https://photoswipe.com/) | 作品详情无损缩放灯箱 | MIT |
| [Fuse.js](https://www.fusejs.io/) | `Ctrl + K` 全站模糊检索 | Apache-2.0 |
| [Lucide](https://lucide.dev/) | 极简线性矢量图标体系 | ISC |
| [lrc-file-parser](https://github.com/lyswhut/lrc-file-parser) | LRC / YRC 歌词解析 | MIT |
| [audioMotion-analyzer](https://audiomotion.dev/) | 实时音频频谱可视化 | AGPL-3.0 / 本地托管见 `assets/vendor/` |
| [pixi-live2d-display](https://github.com/guansss/pixi-live2d-display) & Live2D Cubism | 角色桌宠渲染与互动 | MIT / Live2D Proprietary |

> 站点内收录的动画角色插画、音频与字体素材版权均归原画师与版权方所有，仅作个人收藏与非商业展示；各开源依赖完整许可文本存放于 `assets/vendor/`。
