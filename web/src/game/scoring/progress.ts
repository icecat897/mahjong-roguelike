// 形态进度跟踪：实时计算胡牌区距各胡型差几张，给 UI 进度面板用
//
// V0.4 设计文档示例：
//   平胡    [■■■□] 3/4 面子  [□] 0/1 雀头
//   七对    [■■■■■□□] 5/7 对子
//   清一色  [■■■■■■■■■■■■□□] 12/14 同色
//
// 这里把 current/target 标准化（平胡/对对胡 = 5，七对 = 7，整体类 = 14），
// UI 自己渲染进度条样式。

import type { Tile, HuExtraName } from '../types';
import { tilesToCounts34 } from '../tiles';

export type FormProgressName =
  | '平胡'
  | '七对'
  | '对对胡'
  | '字一色'
  | '清一色'
  | '混一色';

export type FormProgress = {
  form: FormProgressName;
  current: number;
  target: number;
  description: string;
  blocked?: boolean;        // 首领关禁用的役（仅显示提示）
};

export function evaluateProgress(
  huArea: Tile[],
  blockedExtras: HuExtraName[] = [],
): FormProgress[] {
  const counts = tilesToCounts34(huArea);
  const blocked = new Set(blockedExtras);
  const list: FormProgress[] = [
    progressPingHu(counts),
    progressDuiDuiHu(counts),
    progressQiDui(counts),
    progressQingYiSe(counts),
    progressHunYiSe(counts),
    progressZiYiSe(counts),
  ];
  // 标注被禁用的附加役
  return list.map(p => {
    if (p.form === '清一色' && blocked.has('清一色')) return { ...p, blocked: true };
    if (p.form === '混一色' && blocked.has('混一色')) return { ...p, blocked: true };
    return p;
  });
}

// ---------- 平胡：4 面子 + 1 雀头（target = 5） ----------
function progressPingHu(counts: number[]): FormProgress {
  // 尝试每个对子做雀头，找剩余最多面子的方案
  let bestMelds = 0;
  let hasPair = false;

  for (let i = 0; i < 34; i++) {
    if (counts[i] >= 2) {
      counts[i] -= 2;
      const m = maxMelds([...counts], 4);
      counts[i] += 2;
      if (m > bestMelds) {
        bestMelds = m;
        hasPair = true;
      } else if (m === bestMelds && !hasPair) {
        hasPair = true;
      }
    }
  }
  // 没有雀头候选时，纯算面子上限
  const noPairMelds = maxMelds([...counts], 4);
  if (noPairMelds > bestMelds) {
    bestMelds = noPairMelds;
    hasPair = false;
  }

  const meldsCapped = Math.min(bestMelds, 4);
  const pairFlag = hasPair ? 1 : 0;
  return {
    form: '平胡',
    current: meldsCapped + pairFlag,
    target: 5,
    description: `${meldsCapped}/4 面子 ${pairFlag}/1 雀头`,
  };
}

// ---------- 对对胡：4 刻子 + 1 雀头（target = 5） ----------
function progressDuiDuiHu(counts: number[]): FormProgress {
  const work = [...counts];
  let triplets = 0;
  for (let i = 0; i < 34 && triplets < 4; i++) {
    if (work[i] >= 3) {
      work[i] -= 3;
      triplets++;
    }
  }
  // 雀头：剩下任何 ≥2 的牌
  let pair = 0;
  for (let i = 0; i < 34; i++) {
    if (work[i] >= 2) {
      pair = 1;
      break;
    }
  }
  return {
    form: '对对胡',
    current: triplets + pair,
    target: 5,
    description: `${triplets}/4 刻子 ${pair}/1 雀头`,
  };
}

// ---------- 七对：7 组 distinct 对子 ----------
function progressQiDui(counts: number[]): FormProgress {
  let pairs = 0;
  for (const c of counts) if (c >= 2) pairs++;
  const capped = Math.min(pairs, 7);
  return {
    form: '七对',
    current: capped,
    target: 7,
    description: `${capped}/7 对子`,
  };
}

// ---------- 字一色：14 张全字 ----------
function progressZiYiSe(counts: number[]): FormProgress {
  let honor = 0;
  for (let i = 27; i < 34; i++) honor += counts[i];
  let suited = 0;
  for (let i = 0; i < 27; i++) suited += counts[i];
  const valid = suited === 0;
  const current = valid ? Math.min(honor, 14) : 0;
  return {
    form: '字一色',
    current,
    target: 14,
    description: valid
      ? `${honor}/14 字牌`
      : `数牌 ${suited} 张污染`,
  };
}

// ---------- 清一色：14 张同一花色，无字牌 ----------
function progressQingYiSe(counts: number[]): FormProgress {
  const wan = sliceSum(counts, 0, 9);
  const tong = sliceSum(counts, 9, 18);
  const tiao = sliceSum(counts, 18, 27);
  const honor = sliceSum(counts, 27, 34);

  const dom = Math.max(wan, tong, tiao);
  const otherSuits = wan + tong + tiao - dom;
  const valid = honor === 0 && otherSuits === 0;
  const current = valid ? Math.min(dom, 14) : 0;
  const description = honor > 0
    ? `字牌 ${honor} 张污染`
    : otherSuits > 0
      ? `${otherSuits} 张异色污染`
      : `${dom}/14 同色`;
  return {
    form: '清一色',
    current,
    target: 14,
    description,
  };
}

// ---------- 混一色：14 张单一花色 + 字牌 ----------
function progressHunYiSe(counts: number[]): FormProgress {
  const wan = sliceSum(counts, 0, 9);
  const tong = sliceSum(counts, 9, 18);
  const tiao = sliceSum(counts, 18, 27);
  const honor = sliceSum(counts, 27, 34);

  const dom = Math.max(wan, tong, tiao);
  const otherSuits = wan + tong + tiao - dom;
  const valid = otherSuits === 0;
  const current = valid ? Math.min(dom + honor, 14) : 0;
  const description = otherSuits > 0
    ? `${otherSuits} 张异色污染`
    : `${dom} 同色 + ${honor} 字 = ${dom + honor}/14`;
  return {
    form: '混一色',
    current,
    target: 14,
    description,
  };
}

// ---------- 工具 ----------

function sliceSum(counts: number[], from: number, to: number): number {
  let s = 0;
  for (let i = from; i < to; i++) s += counts[i];
  return s;
}

// 找剩余 counts 最多能拆出几个面子（≤ cap，cap 用于早停）
// counts 会被 mutate 但调用前后保持一致
function maxMelds(counts: number[], cap: number): number {
  return go(counts, 0, cap);

  function go(c: number[], current: number, capInner: number): number {
    if (current >= capInner) return capInner;

    let i = 0;
    while (i < 34 && c[i] === 0) i++;
    if (i >= 34) return current;

    let best = current;

    // 刻子
    if (c[i] >= 3) {
      c[i] -= 3;
      best = Math.max(best, go(c, current + 1, capInner));
      c[i] += 3;
      if (best >= capInner) return capInner;
    }

    // 顺子（数牌且 i%9 ≤ 6）
    if (i < 27 && i % 9 <= 6 && c[i + 1] >= 1 && c[i + 2] >= 1) {
      c[i]--;
      c[i + 1]--;
      c[i + 2]--;
      best = Math.max(best, go(c, current + 1, capInner));
      c[i]++;
      c[i + 1]++;
      c[i + 2]++;
      if (best >= capInner) return capInner;
    }

    // 跳过这张牌（作为单张或留给雀头）
    c[i]--;
    best = Math.max(best, go(c, current, capInner));
    c[i]++;

    return best;
  }
}
