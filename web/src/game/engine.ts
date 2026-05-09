// 游戏引擎：状态机纯函数（Slice 3：V0.2 主动奇物 + 关间重置）
//
// 公开入口：
//   createNewRun()                              → 初始化一局
//   playSelected(state, playIndices, saveIndices, replacedUids?) → 出牌
//   discardSelected(state, indices)             → 弃换
//   settleEarly(state)                          → 提前收官
//   continueFromShop(state)                     → 从商店进入下一关
//   refreshShop / buyShopItem                   → 见 shop.ts
//
//   triggerRelic(state, relicId)                → 玩家点击奇物按钮
//   resolveRelicPick(state, payload)            → 选牌模态确认
//   cancelRelicPick(state)                      → 选牌模态取消（不扣 usesLeft）
//   closePeek(state)                            → 关闭灯笼/水晶球窥视
//   compassKeep(state) / compassDiscardSwap     → 罗盘选择保留/换牌
//
// 内部：
//   settleRound(state) → 关底结算 + 切到 'shop' / 'ended'

import type {
  GameState,
  Tile,
  LogEntry,
  RelicEffects,
  Relic,
  RelicId,
  RelicEffectDesc,
  HandBuff,
  PendingRelicPick,
  PendingPeek,
  ShopItem,
  Scheme,
  SchemeId,
  SealKind,
} from './types';
import { CONFIG } from './types';
import { buildWall, shuffle, draw, sortTiles, makeEphemeralTile } from './tiles';
import { evaluateImmediateScore } from './scoring/immediate';
import { evaluateHuAreaScore } from './scoring/huArea';
import {
  RELIC_CATALOG,
  aggregateRelicEffects,
  buildInitialRuntimes,
  resetRoundRuntimes,
  getRelicById,
} from './content/relics';
import {
  aggregateCharacterEffects,
  mergeIntoEffects,
} from './content/characters';
import { aggregateConstellationEffects } from './content/constellations';
import { getRoundConfig, isLastRound, TOTAL_ROUNDS } from './rounds';
import { generateShop } from './shop';

// 把 ownedRelics（auto类）+ ownedCharacters + appliedConstellations 聚合成总效果
function ownedEffectsOf(state: GameState): RelicEffects {
  const agg: RelicEffects = {};
  mergeIntoEffects(agg, aggregateRelicEffects(state.ownedRelics));
  mergeIntoEffects(agg, aggregateCharacterEffects(state.ownedCharacters));
  mergeIntoEffects(agg, aggregateConstellationEffects(state.appliedConstellations));
  return agg;
}

// 当前手牌容量（基础 + 盘古 +N + 香炉 tempHandCap）
// （目前所有出牌后清理使用 baseHandCap = HAND_SIZE + bonusHandSize；保留此函数供调试用）
function currentHandCap(state: GameState): number {
  const eff = ownedEffectsOf(state);
  return CONFIG.HAND_SIZE + (eff.bonusHandSize ?? 0) + state.tempHandCap;
}
void currentHandCap;

export function createNewRun(): GameState {
  const wall = shuffle(buildWall());
  const { drawn, rest } = draw(wall, CONFIG.HAND_SIZE);
  const r1 = getRoundConfig(1);
  return {
    phase: 'playing',
    chapter: 1,
    round: 1,
    totalRounds: TOTAL_ROUNDS,
    isBoss: r1.isBoss,
    blockedExtras: r1.blockedExtras ?? [],
    targetScore: r1.targetScore,
    immediateAccumulated: 0,
    hand: sortTiles(drawn),
    wall: rest,
    huArea: [],
    playsLeft: CONFIG.PLAYS_PER_ROUND,
    discardsLeft: CONFIG.DISCARDS_PER_ROUND,
    globalMultiplier: 1.0,
    comboCount: 0,
    endgameBonus: 0,
    log: [],
    gold: 0,
    ownedRelics: [],
    ownedCharacters: [],
    ownedSchemes: [],
    appliedConstellations: [],
    shop: null,
    relicRuntimes: {},
    handBuffs: [],
    pendingRelicPick: null,
    pendingPeek: null,
    pendingSchemePick: null,
    discard: [],
    tempHandCap: 0,
    shopExtraSlotsThisRound: 0,
    shopFreeRefreshUsed: false,
    comboLockedThisRound: false,
    freePlayPending: false,
  };
}

// ============ 出牌 ============

