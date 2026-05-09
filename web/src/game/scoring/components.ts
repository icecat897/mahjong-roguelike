// 牌型组件识别：从一手出牌（1-5 张）里找出最优的牌型分拆
//
// 组件类别：对子 +5、搭子 +3、顺子 +12、刻子 +18
// 复合奖励：双对 +15、双刻 +50、顺刻组合 +35、三连刻 +120
// 手牌特征：四张同花 +25
//
// Slice 2 加：奇物的 patternBonus 直接加到对应组件 baseScore 上
//   （顺子原 12 + 玉如意 +8 = 20）

import type { Tile, GroupType, RelicEffects, HandBuff } from '../types';
import { tileSuit, isSuited, suitedRank } from '../tiles';

// re-export GroupType（外部 import 兼容）
export type { GroupType };

// 灵犀印：此牌 rank 浮动 ±1（仅数牌；字牌不浮动）
function effectiveRanks(t: Tile): number[] {
  if (!isSuited(t.id)) return [];
  const r = suitedRank(t.id);
  if (t.seals?.includes('lingxi')) {
    const out: number[] = [];
    for (const x of [r - 1, r, r + 1]) {
      if (x >= 1 && x <= 9) out.push(x);
    }
    return out;
  }
  return [r];
}

export type Group = {
  type: GroupType;
  tiles: Tile[];
  baseScore: number;
};

export const GROUP_NAMES: Record<GroupType, string> = {
  pair: '对子',
  partial: '搭子',
  sequence: '顺子',
  triplet: '刻子',
};

export const GROUP_BASE_SCORE: Record<GroupType, number> = {
  pair: 5,
  partial: 3,
  sequence: 12,
  triplet: 18,
};

export const COMPOUND_BONUSES = {
  doublePair: 15,
  doubleTriplet: 50,
  sequenceTriplet: 35,
  tripleTripletConsec: 120,
} as const;

export const FEATURE_BONUSES = {
  fourSameSuit: 25,
} as const;

export type ScoredItem = { name: string; bonus: number };

export type ComponentResult = {
  groups: Group[];
  groupScore: number;
  compounds: ScoredItem[];
  features: ScoredItem[];
  totalPatternScore: number;
  hitNames: string[];
};

export function evaluateComponents(
  played: Tile[],
  relicEffects?: RelicEffects,
  handBuffs?: HandBuff[],
): ComponentResult {
  if (played.length === 0) {
    return {
      groups: [],
      groupScore: 0,
      compounds: [],
      features: [],
      totalPatternScore: 0,
      hitNames: [],
    };
  }

  // 本手 buff：虎符 +N 刻子；风雷符 +N 顺子；铜镜整体牌型分 ×2
  const tripletBuffBonus = (handBuffs ?? [])
    .filter((b): b is { kind: 'tripletBonus'; amount: number } => b.kind === 'tripletBonus')
    .reduce((s, b) => s + b.amount, 0);
  const sequenceBuffBonus = (handBuffs ?? [])
    .filter((b): b is { kind: 'sequenceBonus'; amount: number } => b.kind === 'sequenceBonus')
    .reduce((s, b) => s + b.amount, 0);
  const doublePattern = (handBuffs ?? []).some(b => b.kind === 'doublePatternScore');

  // 应用奇物 patternBonus + 本手虎符/风雷符
  const groupScoreOf = (type: GroupType): number => {
    let v = GROUP_BASE_SCORE[type] + (relicEffects?.patternBonus?.[type] ?? 0);
    if (type === 'triplet') v += tripletBuffBonus;
    if (type === 'sequence') v += sequenceBuffBonus;
    return v;
  };

  // 手牌特征：四张同花
  const features: ScoredItem[] = [];
  const suitCounts = { wan: 0, tong: 0, tiao: 0, honor: 0 };
  for (const t of played) suitCounts[tileSuit(t.id)]++;
  if (suitCounts.wan >= 4 || suitCounts.tong >= 4 || suitCounts.tiao >= 4) {
    features.push({ name: '四张同花', bonus: FEATURE_BONUSES.fourSameSuit });
  }
  const featureScore = features.reduce((s, f) => s + f.bonus, 0);

  // 枚举分拆，选含复合奖励后总分最大的
  const allParts = enumeratePartitions(played, groupScoreOf);
  let best: Group[] = [];
  let bestScore = 0;
  let bestCompounds: ScoredItem[] = [];

  for (const p of allParts) {
    const groupScore = p.reduce((s, g) => s + g.baseScore, 0);
    const compounds = computeCompounds(p, relicEffects);
    const compoundScore = compounds.reduce((s, c) => s + c.bonus, 0);
    const total = groupScore + compoundScore;
    if (total > bestScore) {
      bestScore = total;
      best = p;
      bestCompounds = compounds;
    }
  }

  const groupScore = best.reduce((s, g) => s + g.baseScore, 0);
  const compoundScore = bestCompounds.reduce((s, c) => s + c.bonus, 0);
  let totalPatternScore = groupScore + compoundScore + featureScore;

  // 铜镜：牌型分整体 ×2
  if (doublePattern) totalPatternScore *= 2;

  const hitNames = [
    ...best.map(g => GROUP_NAMES[g.type]),
    ...bestCompounds.map(c => c.name),
    ...features.map(f => f.name),
  ];

  return {
    groups: best,
    groupScore,
    compounds: bestCompounds,
    features,
    totalPatternScore,
    hitNames,
  };
}

