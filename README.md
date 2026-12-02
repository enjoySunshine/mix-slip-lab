# mix-slip-lab

`mix-slip-lab` 是 [d3-interpolate](https://github.com/d3/d3-interpolate) 的任务实验仓：
用插值把一张「条子」从出发稿推到收场稿，并把中间五档各留各的记录。

条子上三格并排：

| 格子 | 类型 | 出发稿（t=0） | 收场稿（t=1） |
| --- | --- | --- | --- |
| 高度 | 数字 | `9` | `45` |
| 色块 | 红、绿、蓝三通道 | `20, 80, 40` | `200, 40, 20` |
| 侧标 | 方向字 + 编号 + 号 | `左4号` | `右16号` |

五档采样位置为 `t = 0, 0.25, 0.5, 0.75, 1`，得到：

| 档 | 高度 | 色块（红、绿、蓝） | 侧标 |
| --- | --- | --- | --- |
| 第一档 | 9 | 20、80、40 | 右4号 |
| 第二档 | 18 | 65、70、35 | 右7号 |
| 第三档（正中） | 27 | 110、60、30 | 右10号 |
| 第四档 | 36 | 155、50、25 | 右13号 |
| 第五档 | 45 | 200、40、20 | 右16号 |

字符串插值的非数字文字取自收场稿，所以第一档的侧标已经是 `右4号`：
数字仍是出发稿的 `4`，方向字「左」只保留在未被改写的出发稿 `DEPARTURE_SLIP` 上。

## 关键坑：五张条子不能共享同一个插值结果

库的 `interpolateObject` / 数组插值器每次调用都复用同一个结果对象。
`TIMES.map(t => interpolate(a, b)(t))` 会得到五个引用，最后全部停在收场稿，
前四张等于丢失。`src/mixSlip.js` 的 `buildSlips()` 在每一档立即拍平成
独立快照（外层对象与 `colors` 数组都重新分配），保证五张条子各留各的。

```js
import {buildSlips, slipLedger} from "d3-interpolate"; // 或 "../src/mixSlip.js"

const slips = buildSlips(); // 五张互相独立的条子
console.log(slips[0]); // { height: 9, colors: [20, 80, 40], label: "右4号" }
console.log(slipLedger(slips).redMinusGreens); // [-60, -5, 50, 105, 160]
```

## 命令

```bash
npm install        # 安装依赖
npm test           # vitest 全量测试（含 test/mix-slip-spec-test.js 的故事台账回归）
npm run lint      # ESLint
npm run slip:verify   # 命令行逐项校验五张条子与全部算术恒等式
npm run slip:board     # 由规范数据重新生成 slip.html 与 index.html 看板
npx rollup -c      # 构建 dist（新模块已随 src/index.js 导出）
```

`slip.html` / `index.html` 是五张条子的静态看板，卡片带
`data-slip-tier`、`data-height`、`data-rgb`、`data-label` 标记，
页面内联脚本会按 data 标记重算台账并显示自检结果。

原始库自带的 149 个测试保持不变且全部通过；任务回归见
`test/mix-slip-test.js`（14 个用例）。

## 目录

- `src/mixSlip.js` — 条子数据、五档快照生成与台账计算（任务层）
- `src/mix-slip.js` — 同一模块的 kebab-case 入口别名
- `test/mix-slip-test.js` — 任务书全部数值与留档语义的回归测试
- `scripts/verify-mix-slip.js` — 命令行校验脚本
- `scripts/build-slip-board.js` — HTML 看板生成器
- `slip.html` / `index.html` — 生成的五档看板
