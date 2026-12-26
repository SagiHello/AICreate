# 登山路线接入

## 攀登游戏

[climb.html](../climb.html) 使用独立的双向路网。运行时读 `world.game.road`，其中 `log` 含逐 30 秒的画面观察及游戏落点，`reference.at(秒数)` 给出路段 `edge`、正向桩距 `s` 和游览方向 `sign`。用 `edge.at(s)` 取得三维坐标。正向桩距始终从同一端量起，折返时递减。玩家位置由 `road.ground(x,z)` 约束。

重现游戏高度时，先在新加载的高程场和苍龙岭剖面上调用 [HuaTransect.anchors](transect.js)，再定位地标、构造 [HuaTrail](trail.js) 和拟合[路边地形](banks.js)。这个顺序与 [场景入口](../scene.js) 和 [测试加载器](../tools/trail-fixture.cjs) 相同。游戏中的苍龙岭石阶和金锁关整体调高或调低，中心线水平坐标保持不变。下面的可导出中心线和静态碰撞体对应原三维漫游，不能代替游戏内的行走面。

险段使用 [grip.js](grip.js) 记录上链和钢管的实际端点。千尺幢、百尺峡在 [paving.js](paving.js) 加载近景时注册抓握段，卸载时一并移除。苍龙岭由 [ridge-mesh.js](../ridge-mesh.js) 接收第四个参数 `road.grips` 生成可交互的栏杆。原漫游不传这个参数，保留原版几何。每个锚跨用两端固定的弧线和阻尼弹簧估算变形，钢管只有定位数据。

玩家可以用 `hiker.grasp(-1)`、`hiker.grasp(1)` 或 `hiker.grasp()` 选择左、右、交替上攀。下一次 `tick` 开始探手、握紧、发力和落脚。触屏直接下拉时的 `input.draw` 取 0 到 1。手部由 [arms.js](arms.js) 从受力后的握点反推肘腕位置。存档只保留世界坐标和体力，读档不用恢复瞬时链条形变。

跟随路书时，记录时刻和人工校准的地标位置固定。区间内根据 3.1 米范围内的高差分配时间，靠近陡阶减速，经过平台提速，在中峰、东峰、南峰沿原路折返前减到零。经过云台驿站、苍龙岭前、东峰、金天宫和西峰时会短暂朝向景物。手动转动视角可以接管镜头。

从主路侧移到歇脚台或服务窗口时，`ground` 的结果会带上 `bay`，位置仍依附于该段的路网。平台中央可以通过，扶手、座椅和柜台处止步。玩家可在台上保存，自动行走时沿原入口回到主路。

## 三维漫游与主模型

本目录把路线和显示层分开。全程经过玉泉院、华山门、五里关、青柯坪、千尺幢、百尺峡、老君犁沟、北峰、苍龙岭、金锁关、中峰、东峰、南峰、西峰，最后折回金锁关。14 个不同节点、14 段、15 次经过节点。金锁关对应两次行程记录。角色存档保留有方向的路段 ID 和该段比例，能区分折返和第二次抵达。

## 选用合适的输入

- [登山路径.glb](登山路径.glb) 是一组可独立编辑的三维中心线，可与 [华山五峰.glb](../华山五峰.glb) 在原点重合导入。每段都是独立的 `LINE_STRIP`。部分引擎会忽略线图元，或只把它当作编辑器辅助线。此时直接读 [track.json](track.json)。
- [沿线地形碰撞.glb](沿线地形碰撞.glb) 为轻量地表，覆盖主线和九段试走的底层山体。高处的步道请另加 [苍龙岭碰撞.glb](苍龙岭碰撞.glb) 和 [地标石阶碰撞.glb](地标石阶碰撞.glb)。
- [track.json](track.json) 的 `trails[].positions` 使用导出山体的三角网格采高，每段两端都保留，共 7,428 条坐标记录。去掉相邻路段的 13 个公共端点后为 7,415 个行程采样点。部分折返路线会重新经过相同位置。原始经纬度仍在 `coordinates` 字段。
- [landmarks.json](landmarks.json) 给出 21 个地标组、27 个地标视角和八段局部石阶。主模型保留原来的九台相机，加上这些地标视角共 36 台。地标位置、参考编号和视角参数可在 [sites.js](sites.js) 中编辑。
- 主 GLB 的“登山路线”对象也保留 `extras.trails`。各节点的 `extras.id` 对应 [原始路线](../data/routes.json) 里的短 ID。若引擎不导入 extras，改用独立 JSON。
- 网页可直接访问 `world.course` 和 `world.field.height(x,z)`。网页高程场的核心采样间距为 2.4 米，路线按不超过 2 米加密。导出的模型在核心山峰以外适当减面，中心线按不超过 3 米加密。两者均在路线与地形三角形边的每个交点补点。网页和 GLB 的局部高度与三维弧长可能略有差异。跨版本存档用分段 ID 与进度，不要用顶点序号。

