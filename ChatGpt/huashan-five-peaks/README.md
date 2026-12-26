# 华山行 · 第一人称登山游戏 4.0

## 徒步五峰

**[打开攀登游戏](climb.html)**　[路线、操作和技术说明](data/CLIMB.md)

按 **J**，在「试爬」一栏选[千尺幢](climb.html#t=3300)、[百尺峡](climb.html#t=3510)或[苍龙岭](climb.html#t=4890)。面朝上坡，用鼠标或手指抓住画面近处的上链或扶手往下拖。也可点按 **Z**、**X** 让左右手各拉一级，或按住**空格**连续换手。试爬过程中可随时「返回原进度」。

下载项目目录，用桌面 Chrome 直接打开 `climb.html`。无需安装依赖或还原模型分卷。穿过玉泉院门楼，沿华山峪登北峰，再过苍龙岭和金锁关，自选顺序集齐五峰印记。路网约 10.17 公里，默认通关行程约 9.38 公里。

按 **J** 打开[实景路书](climb.html#journal)，可在 264 条记录中查时间、地点、铺装或沿途景物。选「从这里试走」后按 **F**，人物会按[五峰连登原片](https://www.bilibili.com/video/BV1V11vBBEqb?t=2.7)的时间沿三维山路行走。试试[桥面与悬石](climb.html#t=2220)、[百尺峡入口](climb.html#t=3420)、[苍龙岭](climb.html#t=4830)或[金锁关](climb.html#t=5670)。点「返回原进度」离开试走。路书、试走和 CSV 导出都可离线使用，观看原片需联网。

WASD 移动，拖动环视，Shift 快走。M 选目的地，Q 转向山道，F 开关沿路行走，T 切换倍速，R 回到路标，Esc 暂停。支持触屏摇杆和浏览器自动存档。游戏沿用实景路线骨架，局部路段和建筑经过重建，请勿用作实地导航。

## 在另一台电脑上继续开发

已有项目时，在华山目录内执行 `git status -sb` 检查本地改动，确认当前为 main 且没有待保存修改后，用 `git pull --ff-only` 更新。首次使用可在终端执行下面的命令，只检出本项目。

```sh
git clone --filter=blob:none --sparse https://github.com/SagiHello/AICreate.git AICreate-Huashan
cd AICreate-Huashan
git sparse-checkout set ChatGpt/huashan-five-peaks
cd ChatGpt/huashan-five-peaks
```

在 Codex 中打开上面的 `huashan-five-peaks` 文件夹。使用 Codex Cloud 时选择 `SagiHello/AICreate` 和所需分支，在任务中指定 `ChatGpt/huashan-five-peaks`。先查看 [Codex 接续说明](AGENTS.md)，用 `git log -5 --oneline -- .` 核对进度。换机前将需要交接的改动提交并推送，另一台电脑切到相同分支。Git 只同步已推送的版本，游戏存档保留在各自的浏览器内。

## 五峰三维漫游场景 3.1

下载并解压整个 `ChatGpt/huashan-five-peaks` 目录，用支持 WebGL 2 的桌面 Chrome 打开 [index.html](index.html)。可离线浏览，无需服务器。按 0 回到全景，1 到 5 切换山峰，H 隐藏界面。进入「试走苍龙岭」可用 W、S 在石阶上移动，拖动鼠标环视。

在摄影预设中选择[西峰·屈岭凌空](index.html#view=photo-cuiyun)或[南峰·金天宫院落](index.html#view=photo-jintian)，可以直接查看两处新建模。[实景依据](data/实景依据.md)列出了步道和峰顶的参考时段。华山峪、千尺幢等步道近景由[攀登游戏](climb.html)随位置加载。

## 模型和影片

主模型及本次漫游影片分别存放在 `volumes/model`、`volumes/film`。分卷均为原始文件的无损压缩数据。进入本目录后运行以下命令，对每卷和还原后的文件核对 SHA-256。Python 3 无需额外依赖，Windows 也可用 `py -3`。

```sh
python3 tools/volumes.py
```

- `华山五峰.glb` 约 360 MiB，含 21 组地标、36 台相机、14 个路线锚点、三维松树和林冠分区。采用米制坐标。与 game 目录中的路线及三个碰撞文件共用原点，详见[游戏接入](game/README.md)。
- `previews/华山五峰·场景短片.mp4` 为 90 秒、1080p、24 帧每秒的无声影片。仅还原视频时使用 `python3 tools/volumes.py restore --files previews/华山五峰·场景短片.mp4`。
- [电影脚本](tools/film.cjs)按[镜头表](tools/shots.cjs)在离线浏览器中移动三维相机，直接采样 WebGL 画布。31 镜绘制 2,460 帧，镜间叠化后输出 2,160 帧。工程的环境和材质使用静态贴图，无外部视频输入。见[源文件记录](data/capture.json)与[成片解码记录](data/tour.json)。影片分卷保留 3.1 录制时的画面，后续步道及峰顶改动可在网页中查看。
- 3.1 细化了同心锁、祈愿绸和潮湿岩缝。谷雾随影片时钟移动，连续运镜时稳定阴影范围，步行镜头使用平稳的相机。GLB 保留模型与材质，网页专用的天空、体积雾和后期光影由 WebGL 渲染。

## 构建

网页模型的地形、植被、光照场与贴图已嵌入 `assets/mountain.js`。运行 `node tools/unpack.cjs` 可取出重建需要的十五项输入。此命令校验已有文件，不覆盖修改。已调整输入文件时按需直接运行各构建步骤。只浏览模型无需安装依赖。

重建使用 Node.js 24、npm、Python 3、C++17 编译器、桌面 Chrome 及中文字体。先还原主模型，再执行以下命令。

```sh
npm install
npm run inputs
npm test
npm run validate
npm run standalone
```

`npm run build` 会重新烘焙地形、材质并导出模型。用 `npm run film` 重新渲染影片并逐镜解码。用 `npm run stills` 可在本地生成相机预览图。仓库不存储独立预览图、原始参考照片或历史成片。照片编号和摘要仅供核对地标引用。

地形采用公开高程并经程序雕刻，建筑与植被为依据照片的近似重建。3.1 漫游页保留原有 14 段路线与九段局部试走。4.0 攀登游戏在同一模型上打通整条步道。请勿用作登山导航。详见[地形](data/DEM.md)、[路线](data/ROUTES.md)、[建模依据](data/实景依据.md)和[Three.js 许可](assets/THREE-LICENSE.txt)。

## 素材及发布说明

- 核心地形为 [AW3D30 (JAXA) via OpenTopography](https://doi.org/10.5069/G94M92HB)。分发时请保留来源，商业用途需依照 [JAXA 数据使用条款第 2.3 条](https://earth.jaxa.jp/en/data/policy/)提前通知 JAXA。外围为 [Copernicus DEM GLO-30](https://doi.org/10.5270/ESA-c5d3d65)。请随分发版本保留 [DEM.md](data/DEM.md) 中的完整署名及免责声明。
- [OpenFreeMap](https://openfreemap.org/) © [OpenMapTiles](https://openmaptiles.org/) · Data from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。路线衍生数据库按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供，发布时请保留 [ROUTES.md](data/ROUTES.md) 中的署名。
- 岩石贴图取自 Poly Haven 的 [Rock Face](https://polyhaven.com/a/rock_face)、[Rock 01](https://polyhaven.com/a/rock_01)、[Rock Surface](https://polyhaven.com/a/rock_surface) 和 [Rock 04](https://polyhaven.com/a/rock_04)。天空结合 [Rocky Ridge (Pure Sky)](https://polyhaven.com/a/rocky_ridge_puresky) 和 [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)，使用色调映射后的独立天空素材。独立 GLB 把程序生成的岩缝与 Rock Face 的法线合并，另行计算凹缝遮蔽和粗糙度。素材按 [CC0](https://polyhaven.com/license) 提供，天空不代表华山实拍。
- 漫游渲染器使用 Three.js r160，附 [MIT 许可](assets/THREE-LICENSE.txt)。
- 华山实景参考来自所提供的 Wikimedia Commons 下载目录和本轮查阅的航拍、登山照片。未将这些华山照片作为材质或视频画面。仓库仅保留地标测试所用的编号、判定标记和校验摘要。
