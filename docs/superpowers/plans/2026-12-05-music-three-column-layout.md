# 音乐三栏大图布局：已批准设计与实施计划

2026-12-05，基线3cf8350。用户标注图已批准：1右侧大歌词、2右下频谱、3左下角色；图片下方全部清空，歌单收到底部播放条。图片保持contain完整不裁边。

## 设计
只扩大音乐section到桌面可用宽度（最大约1800px），不改其它页面section。工作区左侧番剧目录及底部角色选择，中间纯画册，右侧独立上下两块歌词/频谱。宽屏目录+画册仍约1200px，额外右侧约300–520px歌词；1280/1440桌面等比收缩并无横向溢出。右歌词尽可能高（至少500px可视滚动区），频谱下方约160–180px，主图填满工作区高度（至少760px）但object-fit:contain不变，左右翻页按钮保留。去掉左底原说明文字、图上浮动角色栏和图下所有歌曲/歌词/频谱区域。图片标题/必要页码允许保留，不遮图片主体。

歌单按钮在既有底部播放条，默认收起，点击展开当前番剧紧凑列表，保持源数据去重与待入库官方链接。优先原生popover=auto/popoverTarget复用浏览器Escape、外点关闭、top-layer、焦点行为；不增加依赖或兼容层。打开/关闭不改播放；切歌与角色切换仍按现有播放逻辑，未主动播放不自动发声。歌词与频谱总常驻，不依赖歌单打开；逐字暂停/seek/当前行居中逻辑保持。

## 范围与步骤
实现者拥有index.html、assets/editorial/music.css、必要app.js弹层状态代码及相关当前UI测试（compact-player/music-library/editorial-homepage/local-lyrics/word-lyrics/editorial-spectrum/contact-removal如有新的布局契约影响）。不改歌词解析或数据，不碰已有dirty ui.css/tutu.js/头像/旧scripts。主智能体负责README与design-system。
1. 新增/修改布局测试先RED：歌词位于图右侧且可视>=500、频谱位于歌词下方、角色位于番剧目录下、图片下无内容、contain且无横溢出、歌单默认隐藏/按钮展开/外点与Escape/焦点回到触发、切歌正常。三主题1280x800/1440x900/1920x1080及标注类似1808x1061。
2. 只做需要的DOM重排、Grid尺寸与popover，复用现有音频/歌词/频谱/按钮组件和图标。对旧测试仅改有意改变的歌曲面板可见/打开路径/旧空间断言，不删功能断言。
3. 实测图片加载、逐字/逐行/普通/缺失/纯音乐状态、真实频谱/播放/seek/角色不断播，产出桌面实际截图，保留失败日志。
4. 完成后源冻结，新reviewer只读验收（最多3轮）。PASS后仅暂存任务相关文件，正常commit/push并检查Pages与线上交互。

参考：MDN Grid minmax及grid-template-areas、原生Popover API（https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/popover）。已有HTML/CSS原生能力足够，未安装新库。
