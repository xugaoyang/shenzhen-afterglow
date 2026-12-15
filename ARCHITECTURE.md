# 鹏城余晖的代码结构

游戏通过浏览器运行。每次启动创建一份独立会话，所有控制器都使用这份会话，游戏页面只加载一个打包后的脚本。依赖在 [src/main.js](src/main.js) 明确传入。控制器创建完成后才绑定输入并开始绘制。

## 依赖方向

下图表示源码允许的导入关系。除入口以外，各层也可以引用本层模块，禁止形成循环。

```mermaid
flowchart TD
  root["main.js · 装配"] --> app["app · 游戏流程"]
  root --> scene["scene · 三维场景"]
  root --> platform["platform · 浏览器能力"]
  root --> ui["ui · 界面"]
  root --> domain["domain · 游戏规则"]
  app --> ui
  app --> domain
  ui --> domain
  scene --> domain
  platform --> domain
  scene --> three["Three.js"]
  scene --> pc["PlayCanvas"]
```

- **domain** 只计算游戏规则、运动、路线、计分和存档迁移。地点坐标由 [places.js](src/domain/places.js) 提供给交互与建模两端。依赖镜头的判断由调用方传入，例如离车司机是否还在视野内。
- **app** 决定某个动作能否执行、何时切换任务、何时保存进度。控制器只在执行动作时读取当前的任务引用，避免重试后继续操作上一局数据。
- **ui** 生成面板、读写 DOM、绘制仪表盘和地图。面板按钮以 `data-act` 标识动作。界面刷新与重绘不能重复结算奖励。
- **scene** 通过 [world.js](src/scene/world.js) 暴露绘制、碰撞查询、屏幕投影等接口。子目录分别收纳人物、车辆、城市、海湾、灯光、镜头、路线标记和软件渲染。软件模式和 WebGL 共用模型和任务。
- **platform** 负责键鼠与触屏、Web Audio、localStorage 和 IndexedDB。输入适配器可以解绑，重新绑定不会重复注册同一组监听器。

[依赖检查](tests/architecture.test.js) 读取 esbuild 的模块图，检查反向依赖、循环引用和脱离入口的源码模块。规则与应用层另有浏览器全局对象和按钮模板检查。

## 状态归属

| 数据 | 所有者和约束 |
| --- | --- |
| 游戏进度 | `session.model.save` 是唯一写入 `afterglow-v1` 的对象。先用 [profile.js](src/domain/profile.js) 校验旧存档。读写受限时仍可游玩。 |
| 游戏世界 | `model.car` 和 `model.player` 在会话内保持相同引用，传送和上下车只更新字段。场景共享这两个对象。 |
| 活动与计时 | `session.job`、`run`、`errand`、`stage`、`elapsed` 表示当前活动。面板名称保存在 `mode`，空字符串表示正在操作。 |
| 临时状态 | 试驾与跟跑由海湾控制器持有，街头互动由 [street.js](src/domain/street.js) 持有。切换活动统一经过 [flow.js](src/app/flow.js) 释放临时状态。 |
| 照片 | [album.js](src/platform/album.js) 独立管理 IndexedDB 和内存回退。天气解锁写入进度，移除照片不会撤销奖励。 |

## 首次使用与逐帧绘制

[preparation.js](src/scene/preparation.js) 在输入和模拟时钟启动前分批准备当前地图的三处室内、交互车辆和近景行人。街区规模固定，场景在会话内复用。室外和车坊共用静态车身几何，刹车灯、方向和涂装各自更新。[roadGrain.js](src/scene/city/roadGrain.js) 用独立随机种子在后台线程制作雨天纹理，不支持 Worker 时回退到相同的本地算法。

### WebGL 渲染

[engine.js](src/scene/engine.js) 按当前链接的 `engine` 参数、独立的 `afterglow-engine-v1` 偏好和自动模式的顺序选择渲染器。PlayCanvas 初始化失败时，只在启动阶段通过 `?engine=three` 重新加载一次。切换引擎不会写入游戏进度。

[PlayCanvas 渲染器](src/scene/playcanvas/renderer.js) 接管 WebGL 2 设备、绘制状态、日照深度图与屏幕渲染。Three.js 保留程序化建模、场景树、矩阵、射线和兼容渲染路径。启动时按材质特征编译并复用程序，对隐藏车辆、室内和手势也预建缓冲。每帧只更新有变化的属性流。新材质需要检查 [shaders.js](src/scene/playcanvas/shaders.js) 中的着色程序和 [programs.js](src/scene/playcanvas/programs.js) 中的参数映射。

[visibility.js](src/scene/playcanvas/visibility.js) 将大型静态网格按连续的 48 个三角形建立包围盒。矩阵变换与可见性判断在局部坐标下完成，相邻可见片段合并后交给 PlayCanvas DrawCommands。缺少多段绘制扩展时，碎片超过四段就整批提交。动态顶点、实例和临时绘制范围跳过此优化。使用 `npm run test:engine` 对照画面，用 `npm run test:perf -- --webgl` 检查首次使用的资源分配。

兼容模式在各自的灯光环境下异步编译材质。预热阶段短暂开放可见性，将绘制范围设为零，让 Three.js r180 绑定几何与纹理。该同步步骤使用 `finally` 还原状态。升级 Three.js 时需要重新执行 WebGL 回归，检查零顶点提交是否仍会创建缓冲。软件渲染路径跳过 GPU 预热，分批计算四套天海查找表，准备贴图和起步视角。

### 软件渲染