export function playSelected(
  state: GameState,
  playIndices: number[],
  saveIndices: number[],
  replacedUids: string[] = [],
): GameState {
  if (state.phase !== 'playing') return state;
  if (state.playsLeft <= 0) return state;
  if (state.pendingRelicPick || state.pendingPeek || state.pendingSchemePick) return state;

  if (playIndices.length < CONFIG.MIN_PLAY || playIndices.length > CONFIG.MAX_PLAY) {
    return state;
  }
  if (saveIndices.length > CONFIG.MAX_SAVE_PER_PLAY) return state;

  for (const i of playIndices) {
    if (i < 0 || i >= state.hand.length) return state;
  }
  const playSet = new Set(playIndices);
  for (const i of saveIndices) {
    if (!playSet.has(i)) return state;
  }

  const replaceSet = new Set(replacedUids);
  if (replaceSet.size !== replacedUids.length) return state;
  if (replacedUids.length > state.discardsLeft) return state;
  const huAreaUids = new Set(state.huArea.map(t => t.uid));
  for (const uid of replacedUids) {
    if (!huAreaUids.has(uid)) return state;
  }

  const finalHuAreaSize =
    state.huArea.length - replacedUids.length + saveIndices.length;
  if (finalHuAreaSize > CONFIG.HU_AREA_CAPACITY) return state;
  if (finalHuAreaSize < 0) return state;

  const huAreaRemain = CONFIG.HU_AREA_CAPACITY - state.huArea.length;
  const overflow = Math.max(0, saveIndices.length - huAreaRemain);
  if (replacedUids.length !== overflow) return state;

  // 取实际牌
  const played: Tile[] = playIndices.map(i => state.hand[i]);
  const saveSet = new Set(saveIndices);
  const saved: Tile[] = playIndices
    .filter(i => saveSet.has(i))
    .map(i => state.hand[i]);

  // 即时分（带奇物效果 + 本手 buff）
  const effects = ownedEffectsOf(state);
  // 水神咒：comboLockedThisRound 时把 lockComboNoReset 注入本手 buff
  const buffsForScoring: HandBuff[] = state.comboLockedThisRound
    ? [...state.handBuffs, { kind: 'lockComboNoReset' }]
    : state.handBuffs;
  const { breakdown, newCombo } = evaluateImmediateScore(
    played,
    state.comboCount,
    effects,
    buffsForScoring,
  );

  // 角色 hook：在本手出牌结算后追加分数
  //   - nezha     第 N 次出牌追加 +amount 分
  //   - big-hand  本手出 ≥threshold 张时追加 +amount 分
  const handIdx = CONFIG.PLAYS_PER_ROUND - state.playsLeft + 1;
  let hookBonus = 0;
  const hookLabels: string[] = [];
  for (const c of state.ownedCharacters) {
    if (c.hook === 'nezha' && handIdx === CONFIG.NEZHA_HAND_INDEX) {
      hookBonus += c.hookAmount ?? 0;
      hookLabels.push(`${c.name} +${c.hookAmount ?? 0}`);
    } else if (c.hook === 'big-hand' && played.length >= (c.hookThreshold ?? 5)) {
      hookBonus += c.hookAmount ?? 0;
      hookLabels.push(`${c.name} +${c.hookAmount ?? 0}`);
    }
  }
  const adjustedTotal = breakdown.total + hookBonus;
  const adjustedBreakdown = hookBonus > 0
    ? {
        ...breakdown,
        total: Math.round(adjustedTotal * 100) / 100,
        components: [...breakdown.components, ...hookLabels],
      }
    : breakdown;

  // 更新手牌（"直至下次出牌前"窗口收尾）：
  //   1. 移除已出的牌
  //   2. 清掉所有未出的 ephemeral 牌（桃木剑/葫芦的临时变形 → 不补摸、不入弃牌堆）
  //   3. tempHandCap 归零（香炉的临时容量 +N 也只保留到这次出牌前）
  //   4. 补摸到 HAND_SIZE
  const playedUids = new Set(played.map(t => t.uid));
  const survivedHand = state.hand
    .filter(t => !playedUids.has(t.uid))
    .filter(t => !t.ephemeral);

  // 弃牌堆累加：被打出但未存入胡牌区、且非 ephemeral 的牌；以及胡牌区被替换出来的牌
  // 玻璃印 25% 破碎：销毁不进 discard
  const savedUids = new Set(saved.map(t => t.uid));
  const playedNonSavedNonEphemeral = played.filter(t => !t.ephemeral && !savedUids.has(t.uid));
  const playedToDiscard: Tile[] = [];
  let glassShattered = 0;
  for (const t of playedNonSavedNonEphemeral) {
    const hasGlass = (t.seals ?? []).includes('glass');
    if (hasGlass && Math.random() < CONFIG.GLASS_SHATTER_CHANCE) {
      glassShattered++;       // 销毁，不入弃牌堆
      continue;
    }
    playedToDiscard.push(t);
  }
  const replacedTiles = state.huArea.filter(t => replaceSet.has(t.uid));

  // 容量恢复到 HAND_SIZE + 盘古 +N，多余/不足都按目标对齐
  const baseHandCap = CONFIG.HAND_SIZE + (effects.bonusHandSize ?? 0);
  const truncatedSurvived = survivedHand.slice(0, baseHandCap);
  const need = Math.max(0, baseHandCap - truncatedSurvived.length);
  const { drawn, rest } = draw(state.wall, need);
  const newHand = sortTiles([...truncatedSurvived, ...drawn]);

  // 胡牌区（替换 + 新增）
  const newHuArea = [
    ...state.huArea.filter(t => !replaceSet.has(t.uid)),
    ...saved,
  ];

  // 战报
  const logEntry: LogEntry = {
    hand: handIdx,
    played: played.map(t => t.id),
    saved: saved.map(t => t.id),
    breakdown: glassShattered > 0
      ? { ...adjustedBreakdown, components: [...adjustedBreakdown.components, `玻璃 ${glassShattered} 碎`] }
      : adjustedBreakdown,
    scoreAfter: state.immediateAccumulated + adjustedTotal,
  };

  let next: GameState = {
    ...state,
    hand: newHand,
    wall: rest,
    huArea: newHuArea,
    // 留白：freePlayPending 为 true 时不扣 playsLeft（消耗一次 buff）
    playsLeft: state.freePlayPending ? state.playsLeft : state.playsLeft - 1,
    discardsLeft: state.discardsLeft - replacedUids.length,
    comboCount: newCombo,
    immediateAccumulated:
      Math.round((state.immediateAccumulated + adjustedTotal) * 100) / 100,
    log: [...state.log, logEntry],
    handBuffs: [],     // 出牌后清空本手 buff
    tempHandCap: 0,    // 出牌后清空临时容量（香炉）
    freePlayPending: false,   // 留白消耗
    discard: [...state.discard, ...playedToDiscard, ...replacedTiles],
  };

  if (next.playsLeft === 0) {
    next = settleRound(next);
  }

  return next;
}