function computeCompounds(partition: Group[], relicEffects?: RelicEffects): ScoredItem[] {
  const compounds: ScoredItem[] = [];
  const pairs = partition.filter(g => g.type === 'pair');
  const triplets = partition.filter(g => g.type === 'triplet');
  const sequences = partition.filter(g => g.type === 'sequence');

  const cb = relicEffects?.compoundBonus;

  if (pairs.length >= 2) {
    compounds.push({ name: '双对', bonus: COMPOUND_BONUSES.doublePair + (cb?.doublePair ?? 0) });
  }
  if (triplets.length >= 2) {
    compounds.push({ name: '双刻', bonus: COMPOUND_BONUSES.doubleTriplet + (cb?.doubleTriplet ?? 0) });
  }
  if (sequences.length >= 1 && triplets.length >= 1) {
    compounds.push({ name: '顺刻组合', bonus: COMPOUND_BONUSES.sequenceTriplet + (cb?.sequenceTriplet ?? 0) });
  }
  if (triplets.length === 3) {
    const ids = triplets.map(t => t.tiles[0].id);
    const suits = new Set(ids.map(id => tileSuit(id)));
    if (suits.size === 1 && [...suits][0] !== 'honor') {
      const ranks = ids.map(id => suitedRank(id)).sort((a, b) => a - b);
      if (ranks[1] === ranks[0] + 1 && ranks[2] === ranks[1] + 1) {
        compounds.push({ name: '三连刻', bonus: COMPOUND_BONUSES.tripleTripletConsec + (cb?.tripleTripletConsec ?? 0) });
      }
    }
  }
  return compounds;
}

function enumeratePartitions(
  tiles: Tile[],
  groupScoreOf: (type: GroupType) => number,
): Group[][] {
  if (tiles.length === 0) return [[]];
  const results: Group[][] = [];

  for (const sub of enumeratePartitions(tiles.slice(1), groupScoreOf)) {
    results.push(sub);
  }

  for (const group of findGroupsContainingFirst(tiles, groupScoreOf)) {
    const usedUids = new Set(group.tiles.map(t => t.uid));
    const remaining = tiles.filter(t => !usedUids.has(t.uid));
    for (const sub of enumeratePartitions(remaining, groupScoreOf)) {
      results.push([group, ...sub]);
    }
  }
  return results;
}

function findGroupsContainingFirst(
  tiles: Tile[],
  groupScoreOf: (type: GroupType) => number,
): Group[] {
  const groups: Group[] = [];
  const first = tiles[0];
  const fid = first.id;
  const fsuit = tileSuit(fid);

  const sameIdTiles = tiles.filter(t => t.id === fid);

  if (sameIdTiles.length >= 2) {
    groups.push({
      type: 'pair',
      tiles: [sameIdTiles[0], sameIdTiles[1]],
      baseScore: groupScoreOf('pair'),
    });
  }

  if (sameIdTiles.length >= 3) {
    groups.push({
      type: 'triplet',
      tiles: sameIdTiles.slice(0, 3),
      baseScore: groupScoreOf('triplet'),
    });
  }

  if (isSuited(fid)) {
    const r = suitedRank(fid);
    const fER = effectiveRanks(first);

    // 搭子：first 与一张邻号牌（接受灵犀 rank 浮动）
    for (const offset of [-1, 1]) {
      for (const fr of fER) {
        const partnerRank = fr + offset;
        if (partnerRank < 1 || partnerRank > 9) continue;
        const partner = tiles.find(
          t =>
            t.uid !== first.uid &&
            tileSuit(t.id) === fsuit &&
            isSuited(t.id) &&
            effectiveRanks(t).includes(partnerRank),
        );
        if (partner) {
          const ordered = [first, partner].sort(
            (a, b) => suitedRank(a.id) - suitedRank(b.id),
          );
          groups.push({
            type: 'partial',
            tiles: ordered,
            baseScore: groupScoreOf('partial'),
          });
        }
      }
    }

    // 顺子：枚举 first 在序列中的占位（含灵犀的 effective rank）
    const seqStarts = new Set<number>();
    for (const fr of fER) {
      for (let pos = 0; pos < 3; pos++) {
        const start = fr - pos;
        if (start < 1 || start + 2 > 9) continue;
        seqStarts.add(start);
      }
    }
    for (const start of seqStarts) {
      const ranks = [start, start + 1, start + 2];
      const used = new Set<string>();
      const seqTiles: Tile[] = [];
      let ok = true;
      for (const rk of ranks) {
        // 优先让 first 占位（若其 effective rank 含 rk）
        if (!used.has(first.uid) && fER.includes(rk)) {
          seqTiles.push(first);
          used.add(first.uid);
          continue;
        }
        const cand = tiles.find(
          t =>
            !used.has(t.uid) &&
            tileSuit(t.id) === fsuit &&
            isSuited(t.id) &&
            effectiveRanks(t).includes(rk),
        );
        if (!cand) {
          ok = false;
          break;
        }
        seqTiles.push(cand);
        used.add(cand.uid);
      }
      if (ok) {
        groups.push({
          type: 'sequence',
          tiles: [...seqTiles].sort((a, b) => suitedRank(a.id) - suitedRank(b.id)),
          baseScore: groupScoreOf('sequence'),
        });
      }
    }
    void r;
  }

  const seen = new Set<string>();
  return groups.filter(g => {
    const key = `${g.type}:${g.tiles.map(t => t.uid).sort().join(',')}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
