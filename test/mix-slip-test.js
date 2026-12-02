import assert from "node:assert";
import {it} from "vitest";
import {interpolate, interpolateNumber, interpolateString} from "d3-interpolate";
import {
  SLIP_TIMES,
  DEPARTURE_SLIP,
  FINALE_SLIP,
  CANONICAL_SLIPS,
  LABEL_NUMBERS,
  formatSideLabel,
  parseLabelNumber,
  buildSlips,
  createSlipInterpolator,
  snapshotSlip,
  slipLedger,
  adjacentDiffs
} from "../src/mixSlip.js";

// 任务书里的两张原稿与五档记录。所有数字都来自故事的逐档算术，
// 这里把它们固定成回归表；任何一档对不上都会让本文件失败。
const COLOR_TIERS = CANONICAL_SLIPS.map((slip) => slip.colors);
const HEIGHTS = CANONICAL_SLIPS.map((slip) => slip.height);
const LABELS = CANONICAL_SLIPS.map((slip) => slip.label);

it("两张原稿：出发稿是左 4 号，收场稿是右 16 号", () => {
  assert.deepStrictEqual(DEPARTURE_SLIP, {
    height: 9,
    colors: [20, 80, 40],
    label: "左4号"
  });
  assert.deepStrictEqual(FINALE_SLIP, {
    height: 45,
    colors: [200, 40, 20],
    label: "右16号"
  });
  assert.strictEqual(formatSideLabel("左", 4), "左4号");
  assert.strictEqual(formatSideLabel("右", 16), "右16号");
  assert.strictEqual(parseLabelNumber("右13号"), 13);
  assert.strictEqual(parseLabelNumber("左4号"), 4);
});

it("通用 interpolate 沿五档逐档给出故事里的五张条子", () => {
  const push = interpolate(DEPARTURE_SLIP, FINALE_SLIP);

  SLIP_TIMES.forEach((t, i) => {
    assert.deepStrictEqual(push(t), CANONICAL_SLIPS[i], `第 ${i + 1} 档 t=${t}`);
  });

  // 三格拆开走的结果与整对象一致：高度走数字，色块走逐通道线性，侧标走字符串模板。
  const heightMix = interpolateNumber(DEPARTURE_SLIP.height, FINALE_SLIP.height);
  const colorMix = interpolate(DEPARTURE_SLIP.colors, FINALE_SLIP.colors);
  const labelMix = interpolateString(DEPARTURE_SLIP.label, FINALE_SLIP.label);

  SLIP_TIMES.forEach((t, i) => {
    assert.strictEqual(heightMix(t), HEIGHTS[i]);
    assert.deepStrictEqual(colorMix(t), COLOR_TIERS[i]);
    assert.strictEqual(labelMix(t), LABELS[i]);
  });
});

it("条子一出去第一档就是右4号：左字只留在出发稿上", () => {
  const push = interpolate(DEPARTURE_SLIP, FINALE_SLIP);

  assert.strictEqual(push(0).label, "右4号");
  assert.strictEqual(push(0).height, 9);
  assert.deepStrictEqual(push(0).colors, [20, 80, 40]);

  // 把插值器一路推到收场之后，出发稿原文仍未被改写。
  for (const t of SLIP_TIMES) push(t);
  assert.strictEqual(DEPARTURE_SLIP.label, "左4号");
  assert.deepStrictEqual(DEPARTURE_SLIP.colors, [20, 80, 40]);
  assert.strictEqual(DEPARTURE_SLIP.height, 9);
  assert.strictEqual(FINALE_SLIP.label, "右16号");
});

it("五档侧标为右4、右7、右10、右13、右16，编号每档加 3", () => {
  assert.deepStrictEqual(LABELS, ["右4号", "右7号", "右10号", "右13号", "右16号"]);
  assert.deepStrictEqual(LABEL_NUMBERS, [4, 7, 10, 13, 16]);
  assert.deepStrictEqual(adjacentDiffs(LABEL_NUMBERS), [3, 3, 3, 3]);
  assert.strictEqual(3 * 4, 12);
  assert.strictEqual(16 - 4, 12);
  assert.ok(LABELS.every((label) => label.startsWith("右")));
  assert.ok(!LABELS.some((label) => label.startsWith("左")));
});

it("高度五档 9、18、27、36、45，每档加 9，四段合计 36", () => {
  assert.deepStrictEqual(HEIGHTS, [9, 18, 27, 36, 45]);
  assert.deepStrictEqual(adjacentDiffs(HEIGHTS), [9, 9, 9, 9]);
  assert.strictEqual(9 + 9 + 9 + 9, 36);
  assert.strictEqual(45 - 9, 36);
});