// ============ 弃换 ============

export function discardSelected(state: GameState, indices: number[]): GameState {
  if (state.phase !== 'playing') return state;
  if (state.pendingRelicPick || state.pendingPeek || state.pendingSchemePick) return state;
  if (indices.length === 0) return state;
  if (indices.length > state.discardsLeft) return state;

  for (const i of indices) {
    if (i < 0 || i >= state.hand.length) return state;
  }
  if (new Set(indices).size !== indices.length) return state;

  const idxSet = new Set(indices);
  const discarded = state.hand.filter((_, i) => idxSet.has(i));
  const remaining = state.hand.filter((_, i) => !idxSet.has(i));
  const need = indices.length;
  const { drawn, rest } = draw(state.wall, need);

  return {
    ...state,
    hand: sortTiles([...remaining, ...drawn]),
    wall: rest,
    discardsLeft: state.discardsLeft - indices.length,
    discard: [...state.discard, ...discarded.filter(t => !t.ephemeral)],
  };
}

// ============ 提前收官 ============

export function settleEarly(state: GameState): GameState {
  if (state.phase !== 'playing') return state;
  if (state.playsLeft > CONFIG.EARLY_SETTLE_UNLOCK_AT) return state;
  if (state.playsLeft <= 0) return state;
  if (state.pendingRelicPick || state.pendingPeek || state.pendingSchemePick) return state;

  const bonus = state.playsLeft * CONFIG.EARLY_SETTLE_BONUS_PER;
  const withBonus: GameState = {
    ...state,
    endgameBonus: state.endgameBonus + bonus,
    playsLeft: 0,
  };
  return settleRound(withBonus);
}

// ============ 关底结算（内部，cheats.ts 也会复用） ============

export function settleRound(state: GameState): GameState {
  const effects = ownedEffectsOf(state);
  const result = evaluateHuAreaScore(
    state.huArea,
    state.immediateAccumulated,
    state.endgameBonus,
    effects,
    state.blockedExtras,
  );

  const totalScore =
    (state.immediateAccumulated + result.finalScore) * state.globalMultiplier;
  const passed = totalScore >= state.targetScore;

  if (!passed) {
    return {
      ...state,
      phase: 'ended',
      endResult: 'defeat',
      result,
    };
  }

  const goldEarned = computeGoldReward(
    totalScore,
    state.targetScore,
    state.playsLeft,
    state.gold,
    effects,
    state.ownedRelics.length,
    state.ownedCharacters,
  );
  const newGold = state.gold + goldEarned;

  if (isLastRound(state.round)) {
    return {
      ...state,
      phase: 'ended',
      endResult: 'victory',
      result,
      gold: newGold,
    };
  }

  const interim: GameState = {
    ...state,
    phase: 'shop',
    result,
    gold: newGold,
    shopExtraSlotsThisRound: 0,
    shopFreeRefreshUsed: false,
  };
  return {
    ...interim,
    shop: generateShop(interim),
  };
}

function computeGoldReward(
  totalScore: number,
  target: number,
  playsLeft: number,
  goldBefore: number,
  effects: RelicEffects,
  relicCount: number,
  characters: import('./types').Character[],
): number {
  const base = CONFIG.GOLD_BASE_REWARD;
  const overshoot = Math.min(
    CONFIG.GOLD_OVERSHOOT_MAX,
    Math.max(0, Math.floor((totalScore - target) / CONFIG.GOLD_OVERSHOOT_PER)),
  );
  const remainPlay = playsLeft * CONFIG.GOLD_REMAIN_PLAY_PER;
  const interest = Math.min(
    CONFIG.INTEREST_MAX,
    Math.floor(goldBefore / CONFIG.INTEREST_PER),
  );
  const flatBonus = effects.extraGoldPerRound ?? 0;     // 灶王 / 张果老
  const perRelicBonus = (effects.goldPerRelicOwned ?? 0) * relicCount;  // 财神

  // 角色 hook：gold-threshold（貔貅）
  let goldThresholdBonus = 0;
  for (const c of characters) {
    if (c.hook === 'gold-threshold' && goldBefore >= (c.hookThreshold ?? 0)) {
      goldThresholdBonus += c.hookAmount ?? 0;
    }
  }

  return base + overshoot + remainPlay + interest + flatBonus + perRelicBonus + goldThresholdBonus;
}

// ============ 商店 → 下一关 ============