[software.js](src/scene/software/software.js) 负责可见列表、实例、材质与画布。只在 WebGL 2 两次初始化都不可用时尝试 [accelerator.js](src/scene/software/accelerator.js)。[构建脚本](scripts/raster.mjs) 用 AssemblyScript 将 [kernel.ts](src/scene/software/wasm/kernel.ts)、[shade.ts](src/scene/software/wasm/shade.ts) 和 [raster.ts](src/scene/software/wasm/raster.ts) 编译成不带外部导入的 Wasm 模块，再内嵌到单页。浏览器无需额外请求。

模块首个 64 KiB 页面留给编译器，第二页存放矩阵和色彩查找表。之后是颜色与深度缓冲、纹理和一个网格的临时空间。仅在找到第一个可见实例后传递该批的动态属性，按实例提交变换矩阵。投影缓冲按属性保留 24 或 40 字节，推迟到命中可见像素后再进行面着色。纹理按对象复用，同一立面材质切换天气会覆盖旧图集。线性内存按需增长，上限 128 MiB。该值不包含 Three.js 几何、画布和其余浏览器内存。只有全部三角形绘制成功才回写画布，失败时对同一可见列表执行 JavaScript 绘制。

改动软件着色或像素规则时要同步两个实现。构建后运行 `npm run test:parity` 比较实际画面，运行 `npm run test:software -- --realtime` 测试连续驾驶。

[motion.js](src/app/motion.js) 读取模拟时钟的剩余步长，在前后两个姿态间采样。平滑跟随需要至多一个模拟步的显示延迟。碰撞、存档、任务计时和交互仍使用权威状态。对峙与接管过程在相邻姿态之间插值。传送、换车、拍照和剧情镜头会跳过或清空不连续的姿态。

[performance.js](src/platform/performance.js) 单独保存 `afterglow-display-v1`。显示数据默认关闭。打开后用最近 600 个有效帧间隔统计长帧、帧间隔 P95 与 1% Low，后者取最慢 1% 间隔的均值再换算为帧率。几何缓冲估算按底层数组去重，不含纹理或驱动开销。[resolution.js](src/scene/resolution.js) 在手动档锁定分辨率倍率，在自动档要求连续两次恢复信号才提高清晰度。

## 一次操作如何到达画面

1. [input.js](src/platform/input.js) 把离散动作交给 [commands.js](src/app/commands.js)，将持续按住的方向、加速等留给每帧采样。街头长按与对峙脉冲单独交给街头控制器。
2. 路由先处理收银、上车、对峙、交接与剧情镜头的互斥规则。某个控制器接收或拦截动作时返回 `true`，其余控制器不再处理。
3. [frame.js](src/app/frame.js) 负责一帧的时钟与绘制。菜单冻结模拟，对话只推进肖像时间。正常游玩使用 [simulation.js](src/domain/simulation.js) 以 90 Hz 推进玩法、30 Hz 推进交通，最多补算 18 步。
4. [step.js](src/app/step.js) 依次检查交接、室内、海湾、街头和剧情。试驾使用正常驾驶物理，同时跳过唱片拾取和任务结算。结算打开面板后立即停止剩余补帧。
5. 应用刷新路线和声音，再绘制世界与 HUD。摄影取景需要在渲染缓冲区清除前同步抓取画布。

## 散场以后的状态与存档

[剧情控制器](src/app/encore.js) 在接单时创建 `model.encore`，使用原有驾驶物理、乘客骨骼、停稳判定与影集。剧情天气只改场景和轮胎状态。完成、退出或返回首页时恢复存档天气，重试只重开当前路段。取景时停车并冻结移动，切换镜头后从游戏画布直接生成明信片。

[车票规则](src/domain/encore.js) 保留已完成的路线、天气和首次收录时的车型。特别票面只在确认合影并回店后置位，旧档可升级。按路线去重，确认的照片单独写入影集。结算在同一次存档写入前调用 [车库奖励](src/domain/garage.js)。限时委托仍用实际耗时结算，[长帧宽限](src/domain/deliveryClock.js) 只延长指定两项的超时期限。

[接送驾驶](src/domain/curb.js) 把掉头意图、弧线进度、车流跟随和靠边判定独立于通用驾驶。转弯在 90 Hz 模拟中推进，短按左键也会记录意图。驾驶与驻车使用相同的车位朝向和边界。路口与靠边各设恢复点，不改变其它委托的圆形停车区。

[客门参数](src/domain/passenger.js) 统一三款车的铰轴、把手和坐垫位置。[登离动作](src/domain/boarding.js) 沿同一条路径正反播放，外部角色与座舱乘客在落座时交接。[镜头](src/scene/camera/afterglow.js) 在快门时用实时透视矩阵检查人物、星形灯棒与桥塔。表情和海鸥共享[拍摄时钟](src/domain/portrait.js)。[驾驶回归](tests/curb14.test.js) 以五组出发时间、三款车和两条路线测试车流阻塞与停车。

[雨夜浏览器回归](tests/browser/encore.cjs) 从出租车门口进入，实际驾驶到春茧，完成两条回程、重拍、刷新存档与中途退出。[WebGL 检查](tests/browser/perf.cjs) 单独跳过路程以隔离上下车、出拳与拍摄时的资源变化。

## 新增一个海边活动

先在 `src/domain` 写计分、奖励与取消规则，验证失败、重试、重复奖励和旧存档。接着在 [bayActivities.js](src/app/bayActivities.js) 接入命令、固定步长更新和清理。把面板放进 [bayPanels.js](src/ui/bayPanels.js)，模型放在 `src/scene/bay`。如果需要新的浏览器能力，在入口注入适配器。

提交前运行 `npm run build`、`npm run check` 和 `npm run test:browser`。浏览器回归的四组场景在 [tests/browser](tests/browser)。对镜头、材质或性能的修改，还应在目标设备上检查横竖屏与 WebGL。
