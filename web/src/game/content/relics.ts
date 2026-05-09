// 25 张奇物（V0.2 — 主动技能，不消耗）
//
// 设计身份：每张奇物 = 每关 / 每局 N 次的主动按钮，玩家点击触发。
// 三档触发时机：pre-play / any-playing / shop。详见 道具系统设计文档.md V0.2 第三节。
//
// 频率映射（"一关 = 一回合"）：
//   原"每回合 N 次"折算为"每关 N×手数"；本游戏一关 5 手出牌，故映射为：
//   - 高频小幅（羽扇/灯笼/玉佩）→ round.4-5
//   - 中频（朱砂/蓝靛/翠玉/玄武/青玉/墨砚/桃木剑/罗盘）→ round.2
//   - 中高频（算盘/印章）→ round.3
//   - 强效（玉如意/虎符/铜镜/葫芦/七弦琴/水晶球/铜钱串/纸鸢/香炉/古筝/花瓶）→ round.1
//   - 终极救场（衔尾蛇）→ run.1

import type { Relic, RelicEffects, RelicId } from '../types';
import { mergeIntoEffects } from './characters';

export const RELIC_CATALOG: Relic[] = [
  // ============ control 操控（手牌 / 牌墙调度）============
  {
    id: 'peach-sword',
    name: '桃木剑',
    desc: '获得 1 张随机临时牌（直至下次出牌前有效；未打出会自动消失）',
    cost: 5,
    category: 'control',
    frequency: { period: 'round', max: 2 },
    trigger: 'pre-play',
    effect: { kind: 'extraHandTile' },
  },
  {
    id: 'feather-fan',
    name: '羽扇',
    desc: '选 1 张手牌洗回牌墙底，重新摸 1 张（不消耗弃换）',
    cost: 4,
    category: 'control',
    frequency: { period: 'round', max: 5 },
    trigger: 'pre-play',
    effect: { kind: 'replaceHandTile', hint: '选 1 张手牌洗回牌墙底' },
  },
  {
    id: 'jade-ruyi',
    name: '玉如意',
    desc: '把胡牌区 1 张牌移回手牌（撤回错存）',
    cost: 6,
    category: 'control',
    frequency: { period: 'round', max: 1 },
    trigger: 'any-playing',
    effect: { kind: 'recallHuTile', hint: '选胡牌区 1 张移回手牌' },
  },
  {
    id: 'abacus',
    name: '算盘',
    desc: '弃 1 张手牌、立刻补摸 1 张（不消耗弃换次数）',
    cost: 4,
    category: 'control',
    frequency: { period: 'round', max: 3 },
    trigger: 'any-playing',
    effect: { kind: 'discardDraw', hint: '选 1 张手牌弃换' },
  },
  {
    id: 'gourd',
    name: '葫芦',
    desc: '把 1 张手牌临时改为指定 ID（本手有效，出后还原）',
    cost: 7,
    category: 'control',
    frequency: { period: 'round', max: 1 },
    trigger: 'pre-play',
    effect: { kind: 'morphTile', hint: '选 1 张手牌 → 选目标牌型' },
  },
  {
    id: 'compass',
    name: '罗盘',
    desc: '看牌墙顶 1 张，可选丢弃换下一张',
    cost: 4,
    category: 'control',
    frequency: { period: 'round', max: 2 },
    trigger: 'any-playing',
    effect: { kind: 'peekAndSwap' },
  },
  {
    id: 'incense-burner',
    name: '香炉',
    desc: '手牌容量 +3（直至下次出牌前；多摸的牌出牌后归零）',
    cost: 7,
    category: 'control',
    frequency: { period: 'round', max: 1 },
    trigger: 'any-playing',
    effect: { kind: 'expandHandThisRound', amount: 3 },
  },

  // ============ buff 增益（本手计分 buff）============
  {
    id: 'ink-stone',
    name: '墨砚',
    desc: '本手出牌总分 ×1.2',
    cost: 6,
    category: 'buff',
    frequency: { period: 'round', max: 2 },
    trigger: 'pre-play',
    effect: { kind: 'addHandBuff', buff: { kind: 'multTotal', factor: 1.2 } },
  },
  {
    id: 'seal-stone',
    name: '印章',
    desc: '本手出牌额外 +0.3 倍率',
    cost: 5,
    category: 'buff',
    frequency: { period: 'round', max: 3 },
    trigger: 'pre-play',
    effect: { kind: 'addHandBuff', buff: { kind: 'addComboMult', delta: 0.3 } },
  },
  {
    id: 'jade-pendant',
    name: '玉佩',
    desc: '本手底分 +15',
    cost: 5,
    category: 'buff',
    frequency: { period: 'round', max: 4 },
    trigger: 'pre-play',
    effect: { kind: 'addHandBuff', buff: { kind: 'addBaseScore', amount: 15 } },
  },
  {
    id: 'tiger-talisman',
    name: '虎符',
    desc: '本手所有刻子 +50 分',
    cost: 7,
    category: 'buff',
    frequency: { period: 'round', max: 1 },
    trigger: 'pre-play',
    effect: { kind: 'addHandBuff', buff: { kind: 'tripletBonus', amount: 50 } },
  },
  {
    id: 'bronze-mirror',
    name: '铜镜',
    desc: '本手牌型分翻倍（不影响底分/倍率）',
    cost: 9,
    category: 'buff',
    frequency: { period: 'round', max: 1 },
    trigger: 'pre-play',
    effect: { kind: 'addHandBuff', buff: { kind: 'doublePatternScore' } },
  },
  {
    id: 'cinnabar-stone',
    name: '朱砂石',
    desc: '指定本手 1 张牌底分 ×3',
    cost: 5,
    category: 'buff',
    frequency: { period: 'round', max: 2 },
    trigger: 'pre-play',
    effect: { kind: 'pickHandThenBuffTile', factor: 3, hint: '选 1 张手牌（本手底分 ×3）' },
  },
  {
    id: 'indigo-stone',
    name: '蓝靛石',
    desc: '本手所有筒子 +6 底分',
    cost: 5,
    category: 'buff',
    frequency: { period: 'round', max: 2 },
    trigger: 'pre-play',
    effect: { kind: 'addHandBuff', buff: { kind: 'suitBaseBonus', suit: 'tong', amount: 6 } },
  },
  {
    id: 'jade-stone',
    name: '翠玉石',
    desc: '本手所有条子 +6 底分',
    cost: 5,
    category: 'buff',
    frequency: { period: 'round', max: 2 },
    trigger: 'pre-play',
    effect: { kind: 'addHandBuff', buff: { kind: 'suitBaseBonus', suit: 'tiao', amount: 6 } },
  },
  {
    id: 'xuanwu-stone',
    name: '玄武石',
    desc: '本手所有万子 +6 底分',
    cost: 5,
    category: 'buff',
    frequency: { period: 'round', max: 2 },
    trigger: 'pre-play',
    effect: { kind: 'addHandBuff', buff: { kind: 'suitBaseBonus', suit: 'wan', amount: 6 } },
  },
  {
    id: 'azure-tablet',
    name: '青玉牌',
    desc: '本手所有字牌底分翻倍',
    cost: 6,
    category: 'buff',
    frequency: { period: 'round', max: 2 },
    trigger: 'pre-play',
    effect: { kind: 'addHandBuff', buff: { kind: 'honorBaseDouble' } },
  },
  {
    id: 'zither',
    name: '七弦琴',
    desc: '本手出牌后连击不归零（拆型也保连击）',
    cost: 6,
    category: 'buff',
    frequency: { period: 'round', max: 1 },
    trigger: 'pre-play',
    effect: { kind: 'addHandBuff', buff: { kind: 'lockComboNoReset' } },
  },

  // ============ info 信息（牌墙窥视）============
  {
    id: 'lantern',
    name: '灯笼',
    desc: '揭示牌墙顶 3 张',
    cost: 4,
    category: 'info',
    frequency: { period: 'round', max: 5 },
    trigger: 'any-playing',
    effect: { kind: 'peekWall', count: 3 },
  },
  {
    id: 'crystal-ball',
    name: '水晶球',
    desc: '揭示牌墙顶 8 张',
    cost: 6,
    category: 'info',
    frequency: { period: 'round', max: 1 },
    trigger: 'any-playing',
    effect: { kind: 'peekWall', count: 8 },
  },

  // ============ economy 经济 ============
  {
    id: 'paper-kite',
    name: '纸鸢',
    desc: '立刻补充 +5 弃换次数（仅本关）',
    cost: 5,
    category: 'economy',
    frequency: { period: 'round', max: 1 },
    trigger: 'any-playing',
    effect: { kind: 'addDiscards', amount: 5 },
  },
  {
    id: 'coin-string',
    name: '铜钱串',
    desc: '立即 +6 金币',
    cost: 5,
    category: 'economy',
    frequency: { period: 'round', max: 1 },
    trigger: 'any-playing',
    effect: { kind: 'addGold', amount: 6 },
  },
  {
    id: 'guzheng',
    name: '古筝',
    desc: '本商店免费刷新一次',
    cost: 6,
    category: 'economy',
    frequency: { period: 'round', max: 1 },
    trigger: 'shop',
    effect: { kind: 'shopFreeRefresh' },
  },
  {
    id: 'flower-vase',
    name: '花瓶',
    desc: '商店多生成 2 个商品位（仅当前商店）',
    cost: 7,
    category: 'economy',
    frequency: { period: 'round', max: 1 },
    trigger: 'shop',
    effect: { kind: 'shopExtraSlots', amount: 2 },
  },

  // ============ rescue 救场（每局 1 次）============
  {
    id: 'ouroboros',
    name: '衔尾蛇',
    desc: '把弃牌堆所有牌洗回牌墙顶（整局唯一 1 次）',
    cost: 10,
    category: 'rescue',
    frequency: { period: 'run', max: 1 },
    trigger: 'any-playing',
    effect: { kind: 'reshuffleDiscard' },
  },
];

