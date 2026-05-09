// 20 张角色牌（神话人物）— 持续被动 + 八仙集合
//
// 设计身份：与奇物错开——奇物是主动按钮，角色是常驻被动光环。
// 16 张 Solo + 4 张八仙集合（持有越多越强）。
//
// 详见 道具系统设计文档.md V0.2 第二节。

import type { Character, RelicEffects } from '../types';

export const CHARACTER_CATALOG: Character[] = [
  // ============ 16 张 Solo ============
  {
    id: 'caishen',
    name: '财神',
    desc: '每持有 1 张奇物，关底额外 +2 金币',
    cost: 6,
    passiveEffects: { goldPerRelicOwned: 2 },
    hook: 'none',
  },
  {
    id: 'yuelao',
    name: '月老',
    desc: '对子组件 +5 分',
    cost: 5,
    passiveEffects: { patternBonus: { pair: 5 } },
    hook: 'none',
  },
  {
    id: 'zhongkui',
    name: '钟馗',
    desc: '字牌每张底分 +3',
    cost: 5,
    passiveEffects: { baseScoreBonus: { honor: 3 } },
    hook: 'none',
  },
  {
    id: 'panguan',
    name: '判官',
    desc: '每关弃换次数 +5',
    cost: 6,
    passiveEffects: { bonusDiscardsPerRound: 5 },
    hook: 'none',
  },
  {
    id: 'tudigong',
    name: '土地公',
    desc: '听牌倍率 +0.4（×1.2 → ×1.6）',
    cost: 5,
    passiveEffects: { tenpaiBonusDelta: 0.4 },
    hook: 'none',
  },
  {
    id: 'longwang',
    name: '龙王',
    desc: '万子每张底分 +2',
    cost: 6,
    passiveEffects: { baseScoreBonus: { wan: 2 } },
    hook: 'none',
  },
  {
    id: 'zaowang',
    name: '灶王',
    desc: '关底固定 +3 金币',
    cost: 4,
    passiveEffects: { extraGoldPerRound: 3 },
    hook: 'none',
  },
  {
    id: 'wenchang',
    name: '文昌帝君',
    desc: '每关出牌次数 +1（5 → 6）',
    cost: 7,
    passiveEffects: { bonusPlaysPerRound: 1 },
    hook: 'none',
  },
  {
    id: 'guangong',
    name: '关公',
    desc: '刻子组件 +10 分',
    cost: 6,
    passiveEffects: { patternBonus: { triplet: 10 } },
    hook: 'none',
  },
  {
    id: 'nezha',
    name: '哪吒',
    desc: '第 3 次出牌的本手分数追加 +30',
    cost: 6,
    hook: 'nezha',
    hookAmount: 30,
  },
  {
    id: 'change',
    name: '嫦娥',
    desc: '七对形态倍率 +0.4',
    cost: 5,
    passiveEffects: { huFormBonus: { '七对': 0.4 } },
    hook: 'none',
  },
  {
    id: 'caitongzi',
    name: '财童子',
    desc: '商店刷新基础费用 -1（最低 1）',
    cost: 4,
    passiveEffects: { shopRefreshCostDelta: -1 },
    hook: 'none',
  },
  {
    id: 'pangu',
    name: '盘古',
    desc: '手牌容量 +2（14 → 16）',
    cost: 8,
    passiveEffects: { bonusHandSize: 2 },
    hook: 'none',
  },
  {
    id: 'xiwangmu',
    name: '西王母',
    desc: '所有胡型形态倍率 +0.2',
    cost: 7,
    passiveEffects: {
      huFormBonus: {
        '平胡': 0.2,
        '七对': 0.2,
        '对对胡': 0.2,
        '字一色': 0.2,
      },
    },
    hook: 'none',
  },
  {
    id: 'leishen',
    name: '雷神',
    desc: '复合奖励：双对 +20 / 双刻 +20',
    cost: 6,
    passiveEffects: { compoundBonus: { doublePair: 20, doubleTriplet: 20 } },
    hook: 'none',
  },
  {
    id: 'meihouwang',
    name: '美猴王',
    desc: '（待计策牌实装）计策牌槽位 +1',
    cost: 6,
    passiveEffects: {},  // 暂无效果，等计策实装
    hook: 'none',
  },

  // ============ 4 张八仙（持有越多越强）============
  {
    id: 'baxian-han',
    name: '汉钟离',
    desc: '每手出牌底分 +5 × N（N = 持有八仙数）',
    cost: 5,
    baxian: true,
    baxianEffects: (n: number) => ({ baseScoreBonus: { flat: 5 * n } }),
    hook: 'none',
  },
  {
    id: 'baxian-lv',
    name: '吕洞宾',
    desc: '顺子组件 +3 × N（N = 持有八仙数）',
    cost: 5,
    baxian: true,
    baxianEffects: (n: number) => ({ patternBonus: { sequence: 3 * n } }),
    hook: 'none',
  },
  {
    id: 'baxian-he',
    name: '何仙姑',
    desc: '连击 per hit +0.02 × N（N = 持有八仙数）',
    cost: 5,
    baxian: true,
    baxianEffects: (n: number) => ({ comboBonusDelta: 0.02 * n }),
    hook: 'none',
  },
  {
    id: 'baxian-zhang',
    name: '张果老',
    desc: '关底 +2 × N 金币（N = 持有八仙数）',
    cost: 5,
    baxian: true,
    baxianEffects: (n: number) => ({ extraGoldPerRound: 2 * n }),
    hook: 'none',
  },

  // ============ V0.2.3 新增 12 张 ============

  // 花色专精（补齐筒/条）
  {
    id: 'haishen',
    name: '海神',
    desc: '筒子每张底分 +2',
    cost: 5,
    passiveEffects: { baseScoreBonus: { tong: 2 } },
    hook: 'none',
  },
  {
    id: 'zhuanxu',
    name: '颛顼',
    desc: '条子每张底分 +2',
    cost: 5,
    passiveEffects: { baseScoreBonus: { tiao: 2 } },
    hook: 'none',
  },

  // 牌型组件
  {
    id: 'dapeng',
    name: '大鹏',
    desc: '搭子组件 +6 分',
    cost: 5,
    passiveEffects: { patternBonus: { partial: 6 } },
    hook: 'none',
  },
  {
    id: 'tushan',
    name: '涂山公',
    desc: '对子 +3 / 搭子 +3（双段配套）',
    cost: 4,
    passiveEffects: { patternBonus: { pair: 3, partial: 3 } },
    hook: 'none',
  },

  // 整手 / 复合
  {
    id: 'baize',
    name: '白泽',
    desc: '本手底分整体 +5（通晓万物）',
    cost: 5,
    passiveEffects: { baseScoreBonus: { flat: 5 } },
    hook: 'none',
  },
  {
    id: 'qiongqi',
    name: '穷奇',
    desc: '顺刻组合 +30 / 三连刻 +50',
    cost: 7,
    passiveEffects: { compoundBonus: { sequenceTriplet: 30, tripleTripletConsec: 50 } },
    hook: 'none',
  },

  // 胡型 / 听牌
  {
    id: 'sanqing',
    name: '三清道祖',
    desc: '所有胡型形态倍率 +0.4（顶级仙位）',
    cost: 10,
    passiveEffects: {
      huFormBonus: {
        '平胡': 0.4,
        '七对': 0.4,
        '对对胡': 0.4,
        '字一色': 0.4,
      },
    },
    hook: 'none',
  },
  {
    id: 'beihai',
    name: '北海龙王',
    desc: '听牌倍率 +0.3、平胡形态倍率 +0.3',
    cost: 6,
    passiveEffects: {
      tenpaiBonusDelta: 0.3,
      huFormBonus: { '平胡': 0.3 },
    },
    hook: 'none',
  },

  // 连击
  {
    id: 'canshen',
    name: '蚕神',
    desc: '连击 per hit +0.05（积少成多）',
    cost: 5,
    passiveEffects: { comboBonusDelta: 0.05 },
    hook: 'none',
  },

  // ============ 3 张条件触发型（hook） ============
  {
    id: 'chiyou',
    name: '蚩尤',
    desc: '本手出 ≥ 5 张时追加 +30 分（战神大手）',
    cost: 7,
    hook: 'big-hand',
    hookThreshold: 5,
    hookAmount: 30,
  },
  {
    id: 'ziwei',
    name: '紫微星君',
    desc: '每过 1 关，全局倍率 +0.05（永久累积）',
    cost: 8,
    hook: 'global-cumulative',
    hookAmount: 0.05,
  },
  {
    id: 'pixiu',
    name: '貔貅',
    desc: '当前金币 ≥ 20 时关底 +5 金币（招财进宝）',
    cost: 6,
    hook: 'gold-threshold',
    hookThreshold: 20,
    hookAmount: 5,
  },
];