export function continueFromShop(state: GameState): GameState {
  if (state.phase !== 'shop') return state;
  const nextRoundNum = state.round + 1;
  const cfg = getRoundConfig(nextRoundNum);

  const wall = shuffle(buildWall());
  const eff = ownedEffectsOf(state);
  const baseHandSize = CONFIG.HAND_SIZE + (eff.bonusHandSize ?? 0);
  const { drawn, rest } = draw(wall, baseHandSize);

  // 关间重置：所有 round 类奇物 usesLeft 恢复 max；run 类不动
  const newRuntimes = resetRoundRuntimes(state.ownedRelics, state.relicRuntimes);

  // 紫微星君 hook：每过 1 关 globalMultiplier += amount
  let newGlobalMult = state.globalMultiplier;
  for (const c of state.ownedCharacters) {
    if (c.hook === 'global-cumulative') {
      newGlobalMult += c.hookAmount ?? 0;
    }
  }

  return {
    ...state,
    phase: 'playing',
    round: nextRoundNum,
    isBoss: cfg.isBoss,
    blockedExtras: cfg.blockedExtras ?? [],
    targetScore: cfg.targetScore,
    immediateAccumulated: 0,
    hand: sortTiles(drawn),
    wall: rest,
    huArea: [],
    playsLeft: CONFIG.PLAYS_PER_ROUND + (eff.bonusPlaysPerRound ?? 0),       // 文昌帝君 +1
    discardsLeft: CONFIG.DISCARDS_PER_ROUND + (eff.bonusDiscardsPerRound ?? 0), // 判官 +5
    comboCount: 0,
    endgameBonus: 0,
    globalMultiplier: newGlobalMult,    // 紫微累积
    result: undefined,
    log: [],
    shop: null,
    relicRuntimes: newRuntimes,
    handBuffs: [],
    pendingRelicPick: null,
    pendingPeek: null,
    pendingSchemePick: null,
    discard: [],
    tempHandCap: 0,
    shopExtraSlotsThisRound: 0,
    shopFreeRefreshUsed: false,
    comboLockedThisRound: false,
    freePlayPending: false,
  };
}

// ============ 奇物：购入时初始化 runtime（供 shop.ts 调用） ============

export function attachRelicRuntime(state: GameState, relic: Relic): GameState {
  if (state.relicRuntimes[relic.id]) return state;
  return {
    ...state,
    relicRuntimes: {
      ...state.relicRuntimes,
      [relic.id]: { usesLeft: relic.frequency.max },
    },
  };
}

// ============ 奇物：出售（半价回收）============

// 出售返还金额（向上取整）
export function sellValueOf(relic: Relic): number {
  return Math.ceil(relic.cost * CONFIG.RELIC_SELL_RATIO);
}

// 仅在 shop 阶段允许出售；从 ownedRelics + relicRuntimes 移除并返还金币
export function sellRelic(state: GameState, relicId: RelicId): GameState {
  if (state.phase !== 'shop') return state;
  if (state.pendingRelicPick || state.pendingPeek) return state;
  const idx = state.ownedRelics.findIndex(r => r.id === relicId);
  if (idx < 0) return state;
  const relic = state.ownedRelics[idx];
  const refund = sellValueOf(relic);

  // 移除 runtime
  const newRuntimes = { ...state.relicRuntimes };
  delete newRuntimes[relicId];

  return {
    ...state,
    gold: state.gold + refund,
    ownedRelics: state.ownedRelics.filter(r => r.id !== relicId),
    relicRuntimes: newRuntimes,
  };
}

// ============ 角色：购入 / 出售 ============

export function sellCharacterValueOf(character: import('./types').Character): number {
  return Math.ceil(character.cost * CONFIG.RELIC_SELL_RATIO);
}

export function buyCharacter(state: GameState, character: import('./types').Character): GameState {
  if (state.phase !== 'shop') return state;
  if (state.gold < character.cost) return state;
  if (state.ownedCharacters.some(c => c.id === character.id)) return state;
  if (state.ownedCharacters.length >= CONFIG.OWNED_CHARACTER_CAP) return state;

  return {
    ...state,
    gold: state.gold - character.cost,
    ownedCharacters: [...state.ownedCharacters, character],
  };
}

export function sellCharacter(state: GameState, characterId: string): GameState {
  if (state.phase !== 'shop') return state;
  if (state.pendingRelicPick || state.pendingPeek) return state;
  const target = state.ownedCharacters.find(c => c.id === characterId);
  if (!target) return state;
  const refund = sellCharacterValueOf(target);
  return {
    ...state,
    gold: state.gold + refund,
    ownedCharacters: state.ownedCharacters.filter(c => c.id !== characterId),
  };
}

export function canTriggerRelic(state: GameState, relicId: RelicId): boolean {
  if (state.pendingRelicPick || state.pendingPeek || state.pendingSchemePick) return false;
  const relic = state.ownedRelics.find(r => r.id === relicId);
  if (!relic) return false;
  const rt = state.relicRuntimes[relicId];
  if (!rt || rt.usesLeft <= 0) return false;

  // trigger 时机判断
  if (relic.trigger === 'shop' && state.phase !== 'shop') return false;
  if (relic.trigger === 'pre-play' && state.phase !== 'playing') return false;
  if (relic.trigger === 'any-playing' && state.phase !== 'playing') return false;
  if (relic.trigger === 'auto') return false;     // 被动不可手动触发
  return true;
}

