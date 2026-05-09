// 7 张打印记的计策牌（V0.2 第 5.1 节）
//
// 计策 = 一次性消耗，用完即弃。这一组用于给某张牌打印记，印记跨关持续。
// 11 张立即效果计策（神算/通天/偷天换日 等）放下一个 slice。

import type { Scheme, SealKind } from '../types';

// 印记图标 / 标签（供 UI 复用）
export const SEAL_LABEL: Record<SealKind, string> = {
  cinnabar: '朱砂',
  gilt: '鎏金',
  jade: '翡翠',
  glass: '玻璃',
  aurora: '镭光',
  morph: '化身',
  lingxi: '灵犀',
};

export const SEAL_ICON: Record<SealKind, string> = {
  cinnabar: '🔴',
  gilt: '🟡',
  jade: '🟢',
  glass: '💎',
  aurora: '🌈',
  morph: '👁',
  lingxi: '✨',
};

// 印记效果说明（UI tooltip 用）
export const SEAL_DESC: Record<SealKind, string> = {
  cinnabar: '此牌出牌时本手 +0.5 倍率',
  gilt:     '此牌出牌时 +20 底分',
  jade:     '此牌底分翻倍',
  glass:    '本手 ×2 总分；出牌后 25% 概率销毁不补',
  aurora:   '本手 ×1.5 倍率（与朱砂/玻璃乘算）',
  morph:    '此牌算任意花色（清/混一色判定用）',
  lingxi:   '此牌可作为跳一顺子的桥（rank ±1 浮动）',
};

export const SCHEME_CATALOG: Scheme[] = [
  {
    id: 'cinnabar-pen',
    name: '朱砂笔',
    desc: '给 1 张牌打朱砂印 🔴（出牌时本手 +0.5 倍率）',
    cost: 5,
    category: 'seal',
    effect: { kind: 'applySeal', seal: 'cinnabar', hint: '选 1 张牌打朱砂印' },
  },
  {
    id: 'gilt-lacquer',
    name: '鎏金漆',
    desc: '给 1 张牌打鎏金印 🟡（出牌时 +20 底分）',
    cost: 5,
    category: 'seal',
    effect: { kind: 'applySeal', seal: 'gilt', hint: '选 1 张牌打鎏金印' },
  },
  {
    id: 'jade-powder',
    name: '翡翠粉',
    desc: '给 1 张牌打翡翠印 🟢（此牌底分翻倍）',
    cost: 6,
    category: 'seal',
    effect: { kind: 'applySeal', seal: 'jade', hint: '选 1 张牌打翡翠印' },
  },
  {
    id: 'mirror-flower',
    name: '镜花水月',
    desc: '给 1 张牌打玻璃印 💎（本手 ×2，出后 25% 销毁）',
    cost: 4,
    category: 'seal',
    effect: { kind: 'applySeal', seal: 'glass', hint: '选 1 张牌打玻璃印（高收益高风险）' },
  },
  {
    id: 'aurora-talisman',
    name: '镭光符',
    desc: '给 1 张牌打镭光印 🌈（本手 ×1.5 倍率）',
    cost: 8,
    category: 'seal',
    effect: { kind: 'applySeal', seal: 'aurora', hint: '选 1 张牌打镭光印' },
  },
  {
    id: 'morph-art',
    name: '易容术',
    desc: '给 1 张牌打化身印 👁（清/混一色判定算任意花色）',
    cost: 6,
    category: 'seal',
    effect: { kind: 'applySeal', seal: 'morph', hint: '选 1 张牌打化身印' },
  },
  {
    id: 'lingxi-charm',
    name: '通灵咒',
    desc: '给 1 张牌打灵犀印 ✨（跳一顺子桥，rank ±1 浮动）',
    cost: 6,
    category: 'seal',
    effect: { kind: 'applySeal', seal: 'lingxi', hint: '选 1 张牌打灵犀印' },
  },

  // ============ 立即效果（V0.2 第 5.2 节，11 张） ============
  {
    id: 'auspicious',
    name: '一帆风顺',
    desc: '立刻 +30 总分（无条件）',
    cost: 4,
    category: 'instant',
    effect: { kind: 'addScore', amount: 30 },
  },
  {
    id: 'summon-thunder',
    name: '召雷',
    desc: '下次出牌追加 +0.5 倍率',
    cost: 4,
    category: 'instant',
    effect: { kind: 'addNextHandBuff', buff: { kind: 'addComboMult', delta: 0.5 } },
  },
  {
    id: 'wind-thunder',
    name: '风雷符',
    desc: '本手所有顺子 +30 分',
    cost: 5,
    category: 'instant',
    effect: { kind: 'addNextHandBuff', buff: { kind: 'sequenceBonus', amount: 30 } },
  },
  {
    id: 'fire-phoenix',
    name: '火凤符',
    desc: '本手所有刻子 +30 分',
    cost: 5,
    category: 'instant',
    effect: { kind: 'addNextHandBuff', buff: { kind: 'tripletBonus', amount: 30 } },
  },
  {
    id: 'water-spirit',
    name: '水神咒',
    desc: '本回合（剩余每次出牌）连击不归零',
    cost: 7,
    category: 'instant',
    effect: { kind: 'lockComboThisRound' },
  },
  {
    id: 'duster',
    name: '拂尘',
    desc: '重新洗剩余牌墙',
    cost: 4,
    category: 'instant',
    effect: { kind: 'reshuffleWall' },
  },
  {
    id: 'leave-blank',
    name: '留白',
    desc: '本次出牌不消耗 1 次出牌机会（白送一手）',
    cost: 8,
    category: 'instant',
    effect: { kind: 'freeNextPlay' },
  },
  {
    id: 'reach-heaven',
    name: '通天',
    desc: '立刻摸 3 张到手牌（暂时超容；下次出牌后回到正常容量）',
    cost: 6,
    category: 'instant',
    effect: { kind: 'drawTiles', count: 3 },
  },
  {
    id: 'divine-calculation',
    name: '神算',
    desc: '查看牌墙顶 5 张',
    cost: 3,
    category: 'instant',
    effect: { kind: 'peekTopWall', count: 5 },
  },
  {
    id: 'steal-day',
    name: '偷天换日',
    desc: '把 1 张手牌和胡牌区某张交换',
    cost: 5,
    category: 'instant',
    effect: { kind: 'swapHandHu', hint: '先选 1 张手牌，再选 1 张胡牌区牌交换' },
  },
  {
    id: 'peach-plague',
    name: '桃花瘟',
    desc: '弃 4 张手牌，每张换为同 ID 的另一张（强制成对）',
    cost: 6,
    category: 'instant',
    effect: { kind: 'discardForcePair', need: 4, hint: '选 4 张手牌弃掉，换同 ID 的另一张' },
  },
];

export function getSchemeById(id: string): Scheme | undefined {
  return SCHEME_CATALOG.find(s => s.id === id);
}