## 3.1 的渲染和分区

- 静态 GLB 主体内嵌 8K 山体颜色贴图和 2K 岩壁法线、遮蔽与粗糙度。主光在引擎里设置。三向投射、远山大气、日照随时段切换以及屏幕空间接触阴影由网页实现，GLB 本身不运行网页着色器。
- `近景华山松` 使用八种共享网格。`山腰松 · 分层树冠` 按空间网格合并，单批使用 16 位索引。每个节点的 `extras.trees` 是一组世界坐标 `[x, z, width]`，单位为米，可用于远处裁剪和净空检查。实际网格顶点使用节点局部坐标。更远的 `峰顶松林` 使用交叉树片。
- `远谷林带` 是独立的分组。308 个子节点使用 384 米见方的区域，每个节点都有独立的局部原点和包围盒。可按 `extras.role === "valley-canopy"` 识别，`extras.east` 和 `extras.south` 是网格编号，`extras.cellSize` 是格宽，`extras.crowns` 是该区域的树冠数量。全部 64,000 组远景树冠共用一个透明裁切材质，每组四个三角形。请保留双面绘制、顶点颜色与透明裁切。
- 移动端可先隐藏整个 `远谷林带`。按区域剔除有助于减少绘制，标准 GLB 导入器仍可能一次读入全部数据。若需随走随加载，可按节点拆分资源，保留局部原点和共享纹理。小树下方的接触阴影已烘焙在底色中，隐藏林带时仍可见零星的地表暗部。
- [根部遮蔽算法](roots.js)与网页共用。导出程序和网页会按各自树木的位置生成覆盖数据。[林带检查](../tools/valley-test.cjs)从 GLB 实际三角形恢复地面，检查每一组远谷树冠的贴地高度和路线净空。
- [framing.js](framing.js) 是网页与出图工具共用的八个摄影预设。网页可用 `#view=photo-cuiyun` 看西峰屈岭和翠云宫，`#view=photo-jintian` 看南峰金天宫，`#view=photo-pine` 打开南峰晚照，或用 `#view=26&light=2` 跳到苍龙岭侧望。摄影预设复用原有相机系统，独立 GLB 列出 36 台相机。
- 3.1 沿用 2.0 的 14 段主线、苍龙岭与八段局部石阶。可用 `npm test` 检查轨迹与地形吻合、旁侧植被净空和预设机位的踏面下标。若重新设计台阶数量，记得同步更新[测试基准](../tools/landmark-test.cjs)和[机位索引](../data/photo-links.json)。

## 坐标与里程

位置数组依次为东向 X、海拔 Y、南向 Z，单位米。经纬度原点为东经 110.08°、北纬 34.4815°。Y = 0 是高程基准面。局部线性投影如下。

```js
const x = (longitude - 110.08) * 91860
const z = (34.4815 - latitude) * 110940
```

导入时保持同一单位和坐标变换。例如使用 Z 轴向上的软件，要把位置、朝向、碰撞体和山体一起转换。若 glTF 导入器已经转换了模型，直接读入的 JSON 也须应用同一变换。

水平里程约 10.09 公里。模型折线的三维弧长约 11.86 公里，包含重建地表的小幅起伏。两者都不代表实际登山里程。游戏内建议界面显示水平里程，插值移动按模型弧长控制。

## 运行与存档示例

在项目根目录执行 `node game/example.cjs`。下面的逻辑不依赖 Three.js，可以接入自有渲染引擎。