export function triggerRelic(state: GameState, relicId: RelicId): GameState {
  if (!canTriggerRelic(state, relicId)) return state;
  const relic = state.ownedRelics.find(r => r.id === relicId);
  if (!relic) return state;

  const next = applyRelicEffect(state, relic, relic.effect);
  if (next === state) return state;

  // 若进入了 pendingRelicPick：暂不扣 usesLeft（resolve 后再扣）
  if (next.pendingRelicPick && !state.pendingRelicPick) {
    return next;
  }

  return decrementUses(next, relicId);
}

function decrementUses(state: GameState, relicId: RelicId): GameState {
  const rt = state.relicRuntimes[relicId];
  if (!rt) return state;
  return {
    ...state,
    relicRuntimes: {
      ...state.relicRuntimes,
      [relicId]: { usesLeft: rt.usesLeft - 1 },
    },
  };
}

function pushHandBuff(state: GameState, buff: HandBuff): GameState {
  return { ...state, handBuffs: [...state.handBuffs, buff] };
}

// 按 effect.kind 派发；可能进入 pending 状态等待 resolve
function applyRelicEffect(state: GameState, relic: Relic, eff: RelicEffectDesc): GameState {
  switch (eff.kind) {
    case 'addHandBuff':
      return pushHandBuff(state, eff.buff);

    case 'pickHandThenBuffTile': {
      // 朱砂石：先 pick-hand，resolve 时 push tileBaseMult
      const pending: PendingRelicPick = {
        relicId: relic.id,
        kind: 'pick-hand',
        hint: eff.hint,
      };
      return { ...state, pendingRelicPick: pending };
    }

    case 'extraHandTile': {
      // 桃木剑：随机生成一张 ephemeral 牌加入手牌
      const tile = makeEphemeralTile();
      return { ...state, hand: sortTiles([...state.hand, tile]) };
    }

    case 'replaceHandTile':
      return {
        ...state,
        pendingRelicPick: { relicId: relic.id, kind: 'pick-hand', hint: eff.hint },
      };

    case 'recallHuTile':
      if (state.huArea.length === 0) return state;
      return {
        ...state,
        pendingRelicPick: { relicId: relic.id, kind: 'pick-huArea', hint: eff.hint },
      };

    case 'discardDraw':
      return {
        ...state,
        pendingRelicPick: { relicId: relic.id, kind: 'pick-hand', hint: eff.hint },
      };

    case 'morphTile':
      return {
        ...state,
        pendingRelicPick: { relicId: relic.id, kind: 'pick-hand-then-id', hint: eff.hint },
      };

    case 'addGold':
      return { ...state, gold: state.gold + eff.amount };

    case 'addDiscards':
      return { ...state, discardsLeft: state.discardsLeft + eff.amount };

    case 'expandHandThisRound': {
      const newCap = state.tempHandCap + eff.amount;
      // 立即把多出来的容量补满
      const need = (CONFIG.HAND_SIZE + newCap) - state.hand.length;
      if (need > 0) {
        const { drawn, rest } = draw(state.wall, need);
        return {
          ...state,
          tempHandCap: newCap,
          hand: sortTiles([...state.hand, ...drawn]),
          wall: rest,
        };
      }
      return { ...state, tempHandCap: newCap };
    }

    case 'peekWall': {
      const peekTiles = state.wall.slice(0, eff.count);
      const peek: PendingPeek = { mode: 'view', tiles: peekTiles };
      return { ...state, pendingPeek: peek };
    }

    case 'peekAndSwap': {
      if (state.wall.length === 0) return state;
      const peek: PendingPeek = { mode: 'swap', tile: state.wall[0] };
      return { ...state, pendingPeek: peek };
    }

    case 'shopFreeRefresh': {
      if (state.phase !== 'shop' || !state.shop) return state;
      if (state.shopFreeRefreshUsed) return state;
      // 直接重生成 shop（不扣金币、不递增 refreshCost），并标记已用
      const newShop = generateShop(state);
      return {
        ...state,
        shopFreeRefreshUsed: true,
        shop: {
          ...newShop,
          refreshCost: state.shop.refreshCost,    // 保留原刷新费
          refreshes: state.shop.refreshes + 1,
        },
      };
    }

    case 'shopExtraSlots': {
      if (state.phase !== 'shop' || !state.shop) return state;
      const ownedRelicIds = new Set(state.ownedRelics.map(r => r.id));
      const ownedCharIds = new Set(state.ownedCharacters.map(c => c.id));
      // 排除已在商店里的避免重复
      for (const it of state.shop.items) {
        if (it.kind === 'relic' && it.relic) ownedRelicIds.add(it.relic.id);
        if (it.kind === 'character' && it.character) ownedCharIds.add(it.character.id);
      }
      // 从奇物池补 extra（保持纯奇物，避免引入复杂角色采样）
      const pool = RELIC_CATALOG.filter(r => !ownedRelicIds.has(r.id));
      const arr = [...pool];
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      const candidate = arr.slice(0, Math.min(eff.amount, arr.length));
      const startIdx = state.shop.items.length;
      const extra: ShopItem[] = candidate.map((r, i) => ({
        slotId: `slot-${startIdx + i}`,
        kind: 'relic',
        relic: r,
        bought: false,
      }));
      return {
        ...state,
        shopExtraSlotsThisRound: state.shopExtraSlotsThisRound + eff.amount,
        shop: { ...state.shop, items: [...state.shop.items, ...extra] },
      };
    }

    case 'reshuffleDiscard': {
      if (state.discard.length === 0) return state;
      const reshuffled = shuffle(state.discard);
      return {
        ...state,
        wall: [...reshuffled, ...state.wall],
        discard: [],
      };
    }
  }
}

