// 即时分计算（每手出牌结束立即结算）
//
// 公式：本手得分 = (底分总和 + 牌型分) × 本手倍率 × 即时分倍率
//   - 底分：数牌 1 / 字牌 2，每张相加；奇物可加成；本手 buff 可指定花色 / 字牌翻倍 / 单张 ×N
//   - 牌型分：来自 components.ts，含组件分 + 复合奖励 + 手牌特征（奇物 patternBonus 与本手 buff）
//   - 本手倍率：1 + 连击数 × (0.1 + 奇物 comboBonusDelta) + 本手 buff addComboMult
//   - 即时分倍率：奇物 immediateMultiplier × 本手 buff multTotal（默认 1）

import type { Tile, ImmediateBreakdown, RelicEffects, HandBuff } from '../types';
import { CONFIG } from '../types';
import { tileBaseScore, isHonor, tileSuit } from '../tiles';
import { evaluateComponents } from './components';

export type ImmediateResult = {
  breakdown: ImmediateBreakdown;
  newCombo: number;
  hit: boolean;
};

export function evaluateImmediateScore(
  played: Tile[],
  prevCombo: number,
  relicEffects?: RelicEffects,
  handBuffs?: HandBuff[],
): ImmediateResult {
  if (played.length === 0) {
    return {
      breakdown: {
        baseScore: 0,
        patternScore: 0,
        multiplier: 1,
        total: 0,
        components: [],
      },
      newCombo: 0,
      hit: false,
    };
  }

  const buffs = handBuffs ?? [];

  // ---- 底分阶段 ----
  const suitedBonus = relicEffects?.baseScoreBonus?.suited ?? 0;
  const honorBonus = relicEffects?.baseScoreBonus?.honor ?? 0;
  const wanBonus = relicEffects?.baseScoreBonus?.wan ?? 0;
  const tongBonus = relicEffects?.baseScoreBonus?.tong ?? 0;
  const tiaoBonus = relicEffects?.baseScoreBonus?.tiao ?? 0;
  const flatBonus = relicEffects?.baseScoreBonus?.flat ?? 0;

  // 收集本手 buff（底分相关）
  const suitBaseBonus: Record<'wan' | 'tong' | 'tiao', number> = { wan: 0, tong: 0, tiao: 0 };
  let honorDouble = false;
  const tileMults: Record<string, number> = {};
  let addBaseFlat = 0;
  for (const b of buffs) {
    if (b.kind === 'suitBaseBonus') suitBaseBonus[b.suit] += b.amount;
    else if (b.kind === 'honorBaseDouble') honorDouble = true;
    else if (b.kind === 'tileBaseMult') tileMults[b.uid] = (tileMults[b.uid] ?? 1) * b.factor;
    else if (b.kind === 'addBaseScore') addBaseFlat += b.amount;
  }

  let baseScore = 0;
  for (const t of played) {
    let v = tileBaseScore(t.id);
    if (isHonor(t.id)) {
      v += honorBonus;
      if (honorDouble) v *= 2;
    } else {
      v += suitedBonus;
      const suit = tileSuit(t.id);
      if (suit === 'wan') v += wanBonus;
      else if (suit === 'tong') v += tongBonus;
      else if (suit === 'tiao') v += tiaoBonus;
      if (suit === 'wan' || suit === 'tong' || suit === 'tiao') {
        v += suitBaseBonus[suit];
      }
    }
    if (tileMults[t.uid]) v *= tileMults[t.uid];

    // ---- 印记（底分类）----
    const seals = t.seals ?? [];
    if (seals.includes('jade')) v *= 2;       // 翡翠：底分翻倍
    if (seals.includes('gilt')) v += 20;      // 鎏金：底分 +20

    baseScore += v;
  }
  baseScore += addBaseFlat + flatBonus;

  // ---- 牌型分阶段 ----
  const cr = evaluateComponents(played, relicEffects, buffs);
  const patternScore = cr.totalPatternScore;
  const hit = patternScore > 0;

  // 七弦琴：本手 buff lockComboNoReset → 即使 hit=false 也保留 combo
  const lockCombo = buffs.some(b => b.kind === 'lockComboNoReset');
  const newCombo = hit ? prevCombo + 1 : (lockCombo ? prevCombo : 0);

  // ---- 倍率阶段 ----
  const comboPerHit =
    CONFIG.COMBO_BONUS_PER_HIT + (relicEffects?.comboBonusDelta ?? 0);
  let comboMult = 1 + newCombo * comboPerHit;

  // 印章：addComboMult 直接加在本手倍率上
  for (const b of buffs) {
    if (b.kind === 'addComboMult') comboMult += b.delta;
  }

  // 印记（倍率类）：朱砂 +0.5/张
  let cinnabarBonus = 0;
  let hasGlass = false;
  let hasAurora = false;
  for (const t of played) {
    const seals = t.seals ?? [];
    if (seals.includes('cinnabar')) cinnabarBonus += 0.5;
    if (seals.includes('glass')) hasGlass = true;
    if (seals.includes('aurora')) hasAurora = true;
  }
  comboMult += cinnabarBonus;
  if (hasAurora) comboMult *= 1.5;          // 镭光 ×1.5

  // 即时分倍率：奇物 immediateMultiplier × 本手 multTotal × 玻璃 ×2
  let immediateMult = relicEffects?.immediateMultiplier ?? 1;
  for (const b of buffs) {
    if (b.kind === 'multTotal') immediateMult *= b.factor;
  }
  if (hasGlass) immediateMult *= 2;          // 玻璃 ×2 总分

  const totalRaw = (baseScore + patternScore) * comboMult * immediateMult;
  const total = Math.round(totalRaw * 100) / 100;
  const finalMultiplier = Math.round(comboMult * immediateMult * 100) / 100;

  // 印记命中提示（供战报显示）
  const sealHits: string[] = [];
  let giltCount = 0, jadeCount = 0, cinCount = 0;
  for (const t of played) {
    const seals = t.seals ?? [];
    if (seals.includes('gilt')) giltCount++;
    if (seals.includes('jade')) jadeCount++;
    if (seals.includes('cinnabar')) cinCount++;
  }
  if (giltCount) sealHits.push(`鎏金×${giltCount}`);
  if (jadeCount) sealHits.push(`翡翠×${jadeCount}`);
  if (cinCount) sealHits.push(`朱砂×${cinCount}`);
  if (hasAurora) sealHits.push('镭光');
  if (hasGlass) sealHits.push('玻璃');

  return {
    breakdown: {
      baseScore: Math.round(baseScore * 100) / 100,
      patternScore: Math.round(patternScore * 100) / 100,
      multiplier: finalMultiplier,
      total,
      components: [...cr.hitNames, ...sealHits],
    },
    newCombo,
    hit,
  };
}
