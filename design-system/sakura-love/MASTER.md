# Sakura Love — 动效增量规范

## 范围与方向

2026-12-03：在当前 editorial 作品集上增加有层次的入场、流畅的状态切换和细腻的指针反馈。保留内容、配色、排版、3D 雕塑、播放器、主题和看板娘。不是重新设计页面。

视觉方向：暗色光学展厅。动效强调阅读顺序和操作反馈，不用粒子雨、全屏光标、滚动劫持或永久循环装饰争夺注意力。

## 沿用的基础

- 字体、字号、间距、断点、圆角沿用 `assets/editorial/`，不引入新字体或移动版。
- 使用现有 `--accent` / `--accent-rgb` / `--ink` / `--muted` / `--line`，所有主题随其变化。
- 默认 editorial 为紫色强调。2026-12-03 用户要求精简后，只保留 editorial、apple、rem 三套主题；有效选择与强调色继续持久化。
- 交互文本保持中文；现有品牌名保留。

## 动效与组件规则

- 微交互 160–240ms；状态切换 260–420ms；章节揭幕 480–620ms；首屏编排总时长控制在 1.2s 左右。
- 统一缓出 `cubic-bezier(.16, 1, .3, 1)`；返回中性状态柔和但不可延迟点击。
- 首屏：增强现有标题、介绍、3D 装置的层次，避免叠加两个互相争抢 transform 的动画。
- 章节：标题、主要内容块一次性进入视口揭幕。仅非交互章节标题位移 16–24px；含控件的内容块和分类按钮只做透明度渐入，命中区域必须始终稳定。列表错峰不超过 40ms/项，总延迟不超过 240ms。
- 作品：分类刷新有短促错峰；项目预览切换可立即打断，最终选中项、图文和链接一致。保留现有 View Transitions 能力，不叠加重复效果。
- 指针：仅作品预览增加柔和跟随高光与不超过 3 度的景深；主 CTA 可有不超过 5px 的磁吸。命中区域稳定。雕塑交互遵循下述独立规则。
- 控件：hover、focus-visible、active 有清晰反馈；禁用控件不产生响应式位移。对话框沿用原生 dialog 和原有关闭/焦点行为，可增强入场。
- 加载、空数据、错误状态保持可读；不要为动效等待网络。不隐藏真实错误提示。

## 可访问性和性能验收

### 三套主题与雕塑交互补充

- Editorial 保留暗紫展厅风格；Apple 保留中性石墨/浅蓝；Rem Dark 使用现有声明的深海军蓝/冰蓝。修正原 Doki 同名 rem 覆盖声明配色的问题。
- 选择器 must 仅出现这三套。已保存的退役/无效新主题 must 迁移并保存为 editorial，不再从旧值重新选出其他主题。旧版未主动选择 Apple 的默认迁移规则保留。
- 移除首页未使用的 Doki 运行时导入；旧资源/旧页面实现不做批量删除。
- 模型姿态 must 使用模型偏航 → 固定展示侧倾 → 相机水平轴俯仰；WebGL、Canvas 回退及导览连线投影必须一致。禁止按 cos(yaw) 正负切换方向，侧面附近 must 连续。
- 鼠标与方向键 must 在正面、背面及两侧沿同一相机俯仰轴控制。水平拖动仍控制偏航，不增加新依赖或改音频逻辑。
- 捕获开始 must 从当前显示姿态衔接，清除已有悬停与自动轨道偏移的跳变。一次只接受一个活动拖动。
- pointerup、pointercancel、lostpointercapture、窗口失焦和复位 must 结束拖动；复位 must 清除轨道/悬停偏移并回到初始视角。暂停/恢复和减少动态效果沿用现有行为。
- 模式切换与章节链接 must 可点击；从模型拖到链接上抬起不得误导航。
- 实施基线：`%TEMP%/sakura-themes-stage-baseline-20261203-160746`，复制后已校验 stage.js 哈希一致。失败先行回归在 yaw π 的真实标注投影上发现 27.785px 俯仰响应误差。

- 系统减少动态效果和页面设置都 must 关闭本次非必要动画、倾斜和磁吸，并取消运行中的动画；内容立即回到最终静止状态。
- 粗指针/触摸 must 不启用磁吸与跟随倾斜；键盘焦点 must 可见且内容不在焦点落入时保持隐藏。
- JS 失效时静态 HTML 内容 must 不因本次 CSS 永久隐藏。
- 原生滚动和锚点 must 保留；不添加持续运行的全局 RAF。指针写入最多每帧一次，移出、减少动态效果、失焦/页面隐藏时复位。
- 主体动画优先 transform / opacity；不动画化布局尺寸。不使用全局 transition: all。
- 截图和真实交互以 headless Playwright 完成，不使用 computer-use。
- 桌面 1280×800、1440×900、1920×1080 must 无新增横向溢出。
- 网站与 `launcher/publish/` 对应改动 must 字节一致。不得提交、推送或发布。

## 开源与原生复用调研

查询日期：2026-12-03。设计方法参考 [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) 的设计系统和动效规则；不复制其代码。已有应用使用 Web Animations、IntersectionObserver 和 View Transitions，本次优先实际复用这些能力。

| 候选 | Star / 核验 | 维护 / 发布 | 许可证 | 可复用能力 | 本项目接入与取舍 |
| --- | --- | --- | --- | --- | --- |
| [Motion](https://github.com/motiondivision/motion) | 页面约 36.0k / 本次查询 | 精确日期未核实，GitHub API 限流 | [MIT](https://github.com/motiondivision/motion/blob/main/LICENSE.md) | JavaScript animate、scroll、弹簧 | 低成本，但当前局部效果原生 API 已覆盖，不新增运行时依赖 |
| [Anime.js](https://github.com/juliangarnier/anime) | 页面约 75.4k / 本次查询 | 精确日期未核实，GitHub API 限流 | [MIT](https://github.com/juliangarnier/anime/blob/master/LICENSE.md) | 时间线、错峰、SVG | 低至中成本；本次无复杂 SVG 时间线需求，不引入第二个动画体系 |
| [Lenis](https://github.com/darkroomengineering/lenis) | 未核实 | 精确日期未核实，GitHub API 限流 | [MIT](https://github.com/darkroomengineering/lenis/blob/main/LICENSE) | 惯性滚动 | 需校验锚点、对话框和嵌套滚动；本次保留原生滚动，不采用 |

归档状态未通过 API 核实，不据此宣称维护保证。成本为本次适配复杂度估计。仅参考候选，不分发其代码，无新增许可证文件义务。

原生实现依据：[Web Animations](https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API/Using_the_Web_Animations_API)。自实现范围仅为本页元素的编排、事件连接和状态清理。

## 验收清单

- [x] 首屏、章节揭幕、分类错峰、预览高光/景深、CTA 和控件反馈可观察。
- [x] 快速切换项目/分类后数据一致，无阻塞交互的过渡层。
- [x] 系统/页面减少动态效果（包括运行中切换）、键盘、触摸符合上述规则。
- [x] 默认/兼容主题无新增溢出，截图人工查看。
- [x] 现有首页/音乐相关回归通过；镜像一致。