// （shopExtraSlots 直接内联池抽，不再保留 pickRefreshItems 工具函数）

// ============ 奇物：选牌模态确认 ============

export type RelicPickPayload =
  | { kind: 'tile-uid'; uid: string }
  | { kind: 'tile-id'; tileId: import('./types').TileId };

export function resolveRelicPick(state: GameState, payload: RelicPickPayload): GameState {
  if (!state.pendingRelicPick) return state;
  const pending = state.pendingRelicPick;
  const relic = state.ownedRelics.find(r => r.id === pending.relicId);
  if (!relic) return state;

  // 根据 effect.kind + pending.kind 派发
  const eff = relic.effect;

  // pick-hand 类（朱砂石 / 羽扇 / 算盘 / 葫芦第一步）
  if (pending.kind === 'pick-hand' && payload.kind === 'tile-uid') {
    const tileIdx = state.hand.findIndex(t => t.uid === payload.uid);
    if (tileIdx < 0) return state;
    const tile = state.hand[tileIdx];

    if (eff.kind === 'pickHandThenBuffTile') {
      // 朱砂石：注入 tileBaseMult buff，pending 清空、扣使用
      const next = pushHandBuff(state, { kind: 'tileBaseMult', uid: tile.uid, factor: eff.factor });
      return decrementUses({ ...next, pendingRelicPick: null }, relic.id);
    }

    if (eff.kind === 'replaceHandTile') {
      // 羽扇：选中牌洗回牌墙底，draw 1
      const remaining = state.hand.filter(t => t.uid !== tile.uid);
      const newWall = [...state.wall, tile];
      const { drawn, rest } = draw(newWall, 1);
      return decrementUses(
        {
          ...state,
          hand: sortTiles([...remaining, ...drawn]),
          wall: rest,
          pendingRelicPick: null,
        },
        relic.id,
      );
    }

    if (eff.kind === 'discardDraw') {
      // 算盘：选中牌入弃牌堆，draw 1
      const remaining = state.hand.filter(t => t.uid !== tile.uid);
      const { drawn, rest } = draw(state.wall, 1);
      return decrementUses(
        {
          ...state,
          hand: sortTiles([...remaining, ...drawn]),
          wall: rest,
          discard: tile.ephemeral ? state.discard : [...state.discard, tile],
          pendingRelicPick: null,
        },
        relic.id,
      );
    }
  }

  // pick-huArea（玉如意）
  if (pending.kind === 'pick-huArea' && payload.kind === 'tile-uid') {
    if (eff.kind === 'recallHuTile') {
      const tileIdx = state.huArea.findIndex(t => t.uid === payload.uid);
      if (tileIdx < 0) return state;
      const tile = state.huArea[tileIdx];
      // 若手牌已满（含 tempHandCap），不允许（容错：直接拒绝）
      if (state.hand.length >= currentHandCap(state)) return state;
      return decrementUses(
        {
          ...state,
          huArea: state.huArea.filter(t => t.uid !== tile.uid),
          hand: sortTiles([...state.hand, tile]),
          pendingRelicPick: null,
        },
        relic.id,
      );
    }
  }

  // pick-hand-then-id（葫芦第一步：选手牌）
  if (pending.kind === 'pick-hand-then-id' && payload.kind === 'tile-uid') {
    const tileIdx = state.hand.findIndex(t => t.uid === payload.uid);
    if (tileIdx < 0) return state;
    return {
      ...state,
      pendingRelicPick: { ...pending, pickedHandUid: payload.uid },
    };
  }

  // pick-hand-then-id（葫芦第二步：选目标 ID）
  if (pending.kind === 'pick-hand-then-id' && payload.kind === 'tile-id' && pending.pickedHandUid) {
    if (eff.kind === 'morphTile') {
      const original = state.hand.find(t => t.uid === pending.pickedHandUid);
      if (!original) return state;
      // 用 ephemeral 标记的"变形牌"替换原位（保留 uid 链路简单：换成新 ephemeral 牌）
      const morphed = makeEphemeralTile(payload.tileId);
      const newHand = state.hand.map(t => t.uid === pending.pickedHandUid ? morphed : t);
      // 原牌进弃牌堆（非 ephemeral）
      return decrementUses(
        {
          ...state,
          hand: sortTiles(newHand),
          discard: original.ephemeral ? state.discard : [...state.discard, original],
          pendingRelicPick: null,
        },
        relic.id,
      );
    }
  }

  return state;
}

export function cancelRelicPick(state: GameState): GameState {
  if (!state.pendingRelicPick) return state;
  return { ...state, pendingRelicPick: null };
}

// ============ 奇物：窥视模态 ============

export function closePeek(state: GameState): GameState {
  if (!state.pendingPeek) return state;
  // peek 只是看，触发时已扣 usesLeft（在 triggerRelic 流程中），关闭即清理
  return { ...state, pendingPeek: null };
}

