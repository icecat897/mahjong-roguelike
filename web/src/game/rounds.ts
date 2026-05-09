// 关卡配置：目标分曲线 + 首领规则
//
// 一章 = 4 关，第 4 关首领
// 目标分曲线参考小丑牌 ante1: small=300 / big=450 / boss=600
// 我们做得稍微激进一点（多关递增）：300 / 500 / 750 / 1100

import type { RoundConfig, HuExtraName } from './types';

export const TOTAL_ROUNDS = 4;

// 每关的目标分（index = round - 1）
// Slice 2 重算：胡型倍率从 ×4 压到 ×1.5 后，目标分要相应调低
// 估算（无奇物）：5 手平均 30 即时分，平胡 ×1.5 → 总 ~150；过关靠加奇物 / 听牌
const ROUND_TARGETS: number[] = [200, 350, 550, 800];

// 首领关编号（4 = 一章末关）
const BOSS_ROUND = 4;

// 首领规则池：随机选 1 条施加给首领关
// 首切片只内置 1 条（禁清一色），后续可扩展
const BOSS_RULE_POOL: Array<{
  blockedExtras?: HuExtraName[];
  description: string;
}> = [
  {
    blockedExtras: ['清一色'],
    description: '首领：禁用清一色',
  },
];

export function getRoundConfig(round: number): RoundConfig {
  const idx = Math.max(0, Math.min(round - 1, ROUND_TARGETS.length - 1));
  const target = ROUND_TARGETS[idx];
  const isBoss = round === BOSS_ROUND;

  if (isBoss) {
    // 首领：从池里取第一条（首切片不随机，固定）
    const rule = BOSS_RULE_POOL[0];
    return {
      round,
      isBoss: true,
      targetScore: target,
      blockedExtras: rule.blockedExtras,
      description: rule.description,
    };
  }

  return {
    round,
    isBoss: false,
    targetScore: target,
  };
}

export function isLastRound(round: number): boolean {
  return round >= TOTAL_ROUNDS;
}