it("高度减侧标编号五档为 5、11、17、23、29，相邻多 6", () => {
  const gaps = HEIGHTS.map((height, i) => height - LABEL_NUMBERS[i]);
  assert.deepStrictEqual(gaps, [5, 11, 17, 23, 29]);
  assert.deepStrictEqual(adjacentDiffs(gaps), [6, 6, 6, 6]);
  assert.strictEqual(9 - 3, 6); // 高度每档多走 9，编号每档多走 3
});

it("色块三通道五档台账：红 +45、绿 -10、蓝 -5", () => {
  assert.deepStrictEqual(COLOR_TIERS, [
    [20, 80, 40],
    [65, 70, 35],
    [110, 60, 30],
    [155, 50, 25],
    [200, 40, 20]
  ]);

  const reds = COLOR_TIERS.map((c) => c[0]);
  const greens = COLOR_TIERS.map((c) => c[1]);
  const blues = COLOR_TIERS.map((c) => c[2]);

  assert.deepStrictEqual(reds, [20, 65, 110, 155, 200]);
  assert.deepStrictEqual(adjacentDiffs(reds), [45, 45, 45, 45]);
  assert.strictEqual(45 * 4, 180);
  assert.strictEqual(200 - 20, 180);

  assert.deepStrictEqual(greens, [80, 70, 60, 50, 40]);
  assert.deepStrictEqual(adjacentDiffs(greens), [-10, -10, -10, -10]);
  assert.strictEqual(80 - 40, 40);

  assert.deepStrictEqual(blues, [40, 35, 30, 25, 20]);
  assert.deepStrictEqual(adjacentDiffs(blues), [-5, -5, -5, -5]);
  assert.strictEqual(5 * 4, 20);
  assert.strictEqual(40 - 20, 20);
});

it("红减绿五档为 -60、-5、50、105、160，相邻都多 55", () => {
  const redMinusGreen = COLOR_TIERS.map(([red, green]) => red - green);
  assert.deepStrictEqual(redMinusGreen, [-60, -5, 50, 105, 160]);
  assert.deepStrictEqual(adjacentDiffs(redMinusGreen), [55, 55, 55, 55]);
  assert.strictEqual(45 + 10, 55); // 红每档 +45，绿每档 -10
  assert.strictEqual(20 - 80, -60);
  assert.strictEqual(110 - 60, 50); // 正中红已反超绿
  assert.strictEqual(200 - 40, 160);
});

it("正中第三张的三格都是两端平均", () => {
  const mid = CANONICAL_SLIPS[2];
  assert.strictEqual(mid.height, (9 + 45) / 2);
  assert.strictEqual(mid.height, 27);
  assert.strictEqual(LABEL_NUMBERS[2], (4 + 16) / 2);
  assert.strictEqual(LABEL_NUMBERS[2], 10);
  assert.deepStrictEqual(mid.colors, [
    (20 + 200) / 2,
    (80 + 40) / 2,
    (40 + 20) / 2
  ]);
  assert.deepStrictEqual(mid.colors, [110, 60, 30]);
  assert.strictEqual(mid.label, "右10号");
  assert.deepStrictEqual(interpolate(DEPARTURE_SLIP, FINALE_SLIP)(0.5), mid);
});

it("第二档红绿尚未换高低，第四档的几组差值与故事一致", () => {
  const second = CANONICAL_SLIPS[1];
  const fourth = CANONICAL_SLIPS[3];

  assert.strictEqual(second.colors[1] - second.colors[0], 5); // 绿 70 比红 65 多 5
  assert.strictEqual(CANONICAL_SLIPS[2].colors[0] - CANONICAL_SLIPS[2].colors[1], 50);
  assert.strictEqual(50 - -5, 55); // 从少 5 到多 50，中间隔 55

  assert.strictEqual(fourth.colors[0] - fourth.colors[1], 105); // 155 - 50
  assert.strictEqual(fourth.colors[1] - fourth.colors[2], 25);  // 50 - 25
  assert.strictEqual(fourth.height - parseLabelNumber(fourth.label), 23); // 36 - 13
});

