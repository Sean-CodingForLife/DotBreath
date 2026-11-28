<div align="center">

# DOTBREATH

### 点阵呼吸灯工作台

让每一个点，都学会呼吸。

`TypeScript` · `Canvas 2D` · `Vite` · `无后端` · `本地优先`

</div>

---

DotBreath 是一个纯前端的点阵动画工作台。它把 **实时预览、参数调试、模板创作、分享链接和硬件帧导出** 放在同一个界面里，让一个想法从屏幕快速走到真正的灯带上。

打开即是「月潮」：双圈涟漪从中心推开，边缘缓慢暗下。你可以暂停、逐帧、锁定任意灯点，也可以把整套动画导出为 WS2812 / FastLED 可用的数据。

## 界面预览

<p align="center">
  <img src="public/screenshots/playground.png" alt="DotBreath 工坊界面：左侧模板库、中间实时舞台、右侧参数面板" width="100%">
</p>

<table>
  <tr>
    <td width="64%" valign="top">
      <p align="center"><strong>展厅 · 17 种呼吸方式</strong></p>
      <img src="public/screenshots/gallery.png" alt="DotBreath 展厅，展示全部内置模板" width="100%">
    </td>
    <td width="36%" valign="top">
      <p align="center"><strong>移动端 · 模板抽屉</strong></p>
      <img src="public/screenshots/mobile-templates.png" alt="DotBreath 移动端模板抽屉" width="100%">
    </td>
  </tr>
</table>

## 核心能力

| 实时工坊 | 帧级调试 |
| :--- | :--- |
| 17 套内置模板、9 种动画效果、16 组色板，所有参数即时生效。 | 暂停、逐帧、拖动时间轴，悬停或锁定任意灯点查看完整亮度曲线。 |
| **自由创作** | **分享与导出** |
| 灵感骰子随机组合网格、效果、颜色和 Bloom；自定义模板只保存在本地。 | PNG、透明 PNG、配置 JSON、分享链接，以及 `.bin` / FastLED `.h` / `.ino` 示例。 |

### 一些刻意做对的细节

- **预览与硬件同源**：舞台、PNG 和硬件采样都围绕同一个确定性相位 `u` 计算。
- **Bloom 是后期滤镜**：先输出干净灯点，再单独生成发光层、降采样、模糊并合成，不改变硬件灯点数据。
- **图标不会改变物理索引**：`mask` 与 `pattern` 取交集，无效灯点在硬件数据中保持 `0,0,0`。
- **配置即作品**：URL hash、localStorage、JSON 导入导出和硬件清单共享同一份配置模型。
- **桌面与移动端一致的滚动模型**：应用固定在视口内，模板栏、设置栏和舞台区各自管理滚动。

## 快速开始

```bash
npm install
npm run dev       # 本地开发，默认 http://localhost:5173
npm run build     # 类型检查 + 静态构建到 dist/
npm run preview   # 预览构建结果
npm run check     # 类型检查 + 测试 + 生产构建
```

技术栈是 **Vite + 原生 TypeScript + Canvas 2D**，无运行时依赖、无后端。`src/effects.ts`、`src/grid.ts`、`src/color.ts`、`src/sampler.ts` 与界面相互独立，之后如果要换 React 或别的壳层，点阵引擎不用动。

## 内置模板

| # | 模板 | 网格 | 光的动作 |
| :---: | :--- | :--- | :--- |
| 01 | 月潮 `Moon Tide` | 21×21 圆阵 | 双圈离心涟漪，中心留一点光 |
| 02 | 心跳 `Cardiac` | 17×17 圆阵 | 双峰脉搏，中心更热 |
| 03 | 星屑 `Stardust` | 25×25 满阵 | 稀疏点各自闪烁 |
| 04 | 极光 `Aurora` | 30×18 矩形 | 多层倾斜光幕漂移 |
| 05 | 雨幕 `Monsoon` | 22×26 竖幅 | 按列错相坠落，带拖尾 |
| 06 | 日冕 `Corona` | 25×25 圆阵 | 双臂角向旋转，边缘加权 |
| 07 | 霓虹脉冲 `Neon Pulse` | 24×24 满阵 | 对角线锐波扫描 |
| 08 | 干涉场 `Interference` | 27×27 圆阵 | 双源游动，莫尔纹 |
| 09 | 心弦 `Heart Sign` | 21×21 爱心 | 双峰脉搏，心跳玫瑰 |
| 10 | 星徽 `Star Sign` | 25×25 五角星 | 星形内独立闪烁 |
| 11 | 月牙 `Moon Sign` | 21×21 月牙 | 安静同频呼吸 |
| 12 | 电光 `Bolt Sign` | 21×21 闪电 | 沿轮廓扫描 |
| 13 | 笑意 `Smile Sign` | 21×21 笑脸 | 低幅度柔光呼吸 |
| 14 | 音符 `Note Sign` | 21×21 音符 | 沿符干流动 |
| 15 | 对 `Check Sign` | 21×21 对勾 | 绿色柔光呼吸 |
| 16 | 错 `Cross Sign` | 21×21 叉号 | 红色明暗呼吸 |
| 17 | 静息 `Stillness` | 16×16 满阵 | 全阵同频呼吸，空白起点 |

