#!/usr/bin/env node
/**
 * verify-mix-slip.js —— 「推条子」任务书的命令行校验。
 *
 * 直接运行：node scripts/verify-mix-slip.js
 * 用 src/mixSlip.js 推出五张留档条子，逐档比对故事表与全部台账恒等式，
 * 全部通过时退出码 0，否则打印差异并以 1 退出。
 */
import assert from "node:assert/strict";
import {
  SLIP_TIMES,
  DEPARTURE_SLIP,
  FINALE_SLIP,
  CANONICAL_SLIPS,
  buildSlips,
  slipLedger,
  adjacentDiffs,
  parseLabelNumber
} from "../src/mixSlip.js";

let pass = 0;
function check(name, actual, expected) {
  try {
    assert.deepStrictEqual(actual, expected);
    pass += 1;
    console.log(`PASS  ${name}`);
  } catch {
    console.error(`FAIL  ${name}\n  实际=${JSON.stringify(actual)}\n  期望=${JSON.stringify(expected)}`);
    process.exitCode = 1;
  }
}

const slips = buildSlips();
const ledger = slipLedger(slips);

console.log("出发稿:", JSON.stringify(DEPARTURE_SLIP));
console.log("收场稿:", JSON.stringify(FINALE_SLIP));
console.log("\n五张留档条子（t =", SLIP_TIMES.join(", "), "）:");
slips.forEach((slip, i) => {
  console.log(
    `  第${i + 1}张 t=${SLIP_TIMES[i]}  高度=${slip.height}  ` +
    `色块=${slip.colors.join("、")}  侧标=${slip.label}`
  );
});
console.log("");

check("五张条子逐档等于故事表", slips, CANONICAL_SLIPS);
check("五张条子是五个独立引用", new Set(slips).size, 5);
check("五个色块数组是五个独立引用", new Set(slips.map((s) => s.colors)).size, 5);
check("过后第一张仍是 9 / 20,80,40 / 右4号", slips[0], CANONICAL_SLIPS[0]);
check("第一张出发稿的左字未被改写", DEPARTURE_SLIP.label, "左4号");
check("侧标编号序列", ledger.labelNumbers, [4, 7, 10, 13, 16]);
check("侧标编号每档 +3", adjacentDiffs(ledger.labelNumbers), [3, 3, 3, 3]);
check("高度序列", ledger.heights, [9, 18, 27, 36, 45]);
check("高度每档 +9", adjacentDiffs(ledger.heights), [9, 9, 9, 9]);
check("高度减侧标编号", ledger.heightMinusLabels, [5, 11, 17, 23, 29]);
check("色块五档", ledger.colorTiers, [
  [20, 80, 40],
  [65, 70, 35],
  [110, 60, 30],
  [155, 50, 25],
  [200, 40, 20]
]);
check("红每档 +45", adjacentDiffs(ledger.reds), [45, 45, 45, 45]);
check("绿每档 -10", adjacentDiffs(ledger.greens), [-10, -10, -10, -10]);
check("蓝每档 -5", adjacentDiffs(ledger.blues), [-5, -5, -5, -5]);
check("红减绿", ledger.redMinusGreens, [-60, -5, 50, 105, 160]);
check("红减绿相邻 +55", adjacentDiffs(ledger.redMinusGreens), [55, 55, 55, 55]);
check("正中为两端平均", CANONICAL_SLIPS[2], {
  height: 27,
  colors: [110, 60, 30],
  label: "右10号"
});
check("第四档 36-13=23", CANONICAL_SLIPS[3].height - parseLabelNumber(CANONICAL_SLIPS[3].label), 23);

if (process.exitCode) {
  console.error(`\n校验未通过（${pass} 项通过）`);
  process.exit(1);
}
console.log(`\n全部 ${pass} 项校验通过：五张条子各留各的，停在收场稿 ${JSON.stringify(FINALE_SLIP)}。`);