it("直接映射共享插值器会让五张条子全部停在收场稿（要靠快照留档）", () => {
  const shared = interpolate(DEPARTURE_SLIP, FINALE_SLIP);
  const naive = SLIP_TIMES.map((t) => shared(t));

  // 库的对象/数组插值器复用同一结果缓冲：五个引用是同一张条子。
  assert.strictEqual(naive[0], naive[4]);
  assert.strictEqual(naive[0].colors, naive[4].colors);
  assert.deepStrictEqual(naive[0], CANONICAL_SLIPS[4]);
  assert.deepStrictEqual(naive[1], CANONICAL_SLIPS[4]);
});

it("buildSlips 产出五张各留各的独立条子，过后第一张仍是 9 / 右4号", () => {
  const slips = buildSlips();

  assert.deepStrictEqual(slips, CANONICAL_SLIPS);
  assert.strictEqual(slips.length, 5);
  assert.notStrictEqual(slips[0], slips[1]);
  assert.notStrictEqual(slips[0].colors, slips[1].colors);
  assert.strictEqual(new Set(slips).size, 5);
  assert.strictEqual(new Set(slips.map((slip) => slip.colors)).size, 5);

  // 留档之后，再用同一个插值器推到收场，也动不到已经留下的五张。
  const slipAt = createSlipInterpolator();
  assert.deepStrictEqual(slipAt(1), CANONICAL_SLIPS[4]);
  assert.deepStrictEqual(slips[0], CANONICAL_SLIPS[0]);
  assert.strictEqual(slips[0].height, 9);
  assert.strictEqual(slips[0].label, "右4号");
  assert.deepStrictEqual(slips[0].colors, [20, 80, 40]);

  // 改坏第一张快照不牵连其余四张。
  slips[0].height = 999;
  slips[0].colors[0] = 1;
  assert.strictEqual(slips[1].height, 18);
  assert.deepStrictEqual(slips[1].colors, [65, 70, 35]);
  assert.strictEqual(slips[4].label, "右16号");

  // snapshotSlip 是深一层的纯数据拷贝。
  const raw = interpolate(DEPARTURE_SLIP, FINALE_SLIP)(0.25);
  const copy = snapshotSlip(raw);
  assert.notStrictEqual(copy, raw);
  assert.notStrictEqual(copy.colors, raw.colors);
  assert.deepStrictEqual(copy, CANONICAL_SLIPS[1]);
});

it("buildSlips 支持自定义档位与自定义原稿，且 t=1 停在收场稿", () => {
  const endpoints = buildSlips(DEPARTURE_SLIP, FINALE_SLIP, [0, 1]);
  assert.deepStrictEqual(endpoints[0], CANONICAL_SLIPS[0]);
  assert.deepStrictEqual(endpoints[1], FINALE_SLIP);

  const custom = buildSlips(
    {height: 0, colors: [0, 0, 0], label: "左0号"},
    {height: 10, colors: [10, 20, 30], label: "右10号"},
    [0, 0.5, 1]
  );
  assert.deepStrictEqual(custom, [
    {height: 0, colors: [0, 0, 0], label: "右0号"},
    {height: 5, colors: [5, 10, 15], label: "右5号"},
    {height: 10, colors: [10, 20, 30], label: "右10号"}
  ]);
  // 自定义出发稿上的「左」同样不进入生成帧，原文保持不变。
  assert.strictEqual(DEPARTURE_SLIP.label, "左4号");
});

it("slipLedger 汇总的全部序列与故事台账逐项一致", () => {
  const ledger = slipLedger(CANONICAL_SLIPS);

  assert.deepStrictEqual(ledger.times, SLIP_TIMES);
  assert.deepStrictEqual(ledger.heights, [9, 18, 27, 36, 45]);
  assert.deepStrictEqual(ledger.labelNumbers, [4, 7, 10, 13, 16]);
  assert.deepStrictEqual(ledger.heightMinusLabels, [5, 11, 17, 23, 29]);
  assert.deepStrictEqual(ledger.colorTiers, COLOR_TIERS);
  assert.deepStrictEqual(ledger.reds, [20, 65, 110, 155, 200]);
  assert.deepStrictEqual(ledger.greens, [80, 70, 60, 50, 40]);
  assert.deepStrictEqual(ledger.blues, [40, 35, 30, 25, 20]);
  assert.deepStrictEqual(ledger.redMinusGreens, [-60, -5, 50, 105, 160]);
  assert.deepStrictEqual(ledger.greenMinusBlues, [40, 35, 30, 25, 20]);

  // 默认台账直接由 buildSlips 生成，和规范表同源。
  assert.deepStrictEqual(slipLedger().rows.map((row) => row.label), LABELS);
});
