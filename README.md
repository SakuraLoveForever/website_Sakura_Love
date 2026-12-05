# Sakura Love — Editorial 个人主页

当前入口是根目录 `index.html`，使用 `assets/editorial/` 的原生 HTML/CSS/JavaScript，实现桌面 Editorial 主页、作品画册、个人经历、音乐收藏与角色互动。支持 Sakura Editorial、Apple、Rem Dark 三种主题。音乐使用现有 HTMLAudioElement、lrc-file-parser 和 audioMotion，不依赖前端构建框架。

线上地址：[GitHub Pages](https://sakuraloveforever.github.io/website_Sakura_Love/)。仓库代码、线上部署和远程音源可用性应分别验收，不将一次本地测试当作线上状态证明。

## 开发

需要 Node.js 20+。首次安装：

```powershell
npm ci
npx playwright install chromium
npm start
```

浏览器访问 `http://127.0.0.1:8000`。也可使用 `node server.js --port 8080` 指定端口。页面面向桌面，当前验收尺寸为 1280×800、1440×900、1920×1080。

## 源码与生成物

```text
index.html                    当前 Editorial 页面
assets/editorial/             当前界面、数据与交互
assets/music/catalog.json     曲目、角色歌单及音源元数据
assets/                       图片、音频、模型、字体和第三方许可
live2d-widget-v3-main/Core/    当前 Live2D 运行依赖，保留
server.js / music-api.js       本地静态服务与音源接口
styles.css / script.js / themes.css
                              旧根脚本和样式；启动器判定站点根目录仍需保留
launcher/Program.cs            现有 .NET 桌面启动器
launcher/SakuraLoveLauncher.csproj
                              桌面发布定义
launcher/publish/              生成副本，非第二套手工维护源码
```

`node_modules/`、`launcher/bin/`、`launcher/obj/`、`launcher/publish/`、测试截图与缓存均忽略；安装、测试、发布时重新生成。旧模型、真实素材、`assets/doki/`、`assets/terminal/` 和历史测试仍保留。

### 音乐

左栏选择番剧，底部选择对应角色；中央大图按原比例完整显示、不裁边，图下不再放置内容面板。右侧大歌词栏与其下方实时频谱同时显示，无需切换标签。歌曲列表收在底部播放条的“歌单”按钮中，点击展开，可按 Escape 或点击外部关闭。赤瞳、艾斯德斯与玛茵共享同一份4首歌单，不重复排队播放。角色画册与歌曲播放独立，同一番剧的角色共享歌单，切换角色不重置播放。Re:0 收录 Wishing、Stay Alive、STYX HELIX，Memento 保留待入库状态及官方链接。实际曲目和缺失音源以 `assets/music/catalog.json` 及媒体来源记录为准，不将失效链接或试听当作完整音源。

歌词优先读取 `assets/lyrics/` 中与音频版本匹配的本地缓存，静态托管也可使用。缓存保留来源、时长、逐字/逐行/普通歌词或纯音乐状态；缺失项明确记录，不把同名的不同版本混用。逐字/音节高亮使用真实时间轴，随音频暂停、跳转和换曲同步；只有逐行时间的歌曲明确标记逐行，不将句时长平均分配到每个字。刷新：`npm run refresh:lyrics`，使用现有 Node.js `fetch`、[LRCLIB 官方接口](https://lrclib.net/docs)及网易公开歌词接口；逐字数据取自匹配版本的YRC，不新增播放器或请求库。

只补充逐字时间轴而保留已有缓存：`npm run refresh:lyrics -- --words-only`。来源未提供逐字信息或音源版本不符时保留原状态；刷新不会把已有逐字缓存降为逐行。

通过 Node 服务启动时，`GET /api/music/track?id=歌曲ID` 仍可解析清单中的公开音源和歌词。在线资源随时间变化；静态托管、直接打开 HTML 和现有 .NET 启动器不运行该 Node 接口。本地音频仍保留；本地缓存缺失不等于在线接口一定可用。

歌词复用 [lrc-file-parser](https://github.com/lyswhut/lrc-file-parser) v2.4.0（MIT，许可见 `assets/vendor/lrc-file-parser.LICENSE`），频谱复用仓库内 audioMotion。第三方素材与工具保留各自许可，不将全站资源统称为自制。

## 测试

```powershell
npm run test:repo       # Git忽略/停止跟踪及独立静态副本生成检查
npm run test:current    # 明确列出的当前 Editorial 与相关功能测试
npm test               # 完整历史 Playwright 套件；不排除旧契约测试
npm run test:ui        # 完整套件的 Playwright UI
```

`npm test`、`npm run test:current` 和 `npm run test:ui` 的前置脚本从源码生成 `launcher/publish/`，满足同时验证根入口和发布副本的测试。直接运行 `npx playwright test ...` 前，先执行 `npm run prepare:publish`。Playwright 配置使用 headless Chromium 和本地 8080 服务。

`test:current` 的文件清单直接记录在 `package.json`，不是完整历史套件的别名。旧套件含六主题、旧 DOM 和旧播放器 API 等历史契约，保留供回归审查；本轮通过当前范围不代表所有旧测试通过。实际运行结果以当轮报告为准。

## 发布

生成静态浏览器测试副本，无需 .NET：

```powershell
npm run prepare:publish
# 可生成到独立目录进行比对：
node tools/prepare-static-publish.js C:\Temp\sakura-static
```

该脚本仅复制现有 csproj 定义的根文件、`assets/` 和 `live2d-widget-v3-main/`，不会生成启动器可执行文件，也不清空已有目录。首次替换含本机修改的旧副本前先在仓库外备份；之后仅维护源码。桌面可执行文件仍按现有工程发布，需要 .NET 10 SDK：

```powershell
dotnet publish launcher/SakuraLoveLauncher.csproj -c Release -r win-x64 -o launcher/publish
```

静态 GitHub Pages 使用根目录源码，无需提交 `launcher/publish/`、Node 依赖或桌面二进制。

## 验收资料与归档

新截图、日志和本轮工作证据放在忽略的 `artifacts/<task-date>/`。需长期保留的结论写入 `docs/`，不要把生成的图片集合或整仓聚合 XML 当作源码提交。

2026-12-05 清理将根散落截图、`repomix-output.xml`、旧 `artifacts/` 和原发布副本备份至：

```text
C:\Users\10524\.codex\archives\website-sakura-love-20261205-cleanup
```

外部 `archive-manifest.json` 记录相对路径、大小、归档前后 SHA256。原发布副本另移存于 `originals/launcher/publish/`，包括与源码不同的头像和旧脚本。旧 `artifacts/` 原件在本轮独立审查结束前保留，本轮 `music-library-20261205`、`music-library-data-20261205`、`repo-cleanup-20261205` 不迁移。归档是本机资料，不是新克隆运行依赖。清理仅停止跟踪生成物，不重写 Git 历史，也不声称已缩减现存 `.git` 历史大小。