// ============ 工具 ============

export function getCharacterById(id: string): Character | undefined {
  return CHARACTER_CATALOG.find(c => c.id === id);
}

// 把多个 RelicEffects 合并到 base 对象（base 会被 mutate；caller 通常传一个新对象）
function mergeIntoEffects(base: RelicEffects, e: RelicEffects | undefined): void {
  if (!e) return;

  if (e.baseScoreBonus) {
    base.baseScoreBonus = base.baseScoreBonus ?? {};
    const bs = base.baseScoreBonus;
    if (e.baseScoreBonus.suited) bs.suited = (bs.suited ?? 0) + e.baseScoreBonus.suited;
    if (e.baseScoreBonus.honor) bs.honor = (bs.honor ?? 0) + e.baseScoreBonus.honor;
    if (e.baseScoreBonus.wan) bs.wan = (bs.wan ?? 0) + e.baseScoreBonus.wan;
    if (e.baseScoreBonus.tong) bs.tong = (bs.tong ?? 0) + e.baseScoreBonus.tong;
    if (e.baseScoreBonus.tiao) bs.tiao = (bs.tiao ?? 0) + e.baseScoreBonus.tiao;
    if (e.baseScoreBonus.flat) bs.flat = (bs.flat ?? 0) + e.baseScoreBonus.flat;
  }

  if (e.patternBonus) {
    base.patternBonus = base.patternBonus ?? {};
    for (const [k, v] of Object.entries(e.patternBonus) as [keyof typeof e.patternBonus, number][]) {
      base.patternBonus[k] = (base.patternBonus[k] ?? 0) + v;
    }
  }

  if (e.compoundBonus) {
    base.compoundBonus = base.compoundBonus ?? {};
    const cb = base.compoundBonus;
    if (e.compoundBonus.doublePair) cb.doublePair = (cb.doublePair ?? 0) + e.compoundBonus.doublePair;
    if (e.compoundBonus.doubleTriplet) cb.doubleTriplet = (cb.doubleTriplet ?? 0) + e.compoundBonus.doubleTriplet;
    if (e.compoundBonus.sequenceTriplet) cb.sequenceTriplet = (cb.sequenceTriplet ?? 0) + e.compoundBonus.sequenceTriplet;
    if (e.compoundBonus.tripleTripletConsec) cb.tripleTripletConsec = (cb.tripleTripletConsec ?? 0) + e.compoundBonus.tripleTripletConsec;
  }

  if (e.comboBonusDelta) base.comboBonusDelta = (base.comboBonusDelta ?? 0) + e.comboBonusDelta;

  if (e.immediateMultiplier) {
    base.immediateMultiplier = (base.immediateMultiplier ?? 1) * e.immediateMultiplier;
  }

  if (e.huFormBonus) {
    base.huFormBonus = base.huFormBonus ?? {};
    for (const [k, v] of Object.entries(e.huFormBonus) as [keyof typeof e.huFormBonus, number][]) {
      base.huFormBonus[k] = (base.huFormBonus[k] ?? 0) + v;
    }
  }

  if (e.extraBonus) {
    base.extraBonus = base.extraBonus ?? {};
    for (const [k, v] of Object.entries(e.extraBonus) as [keyof typeof e.extraBonus, number][]) {
      base.extraBonus[k] = (base.extraBonus[k] ?? 0) + v;
    }
  }

  if (e.tenpaiBonusDelta) base.tenpaiBonusDelta = (base.tenpaiBonusDelta ?? 0) + e.tenpaiBonusDelta;
  if (e.extraGoldPerRound) base.extraGoldPerRound = (base.extraGoldPerRound ?? 0) + e.extraGoldPerRound;
  if (e.goldPerRelicOwned) base.goldPerRelicOwned = (base.goldPerRelicOwned ?? 0) + e.goldPerRelicOwned;
  if (e.shopRefreshCostDelta) base.shopRefreshCostDelta = (base.shopRefreshCostDelta ?? 0) + e.shopRefreshCostDelta;
  if (e.bonusPlaysPerRound) base.bonusPlaysPerRound = (base.bonusPlaysPerRound ?? 0) + e.bonusPlaysPerRound;
  if (e.bonusDiscardsPerRound) base.bonusDiscardsPerRound = (base.bonusDiscardsPerRound ?? 0) + e.bonusDiscardsPerRound;
  if (e.bonusHandSize) base.bonusHandSize = (base.bonusHandSize ?? 0) + e.bonusHandSize;
}

// 聚合一组角色的被动效果（含八仙 N 缩放）
export function aggregateCharacterEffects(characters: Character[]): RelicEffects {
  const agg: RelicEffects = {};
  const baxianN = characters.filter(c => c.baxian).length;

  for (const c of characters) {
    mergeIntoEffects(agg, c.passiveEffects);
    if (c.baxian && c.baxianEffects) {
      mergeIntoEffects(agg, c.baxianEffects(baxianN));
    }
  }
  return agg;
}

// 合并奇物（auto 类）+ 角色 的总效果
export { mergeIntoEffects };