// 罗盘：丢弃当前看到的牌、补摸 1 张
export function compassDiscardSwap(state: GameState): GameState {
  if (!state.pendingPeek || state.pendingPeek.mode !== 'swap') return state;
  if (state.wall.length === 0) return state;
  // 把牌墙顶 1 张移到 discard，再不变 wall
  const [top, ...rest] = state.wall;
  return {
    ...state,
    wall: rest,
    discard: top.ephemeral ? state.discard : [...state.discard, top],
    pendingPeek: null,
  };
}

// 罗盘：保留（不换），直接关闭
export function compassKeep(state: GameState): GameState {
  if (!state.pendingPeek || state.pendingPeek.mode !== 'swap') return state;
  return { ...state, pendingPeek: null };
}

// ============ UI 辅助 ============

export function canSettleEarly(state: GameState): boolean {
  return (
    state.phase === 'playing' &&
    state.playsLeft > 0 &&
    state.playsLeft <= CONFIG.EARLY_SETTLE_UNLOCK_AT &&
    !state.pendingRelicPick &&
    !state.pendingPeek
  );
}

export function isVictory(state: GameState): boolean {
  return state.phase === 'ended' && state.endResult === 'victory';
}

// 给 UI 用：当前手牌容量
export function getHandCap(state: GameState): number {
  return currentHandCap(state);
}

// re-export for testing
export { buildInitialRuntimes, getRelicById };

// ============ 计策牌 ============

// 计策槽位上限：基础 3 + 美猴王 +1
export function getSchemeCap(state: GameState): number {
  const hasMeihouwang = state.ownedCharacters.some(c => c.id === 'meihouwang');
  return CONFIG.OWNED_SCHEME_CAP_BASE + (hasMeihouwang ? CONFIG.OWNED_SCHEME_CAP_MEIHOUWANG_BONUS : 0);
}

// 玩家点击计策牌 → 触发对应 effect
export function activateScheme(state: GameState, schemeId: SchemeId): GameState {
  if (state.phase !== 'playing') return state;
  if (state.pendingRelicPick || state.pendingPeek || state.pendingSchemePick) return state;
  const scheme = state.ownedSchemes.find(s => s.id === schemeId);
  if (!scheme) return state;

  const eff = scheme.effect;

  // ---- 需要选牌交互的：进入 pendingSchemePick 等待 ----
  if (eff.kind === 'applySeal') {
    return {
      ...state,
      pendingSchemePick: {
        schemeId: scheme.id,
        kind: 'apply-seal',
        seal: eff.seal,
        source: 'both',
        hint: eff.hint,
      },
    };
  }
  if (eff.kind === 'swapHandHu') {
    return {
      ...state,
      pendingSchemePick: {
        schemeId: scheme.id,
        kind: 'swap-hand',
        hint: eff.hint,
      },
    };
  }
  if (eff.kind === 'discardForcePair') {
    return {
      ...state,
      pendingSchemePick: {
        schemeId: scheme.id,
        kind: 'multi-discard',
        hint: eff.hint,
        need: eff.need,
        selected: [],
      },
    };
  }

  // ---- 立即效果（无需选牌）：消耗 1 张计策，应用效果 ----
  const consumed = removeFirstById(state.ownedSchemes, scheme.id);

  if (eff.kind === 'addScore') {
    return {
      ...state,
      ownedSchemes: consumed,
      immediateAccumulated:
        Math.round((state.immediateAccumulated + eff.amount) * 100) / 100,
    };
  }
  if (eff.kind === 'addNextHandBuff') {
    return { ...state, ownedSchemes: consumed, handBuffs: [...state.handBuffs, eff.buff] };
  }
  if (eff.kind === 'lockComboThisRound') {
    return { ...state, ownedSchemes: consumed, comboLockedThisRound: true };
  }
  if (eff.kind === 'reshuffleWall') {
    return { ...state, ownedSchemes: consumed, wall: shuffle(state.wall) };
  }
  if (eff.kind === 'freeNextPlay') {
    return { ...state, ownedSchemes: consumed, freePlayPending: true };
  }
  if (eff.kind === 'drawTiles') {
    const { drawn, rest } = draw(state.wall, eff.count);
    return {
      ...state,
      ownedSchemes: consumed,
      hand: sortTiles([...state.hand, ...drawn]),
      wall: rest,
    };
  }
  if (eff.kind === 'peekTopWall') {
    const top = state.wall.slice(0, eff.count);
    return {
      ...state,
      ownedSchemes: consumed,
      pendingPeek: { mode: 'view', tiles: top },
    };
  }

  return state;
}