```js
const {create} = require('./game/course.js')
const course = create(require('./game/track.json'))
const trip = course.trip()

// 按地表弧长前进 1.5 米。传负数可以后退。
const {state, passed} = trip.move(1.5)
const [x, elevation, z] = state.position
const save = JSON.stringify(trip.save())
const restored = course.trip(JSON.parse(save))

// 直达南峰，seek 使用水平里程
const summit = course.gates.find(g => g.id === 'south')
restored.seek(summit.metres)
```

在浏览器项目里直接使用 `world.course.trip()`。若独立引入 `course.js`，则用 `HuashanCourse.create(data)`。

| 调用或字段 | 行为 |
| --- | --- |
| `course.gates` | 按行程顺序排列的检查点，每项有节点 id 和水平里程 metres |
| `course.legs` | 分段起止里程、点索引、起终点 ID |
| `course.sample(m)` | 在水平里程 m 处返回位置、水平前向向量、从正北顺时针量取的方位角、局部坡比、分段进度 |
| `course.toModel(m)` 与 `course.toHorizontal(s)` | 水平里程与三维弧长互转 |
| `trip.move(ds)` | 按模型米数移动，返回新状态以及按顺序经过的全部检查点。超出范围时限制在端点 |
| `trip.seek(m)` | 跳至指定水平里程，不触发沿途检查点 |
| `trip.current` | 当前采样状态，含 finished、segmentId、fraction、position、forward、sketched |
| `trip.save()` 与 `trip.restore(snapshot)` | 读取和恢复版本化进度。写入磁盘或用户账户由游戏端完成 |

## 沿线地形与碰撞层

把 [沿线地形碰撞.glb](沿线地形碰撞.glb) 的 `Ground_Trail_Collision` 网格作为**静态三角网格**导入，关闭可见性，保留与主模型完全相同的变换。避免使用凸包处理整条路线，凸包会跨过山谷。场景显示用主模型与该地表重合，运行时仅需启用其中一份地表碰撞。

[提取程序](../tools/corridor.cjs) 从原始山体的 1,445,136 个三角形里保留 36,754 个，约占 2.54%。材质交界处重合的顶点已合并，网格含 21,493 个顶点，文件约 469 KiB。主路线、苍龙岭、八段地标石阶中心线两边均至少保留 6 米的**水平范围**，每个地标中心另保留东西、南北各向外 15 米的区域。边缘保留整块相交三角形，实际宽度可能更大。地表保留陡坡、断崖及高度变化，不能当作可行走区域的边界。离开这些范围需要另外加载地形。

| 角色所在位置 | 建议的地面依据 | 用途 |
| --- | --- | --- |
| 普通山体 | 沿线地形碰撞与 `track.json` | 采高、落地和关卡编辑 |
| 苍龙岭及八段地标石阶 | 相应坡面与踏面中心 | 坡面用于移动，实际踏面用于脚部动画 |
| 建筑、围栏、门洞和峭壁边缘 | 另设阻挡体和活动边界 | 用玩家胶囊宽度和不同姿态复核通行 |
| 两种地面交接处 | 关卡中加过渡面或触发区 | 使用明确的地面层并限制切换高度，避免角色掉到下层 |

本版石级中心与底层山体的垂直差最大约 1.71 米。差距明显的地点包括北峰南脊原始中心序号 120（1.71 米）、南天门原始中心序号 141（1.28 米）、苍龙岭终点 530（1.05 米）。这些序号从 0 开始，方向见下表。在根目录运行 `node tools/corridor-test.cjs --gaps` 可检查所有路段。测试核对了原始三角形及接缝，并在中心线、沿线两侧、地标周围进行了 157,635 次垂直采样。

## 苍龙岭试走段

[苍龙岭碰撞.glb](苍龙岭碰撞.glb) 对应主体中的「苍龙岭 · 石阶与铁索」。主体包含石阶、栏杆、铁链、同心锁、祈愿绸和休息平台。碰撞文件只包含跨越踏步中心的连续坡面，宽 1.2 米，共 531 对顶点。将其作为静态三角网格碰撞体，并关闭可见性。角色若需要自由横移，还需设置两侧阻挡和平台边界。

