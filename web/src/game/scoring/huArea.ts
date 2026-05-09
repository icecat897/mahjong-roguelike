// 关底胡牌区结算：14 张胡型识别 + 13 张听牌识别 + 附加役（清/混一色）
//
// Slice 2 调整：
//   - 胡型倍率压扁（V0.4 ×4-6 → ×1.5-2.5），让即时分占总分 40-60%
//   - 接受 relicEffects（huFormBonus / extraBonus）
//   - 接受 blockedExtras（首领关禁用某些附加役）
//
// 形态（首切片 4 种）：
//   平胡 ×1.5、七对 ×2.0、对对胡 ×2.5、字一色 ×2.0
// 附加役：
//   清一色 ×1.5、混一色 ×1.3
// 判定层级：
//   成胡：取最高 [形态 × 附加役]，关底分 = 即时分 × 该倍率 × (1 + endgameBonus)
//   听牌：×1.2
//   未成型：×1.0

import type {
  Tile,
  TileId,
  HuAreaResult,
  HuFormName,
  HuExtra,
  HuExtraName,
  RelicEffects,
} from '../types';
import {
  HU_FORM_MULTIPLIER,
  HU_EXTRA_MULTIPLIER,
  TENPAI_MULTIPLIER,
  NONE_MULTIPLIER,
} from '../types';
import { tilesToCounts34, tileToIndex34, isSuited, suitedRank, tileSuit, isHonor, index34ToTile } from '../tiles';

// ============ 形态识别（公开供 progress.ts 复用） ============

export function isStdHu(counts: number[]): boolean {
  if (sumCounts(counts) !== 14) return false;
  const work = [...counts];
  for (let i = 0; i < 34; i++) {
    if (work[i] >= 2) {
      work[i] -= 2;
      const ok = canFormMelds(work, 4);
      work[i] += 2;
      if (ok) return true;
    }
  }
  return false;
}

export function isQiDui(counts: number[]): boolean {
  if (sumCounts(counts) !== 14) return false;
  let pairs = 0;
  for (const c of counts) {
    if (c === 0) continue;
    if (c === 2) pairs++;
    else return false;
  }
  return pairs === 7;
}

export function isDuiDuiHu(counts: number[]): boolean {
  if (sumCounts(counts) !== 14) return false;
  let pairs = 0;
  let triplets = 0;
  for (const c of counts) {
    if (c === 0) continue;
    if (c === 2) pairs++;
    else if (c === 3) triplets++;
    else return false;
  }
  return pairs === 1 && triplets === 4;
}

export function isZiYiSe(counts: number[]): boolean {
  for (let i = 0; i < 27; i++) if (counts[i] !== 0) return false;
  return isStdHu(counts) || isQiDui(counts);
}

export function detectQingYiSe(counts: number[]): boolean {
  const hasW = sliceHasAny(counts, 0, 9);
  const hasT = sliceHasAny(counts, 9, 18);
  const hasB = sliceHasAny(counts, 18, 27);
  const hasH = sliceHasAny(counts, 27, 34);
  if (hasH) return false;
  return [hasW, hasT, hasB].filter(Boolean).length === 1;
}

export function detectHunYiSe(counts: number[]): boolean {
  const hasW = sliceHasAny(counts, 0, 9);
  const hasT = sliceHasAny(counts, 9, 18);
  const hasB = sliceHasAny(counts, 18, 27);
  const hasH = sliceHasAny(counts, 27, 34);
  if (!hasH) return false;
  return [hasW, hasT, hasB].filter(Boolean).length === 1;
}

export function isTenpai(counts: number[]): boolean {
  if (sumCounts(counts) !== 13) return false;
  const work = [...counts];
  for (let i = 0; i < 34; i++) {
    if (work[i] >= 4) continue;
    work[i]++;
    const ok = isStdHu(work) || isQiDui(work) || isDuiDuiHu(work) || isZiYiSe(work);
    work[i]--;
    if (ok) return true;
  }
  return false;
}

export function canFormMelds(counts: number[], n: number): boolean {
  if (n === 0) {
    for (const c of counts) if (c !== 0) return false;
    return true;
  }
  let i = 0;
  while (i < 34 && counts[i] === 0) i++;
  if (i >= 34) return false;

  if (counts[i] >= 3) {
    counts[i] -= 3;
    const ok = canFormMelds(counts, n - 1);
    counts[i] += 3;
    if (ok) return true;
  }

  if (i < 27 && i % 9 <= 6 && counts[i + 1] >= 1 && counts[i + 2] >= 1) {
    counts[i]--;
    counts[i + 1]--;
    counts[i + 2]--;
    const ok = canFormMelds(counts, n - 1);
    counts[i]++;
    counts[i + 1]++;
    counts[i + 2]++;
    if (ok) return true;
  }

  return false;
}