// 玩家在 PickTileForSealModal / Swap / Multi 模态选了牌 → 应用 + 消耗
export function resolveSchemePick(state: GameState, uid: string): GameState {
  if (!state.pendingSchemePick) return state;
  const pending = state.pendingSchemePick;
  const scheme = state.ownedSchemes.find(s => s.id === pending.schemeId);
  if (!scheme) return state;

  // ---- 应用印记（apply-seal） ----
  if (pending.kind === 'apply-seal') {
    const inHand = state.hand.some(t => t.uid === uid);
    const inHu = state.huArea.some(t => t.uid === uid);
    if (!inHand && !inHu) return state;

    const updateTileSeals = (t: Tile): Tile => {
      if (t.uid !== uid) return t;
      const seals = t.seals ?? [];
      if (seals.includes(pending.seal)) return t;       // 同种印记不重复打
      return { ...t, seals: [...seals, pending.seal] };
    };

    return {
      ...state,
      hand: state.hand.map(updateTileSeals),
      huArea: state.huArea.map(updateTileSeals),
      ownedSchemes: removeFirstById(state.ownedSchemes, scheme.id),
      pendingSchemePick: null,
    };
  }

  // ---- 偷天换日 step1：选定手牌，进入 step2 ----
  if (pending.kind === 'swap-hand') {
    const inHand = state.hand.some(t => t.uid === uid);
    if (!inHand) return state;
    return {
      ...state,
      pendingSchemePick: {
        schemeId: pending.schemeId,
        kind: 'swap-hu',
        hint: pending.hint,
        pickedHandUid: uid,
      },
    };
  }

  // ---- 偷天换日 step2：选胡牌区，执行交换 ----
  if (pending.kind === 'swap-hu') {
    const handTile = state.hand.find(t => t.uid === pending.pickedHandUid);
    const huTile = state.huArea.find(t => t.uid === uid);
    if (!handTile || !huTile) return state;
    const newHand = state.hand.map(t => t.uid === pending.pickedHandUid ? huTile : t);
    const newHu = state.huArea.map(t => t.uid === uid ? handTile : t);
    return {
      ...state,
      hand: sortTiles(newHand),
      huArea: newHu,
      ownedSchemes: removeFirstById(state.ownedSchemes, scheme.id),
      pendingSchemePick: null,
    };
  }

  return state;
}

// 桃花瘟：玩家在 multi-discard 模态切换选中（点已选则取消）；不消耗计策
export function toggleSchemeMultiSelect(state: GameState, uid: string): GameState {
  if (!state.pendingSchemePick) return state;
  const p = state.pendingSchemePick;
  if (p.kind !== 'multi-discard') return state;
  if (!state.hand.some(t => t.uid === uid)) return state;
  const has = p.selected.includes(uid);
  if (has) {
    return {
      ...state,
      pendingSchemePick: { ...p, selected: p.selected.filter(u => u !== uid) },
    };
  }
  if (p.selected.length >= p.need) return state;
  return {
    ...state,
    pendingSchemePick: { ...p, selected: [...p.selected, uid] },
  };
}

// 桃花瘟：确认选定 N 张 → 弃 + 摸 N 张同 id（从牌墙取；牌墙没同 id 时跳过）
export function confirmSchemeMultiPick(state: GameState): GameState {
  if (!state.pendingSchemePick) return state;
  const p = state.pendingSchemePick;
  if (p.kind !== 'multi-discard') return state;
  if (p.selected.length !== p.need) return state;
  const scheme = state.ownedSchemes.find(s => s.id === p.schemeId);
  if (!scheme) return state;

  // 取出选中的手牌（保留它们的 id 用于配对摸牌）
  const selectedSet = new Set(p.selected);
  const discarded = state.hand.filter(t => selectedSet.has(t.uid));
  const remainingHand = state.hand.filter(t => !selectedSet.has(t.uid));

  // 从 wall 里依次取同 id 的牌；找不到就放回（不补这一张）
  const wallCopy = [...state.wall];
  const drawn: Tile[] = [];
  for (const d of discarded) {
    const idx = wallCopy.findIndex(t => t.id === d.id);
    if (idx >= 0) {
      drawn.push(wallCopy[idx]);
      wallCopy.splice(idx, 1);
    }
  }

  return {
    ...state,
    hand: sortTiles([...remainingHand, ...drawn]),
    wall: wallCopy,
    discard: [...state.discard, ...discarded],
    ownedSchemes: removeFirstById(state.ownedSchemes, scheme.id),
    pendingSchemePick: null,
  };
}

export function cancelSchemePick(state: GameState): GameState {
  if (!state.pendingSchemePick) return state;
  return { ...state, pendingSchemePick: null };
}

// 出售计策（半价回收）—— 仅 shop 阶段
export function sellSchemeValueOf(scheme: Scheme): number {
  return Math.ceil(scheme.cost * CONFIG.RELIC_SELL_RATIO);
}

export function sellScheme(state: GameState, schemeId: SchemeId): GameState {
  if (state.phase !== 'shop') return state;
  if (state.pendingRelicPick || state.pendingPeek || state.pendingSchemePick) return state;
  const target = state.ownedSchemes.find(s => s.id === schemeId);
  if (!target) return state;
  return {
    ...state,
    gold: state.gold + sellSchemeValueOf(target),
    ownedSchemes: removeFirstById(state.ownedSchemes, schemeId),
  };
}

// 工具：从数组里移除第一个 id 匹配的元素（同 id 可叠购计策时需要）
function removeFirstById<T extends { id: string }>(arr: T[], id: string): T[] {
  const idx = arr.findIndex(x => x.id === id);
  if (idx < 0) return arr;
  return [...arr.slice(0, idx), ...arr.slice(idx + 1)];
}

// 暴露 SealKind 类型给 UI（顺便引用避免 TS 把它当未用）
export type { SealKind };