## 快捷键

| 按键 | 功能 |
| :--- | :--- |
| `Space` | 播放 / 暂停 |
| `Home` | 回到循环起点 |
| `←` / `→` | 上一帧 / 下一帧 |
| `Shift` + `←` / `→` | 快退 / 快进 10 帧 |
| `G` | 网格叠加层 |
| `I` | 点编号（≤18×18 时显示） |
| `H` | 专注模式（`Esc` 退出） |
| `S` | 导出 2048 PNG |
| `Ctrl/⌘ + S` | 保存当前为模板 |
| `Ctrl/⌘ + Z` | 撤销 |
| `Shift + Ctrl/⌘ + Z` | 重做 |
| `1` / `2` / `3` | 焦点色：信号柠 / 冰青 / 琥珀 |
| `F` / `W` | 展厅 / 工坊 |
| `?` | 快捷键表 |

输入框聚焦时，单键快捷键会自动让位。

## 配置模型

整个作品是一个可序列化对象。URL hash、localStorage、JSON 导入导出、硬件采样和生成清单都围绕它工作：

```json
{
  "v": 1,
  "preset": "moon-tide",
  "grid": { "cols": 21, "rows": 21, "mask": "circle", "padding": 0.1 },
  "dot": { "shape": "circle", "size": 0.68, "minSize": 0.27 },
  "postfx": {
    "bloom": { "enabled": true, "intensity": 0.95, "radius": 0.65, "threshold": 0.55 }
  },
  "motion": {
    "effect": "ripple",
    "period": 5.2,
    "speed": 1,
    "amplitude": 0.96,
    "gamma": 1.5,
    "floor": 0.035,
    "seed": 2371,
    "params": { "rings": 2.4, "sharpness": 2.5, "falloff": 0.32, "core": 0.38 }
  },
  "color": {
    "stops": [
      { "at": 0, "c": "#07131c" },
      { "at": 0.45, "c": "#0e7490" },
      { "at": 0.8, "c": "#67e8f9" },
      { "at": 1, "c": "#ecfeff" }
    ],
    "bg": "#05080b",
    "ambient": 0.42
  }
}
```

图标模板在 `grid` 中增加可选字段 `pattern`：

```json
{ "grid": { "cols": 21, "rows": 21, "mask": "none", "padding": 0.1, "pattern": "heart" } }
```

可选值为 `heart`、`star`、`moon`、`bolt`、`smile`、`music`、`check`、`cross`；`none` 或字段省略表示不使用图案。`mask` 与 `pattern` 语义正交，同时启用时取交集。字段缺失会沿用 fallback 配置，非法值安全回退，配置版本 `v` 仍为 `1`。

### 渲染与采样

- 所有效果都是归一化循环相位 `u ∈ [0,1)` 的纯函数，`period` 决定一圈多长，`speed` 只改变实际周期：`有效周期 = period / speed`。
- 颜色渐变在 **OKLab** 空间插值，并输出 256 级 LUT。
- 渲染按渐变预生成 **48 档核心点精灵**，逐帧只 `drawImage`。
- Bloom 使用独立发光层：阈值提取 → 降采样 → 模糊 → `screen` 合成；PNG 与舞台共用该管线。
- 圆形遮罩与图标图案在网格生成时预计算，硬件映射仍保持完整 `cols × rows` 与行优先物理索引。

## 硬件导出

