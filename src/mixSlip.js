import interpolate from "./value.js";

/**
 * mixSlip.js —— 「推条子」五档混色记录。
 *
 * 一张条子上三格并排：高度（数字）、色块（红、绿、蓝三个数字）、
 * 侧标（方向字 + 编号 + “号”，例如出发稿的 `左4号`）。
 *
 * 出发稿（a）：高度 9，色块 [20, 80, 40]，侧标 `左4号`。
 * 收场稿（b）：高度 45，色块 [200, 40, 20]，侧标 `右16号`。
 *
 * 沿 t = 0、1/4、1/2、3/4、1 五档推动，库的通用 `interpolate`
 * 会分别选到数字、普通数字数组（逐通道线性）和字符串模板插值：
 *
 *   高度  9  18  27  36  45      每档 +9
 *   红   20  65 110 155 200      每档 +45
 *   绿   80  70  60  50  40      每档 -10
 *   蓝   40  35  30  25  20      每档 -5
 *   侧标 右4号 右7号 右10号 右13号 右16号   数字每档 +3
 *
 * 字符串插值的非数字文字取自收场稿 b，所以第一档 t=0 时数字虽还是
 * 出发稿的 4，方向字已经是收场稿的「右」：`右4号`。「左」这个字
 * 只保留在从未被改写的出发稿 `DEPARTURE_SLIP.label` 上。
 *
 * 注意：`interpolateObject` / `genericArray` 返回的插值器每次调用都
 * 复用同一个结果对象（及其内部数组）。若把 `TIMES.map(t => interp(t))`
 * 的五个引用直接留档，五张条子会指向同一块内存，最后全部停在收场稿
 * （45 / 200,40,20 / 右16号），前四张就丢了。本模块的 `buildSlips`
 * 在每一档立即拍平成独立快照，保证五张条子各留各的，过后再看第一张
 * 仍是 9 / 20,80,40 / 右4号。
 */

/** 五档采样位置：出发、四分之一、正中、四分之三、收场。 */
export const SLIP_TIMES = [0, 0.25, 0.5, 0.75, 1];

/** 侧标结尾字。 */
export const LABEL_SUFFIX = "号";

/** 出发稿（第一稿）：侧标是唯一写着「左」的条子。 */
export const DEPARTURE_SLIP = {
  height: 9,
  colors: [20, 80, 40],
  label: "左4号"
};

/** 收场稿（最后一稿）：条子收到这一档停住。 */
export const FINALE_SLIP = {
  height: 45,
  colors: [200, 40, 20],
  label: "右16号"
};

/**
 * 故事里逐档点名的五张条子（也是 `buildSlips()` 的规范结果）。
 * 第一档是混合读数：高度与色块取自出发稿，侧标模板取自收场稿。
 */
export const CANONICAL_SLIPS = [
  {height: 9, colors: [20, 80, 40], label: "右4号"},
  {height: 18, colors: [65, 70, 35], label: "右7号"},
  {height: 27, colors: [110, 60, 30], label: "右10号"},
  {height: 36, colors: [155, 50, 25], label: "右13号"},
  {height: 45, colors: [200, 40, 20], label: "右16号"}
];

/** 五档侧标里的编号：4、7、10、13、16。 */
export const LABEL_NUMBERS = CANONICAL_SLIPS.map((slip) => parseLabelNumber(slip.label));

/** 把方向字与编号拼成侧标，例如 `formatSideLabel("右", 16)` -> `"右16号"`。 */
export function formatSideLabel(direction, number, suffix = LABEL_SUFFIX) {
  return `${direction}${number}${suffix}`;
}

/** 取出侧标中的编号数字，例如 `"右13号"` -> `13`；没有数字时返回 `null`。 */
export function parseLabelNumber(label) {
  const match = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/.exec(String(label));
  return match ? Number(match[0]) : null;
}

/**
 * 把一档条子拍平成独立的纯数据快照：外层对象与 `colors` 数组都新分配，
 * 字符串本就不可变。后续插值器再复用内部缓冲也不会改写这张留档。
 */
export function snapshotSlip(slip) {
  return {
    height: slip.height,
    colors: Array.isArray(slip.colors) ? slip.colors.slice() : slip.colors,
    label: slip.label
  };
}

/** `snapshotSlip` 的语义别名。 */
export const cloneSlip = snapshotSlip;

/**
 * 构造一个条子插值器：`slipAt(t)` 每次都返回一张全新的、可长期留档的
 * 条子快照，而不是库内部复用的结果对象。
 *
 * @param {object} [departure] 出发稿，默认 {@link DEPARTURE_SLIP}
 * @param {object} [finale] 收场稿，默认 {@link FINALE_SLIP}
 * @returns {(t: number) => {height: number, colors: number[], label: string}}
 */
export function createSlipInterpolator(departure = DEPARTURE_SLIP, finale = FINALE_SLIP) {
  const frame = interpolate(departure, finale);
  return function slipAt(t) {
    return snapshotSlip(frame(t));
  };
}

/** `createSlipInterpolator` 的语义别名。 */
export const interpolateSlip = createSlipInterpolator;

/**
 * 按给定档位（默认五档 `SLIP_TIMES`）推出一组各自独立的条子。
 * 返回数组里的每张条子、每个色块数组都是不同引用；事后继续推动插值器
 * 或改动其它条子，都不会让已留档的前四张变成收场稿。
 *
 * @param {object} [departure] 出发稿
 * @param {object} [finale] 收场稿
 * @param {number[]} [times] 采样档位
 * @returns {Array<{height: number, colors: number[], label: string}>}
 */
export function buildSlips(departure = DEPARTURE_SLIP, finale = FINALE_SLIP, times = SLIP_TIMES) {
  const slipAt = createSlipInterpolator(departure, finale);
  return times.map((t) => slipAt(t));
}

/** 「把这张条子推出去」：`pushSlips` 即生成五张留档条子。 */
export const pushSlips = buildSlips;

/**
 * 给一组条子（默认规范五张）算故事里的全部台账恒等式：
 * 高度序列、侧标编号、高度减编号、三通道序列、红减绿、绿减蓝等。
 * 行对象 `rows` 逐档保留原始三格与派生差值，便于页面与校验脚本复用。
 */
export function slipLedger(slips = buildSlips()) {
  const count = slips.length;
  const times = SLIP_TIMES.slice(0, count);
  const rows = slips.map((slip, tier) => {
    const [red, green, blue] = slip.colors;
    const labelNumber = parseLabelNumber(slip.label);
    return {
      tier,
      t: times[tier] == null ? tier / Math.max(1, count - 1) : times[tier],
      height: slip.height,
      colors: slip.colors.slice(),
      red,
      green,
      blue,
      label: slip.label,
      labelNumber,
      heightMinusLabel: slip.height - labelNumber,
      redMinusGreen: red - green,
      greenMinusBlue: green - blue
    };
  });

  const pick = (key) => rows.map((row) => row[key]);
  return {
    times,
    rows,
    heights: pick("height"),
    labelNumbers: pick("labelNumber"),
    heightMinusLabels: pick("heightMinusLabel"),
    colorTiers: rows.map((row) => [row.red, row.green, row.blue]),
    reds: pick("red"),
    greens: pick("green"),
    blues: pick("blue"),
    redMinusGreens: pick("redMinusGreen"),
    greenMinusBlues: pick("greenMinusBlue")
  };
}

/** 相邻档位差值序列（故事里的“每档加/减多少”）。 */
export function adjacentDiffs(values) {
  return values.slice(1).map((value, i) => value - values[i]);
}
