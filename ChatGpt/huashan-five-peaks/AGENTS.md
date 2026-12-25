# 在 Codex 中接续华山行

本项目位于 `SagiHello/AICreate` 的 `ChatGpt/huashan-five-peaks` 子目录。项目命令在此目录内运行。仓库还包含其他独立项目。

## 确认进度

- 用 `git status -sb` 和 `git log -5 --oneline -- .` 查看当前分支、本机未提交改动和华山最近的交付。换电脑时，从已推送分支继续，留意其他电脑上正在进行的分支或 PR。
- 4.0 的基线提交为 `dd99dee`。游戏入口是 `climb.html`，原有 3.1 漫游入口是 `index.html`。五峰步道已双向连通，支持第一人称移动、触屏、自动引导、选路、五峰印记与浏览器本地存档。存档与开发进度分开。
- 参阅 [路线与玩法](data/CLIMB.md)、[项目说明](README.md) 和 [模型及碰撞坐标](game/README.md)。`game/trail.js` 生成路网，`game/hiker.js` 处理移动和进度，`game/play.js` 接入渲染器与输入，`game/paving.js` 和 `game/cuttings.js` 生成路面与边坡。
- 险道和近景有艺术化调整。下棋亭采用游戏化通道，未独立实现鹞子翻身和长空栈道。该模型不能作为实地导航。

## 运行与验证

- 浏览游戏无需构建。在远程环境中可用 `python3 -m http.server 8000 --bind 127.0.0.1` 启动本地预览，访问 `/climb.html`。
- 开发环境使用 Node.js 24、npm、Python 3。首次安装依赖用 `npm install --no-package-lock`。使用 `npm run test:climb` 验证双向行走、存档、通关和步道网格。安装了桌面 Chrome 时可运行 `npm run test:climb:browser`。
- 需要原始模型时，用 `python3 tools/volumes.py restore --files 华山五峰.glb` 校验并还原模型。用 `npm run inputs` 解出构建输入，然后可运行 `npm test` 和 `node tools/clearance.cjs --climb`。完整还原含影片可用 `npm run restore`。
- 用 `npm run standalone:climb` 构建可独立分发的游戏。场景短片使用项目自身的三维渲染，避免引入网络视频。

## 跨设备交接

按项目所有者的要求，仅同步本项目必要的代码、模型、配置、使用说明及必要媒体。原始参考照片、临时截图、调试视频、历史备份、构建生成的独立 HTML、还原出的重复大文件和无关项目留在本地。提交前检查 `git diff --cached --name-status`。交接时说明分支、提交或 PR、已通过的测试和未完成事项。