试走位于 `canglong-jinsuo` 段。以 0 为首个顶点下标，从原始坐标下标 1 到 7，约为段内第 31.25 米至第 168.87 米。按角色移动剖面计算，水平前进约 137.62 米，抬升 122.1 米，坡面弧长 184.02 米。关卡设 530 个高度变化，0 代表起点。阶数、宽度、坡度、平台与碑刻依照游戏体验设计，未做实地测量。

[轨迹剖面](ridge.json) 的 `ramp` 存储 531 个中心位置，Y 取自可见踏步。水平转折处做过圆滑处理，相对原始中心线的侧向偏移最多约 0.20 米。全程文件 [track.json](track.json) 保持地形表面高度。**在这段试走范围内，应优先使用 ramp 坐标放置角色**，否则脚会埋进石阶下方的山体。网页里的试走相机沿这条剖面移动，眼高为 1.58 米，另有轻微步态起伏。

```js
const api = require('./game/ridge.js')
const ridge = api.create(require('./game/ridge.json'))
const walker = ridge.walker()
const s = walker.move(10.5)  // 单位为级，可传负数
const saved = walker.save()
const resumedWalker = ridge.walker(saved)
const [east, height, south] = resumedWalker.current.position

// 关联回原来的 course 和 trip
const leg = course.legs.find(t => t.id === ridge.data.segmentId)
trip.seek(leg.start + s.legMetres)
```

可调用 `ridge.sample(step)` 读取位置、前向、右向、坡比、当前级数和段内水平里程。`walker.seek(step)` 直接跳转，`walker.move(steps)` 前后移动，`walker.save()` 与 `walker.restore(snapshot)` 保留小数进度。网页可用 `world.walk.enter()`、`world.walk.seek(265)`、`world.walk.save()` 和 `world.walk.leave()` 验证。存档对象由接入方写入本地或账户系统。

继续扩展时，[surface.js](surface.js) 的 `trace` 支持非等距地形网格，其对角线应连接右上和左下顶点。`corridor(trails,project,radius)` 返回位置检测函数。当前建模在路线水平中心线两侧 2.7 米内避开树干，树冠、山石和建筑仍可能与角色相交。

## 新增地标与局部石阶