点击 **导出 → 硬件帧序列**。采样器不经过 Canvas 截图，而是直接按 `u` 计算每个点的颜色，保证导出数据与预览同源。

默认按 **ESP32 + WS2812 + 16×16 蛇形行优先** 的习惯配置，但导出尺寸跟随当前配置（8–40 列 × 8–40 行）。

### 导出选项

- **帧率**：15 / 24 / 30 / 60，默认 30。
- **主亮度**：0–100%，在数据写入前缩放。
- **映射**：行优先 / 列优先、是否蛇形、起点四角。
- **字节色序**：RGB / GRB / BRG / BGR。
- **映射预览**：每个矩阵格里的数字就是灯带的物理序号，白圈标出物理 0 号灯。

### 文件内容

| 文件 | 内容 |
| :--- | :--- |
| `.bin` | 24 字节文件头 + 每帧 RGB8；包含 `DBF1` magic、版本、FPS、色序、映射 flags、列、行、帧数和灯数 |
| `.h` | `PROGMEM` 帧数组 + `DB_COLS / DB_ROWS / DB_LEDS / DB_FRAMES / DB_FPS / DB_COLOR_ORDER` |
| `.ino` | 最小 FastLED 播放示例；把同名 `.h` 放在 sketch 旁边，按实际接线修改 `LED_PIN` |
| `.json` | 生成清单，记录网格、有效点、周期、帧率、色序、映射 flags、效果参数与色板 |

`.h` 数据保持 RGB 内存顺序，由 FastLED 的 `DB_COLOR_ORDER` 模板参数处理输出顺序；`.bin` 会按所选色序重排字节，方便上位机直接推灯带。

> 导出只负责生成数据与示例，不包含供电、电流、刷新率、具体灯板布线等硬件工程建议。

## 项目结构

```text
src/
├─ main.ts / app.ts        启动、视图装配、快捷键、文件拖入
├─ types.ts                配置 / 点 / 效果 / 预设类型
├─ config.ts               默认值、clamp、URL 编解码
├─ presets.ts              十七套模板 + 16 组色板
├─ patterns.ts             图标图案注册表与轮廓计算
├─ effects.ts              九种效果 + 参数表 + 亮度整形
├─ grid.ts                 网格、圆形遮罩、图标图案、命中测试
├─ color.ts                OKLab、LUT、渐变采样
├─ renderer.ts             舞台渲染器、精灵缓存、叠加层
├─ bloom.ts                发光层提取、模糊与合成
├─ peek.ts                 模板缩略图 / 展厅轻量渲染
├─ sampler.ts              离屏逐帧采样、.bin / C 头文件
├─ engine.ts               全局 rAF 相位时钟与帧率统计
├─ store.ts                配置、播放、历史、持久化、焦点色
├─ exporters.ts            PNG / JSON / 剪贴板
├─ modal.ts / toast.ts     弹层与提示
├─ ui/                     顶栏、模板库、舞台、传输、时间轴、
│                          调节、检视、性能、配置、展厅、硬件弹层
├─ styles/                 设计 token、布局、控件、面板、响应式
└─ workers/                硬件采样 Web Worker
```

## 新增一个效果

1. 在 `src/effects.ts` 里实现一个 `EffectDef`：`compute(u, dot, params, seed)` 返回 0–1 的原始亮度，并声明 2–4 个 `ParamDef`。
2. 把效果加进 `EFFECTS` / `EffectId`（`src/types.ts`）。
3. 需要内置作品时，在 `src/presets.ts` 里加一条 `makePreset(...)`，选择网格、点形、色板与默认参数。
4. 所有效果请保证在 `u=0` 与 `u=1` 处闭合；涉及时间频率的地方使用整数周期，或像涟漪一样把空间频率与时间频率分开。

## 已知边界

- 不做账号、后端、社区、音频联动、3D、浅色主题或固件烧录。
- 硬件导出是离线文件，不做实时串口推流。
- 浏览器目标：最新 Chrome / Edge / Safari / Firefox。
- 图标图案 ID 绑定当前版本的确定性算法，跨版本逐像素兼容不在本期范围。
- 焦点色只改 CSS 变量并保存在本地，不进入分享配置，也不影响作品颜色。

---

<div align="center">

**DotBreath · 让每一个点，都学会呼吸。**

</div>
