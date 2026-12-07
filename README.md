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
assets/vinyl/                 主题令牌、分层布局、动态取色、歌词引擎与交互主控
assets/editorial/             全站作品/经历/曲库数据（site-data.js）与 Live2D 控制
assets/vendor/                本地化托管的 MIT / Apache-2.0 / ISC 第三方开源库与许可
assets/music/ & lyrics/       51 首本地可播音源、catalog.json 与同步歌词 JSON 缓存
assets/backgrounds/           角色高清原图
assets/music-artwork/         WebP 展陈图及生成清单（manifest.json）
assets/projects/editorial/    作品画廊精选截图
server.js                     本地零依赖静态与 MIME 服务（含 .mjs / WebP 支持）
tools/                        WebP 展陈图构建、歌词同步与静态发布脚本
tests/midnight-vinyl.spec.js  端到端视口、暗房取色、听音室、灯箱与搜索验收测试
launcher/                     可选 Windows .NET 10 桌面启动器工程
```

---

## 本地运行与维护

需要 **Node.js 20+**（生成 WebP 展陈图需 Python Pillow）。

```powershell
# 安装与启动本地服务（默认 http://127.0.0.1:8000）
npm ci
npm start

# 端到端与仓库规范验收
npm run test:repo
npx playwright test tests/midnight-vinyl.spec.js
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
