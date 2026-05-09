// 12 张天象牌（星辰星象）— V0.2 第四节
//
// 设计身份：一次消耗、永久升级。买入后从此永久 +N，可对同一目标买多张叠加。
// 单价 4-6 金币（便宜，但每次购买占商店 1 位）。

import type { Constellation, RelicEffects } from '../types';
import { mergeIntoEffects } from './characters';

export const CONSTELLATION_CATALOG: Constellation[] = [
  // ============ 升级牌型组件（7 张） ============
  {
    id: 'meteor',
    name: '流星',
    desc: '顺子组件 base +5（可叠加购买）',
    cost: 5,
    effects: { patternBonus: { sequence: 5 } },
  },
  {
    id: 'moon-phase',
    name: '月相',
    desc: '对子组件 base +3',
    cost: 4,
    effects: { patternBonus: { pair: 3 } },
  },
  {
    id: 'big-dipper',
    name: '北斗',
    desc: '刻子组件 base +6',
    cost: 6,
    effects: { patternBonus: { triplet: 6 } },
  },
  {
    id: 'emperor-throne',
    name: '帝座',
    desc: '双对复合奖励 +10',
    cost: 5,
    effects: { compoundBonus: { doublePair: 10 } },
  },
  {
    id: 'venus',
    name: '太白',
    desc: '双刻复合奖励 +15',
    cost: 6,
    effects: { compoundBonus: { doubleTriplet: 15 } },
  },
  {
    id: 'polaris',
    name: '北辰',
    desc: '顺刻组合复合奖励 +12',
    cost: 5,
    effects: { compoundBonus: { sequenceTriplet: 12 } },
  },
  {
    id: 'wind-cloud',
    name: '风云',
    desc: '四张同花特征 +10',
    cost: 5,
    effects: { featureBonus: { fourSameSuit: 10 } },
  },

  // ============ 升级胡型 / 附加役（5 张） ============
  {
    id: 'vermilion-bird',
    name: '朱雀',
    desc: '平胡形态倍率永久 +0.3',
    cost: 6,
    effects: { huFormBonus: { '平胡': 0.3 } },
  },
  {
    id: 'black-tortoise',
    name: '北宫',
    desc: '七对形态倍率永久 +0.3（古谓七对应北方水气）',
    cost: 6,
    effects: { huFormBonus: { '七对': 0.3 } },
  },
  {
    id: 'white-tiger',
    name: '白虎',
    desc: '对对胡形态倍率永久 +0.3',
    cost: 6,
    effects: { huFormBonus: { '对对胡': 0.3 } },
  },
  {
    id: 'azure-dragon',
    name: '青龙',
    desc: '字一色形态倍率永久 +0.3',
    cost: 6,
    effects: { huFormBonus: { '字一色': 0.3 } },
  },
  {
    id: 'five-elements',
    name: '五行',
    desc: '清一色附加役倍率永久 +0.3',
    cost: 6,
    effects: { extraBonus: { '清一色': 0.3 } },
  },
];

export function getConstellationById(id: string): Constellation | undefined {
  return CONSTELLATION_CATALOG.find(c => c.id === id);
}

// 聚合一组已应用天象（叠加购买的效果累积）
export function aggregateConstellationEffects(list: Constellation[]): RelicEffects {
  const agg: RelicEffects = {};
  for (const c of list) {
    mergeIntoEffects(agg, c.effects);
  }
  return agg;
}
