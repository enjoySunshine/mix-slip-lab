#!/usr/bin/env node
/**
 * build-slip-board.js —— 由 src/mixSlip.js 的规范数据生成静态看板
 * slip.html 与 index.html（同一页）。页面上五张条子三格并排：
 * 高度、色块、侧标；并把任务书里的全部台账序列写成可检索的文本。
 *
 * 运行：node scripts/build-slip-board.js
 */
import {writeFileSync} from "node:fs";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";
import {
  SLIP_TIMES,
  DEPARTURE_SLIP,
  FINALE_SLIP,
  buildSlips,
  slipLedger,
  adjacentDiffs
} from "../src/mixSlip.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

const TIER_NAMES = ["第一档 · 出发", "第二档 · 四分之一", "第三档 · 正中", "第四档 · 四分之三", "第五档 · 收场"];
const STAGE_WORDS = ["出发", "四分之一", "一半", "四分之三", "收场"];

const slips = buildSlips();
const ledger = slipLedger(slips);

const esc = (value) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function swatches(colors) {
  const names = ["红", "绿", "蓝"];
  return colors.map((channel, i) =>
    `<span class="swatch" data-channel="${["r", "g", "b"][i]}" title="${names[i]} ${channel}">` +
    `<i style="background:rgb(${colors.join(",")})"></i><b>${channel}</b></span>`
  ).join("");
}

function slipCard(slip, i) {
  const rgb = slip.colors.join(",");
  return `
    <article class="slip" data-slip-tier="${i}" data-time="${SLIP_TIMES[i]}"
      data-height="${slip.height}" data-rgb="${rgb}" data-colors="${rgb}" data-label="${esc(slip.label)}">
      <header class="slip-head"><span class="tier-no">${i + 1}</span><span class="tier-name">${TIER_NAMES[i]}</span><span class="t">t=${SLIP_TIMES[i]}</span></header>
      <div class="cells">
        <div class="cell cell-height" data-slip-cell="height">
          <span class="cell-name">高度</span>
          <span class="cell-value height-value" data-height-text>${slip.height}</span>
        </div>
        <div class="cell cell-colors" data-slip-cell="colors">
          <span class="cell-name">色块</span>
          <span class="swatches">${swatches(slip.colors)}</span>
          <span class="cell-value colors-value" data-colors-text>${slip.colors.join("、")}</span>
        </div>
        <div class="cell cell-label" data-slip-cell="label">
          <span class="cell-name">侧标</span>
          <span class="cell-value label-value" data-label-text>${esc(slip.label)}</span>
        </div>
      </div>
    </article>`;
}

function draftCard(draft, kind, title, note) {
  const rgb = draft.colors.join(",");
  return `
    <article class="draft draft-${kind}" data-draft="${kind}" data-height="${draft.height}" data-rgb="${rgb}" data-label="${esc(draft.label)}">
      <header class="draft-head">${title}<small>${note}</small></header>
      <div class="draft-cells">
        <span><em>高度</em><strong>${draft.height}</strong></span>
        <span><em>色块</em><strong>${draft.colors.join("、")}</strong></span>
        <span><em>侧标</em><strong>${esc(draft.label)}</strong></span>
      </div>
    </article>`;
}

function seriesRow(label, values, diffs, diffNote) {
  return `<tr><th>${label}</th><td class="series">${values.join("、")}</td>` +
    `<td class="diffs">${diffs.join("、")}</td><td class="note">${diffNote}</td></tr>`;
}