// ============ Tile[]-aware 版本（识别灵犀印 / 化身印） ============

// 灵犀印：rank 浮动 ±1（仅数牌；字牌不浮动）
function effectiveTileIds(t: Tile): TileId[] {
  if (!isSuited(t.id)) return [t.id];
  if (!t.seals?.includes('lingxi')) return [t.id];
  const r = suitedRank(t.id);
  const suit = tileSuit(t.id);
  const prefix = suit === 'wan' ? 'W' : suit === 'tong' ? 'T' : 'B';
  const out: TileId[] = [];
  for (const x of [r - 1, r, r + 1]) {
    if (x >= 1 && x <= 9) out.push(`${prefix}${x}` as TileId);
  }
  return out;
}

function idsToCounts34(ids: TileId[]): number[] {
  const c = new Array<number>(34).fill(0);
  for (const id of ids) c[tileToIndex34(id)]++;
  return c;
}

// 枚举每张灵犀牌的解释；对每种 id 组合调一次 callback；任一为 true 即返 true
function anyLingxiInterp(huArea: Tile[], cb: (counts: number[]) => boolean): boolean {
  const lingxi: Tile[] = [];
  const fixedIds: TileId[] = [];
  for (const t of huArea) {
    if (isSuited(t.id) && t.seals?.includes('lingxi')) lingxi.push(t);
    else fixedIds.push(t.id);
  }
  if (lingxi.length === 0) return cb(idsToCounts34(fixedIds));

  const choices: TileId[][] = lingxi.map(effectiveTileIds);
  const chosen: TileId[] = new Array(lingxi.length);
  function dfs(i: number): boolean {
    if (i === lingxi.length) {
      return cb(idsToCounts34([...fixedIds, ...chosen]));
    }
    for (const id of choices[i]) {
      chosen[i] = id;
      if (dfs(i + 1)) return true;
    }
    return false;
  }
  return dfs(0);
}

export function isStdHuTiles(huArea: Tile[]): boolean {
  if (huArea.length !== 14) return false;
  return anyLingxiInterp(huArea, isStdHu);
}

export function isQiDuiTiles(huArea: Tile[]): boolean {
  if (huArea.length !== 14) return false;
  return anyLingxiInterp(huArea, isQiDui);
}

export function isDuiDuiHuTiles(huArea: Tile[]): boolean {
  if (huArea.length !== 14) return false;
  return anyLingxiInterp(huArea, isDuiDuiHu);
}

export function isZiYiSeTiles(huArea: Tile[]): boolean {
  if (huArea.length !== 14) return false;
  // 字一色：化身不充当字牌；灵犀只对数牌浮动 → 灵犀牌仍是数牌污染
  // 直接走原 counts 判定即可
  return isZiYiSe(tilesToCounts34(huArea));
}

// 听牌：13 张 + 待摸 1 张 → 任一胡型
export function isTenpaiTiles(huArea: Tile[]): boolean {
  if (huArea.length !== 13) return false;
  for (let idx = 0; idx < 34; idx++) {
    const drawId = index34ToTile(idx);
    // 待摸的牌就是普通牌（无印记）
    const candidate: Tile[] = [...huArea, { id: drawId, uid: `__try_${idx}` }];
    const hit = anyLingxiInterp(candidate, c => isStdHu(c) || isQiDui(c) || isDuiDuiHu(c) || isZiYiSe(c));
    if (hit) return true;
  }
  return false;
}

// 化身印：此牌花色视为百搭（仅数牌花色，不充当字牌）
export function detectQingYiSeTiles(huArea: Tile[]): boolean {
  const nonMorph = huArea.filter(t => !(t.seals?.includes('morph')));
  // 不能含字牌（化身不充字）
  if (nonMorph.some(t => isHonor(t.id))) return false;
  // 数牌花色 ≤ 1 种（化身可贴入任意数牌花色）
  const suits = new Set<string>();
  for (const t of nonMorph) {
    if (isSuited(t.id)) suits.add(tileSuit(t.id));
  }
  return suits.size <= 1;
}