// ============ 工具函数 ============

// 把多张奇物的"被动效果"合并（兼容旧 trigger='auto' 类奇物）
// V0.2 数据全部是主动技能，passiveEffects 为空，aggregate 结果为空对象
export function aggregateRelicEffects(relics: Relic[]): RelicEffects {
  const agg: RelicEffects = {};
  for (const r of relics) {
    if (r.trigger !== 'auto') continue;
    mergeIntoEffects(agg, r.passiveEffects);
  }
  return agg;
}

// 按 id 查奇物
export function getRelicById(id: string): Relic | undefined {
  return RELIC_CATALOG.find(r => r.id === id);
}

// 给一组已购入的奇物初始化运行时状态（usesLeft = max）
export function buildInitialRuntimes(relics: Relic[]): Record<RelicId, { usesLeft: number }> {
  const out: Record<RelicId, { usesLeft: number }> = {};
  for (const r of relics) {
    out[r.id] = { usesLeft: r.frequency.max };
  }
  return out;
}

// 重置一组奇物的 round 类 usesLeft 至 max（run 类不动）
export function resetRoundRuntimes(
  relics: Relic[],
  prev: Record<RelicId, { usesLeft: number }>,
): Record<RelicId, { usesLeft: number }> {
  const out: Record<RelicId, { usesLeft: number }> = { ...prev };
  for (const r of relics) {
    if (r.frequency.period === 'round') {
      out[r.id] = { usesLeft: r.frequency.max };
    } else if (!(r.id in out)) {
      // 新购入的 run 类奇物初始化
      out[r.id] = { usesLeft: r.frequency.max };
    }
  }
  return out;
}