const colorRows = ledger.colorTiers.map((colors, i) =>
  `<tr><th>第${i + 1}档（${STAGE_WORDS[i]}）</th><td>${colors[0]}</td><td>${colors[1]}</td><td>${colors[2]}</td>` +
  `<td>${colors[0] - colors[1]}</td></tr>`
).join("");

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>mix-slip-lab · 推条子五档看板</title>
<style>
  :root { --ink:#1f2430; --muted:#6b7280; --line:#d9dde7; --paper:#f6f7fb; --card:#ffffff; --accent:#2f6fed; }
  * { box-sizing: border-box; }
  body { margin:0; font-family: "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",system-ui,sans-serif; color:var(--ink); background:var(--paper); line-height:1.6; }
  .wrap { max-width:1180px; margin:0 auto; padding:32px 20px 64px; }
  h1 { font-size:28px; margin:0 0 6px; }
  .sub { color:var(--muted); margin:0 0 24px; }
  .drafts { display:grid; grid-template-columns:1fr auto 1fr; gap:14px; align-items:stretch; margin-bottom:28px; }
  .draft { background:var(--card); border:1px solid var(--line); border-radius:14px; padding:16px 18px; box-shadow:0 2px 10px rgba(31,36,48,.05); }
  .draft-departure { border-top:5px solid #8a6d3b; }
  .draft-finale { border-top:5px solid #b03a2e; }
  .draft-head { font-weight:700; font-size:17px; display:flex; flex-direction:column; }
  .draft-head small { font-weight:400; color:var(--muted); font-size:13px; }
  .draft-cells { display:flex; gap:18px; margin-top:10px; flex-wrap:wrap; }
  .draft-cells span { display:flex; flex-direction:column; }
  .draft-cells em { font-style:normal; color:var(--muted); font-size:12px; }
  .draft-cells strong { font-size:18px; }
  .push-arrow { display:flex; align-items:center; justify-content:center; font-size:30px; color:var(--accent); }
  .board { display:grid; grid-template-columns:repeat(5, minmax(0,1fr)); gap:14px; margin-bottom:34px; }
  .slip { background:var(--card); border:1px solid var(--line); border-radius:14px; overflow:hidden; box-shadow:0 2px 12px rgba(31,36,48,.06); display:flex; flex-direction:column; }
  .slip-head { display:flex; align-items:center; gap:8px; padding:10px 12px; background:#eef2ff; border-bottom:1px solid var(--line); font-size:13px; }
  .tier-no { width:22px; height:22px; border-radius:50%; background:var(--accent); color:#fff; display:inline-flex; align-items:center; justify-content:center; font-weight:700; font-size:13px; }
  .tier-name { font-weight:700; flex:1; }
  .t { color:var(--muted); font-variant-numeric:tabular-nums; }
  .cells { display:flex; flex-direction:column; }
  .cell { padding:12px; border-bottom:1px dashed var(--line); display:flex; flex-direction:column; gap:6px; }
  .cell:last-child { border-bottom:none; }
  .cell-name { font-size:12px; color:var(--muted); letter-spacing:2px; }
  .cell-value { font-size:22px; font-weight:700; font-variant-numeric:tabular-nums; }
  .cell-label .label-value { color:#0f5132; }
  .swatches { display:flex; gap:6px; align-items:center; }
  .swatch { display:inline-flex; align-items:center; gap:4px; font-size:12px; color:var(--muted); }
  .swatch i { width:26px; height:26px; border-radius:7px; display:inline-block; border:1px solid rgba(0,0,0,.12); }
  .colors-value { font-size:15px; font-weight:600; }
  section.ledger { background:var(--card); border:1px solid var(--line); border-radius:14px; padding:18px 20px; margin-bottom:22px; }
  section.ledger h2 { font-size:19px; margin:0 0 12px; }
  table { width:100%; border-collapse:collapse; font-size:14px; }
  th, td { border:1px solid var(--line); padding:7px 10px; text-align:center; font-variant-numeric:tabular-nums; }
  thead th { background:#f0f2f8; }
  .series-table th:first-child { width:170px; text-align:left; }
  .series { text-align:left; font-weight:600; }
  .diffs { color:var(--accent); }
  .note { text-align:left; color:var(--muted); font-size:13px; }
  .narrative { background:#fffdf5; border:1px solid #ead9a8; border-radius:14px; padding:18px 22px; }
  .narrative p { margin:8px 0; }
  .badge { display:inline-block; margin-left:10px; padding:2px 12px; border-radius:999px; font-size:13px; font-weight:700; }
  .badge.ok { background:#e6f4ea; color:#1e7d3a; }
  .badge.bad { background:#fdecea; color:#b03a2e; }
  footer { color:var(--muted); font-size:12px; margin-top:26px; text-align:center; }
  @media (max-width: 960px) { .board { grid-template-columns:repeat(2,1fr); } .drafts { grid-template-columns:1fr; } .push-arrow { transform:rotate(90deg); } }
</style>
</head>
<body>
<div class="wrap">
  <h1>mix-slip-lab · 把这张条子推出去</h1>
  <p class="sub">条子上三格并排：<strong>高度</strong>、<strong>色块</strong>（红、绿、蓝）、<strong>侧标</strong>。五档采样 t = 0、0.25、0.5、0.75、1。</p>

  <div class="drafts">
    ${draftCard(DEPARTURE_SLIP, "departure", "出发稿", "侧标写着「左」的原稿 —— 左这个字只留在这张稿上")}
    <div class="push-arrow" aria-hidden="true">→</div>
    ${draftCard(FINALE_SLIP, "finale", "收场稿", "条子收到这一格停住")}
  </div>

  <div class="board" id="board">
    ${slips.map(slipCard).join("\n")}
  </div>

  <section class="ledger">
    <h2>三格台账（每档的加减都对得上端点）<span id="check-badge" class="badge">校验中…</span></h2>
    <table class="series-table">
      <thead><tr><th>台账</th><th>五档读数</th><th>相邻差（四段）</th><th>恒等式</th></tr></thead>
      <tbody>
        ${seriesRow("高度", ledger.heights, adjacentDiffs(ledger.heights), "每档 +9；四段合计 36；45 − 9 = 36")}
        ${seriesRow("侧标编号", ledger.labelNumbers, adjacentDiffs(ledger.labelNumbers), "每档 +3；3 × 4 = 12；16 − 4 = 12")}
        ${seriesRow("高度 − 侧标编号", ledger.heightMinusLabels, adjacentDiffs(ledger.heightMinusLabels), "5、11、17、23、29；相邻都多 6（9 − 3 = 6）")}
        ${seriesRow("红 − 绿", ledger.redMinusGreens, adjacentDiffs(ledger.redMinusGreens), "−60、−5、50、105、160；相邻都多 55（45 + 10 = 55）")}
        ${seriesRow("绿 − 蓝", ledger.greenMinusBlues, adjacentDiffs(ledger.greenMinusBlues), "40、35、30、25、20；第四档 50 − 25 = 25")}
      </tbody>
    </table>
  </section>

  <section class="ledger">
    <h2>色块五档明细（顺序始终是红、绿、蓝；末列是红减绿）</h2>
    <table>
      <thead><tr><th>档位</th><th>红</th><th>绿</th><th>蓝</th><th>红 − 绿</th></tr></thead>
      <tbody>${colorRows}</tbody>
    </table>
    <p class="sub" style="margin:12px 0 0">
      红每档加 45：20、65、110、155、200（四段共 180，200 − 20 = 180）；
      绿每档减 10：80、70、60、50、40（四段共 40，80 − 40 = 40）；
      蓝每档减 5：40、35、30、25、20（5 × 4 = 20，40 − 20 = 20）。
    </p>
  </section>

  <section class="narrative">
    <h2 style="margin-top:0">任务书原样留档</h2>
    <p>五张条子要各留各的。第一张高度 9、色块 20、80、40、侧标右4号；第二张 18、65、70、35、右7号；第三张 27、110、60、30、右10号；第四张 36、155、50、25、右13号；第五张 45、200、40、20、右16号。</p>
    <p>过一会儿再看，第一张高度仍是 9，侧标仍是右4号。五张都变成 45 和右16号的时候，前四张就丢了。条子收到高度 45、色块 200、40、20、侧标右16号停住。</p>
    <p>第二档绿 70 还比红 65 多 5（70 − 65 = 5）；到正中红 110 比绿 60 多 50，红绿换了高低；从少 5 变成多 50，中间隔了 55（50 + 5 = 55）。第四档 155 − 50 = 105，绿 50 减蓝 25 等于 25，侧标数字 13 比高度 36 少 23（36 − 13 = 23）。</p>
    <p>正中这张是两端平均：27 =（9 + 45）÷ 2；侧标 10 =（4 + 16）÷ 2；红 110 =（20 + 200）÷ 2；绿 60 =（80 + 40）÷ 2；蓝 30 =（40 + 20）÷ 2。</p>
    <p><strong>左这个字只留在出发稿上。条子就停在收场这里。</strong></p>
  </section>

  <footer>mix-slip-lab · 基于 d3-interpolate 的 interpolate / interpolateNumber / interpolateString · 由 scripts/build-slip-board.js 生成</footer>
</div>

<script>
(function () {
  // 页面自检：直接从卡片的 data-* 标记重算五档台账，任一恒等式不成立就亮红。
  var badge = document.getElementById("check-badge");
  var cards = Array.prototype.slice.call(document.querySelectorAll("[data-slip-tier]"));
  var failures = [];
  function eq(name, actual, expected) {
    var a = JSON.stringify(actual), e = JSON.stringify(expected);
    if (a !== e) failures.push(name + " 实际=" + a + " 期望=" + e);
  }
  var heights = [], labels = [], rg = [];
  cards.forEach(function (card) {
    heights.push(Number(card.getAttribute("data-height")));
    var rgb = card.getAttribute("data-rgb").split(",").map(Number);
    var label = card.getAttribute("data-label");
    labels.push(Number((label.match(/\\d+/) || [0])[0]));
    rg.push(rgb[0] - rgb[1]);
  });
  eq("高度五档", heights, [9, 18, 27, 36, 45]);
  eq("侧标编号五档", labels, [4, 7, 10, 13, 16]);
  eq("红减绿五档", rg, [-60, -5, 50, 105, 160]);
  cards.forEach(function (card, i) {
    if (card.querySelector("[data-height-text]").textContent !== String(heights[i])) failures.push("高度文本不符第" + (i + 1) + "张");
    if (card.querySelector("[data-label-text]").textContent !== card.getAttribute("data-label")) failures.push("侧标文本不符第" + (i + 1) + "张");
  });
  if (failures.length) {
    badge.className = "badge bad";
    badge.textContent = "自检未通过：" + failures.length + " 项";
    console.error(failures);
  } else {
    badge.className = "badge ok";
    badge.textContent = "五档台账自检通过";
  }
})();
</script>
</body>
</html>
`;

writeFileSync(join(root, "slip.html"), html, "utf8");
writeFileSync(join(root, "index.html"), html, "utf8");
console.log("written slip.html and index.html (" + html.length + " bytes)");