export function detectHunYiSeTiles(huArea: Tile[]): boolean {
  const nonMorph = huArea.filter(t => !(t.seals?.includes('morph')));
  // 必须有字牌（化身不充字，所以字牌只能由真字牌承担）
  if (!nonMorph.some(t => isHonor(t.id))) return false;
  // 非化身数牌只能一种花色
  const suits = new Set<string>();
  for (const t of nonMorph) {
    if (isSuited(t.id)) suits.add(tileSuit(t.id));
  }
  return suits.size <= 1;
}

// ============ 主入口：关底结算 ============

export function evaluateHuAreaScore(
  huArea: Tile[],
  immediateAccumulated: number,
  endgameBonus: number,
  relicEffects?: RelicEffects,
  blockedExtras: HuExtraName[] = [],
): HuAreaResult {
  const counts = tilesToCounts34(huArea);
  const total = sumCounts(counts);
  const blockedSet = new Set(blockedExtras);

  // 应用奇物加成的形态倍率
  const formMultOf = (name: HuFormName): number =>
    HU_FORM_MULTIPLIER[name] + (relicEffects?.huFormBonus?.[name] ?? 0);
  const extraMultOf = (name: HuExtraName): number =>
    HU_EXTRA_MULTIPLIER[name] + (relicEffects?.extraBonus?.[name] ?? 0);

  // 14 张：成胡检测（Tile[]-aware：识别灵犀印 / 化身印）
  if (total === 14) {
    type FormCheck = { name: HuFormName; mult: number };
    const checks: FormCheck[] = [];
    if (isZiYiSeTiles(huArea)) checks.push({ name: '字一色', mult: formMultOf('字一色') });
    if (isDuiDuiHuTiles(huArea)) checks.push({ name: '对对胡', mult: formMultOf('对对胡') });
    if (isQiDuiTiles(huArea)) checks.push({ name: '七对', mult: formMultOf('七对') });
    if (isStdHuTiles(huArea)) checks.push({ name: '平胡', mult: formMultOf('平胡') });

    if (checks.length > 0) {
      checks.sort((a, b) => b.mult - a.mult);
      const best = checks[0];

      // 附加役（首领禁用的过滤掉）
      const extras: HuExtra[] = [];
      if (detectQingYiSeTiles(huArea) && !blockedSet.has('清一色')) {
        extras.push({ name: '清一色', multiplier: extraMultOf('清一色') });
      } else if (detectHunYiSeTiles(huArea) && !blockedSet.has('混一色')) {
        extras.push({ name: '混一色', multiplier: extraMultOf('混一色') });
      }

      const extraMult = extras.reduce((m, e) => m * e.multiplier, 1);
      const finalMultiplier = best.mult * extraMult * (1 + endgameBonus);
      const finalScore = immediateAccumulated * finalMultiplier;

      const description =
        `成胡：${best.name}` +
        (extras.length > 0 ? ' + ' + extras.map(e => e.name).join(' + ') : '');

      return {
        status: 'won',
        bestForm: best.name,
        formMultiplier: best.mult,
        extras,
        baseFromImmediate: immediateAccumulated,
        endgameBonus,
        finalScore: Math.round(finalScore * 100) / 100,
        description,
      };
    }
  }

  // 13 张：听牌（Tile[]-aware：识别灵犀印）
  if (total === 13 && isTenpaiTiles(huArea)) {
    const tenpaiMult = TENPAI_MULTIPLIER + (relicEffects?.tenpaiBonusDelta ?? 0);
    const finalMultiplier = tenpaiMult * (1 + endgameBonus);
    const finalScore = immediateAccumulated * finalMultiplier;
    return {
      status: 'tenpai',
      formMultiplier: tenpaiMult,
      extras: [],
      baseFromImmediate: immediateAccumulated,
      endgameBonus,
      finalScore: Math.round(finalScore * 100) / 100,
      description: '听牌',
    };
  }

  // 未成型
  const finalMultiplier = NONE_MULTIPLIER * (1 + endgameBonus);
  const finalScore = immediateAccumulated * finalMultiplier;
  const desc = total === 0
    ? '未成型（胡牌区为空）'
    : total < 14
      ? `未成型（差 ${14 - total} 张）`
      : '未成型';
  return {
    status: 'none',
    formMultiplier: NONE_MULTIPLIER,
    extras: [],
    baseFromImmediate: immediateAccumulated,
    endgameBonus,
    finalScore: Math.round(finalScore * 100) / 100,
    description: desc,
  };
}

// ============ 工具 ============

function sumCounts(counts: number[]): number {
  let s = 0;
  for (const c of counts) s += c;
  return s;
}

function sliceHasAny(counts: number[], from: number, to: number): boolean {
  for (let i = from; i < to; i++) if (counts[i] > 0) return true;
  return false;
}
