# 🎯 Aim Trainer Web

> 网页版 FPS 练枪游戏 —— 无需下载,打开即玩,浏览器端完整实现

**🌐 在线体验:[https://fps-web.pages.dev](https://fps-web.pages.dev)**

一款在浏览器中运行的 FPS 瞄准训练器，包含网格射击、六目标等模式。使用 Three.js 与 Web Audio 在浏览器端渲染场景、生成音效，构建产物为纯静态站点，可部署到任意静态托管。

---

## ✨ 功能特性

### 🎮 训练模式(配置驱动,新增模式零引擎改动)

| 模式 | 目标数 | 目标大小 | 说明 |
|---|---|---|---|
| 网格射击(终极) | 3 | 大 | 5×5 等距排列，共 25 个固定靶位 |
| 网格射击(3×3) | 3 | 大 | 仅使用正中九格，球径与格距不变 |
| 六目标(初级) | 6 | 中 | 与六目标终极共用布局，球径加倍 |
| 六目标(终极) | 6 | 小 | 5×5 分区，每次在格心附近随机落点 |

每局 60 秒。命中后立即补一个球，其余球保持静止。打空不会换靶。换靶时从空格中等概率抽取，刚刚打掉的格子从下一次换靶起可以再次使用。

<details>
<summary>靶球大小、间距与刷新位置的依据</summary>

Aimlabs 团队记录了网格射击的 25 个位置、同时在场的 3 个目标和命中后补靶的机制。论文还描述了六目标与网格射击共享候选位置，小靶尺寸约为大靶的 14%。网格射击的更新说明明确提到修复原地重生。[团队论文第 2.3 节及图 1](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2022.979293/full) · [官方 EB 0.46 更新](https://store.steampowered.com/news/posts/?appids=714010&enddate=1586616643&feed=steam_community_announcements)

论文中的观看角度会随屏幕和观看距离变化。这里根据标注水平视野的画面和透视投影估算游戏内尺寸。设眼睛到靶面的垂直距离为 D，格距取 D/8，中心高于眼睛 0.15D，大球直径为格距的 80%。在 1920×1080、水平 103°、平视时，中心附近的格距约 95 像素，大球直径约 76 像素，小球约 11 像素。转动视角时世界坐标保持不变。[103° 网格射击实机](https://www.youtube.com/watch?v=xWD_F4XWbe4) · [105° 网格射击实机](https://www.youtube.com/watch?v=Eu18Hsit4Pg)

六目标早期上线公告写的是 8×8，后来的团队论文和实机画面更符合 5×5 分区、落点略偏离格心的布局。本项目按球径比 14%、格内最大偏移 0.3 格估算，出靶时在圆盘内均匀取点。具体偏移分布、随机权重与尺寸系数均未得到官方代码确认。3×3 和初级为本站变体。[官方 EB 0.49 公告](https://store.steampowered.com/news/posts/?appids=714010&enddate=1591862864&feed=steam_community_announcements) · [六目标实机一](https://www.youtube.com/watch?v=xKX6Sk8rm1k) · [六目标实机二](https://www.youtube.com/watch?v=qbdKLi-E_Sc)

[靶面参数](src/modes/targetPlane.ts) · [刷新逻辑](src/core/target.ts) · [投影和连续换靶测试](tests/layout.test.mjs)

</details>

### 🏆 计分

- **相邻两次命中间隔越短，下一靶加分越多。** 打空会扣分，最低为 0。倒计时和暂停时间不参与计分。
- 网格射击和六目标采用不同的分值。四个模式各自保存最高分，旧版固定加减分的纪录单独保留在本地。
- 结算展示总分、命中数、精确度和平均击杀时间。

<details>
<summary>计分依据与估算误差</summary>

Aimlabs 团队的论文说明了网格射击按相邻命中间隔加分、打空扣分的原则，未列出逐枪公式及系数。[论文第 2.3 节](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2022.979293/full)

本项目参考两个终极模式的 60 秒、9mm 周榜，各抽取 400 条公开成绩，从中筛选样本估算参数。3×3 和六目标初级分别沿用同类终极模式的参数。[网格射击榜](https://aimlabs.com/leaderboards?taskId=gridshot&weaponId=9mm) · [六目标榜](https://aimlabs.com/leaderboards?taskId=sixshot&weaponId=9mm)

在[计分实现](src/core/scoring.ts)中，每次命中累计 `基础分 + 速度奖励 / (1 + 衰减系数 × 间隔秒数)`。第一靶从倒计时结束算起，空枪不重置间隔。总分为 `累计分 × 命中数 / (命中数 + 空枪权重 × 空枪数)`，显示和结算时四舍五入。尚未命中时为 0 分。

另取两个榜单各 100 条成绩核对。根据榜单精确度反推总枪数并四舍五入，假设命中均匀分布在 60 秒内，得到以下整局总分的绝对相对误差。

| 终极模式 | 中位数 | 第 95 百分位 | 样本最大值 |
|---|---:|---:|---:|
| 网格射击 | 0.12% | 0.72% | 1.39% |
| 六目标 | 0.12% | 1.08% | 2.22% |

周榜会更新，[回归测试](tests/scoring.test.mjs)保留了其中 10 条匿名样例。榜单没有逐枪时间，无法验证每枪分值或保证实际对局达到上述误差。长时间停顿、节奏不均或命中率很低时，差异可能更大。例如最初抽取的网格射击成绩中有一条仅命中 37 靶，按均匀节奏估算低了 36%。实际训练会使用每次命中的时间。

</details>

### 🌄 5 种训练场景

日光训练室 · 深空靶场 · 无影白棚 · 轨道极光 · 工业廊桥 —— 切换时自动释放旧场景资源,程序化构建(含极光星空等特效)。

### 🎯 自定义准心

- **5 种样式**:点、实心十字、空心十字、圆环、圆环 + 点
- 任意颜色(预设色板 + 取色器),并支持**尺寸 / 粗细 / 间距 / 深色描边**调节
- 实时预览,即改即用

### 🖱️ 游戏灵敏度档案

在「游戏设置 → 操控」选择游戏，输入鼠标 DPI 和游戏内的腰射灵敏度。**无畏契约、800 DPI、0.4** 对应水平转一圈约 **40.82 厘米**。请保持鼠标的实际 DPI 档位与游戏中一致。切换游戏会自动换算灵敏度，超出范围或只能用整数时会提示近似匹配。

若转身距离相同但画面速度不同，可以全屏训练，并在「场景」核对画面比例和游戏视野。无畏契约默认等比显示 16:9，CS2 默认适应窗口。

<details>
<summary>换算方法、适用范围与参考资料</summary>

每个原始鼠标计数的水平转角 = 游戏系数 × 游戏灵敏度。转一圈的厘米数 = 360 × 2.54 ÷（DPI × 每计数转角）。硬件按 DPI 上报计数，因此网页用填写的 DPI 估算距离，旋转时不重复乘 DPI。切换游戏时使用原游戏的每计数转角除以新游戏系数，内部保留完整精度。

| 游戏 | 灵敏度为 1 时的度数 / 计数 | 视野基准 |
|---|---:|---|
| 无畏契约 | 0.07 | 16:9 水平 103° |
| CS2 | 0.022 | 4:3 水平 90° |
| Apex 英雄 | 0.022 | 根据游戏滑条估算 4:3 水平视野 |
| 守望先锋 2 | 0.0066 | 16:9 水平视野 |
| 使命召唤 Warzone | 0.0066 | 16:9 水平视野 |
| 彩虹六号：围攻 | 0.0001 弧度换算为度，约 0.00572958 | 垂直视野 |
| 军团要塞 2 | 0.022 | 4:3 水平视野 |

适用于 PC 鼠标腰射、水平与垂直灵敏度相同、无加速及默认配置倍率。围攻采用默认 `MouseSensitivityMultiplierUnit = 0.02`。开镜、动态视野和自定义倍率不在匹配范围内。[Ubisoft 的灵敏度说明](https://www.ubisoft.com/en-us/game/rainbow-six/siege/news-updates/6kY6b5JByBY3P6vQWWinla/fov-and-input-sensitivity)

Riot 确认无畏契约使用原始鼠标输入。0.07 来自公开换算工具，属于社区测量值。[Riot 更新说明](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-3-07/) [SensShift 系数说明](https://sensshift.com/games/valorant/) [CSRated 换算表](https://csrated.com/tools/sensitivity-converter/)

其他档案参考 [Valve 的鼠标实现](https://github.com/ValveSoftware/source-sdk-2013/blob/master/src/game/client/in_mouse.cpp)、[CS2 变量表](https://cs2.poggu.me/dumped-data/convar-list/)、[KovaaK 转换器](https://github.com/KovaaK/SensitivityMatcher/blob/master/ReleaseAssets/bin/SensitivityMatcher.au3)、[跨游戏换算表](https://steamdb.com/en/tools/sens-converter)和 [Apex 视野实测](https://www.mouse-sensitivity.com/updates/updates/apex-legends-r377/page/37/?tab=comments)。

训练时优先请求无加速鼠标输入，开枪前立即处理本帧已收到的位移。浏览器无法确认原始输入时，倒计时会提示。不同系统与浏览器上报的单位可能不同，实际手感也受刷新率和显示延迟影响。[Chrome 原始输入说明](https://web.dev/articles/disable-mouse-acceleration) [MDN 位移单位说明](https://developer.mozilla.org/en-US/docs/Web/API/MouseEvent/movementX)

</details>

### 🎵 全合成音频

- **4 首氛围电子 BGM**:聚焦脉冲 104 / 清澈流动 92 / 反应回路 118 / 夜间专注 84 BPM,各自独立的和弦进行与编配
- **4 种命中音效**:清脆水晶 / 柔和气泡 / 街机反馈 / 木质敲击(可试听)
- **三路音量**独立控制(音乐 / 音效 / UI)+ 一键静音
- 全部由 Web Audio API 现场合成,**零音频文件**

### 💾 零后端依赖

游戏逻辑、成绩、全部设置在浏览器本地完成(localStorage 持久化),纯静态部署即可完整运行。

---

## 📸 界面预览

**首页主菜单** —— 模式选择、静音按钮与游戏设置入口

![首页主菜单](screenshots/首页截图.png)

**日光训练室** —— 明亮棋盘训练房,默认训练场景

![日光训练室](screenshots/日光训练室.png)

**工业廊桥** —— 钢梁门架与深层跑道

![工业廊桥](screenshots/工业廊桥.png)

**灵敏度设置** —— 游戏、鼠标 DPI、游戏内灵敏度与转身距离

![灵敏度设置](screenshots/灵敏度自定义.png)

**准心设置** —— 样式、颜色、尺寸与间距自定义

![准心设置](screenshots/准心自定义.png)

---

## 🛠️ 技术栈

| 层面 | 技术 |
|---|---|
| 前端框架 | Vue 3 + TypeScript + Vite |
| 3D 渲染 | Three.js(场景 / 相机 / 光影 / 特效) |
| 音频 | Web Audio API(背景音乐与音效现场合成) |
| 交互 | Pointer Lock API(鼠标视角)、localStorage(持久化) |

## 🚀 快速开始

```bash
# 安装依赖
npm install

# 本地开发(http://localhost:5173)
npm run dev

# 输入、灵敏度、视野、靶位、命中与计分回归测试（使用支持直接运行 TypeScript 的 Node.js 版本，如 Node 24）
npm test

# 类型检查 + 生产构建(产物输出到 dist/)
npm run build

# 本地预览生产构建(http://localhost:4173)
npm run preview
```

### 部署(Cloudflare Pages)

项目为纯静态前端,`dist/` 可直接部署:

1. `npm run build` 生成 `dist/`
2. Cloudflare Dashboard → **Workers & Pages** → **Create** → **Upload assets**
3. 项目名填任意(如 `fps-web`),上传整个 `dist/` 文件夹
4. 部署完成后获得 `https://<project-name>.pages.dev` 永久在线链接

更新版本:重新构建后,在项目 → **Deployments** → **Upload assets** 上传新 `dist/` 即可。

## 🎮 操作说明

- 首页点击**模式卡片**开始训练
- 允许浏览器锁定鼠标，移动视角、左键射击、**Esc** 暂停
- 首页右上角可切换全屏和静音。「游戏设置」内含 **操控 / 准心 / 场景 / 声音** 四个设置页
- 结算页可**再来一局**或返回菜单,BEST 纪录自动保存

## 📂 项目结构

```
src/
├── core/        # 引擎、会话、计分、目标管理、音频合成、灵敏度、指针控制
├── modes/       # 训练模式配置(配置驱动,新增模式零引擎改动)
├── store/       # 本地设置持久化(灵敏度 / 准心 / 场景 / 声音)
└── ui/          # HUD、设置面板、准心组件
```

## 📝 许可证

[MIT](LICENSE)
