// 挂轮计算逻辑自测：公式对齐原站实测值 + 组合生成 + 搜索行为
import { calcPitch, calcMesh, buildCombinations, findMatches } from "./gear-calc.js";

let failed = 0;
function assert(cond, msg) {
  if (cond) console.log("PASS", msg);
  else { console.error("FAIL", msg); failed++; }
}
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

// 1. 公式对齐原站实测（90-8T 预设, A=43 B=19 C=45 D=46 → 原站显示 19.008 / 5.345）
const params90 = [129.74, 8, 36, 32, 34, 1, 1];
const p = calcPitch(params90, [43, 19, 45, 46]);
const m = calcMesh(8, p);
assert(near(+p.toFixed(3), 19.008), `节距 ${p.toFixed(3)} == 原站 19.008`);
assert(near(+m.toFixed(3), 5.345), `目数 ${m.toFixed(3)} == 原站 5.345`);

// 2. 第二组交叉验证（A=42 B=19 C=45 D=46）
const p2 = calcPitch(params90, [42, 19, 45, 46]);
console.log("组合 42/19/45/46 →", p2.toFixed(3), "mm,", calcMesh(8, p2).toFixed(3), "ppi");

// 3. 组合枚举与去重：14 齿清单 → 14^4 枚举，传动比去重
const gearSet = [20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 42, 44, 46];
const t0 = Date.now();
const combos = buildCombinations(gearSet);
console.log(`齿轮 ${gearSet.length} 种 → 枚举 ${gearSet.length ** 4} → 去重后 ${combos.length} 组 (${Date.now() - t0}ms)`);
assert(combos.length > 0 && combos.length <= gearSet.length ** 4, "组合数量合理");
// 去重正确性：任意两组的传动比不同
const ratios = new Set(
  combos.map(([A, B, C, D]) => {
    const g = ((A * C) * (B * D)) / (A * C + B * D); // 无需精确，直接用分数字符串
    return `${A * C}/${B * D}`;
  }),
);
assert(ratios.size === combos.length, `传动比唯一性 ${ratios.size} == ${combos.length}`);

// 4. 搜索：目标节距 19mm（参数同上），应返回 7 组且第一最优在窗口内
const rows = findMatches(params90, combos, "pitch", 19, 7);
assert(rows.length === 7, `返回 ${rows.length} 组 == 7`);
const bestRows = rows.filter((r) => r.best);
assert(bestRows.length >= 1, "含最优标记");
const best = bestRows[0];
assert(near(Math.abs(best.deviation), Math.min(...rows.map((r) => Math.abs(r.deviation)))), "最优偏差为窗口内最小（并列）");
console.log("最优组合:", best.combo.join("/"), "→", best.pitch.toFixed(3), "mm,", best.mesh.toFixed(3), "ppi");

// 5. 目数模式 + 参数非法时行为
const rowsMesh = findMatches(params90, combos, "mesh", 5.3, 7);
assert(rowsMesh.length === 7, "目数模式正常返回");
assert(findMatches([0, 8, 36, 32, 34, 1, 1], combos, "pitch", 19, 7).length === 0, "非法参数返回空");

console.log(failed ? `\n${failed} 项失败` : "\n全部通过");
process.exit(failed ? 1 : 0);
