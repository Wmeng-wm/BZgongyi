/* 挂轮计算器 —— 按编织机螺旋节距公式自行实现（不含任何第三方代码）
 *
 * 公式：
 *   节距 pitch = 周长 × 锭数 × 拨盘齿轮 × 码头输出齿轮 × A × C
 *              ÷ (4 × 上传动齿轮 × 蜗杆齿轮 × 牵引轮齿轮 × B × D)
 *   目数 mesh  = 12.7 × 锭数 / pitch
 *
 * 参数顺序 params = [周长, 锭数, 拨盘, 上传动, 蜗杆, 码头输出, 牵引轮]
 * 挂轮组合 combo = [A, B, C, D]
 *
 * 挂轮组合表不内置：由齿轮清单（设备实际拥有的齿数）自动枚举生成，
 * 按 A×C/(B×D) 约分去重，只保留每个传动比一个代表组合。
 */

/** 计算节距 mm */
export function calcPitch(params, combo) {
  const [circ, spindles, horn, drive, worm, dock, traction] = params;
  const [A, B, C, D] = combo;
  return (
    (circ * spindles * horn * dock * A * C) /
    (4 * drive * worm * traction * B * D)
  );
}

/** 计算目数 ppi */
export function calcMesh(spindles, pitch) {
  return (12.7 * spindles) / pitch;
}

function gcd(a, b) {
  while (b) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a;
}

/**
 * 由齿轮清单枚举全部挂轮组合，按传动比 A×C/(B×D) 精确去重（约分为分数键）。
 * @param {number[]} gearSet 设备实际拥有的齿轮齿数列表
 * @returns {number[][]} 代表组合数组
 */
export function buildCombinations(gearSet) {
  const seen = new Set();
  const combos = [];
  for (const A of gearSet) {
    for (const B of gearSet) {
      for (const C of gearSet) {
        for (const D of gearSet) {
          const num = A * C;
          const den = B * D;
          if (num <= 0 || den <= 0) continue;
          const g = gcd(num, den);
          const key = num / g + "/" + den / g;
          if (!seen.has(key)) {
            seen.add(key);
            combos.push([A, B, C, D]);
          }
        }
      }
    }
  }
  return combos;
}

/**
 * 在组合表中搜索最接近目标值的挂轮。
 * 按 pitch 或 mesh 排序，取最接近目标的一组为中心、前后共 count 组。
 * 传动比相同（浮点并列）的组合都标记 best = true。
 * @param {number[]} params 设备参数 [周长,锭数,拨盘,上传动,蜗杆,码头,牵引]
 * @param {number[][]} combos 组合表（buildCombinations 产物）
 * @param {"pitch"|"mesh"} mode 目标类型
 * @param {number} target 目标值
 * @param {number} count 返回条数（默认 7）
 */
export function findMatches(params, combos, mode, target, count = 7) {
  const rows = [];
  for (const combo of combos) {
    const pitch = calcPitch(params, combo);
    const mesh = calcMesh(params[1], pitch);
    if (
      !Number.isFinite(pitch) || pitch <= 0 ||
      !Number.isFinite(mesh) || mesh <= 0
    ) {
      continue; // 设备参数非法导致该组合不可算，跳过
    }
    const value = mode === "pitch" ? pitch : mesh;
    rows.push({ combo, pitch, mesh, deviation: value - target });
  }
  if (rows.length === 0) return [];

  const minDev = rows.reduce(
    (m, r) => Math.min(m, Math.abs(r.deviation)), Infinity,
  );
  for (const r of rows) {
    // 容忍浮点运算顺序造成的并列误差
    const tol =
      Number.EPSILON * Math.max(1, Math.abs(target), Math.abs(r.deviation)) * 8;
    r.best = Math.abs(Math.abs(r.deviation) - minDev) <= tol;
  }

  const sortKey = mode === "pitch" ? "pitch" : "mesh";
  rows.sort(
    (x, y) =>
      x[sortKey] - y[sortKey] ||
      x.combo[0] - y.combo[0] ||
      x.combo[1] - y.combo[1] ||
      x.combo[2] - y.combo[2] ||
      x.combo[3] - y.combo[3],
  );

  const bestIndex = rows.findIndex((r) => r.best);
  const start = Math.max(0, Math.min(bestIndex - 3, rows.length - count));
  return rows.slice(start, start + count);
}

/* ---- 机型预设（按你自己的设备填写；以下为占位示例） ----
 * preset 字段顺序与 params 相同：[周长mm, 锭数, 拨盘, 上传动, 蜗杆, 码头输出, 牵引轮]
 * editable 指定切换预设后哪些字段允许修改。
 */
export const MACHINE_PRESETS = {
  "我的机型A": {
    params: ["", "", 32, 32, 34, 1, 1], // 周长/锭数待填，其余按设备铭牌
    editable: [0, 1], // 允许编辑周长、锭数
  },
  custom: {
    params: ["", "", "", "", "", "", ""],
    editable: [0, 1, 2, 3, 4, 5, 6],
  },
};
