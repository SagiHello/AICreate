# 美术与声音

《霓虹疾速》的车体网格、轮毂、空气动力组件、灯组、赛道、楼体、桥梁、隧道、码头吊机和灯环由项目中的 JavaScript 构建。车漆反光、路面倒影、灯光泛光和影子车扫描线由着色器生成。首页标志和界面图标是内联 SVG。

## 车辆设计

弧光的前翼子板、椭圆灯罩与悬挂式尾翼参考了 [Porsche 911 GT3 的造型](https://www.porsche.com/usa/models/911/911-gt3-models/911-gt3/)。星隼的低车头、分叉灯带及空气动力部件参考了 [仰望 U9](https://www.yangwangauto.com/u9-detail-page)。雾刃的宽体、四圆尾灯和高尾翼参考了日产 GT-R。赤焰的低车鼻、侧进气口和飞扶壁借鉴了法拉利中置跑车的设计语言。四车均为原创游戏车型，使用独立的轮廓、灯组、车标和涂装。项目未引入厂商的车模、照片或商标贴图。

[车身曲面](../src/coachwork.js)、[前后包围和尾翼](../src/fascia.js)、[车轮](../src/wheels.js) 与 [车漆及装配](../src/vehicle.js) 都由代码生成。参考品牌与本游戏没有关联。

## 视觉素材

以下五张原创图由内置 ImageGen 生成，保存为 WebP。天际线用于远景，广告通过纹理图集贴在 3D 场景中的广告牌上。比赛的车辆和赛道由 WebGL 实时绘制。翡翠熔炉和绯樱回廊的天际线、工业塔楼、灯笼、路口标牌和道具由程序绘制或建模。[翡翠熔炉](./jade-card.webp) 和 [绯樱回廊](./sakura-card.webp) 的赛道卡片取自游戏画面。项目内的 `previews/` 为浏览器实际运行截图，部分截图由脚本安排车辆位置和道具触发时机。

### [主视觉](./ignition.webp)

```text
Use case: stylized-concept. Asset type: original widescreen high-end arcade racing game key art, a fully illustrated environment, 16:9 landscape, edge to edge.
One unforgettable very low, wide, futuristic Japanese street racing coupe seen from LOW REAR THREE QUARTER, dominating the RIGHT side of a rain-soaked neon expressway at midnight. Car moving away toward a vanishing point near the center LEFT, its nose points left, rear faces the viewer to the right. Deliberately asymmetric composition for a real game menu: keep the LEFT 36 percent mostly empty dark midnight-blue road, deep shadow, silhouetted distant towers, a little blue mist. All of the main car fits entirely WITHIN the RIGHT 62 percent, centered around x=70%, y=60%, fills most of that side, no clipping of the back or spoiler, strong silhouette. Lots of neon cityscape visible towering up behind.
A beautiful purpose-built original white pearl-and-black angular widebody street machine, black panoramic rear glass with race louvers, sculpted wheel arch flares, oversized black raised GT wing with endplates, low splitters, intricate mechanical rear diffuser, chunky dark deep-dish alloy wheels, thin ACID YELLOW graphics on flanks, intensely luminous razor-thin twin RED geometric LED rear lights extending horizontally across a black inset, glowing red mist and fine spray kicked up behind the tires. Bright cyan and hot pink light streaks skimming the crisp facets of the pearl paint. Skyscrapers rising into a deep ultramarine night, a high elevated curved overpass, glowing cyan, electric blue and brilliant fuchsia vertical futuristic light panels and abstract East Asian signage, power cables, strong directional diagonal perspective, distant windows, atmosphere. Exhilarating sense of speed, fine diagonal rain, graphic hot pink and ice-blue reflections stretching towards the viewer across beautifully textured wet asphalt. Car pin sharp and very detailed, slight motion streaks only in road and background.
Exceptional production quality premium hand-painted Japanese automotive anime key visual with meticulous inked contour detail, dynamic graphic hard-edged cel-shading and luminous painterly light bloom, deep inky shadows and brilliant highlights, high contrast, sophisticated limited palette, graphic novel movie poster finish. No people, no other foreground cars, no real car brands, no overlay text, NO title, no menu, no frame, no watermark, no logos.
```

### [霓湾高架天际线](./midnight.webp)

```text
Use case: stylized-concept. Create a very wide panoramic 2.5:1 background matte painting texture of the distant skyline wrapping around a futuristic Japanese megalopolis on a humid moonlit deep blue night, for a beautiful stylized high-speed 3D racing game. Pure side-on view across the city from an elevated expressway, like a scrolling city panorama, NO foreground and no road. No tilt. From left edge to right edge, an endless sea of layered futuristic skyscrapers, high rise pagoda-like office towers, countless cyan and warm white pixel windows, glowing pink holographic strips and cyan vertical signage, scattered tiny red antenna lights, spires, illuminated bridge spans far in the distance, gorgeous layers of blue mist. Deliberately vary heights and leave breathing room for the sky, distribute detail and towers evenly all the way to both edges, no central focus. Architectural side elevations seen straight on, level horizon. The top 40% of the frame is saturated rich ultramarine and deep indigo almost black open night sky with a few faint wispy blue clouds, tiny stars, a luminous haze towards the horizon and NO moon. The tallest tower tips reach the top third. All buildings descend below the bottom edge with the brightest band of electric neon haze just above the bottom quarter. No black foreground. Cyberpunk urban Japanese anime background art with extremely fine architectural linework, cinematic light bloom and sharp tiny window lights. Lush rich deep electric blue, vibrant cyan, small amounts of glowing fuchsia. No characters, no large text, no logo, no vehicles, no rain streaks, no foreground street, no ground or water. Widescreen horizontal environment texture.
```

### [赤霞港区天际线](./ember.webp)

```text
Use case: stylized-concept. A super-wide seamless panoramic 2.5:1 distant background environment matte painting, stunning sky over an industrial science fiction ocean port at warm sunset, for a stylish arcade street racing game. A side-on, straight level view from an elevated expressway, completely empty foreground. Top 60% a very dramatic sky grading from dark plum at the top through deep crimson coral and red to luminous golden orange at the horizon, painterly torn horizontal streaks of clouds and a giant pale apricot setting sun low behind the skyline near 35% of the width. Across the lower third an endless varied skyline of many distant futuristic towers and port structures, rows of shipyard gantry cranes, warehouses, industrial docks with tiny glowing lights, suspended cargo airship high in the sky, ocean beyond, breathtaking hazy atmosphere and rimlight. Tallest towers reach the middle of the picture. A few brilliant cyan light strips on architecture. Side elevation silhouettes in layered blue-violet, peach haze, sharp graphic shapes, meticulous anime feature film background art, beautifully lit and saturated. Water and orange vertical reflections at the very bottom of the frame. Skyline continues to both edges, no street, no vehicles in foreground, no people, no letters or text, no logo, no borders.
```

### [极光环线天际线](./ion.webp)

```text
Use case: stylized-concept. An ultra-wide panoramic 2.5:1 seamless background sky texture painting for a futuristic racing game set in the Arctic, spectacular neon aurora dancing above a remote cyberpunk city and snow capped mountains in a deep violet night. Pure long distance side view, straight horizon, no foreground, no road. From left to right, gorgeous bright sinuous curtains of luminous teal, emerald and turquoise northern lights sweep and wind across a rich violet starry sky, a few faint wisps of clouds, one large pale violet detailed moon near the right third of the frame. The lower 45 percent of the image is a continuous skyline of jagged violet and snowy dark purple mountain peaks, below them drifting amethyst mist, an intricate cyberpunk metropolis laid out across the bottom edge, a few incredibly tall needle towers, thin laser lights and loops of monorail, hundreds of tiny glimmering window lights, bright cyan and pink line details. Cinematic Japanese science fiction anime feature film background painting, crisp ink details, painterly shadows and light bloom, stunning bold graphic shapes and saturated palette. Scene must continue to both edges, clear horizon, no foreground, no vehicles, no characters, no text, no logo.
```

### [四格电子广告画](./billboards.webp)

```text
Use case: stylized-concept. A precise flat 2x2 texture atlas for four in-world illuminated electronic billboards inside a Japanese cyberpunk racing game. Aspect ratio SQUARE, edge to edge with NO space, no border, no grid lines, exactly four equally sized square panels meeting at the exact center. Perfect clean 2x2 layout. No physical screens, no reflections, no frames, no environment, no text, no letters, no logos or symbols. Each square is a separate gorgeous high contrast screen-printed illustrative artwork with a single bold dynamic subject in close up and a graphic colored background. Highly designed contemporary Japanese street racing / techwear pop graphics crossed with high end 1990s cyber anime, hard graphic ink outlines, limited screen print colors, minimal fine detail, grain and halftone. Strong silhouettes readable at a distance.
TOP LEFT square: iconic adult woman futuristic android racing pilot in profile facing left, sharp fuchsia bob haircut streaming backwards, mirrored visor and white mechanical headphones. Hot neon PINK background with black speed stripes. 
TOP RIGHT square: bright turquoise graphic of a luminous blue and ivory leaping mechanical koi with flowing fins and a curling turquoise foam wave on deep cobalt and aqua. Classic Japanese woodcut wave meets futuristic graphic design. 
BOTTOM LEFT square: blazing golden yellow background filled by a bold black and white snarling cyber tiger head rocketing towards viewer, long fangs and diagonal yellow racing stripes.
BOTTOM RIGHT square: mysterious white futuristic street racer helmet tilted forward facing right in 3/4 view, black reflective face shield with vibrant red horizontal band of light, small electric blue mechanical details, purple and violet background with graphic scanlines.
Four separate quadrants, exactly equal size, solid colors extending to edges, no writing.
```

## 长赛道与弧形跳板

天穹空港的晨曦、塔台和飞行器，以及日蚀峡谷的暗日、岩壁和光环，均由游戏代码生成。跳板的网格和车辆使用同一条抛物线计算高度。[空港卡面](./skyport-card.webp)和[峡谷卡面](./rift-card.webp)取自游戏画面。

## 声音

[Afterburn](./afterburn.mp3) 是用 Sound 生成的 96 秒原创无歌词配乐。导出为 MP3 时加入了开头 3 毫秒和结尾 5 毫秒的淡化，浏览器循环播放。引擎、换挡、轮胎、风声、碰撞、道具和界面提示音由 `src/audio.js` 中的 Web Audio 节点实时合成。

```text
An original instrumental cyberpunk midnight street-racing score intended to loop in an arcade game. 140 BPM, C minor, immediate heavy driving four-on-the-floor kick, muscular sidechained distorted saw bass groove with little syncopated octave jumps, glistening staccato analog arpeggio against moody suspended chords, crisp electronic snare, tight stereo hi-hats, energetic rhythmic dark electro with a sleek neon outrun edge. First bar hits at full speed. Build intensity through a short rising filter and tom fills at 24 seconds, open into a soaring bittersweet lead response, a short stripped bass and snare bridge around 54 seconds, then lift back into a rich energetic final section that circles back to the opening groove for a continuous loop. End in time on the last upbeat into bar one. Full punchy clear stereo mix. Exclusively music, no voices, no speech, no vocals, no vehicle noises, no sound effects, no intro silence or fade-out.
```

## 软件与字体

- [Three.js](https://github.com/mrdoob/three.js) 0.180.0 用于渲染，随附 [MIT 许可](./three-LICENSE.txt)。
- [Rajdhani Bold](https://github.com/itfoundry/rajdhani) 由 Indian Type Foundry 设计，通过 Fontsource 分发。随附 [SIL Open Font License 1.1](./Rajdhani-LICENSE.txt)。
- 中文由本机系统字体显示。构建工具 esbuild 和浏览器测试驱动 Playwright Core 仅作开发依赖。
