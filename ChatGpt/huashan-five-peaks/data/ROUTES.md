# 华山登山路线数据

[`routes.json`](routes.json) 为三维场景和游戏关卡提供路线骨架。起点在玉泉院西侧道路，沿华山峪到北峰，再经苍龙岭、金锁关到中峰、东峰、南峰和西峰，最后折回金锁关。按水平投影估算，起点至北峰约 5.74 公里，至南峰约 8.70 公里，走完含回环的全程约 10.09 公里。里程不计坡度、台阶高度和地图未收录的弯折。未校验实地交通管制、开放状态、道路通行方向和安全条件，请勿用作登山导航。

## 数据结构

- 坐标为 WGS84 十进制度，每个坐标对按经度、纬度排列。距离和海拔以米为单位。
- `nodes` 收录 14 个游戏节点。每个 `id` 唯一，分段间共用同一节点。`peaks` 为其中的五个山峰，另列别名及展示海拔。
- `trails` 按游览顺序收录 14 段。每段 `from`、`to` 对应节点 ID，`coordinates` 包含两端。把各段拼成一条线时，保留首段全部坐标，再跳过后续各段首点，共得 416 个顶点。东峰、南峰的折返及重回金锁关会重复经过部分坐标。按段 ID 与段内行程记录进度可以区分来回方向。
- `distance2d` 是按 WGS84 椭球的局部曲率逐边累加的平面距离，分段和全程分别四舍五入。垂直位置由场景地形提供。最长边约 173 米，贴地绘制时建议沿每条边加密取样，并保留原始转折点。后续制作步行关卡时需为陡坡、崖壁栈道和平台另建可行走表面与碰撞体。
- `approximateEdges` 以零为起始下标。值为 `i` 表示该段第 `i` 个坐标至第 `i+1` 个坐标为人工补线。

## 来源与误差

峰位、地名、道路和阶梯取自 [OpenFreeMap](https://openfreemap.org/) 的 OpenStreetMap 矢量瓦片，版本 `20261214_190122_pt`，缩放级别 14，X 为 13200 至 13202，Y 为 6515 至 6518。解码 `mountain_peak`、`poi`、`place` 和 `transportation` 图层后，将道路与步道折线连接为图，匹配地标到沿途顶点，在相邻节点间选取连通路径。华山峪重叠瓦片在同一道路上拼接，东峰至南峰选取经过东峰酒店的步道。

瓦片几何经过简化，保留七位小数用于顶点匹配，实地精度取决于原始地图。玉泉院起点距院内地标中心约 67 米。中峰附近的步道绕过峰位，游戏路线为经过峰顶补入约 31 米和 45 米的两条直线，均已标记。其他路段也可能受地形遮挡、地图测绘和高程网格分辨率影响。

展示海拔采用[华山景区管委会景区介绍](https://www.wangshangshaanxi.com/weinan/wnxxz/hsgwh/index.html)及[西安本地宝的五峰海拔汇总](https://xa.bendibao.com/tour/2019116/ly68589.shtm)中的常用数值。不同来源存在差异，例如[渭南市《华山简介》](https://weinan.qinfeng.gov.cn/info/1095/36343.htm)记载中峰为 2037.8 米，本场景取 2042.5 米。展示海拔与瓦片原始标签或地形栅格的采样值可能有差别。

## 署名与许可

[OpenFreeMap](https://openfreemap.org/) © [OpenMapTiles](https://openmaptiles.org/) · Data from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)

路线衍生数据库 `routes.json` 按 [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。发布路线视图时请保留地图署名与许可链接。
