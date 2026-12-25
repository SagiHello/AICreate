# 华山地表高程数据

华山五峰、玉泉院和沿途山谷位于 `detail.bin` 范围内。外围山峦和平原则由 `dem.bin` 提供。两份文件都保留源栅格的采样位置，没有烘焙程序生成的峰顶、岩石或植被。

| 属性 | `detail.bin` | `dem.bin` |
| --- | --- | --- |
| 数据 | [JAXA AW3D30 v3.2](https://doi.org/10.5069/G94M92HB) | [Copernicus DEM GLO-30](https://registry.opendata.aws/copernicus-dem/) |
| 包围范围（近似） | 东经 110.00014°–110.14208°，北纬 34.43125°–34.57319° | 东经 110°–110.28417°，北纬 34.26°–34.70° |
| 列数 × 行数 | 512 × 512 | 1024 × 1585 |
| 样本高程 | 322–2330 米 | 323–2329 米 |
| 高程基准 | EGM96 | EGM2008 |
| 处理 | 取光学立体测绘栅格的一个完整数据块 | 截取相邻两个数据块中的部分行，高程四舍五入到米 |

## 如何读取

两个图层都采用 WGS84 经纬度，每格 1 角秒，华山附近东西向约 25.5 米，南北向约 30.8 米。两份 JSON 中的四至表示边缘样本的中心坐标，已经计入 AW3D30 的半像素偏移。请分别按各自的坐标采样。文件不含头部，按从北到南逐行、每行从西到东排列。每个高程占两个字节，为小端有符号整数，单位米。

```js
const u = (lon - west) / (east - west) * (width - 1)
const v = (north - lat) / (north - south) * (height - 1)
// 对范围内整点 (i, j) 读取高程；小数位置需要插值。
const meters = view.getInt16(2 * (j * width + i), true)
```

两种地表模型均可能包含树冠和建筑。两者未做垂直基准转换，部分山脊还存在明显的局部平滑误差。下面的数值是在 [路线文件](routes.json) 所列峰位用双线性插值得到的原始高程，供核查建模前后的差异。

| 山峰 | AW3D30（米） | GLO-30（米） | 展示海拔（米） |
| --- | ---: | ---: | ---: |
| 北峰 | 1598.4 | 1456.5 | 1614.9 |
| 中峰 | 2009.3 | 1871.3 | 2042.5 |
| 东峰 | 1938.7 | 1811.0 | 2096.2 |
| 南峰 | 2136.1 | 1889.5 | 2154.9 |
| 西峰 | 1948.4 | 1859.2 | 2082.6 |

东、西峰的陡崖和狭窄峰顶尤其容易受栅格分辨率、遮挡和地图点位偏差影响。高程场无法同时记录同一水平位置的崖顶、栈道和崖底。制作角色碰撞和台阶时需要单独建立步道几何，不能据此推断实地通行条件。

## 3.0 的高程和风化层

[构建程序](../tools/terrain.cpp) 在已插值的网格上追加定向岩肋、节理槽和坡面风化。保留峰顶、14 段游览主线、苍龙岭试走坡面和地标台阶区域。下棋亭山道单独沿轴线保护，避免陡壁改动后生成不同的台阶。

网页使用 1,537 × 1,793 个格点。构建产物 field.bin 以小端 Float32 存储 1,537 个 X 和 1,793 个 Z，然后依次是以分米为单位的 Int16 高程、Uint8 植被与四通道 Uint8 光照。行内 X 变化，行间 Z 变化。weather.bin 使用同样的行列顺序，每点四个 Uint8 分别给出相对汇水量和三种光线下的树冠遮蔽。详细说明见[实景依据](实景依据.md)。

## 重建源栅格

在项目根目录运行以下命令。Python 依赖为 NumPy、Pillow 和 certifi，系统需提供 curl。脚本仅请求相应的 GeoTIFF 文件头和数据块，下载量约 5.5 MB。可追加 `--layer detail` 或 `--layer overview` 单独重建其中一层。更换源文件版本后请使用新的缓存目录。

```sh
python3 tools/get_dem.py --cache /tmp/huashan-cog-cache
```

## 署名与许可

AW3D30 (JAXA) via OpenTopography. Japan Aerospace Exploration Agency, 2021. [ALOS World 3D 30 meter DEM v3.2](https://doi.org/10.5069/G94M92HB), accessed 2026-12-21. [原始数据说明](https://doi.org/10.57746/EO.01kkfx0ejw8r5ndc9bg5nt13ws)。依照 [JAXA 研究数据使用条款第 2.1 和 2.3 条](https://earth.jaxa.jp/en/data/policy/)，分发衍生成果时需注明来源，商业用途需提前通知 JAXA。

[Copernicus DEM GLO-30](https://doi.org/10.5270/ESA-c5d3d65)，经 [AWS Open Data](https://copernicus-dem-30m.s3.amazonaws.com/readme.html) 获取于 2026-12-21。请随发布版本保留 [Copernicus 授权与署名说明](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) 所列来源及免责声明。

> produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
>
> The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.