[landmarks.json](landmarks.json) 的 `sites` 以 `id` 关联主体节点的 `extras.siteId`。字段 `refs` 和 `extras.photoRefs` 指向[照片索引](../data/references.json)。下棋亭和南天门中心使用地图点作平面约束，下棋亭的高度和柱距参考[陕西师大资料](https://lishiwenhua.snnu.edu.cn/info/1544/7687.htm)。建筑的其他尺寸、檐高、朝向和场地布置以图像和地图为依据估算。`views[].glbCamera` 是相机编号，从 0 开始。每个视角的 `eye` 和 `target` 均为世界坐标。

| 标识 | 局部石阶 | 踏面中心数 | 首点到末点的坡面弧长 | 数据顺序 |
| --- | --- | ---: | ---: | --- |
| `east` | 朝阳台 | 80 | 29.00 米 | 从峰顶向下 |
| `west` | 斧劈石旁 | 70 | 28.51 米 | 从石前往翠云宫方向 |
| `blade` | 西峰屈岭 | 566 | 230.57 米 | 从上端向南 |
| `chessRock` | 下棋亭孤峰 | 362 | 94.05 米 | 从亭子向北，先下后上 |
| `northRidge` | 擦耳崖至北峰一带 | 396 | 160.47 米 | 从石门向北上坡 |
| `eastRidge` | 东峰南坡至蓝匾山门 | 334 | 127.79 米 | 从山门向南下坡 |
| `middle` | 玉女祠侧阶 | 109 | 32.12 米 | 从祠前向西南下坡 |
| `southPass` | 南天门 | 164 | 51.98 米 | 从岔路向南上行，穿过门洞后左转登上石台 |

八段合计 **2,081 个踏面中心，约 754.49 米**。建模参考照片和公开地图，计数来自游戏几何。主模型节点的 `extras.treadGuide.localCentres` 是节点局部坐标。独立 JSON 里 `approaches[].centres` 已经应用旋转和平移，可直接与轨迹叠加，切勿重复变换。

[地标石阶碰撞.glb](地标石阶碰撞.glb) 包含八张独立的 0.90 米宽连续坡面，合计 4,146 个三角形。按各节点 `extras.siteId` 寻找对应的地标。导入后关闭可见性，用作静态碰撞网格。每个横截面的中点与对应踏面中心重合，碰撞面采用连续斜坡，脚部贴合动画宜使用实际踏面高度。桥接相邻路段前，要结合门洞、平台与栏杆检查过渡，另设护栏阻挡或角色边界。

在项目根目录运行以下示例，可从屈岭下方向峰顶移动。八段使用同一份 [approach.js](approach.js)，网页独立引用时导出为 `HuashanApproach`。

```js
const kit = require('./game/approach.js')
const local = require('./game/landmarks.json')
const stairs = kit.create(local.approaches.find(a => a.site === 'blade'))
const metresFromBottom = 12.5
const pose = stairs.sample(stairs.length - metresFromBottom)
const position = pose.position
const uphill = pose.forward.map(v => -v)
const footPlant = stairs.atStep(Math.round(pose.step)).position
```

`sample(m)` 按三维米数插值。`atStep(i)` 以首点为 0，可用小数。返回的 `forward` 是沿数据顺序的水平单位向量，`right` 是右向，`grade` 是局部坡比。反向移动时也需反转方向。将 `site` 和 `metres` 保存到角色状态即可恢复局部进度。

## 试走和接续

网页在各峰近景内提供「试走石阶」。[北峰南脊](../index.html#view=walk-northRidge)、[朝阳台](../index.html#view=walk-east)、[东峰山门](../index.html#view=walk-eastRidge)、[下棋亭](../index.html#view=walk-chessRock)、[中峰玉女祠](../index.html#view=walk-middle)、[南天门](../index.html#view=walk-southPass)、[斧劈石](../index.html#view=walk-west)、[西峰屈岭](../index.html#view=walk-blade)支持前进、后退、拖动转头、滑杆定位和转身回望。可以在链接末尾加 `&step=34` 指定起点，或加 `&light=2` 切到夕照。

为了面向地标，除北峰南脊和南天门外，网页试走都反向读取原始踏步。通过 `tour(guide)` 获取与网页一致的方向、坡度、进度及存档。进度 0 对应第一个踏面。屈岭有 566 个踏面中心，进度范围是 0 至 565。返回值中的 `step` 沿试走方向计数，`sourceStep` 则使用上表的数据方向。

```js
const kit = require('./game/approach.js')
const local = require('./game/landmarks.json')
const climb = kit.tour(local.approaches.find(a => a.site === 'blade'))
climb.seek(344)
const saved = climb.save()
climb.move(3.5)
climb.restore(saved)
const { position, yaw, grade, metres, sourceStep } = climb.current
```

进入页面后可通过 `world.walk.enter('blade')` 开始，使用 `world.walk.seek(344)` 定位、`world.walk.save()` 获取进度，使用 `world.walk.restore(record)` 恢复。网页没有自动写入本地存档或上传记录。

屈岭上端和斧劈石山道起点水平相隔约 0.27 米，抬升约 0.04 米。到达屈岭终点后，再按 W 或点「去斧劈石」，网页会切换到下一段的起始踏面。两个碰撞面在 GLB 内各自独立，使用自由移动角色时应补上过渡面并检查碰撞。其余路段独立试走。

## 后续关卡制作

九段已接入第一人称控制，山脚到峰顶尚未串成一条完整的角色路线。全山 `track.json` 贴合山体底面。石阶、关楼、平台等处可能高于或偏离这条折线，局部请优先选用相应踏面数据。切勿将八段直接按表格顺序拼接。可运行 `node tools/clearance.cjs --routes` 找出原地表轨迹上方碰到建筑、台阶或栏杆的位置，作为制作过渡段的参考。该检查为竖直射线抽样，未覆盖全部植物、胶囊碰撞或动态角色姿态。八段局部石阶另用 `stairClearance` 按本版松树模型的最宽树冠预留通行空间。更换树种时应更新这个范围。

两段人工补线位于金锁关至中峰、中峰至东峰。源坐标下标记录在 `approximateEdges` 中。独立数据中的 `approximateSamples` 以样本端点对记录补绘区段，运行时 `sketched` 标记对应边。详见[来源、误差与许可](../data/ROUTES.md)。
