# 霓虹疾速 · Android 离线版 2.5.0

**[下载 APK · 5.44 MB](https://sagihello.github.io/AICreate/ChatGpt/SaiBo/android/Neon-Apex-2.5.0.apk)**　·　[安装说明](https://sagihello.github.io/AICreate/ChatGpt/SaiBo/android/)　·　[GitHub 备用下载](https://github.com/SagiHello/AICreate/raw/refs/heads/main/ChatGpt/SaiBo/android/Neon-Apex-2.5.0.apk)　·　[校验文件](./Neon-Apex-2.5.0.apk.sha256)

<img src="./Neon-Apex-2.5.0-QR.png" width="212" height="212" alt="扫描二维码直接下载 APK">

使用安卓手机的浏览器下载安装包。下载完成后点开 APK，按系统提示安装。需要 Android 8.0 及以上、支持 OpenGL ES 3.0 的设备和支持 WebGL 2 的系统 WebView。

v2.5.0 使用与 [v2.4.0](https://sagihello.github.io/AICreate/ChatGpt/SaiBo/android/Neon-Apex-2.4.0.apk) 相同的包名与签名，可直接覆盖安装，保留原有成绩。新增「天穹空港」和「日蚀峡谷」两条长赛道。七条赛道共设 16 处弧形跳板。

## 在手机上玩

- 安装包内含四辆赛车、七条赛道、三种比赛模式和游戏资源。首次启动即可断网游玩。
- 横竖屏随系统旋转设置切换。默认自动给油，左手转向，右手刹车、漂移或按住氮气。关闭自动油门后可手动给油。
- 试跳可选「天穹空港」。沿起点直道对准路中央的黄色箭头，保持给油即可起飞。平稳落地可补充氮气，也可走跳板两侧的平路。
- 「设置 → 成绩管理」可以清除一条或全部赛道的本地最佳成绩与影子车。确认前可查看数量或取消。清除后无法恢复，车辆、涂装和设置保留。
- 道具竞速中点按已储存的道具释放。香蕉皮触碰后直接打滑。查看[全部玩法与车辆](../README.md)。
- 比赛中按系统返回键可暂停，切到后台自动暂停。回到主菜单再返回可将游戏放入后台。
- 车型、设置、最佳成绩与计时影子车保存在应用本地，与浏览器分开。保留数据请使用相同签名的更新包覆盖安装。卸载或清除应用数据会删除本地存档。
- 如果启动时提示 WebView 或 WebGL 不可用，请确认图形支持并更新系统 WebView。帧率不稳定时，先在游戏设置中切到「流畅」画质。

## 发布信息

| 项目 | 当前版本 |
| --- | --- |
| 包名 | `io.github.sagihello.saibo` |
| versionName / versionCode | `2.5.0` / `2050001` |
| minSdk / targetSdk | 26 / 34 |
| APK 大小 | 5,436,763 字节 |
| APK SHA-256 | `873f291e54ba01e7c29537f5a51aff868426e9742432b1aee53ed4dde2926df6` |
| 签名证书 SHA-256 | `2146cdd20b07e9e393db3cb959c24a923c3e791597ea92c1a6d34809484b6104` |

安装包启用硬件加速，未声明网络或其他 Android 权限。[RaceActivity](./src/RaceActivity.java) 只为包内游戏文件响应本地 HTTPS 来源的请求，禁止 WebView 加载网络内容、访问本机文件路径和跳转至外部页面。网页侧没有 Java 对象接口。系统返回键、暂停和异形屏边距由 [Android 入口](./web/entry.js) 处理。

## 从源代码构建

在项目目录 `ChatGpt/SaiBo` 执行以下命令。准备 Node.js 22、Python 3.10 或更高版本、JDK、Android SDK Platform 34 与 Build Tools 37.0.0。设置 `JAVA_HOME` 和 `ANDROID_SDK_ROOT`，也可向两个 Python 脚本传入 `--jdk`、`--sdk` 与 `--tools`。

```sh
npm ci
python -B android/build.py
```

[构建脚本](./build.py) 使用 [esbuild 入口](./bundle.mjs) 从同一份游戏源代码生成移动端资源，再用 aapt2、javac、D8 和 zipalign 生成 `.work/apk/aligned.apk`。该文件尚未签名。脚本保留了 Three.js 和 Rajdhani 的许可文本。

### 由原发布者生成更新包

在保存原签名身份的 Windows 账户下，安装 Python 包 `pywin32` 后执行以下命令。

```sh
python -B android/sign.py
```

脚本检查包名、版本、权限与调试标志，签名后使用 apksigner、zipalign 和 ZIP 完整性检查。输出文件及 SHA-256 校验文件位于 `.artifacts/`。

- 更新版本时保留原签名密钥。游戏版本来自上级目录的 `package.json`。同一个游戏版本再次发布 Android 修订时，给构建命令加上递增的 `--revision` 数字，例如 `--revision 2`。
- 本地签名目录 `.signing/` 不进入版本控制。Windows 版签名脚本用当前账户的 DPAPI 保护口令。备份或迁移签名身份时请保留密钥和可恢复的解锁方式。
- 只有独立分支首次建立自己的签名身份时才使用 `python -B android/sign.py --init-key`。新密钥签名的包无法直接覆盖当前发布版。独立分支可另选包名以便并存。
- 发布时只复制已验证的 APK 与校验文件，更新下载页、二维码与本说明。可用 Android SDK 的 `apksigner verify --verbose --print-certs` 检查下载包签名。
