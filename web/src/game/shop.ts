// 商店：生成 / 刷新 / 购买（V0.5：四类混合采样 奇物 + 角色 + 计策 + 天象）
//
// 采样比例：奇物 40% / 角色 25% / 计策 15% / 天象 20%
// 商品：从四池随机选 N 张未拥有/可叠购的
// 刷新：再随机抽 N 张，费用递增（2、3、4...）（财童子可减 1）
// 购买：扣金币，加到对应栏位

import type { GameState, ShopItem, ShopState, Relic, Character, Scheme, Constellation } from './types';
import { CONFIG } from './types';
import { RELIC_CATALOG, aggregateRelicEffects } from './content/relics';
import { CHARACTER_CATALOG, aggregateCharacterEffects } from './content/characters';
import { SCHEME_CATALOG } from './content/schemes';
import { CONSTELLATION_CATALOG } from './content/constellations';

const RELIC_RATIO = 0.4;
const CHARACTER_RATIO = 0.25;
const SCHEME_RATIO = 0.15;
// 剩余 0.2 分给 constellation

type SampledItem =
  | { kind: 'relic'; relic: Relic }
  | { kind: 'character'; character: Character }
  | { kind: 'scheme'; scheme: Scheme }
  | { kind: 'constellation'; constellation: Constellation };

function pickShopItems(
  state: GameState,
  count: number,
  rng: () => number = Math.random,
): SampledItem[] {
  const ownedRelicIds = new Set(state.ownedRelics.map(r => r.id));
  const ownedCharIds = new Set(state.ownedCharacters.map(c => c.id));
  // 计策 / 天象可重复购买，不去重；只看持有上限（计策有，天象无）
  const relicPool = RELIC_CATALOG.filter(r => !ownedRelicIds.has(r.id));
  const charPool = CHARACTER_CATALOG.filter(c => !ownedCharIds.has(c.id));
  const schemePool = SCHEME_CATALOG.slice();
  const constPool = CONSTELLATION_CATALOG.slice();

  const relicShuffled = shuffle(relicPool, rng);
  const charShuffled = shuffle(charPool, rng);
  const schemeShuffled = shuffle(schemePool, rng);
  const constShuffled = shuffle(constPool, rng);

  let ri = 0, ci = 0, si = 0, ti = 0;
  const out: SampledItem[] = [];

  for (let i = 0; i < count; i++) {
    const r = rng();
    let kind: 'relic' | 'character' | 'scheme' | 'constellation';
    if (r < RELIC_RATIO) kind = 'relic';
    else if (r < RELIC_RATIO + CHARACTER_RATIO) kind = 'character';
    else if (r < RELIC_RATIO + CHARACTER_RATIO + SCHEME_RATIO) kind = 'scheme';
    else kind = 'constellation';

    // 兜底：如果该池空了，按优先级降级
    let picked: SampledItem | undefined;
    const tryPick = (k: typeof kind): SampledItem | undefined => {
      if (k === 'relic' && ri < relicShuffled.length) return { kind: 'relic', relic: relicShuffled[ri++] };
      if (k === 'character' && ci < charShuffled.length) return { kind: 'character', character: charShuffled[ci++] };
      if (k === 'scheme' && si < schemeShuffled.length) return { kind: 'scheme', scheme: schemeShuffled[si++] };
      if (k === 'constellation' && ti < constShuffled.length) return { kind: 'constellation', constellation: constShuffled[ti++] };
      return undefined;
    };
    picked = tryPick(kind);
    if (!picked) {
      // 降级遍历
      for (const fallback of ['relic', 'character', 'scheme', 'constellation'] as const) {
        if (fallback === kind) continue;
        picked = tryPick(fallback);
        if (picked) break;
      }
    }
    if (!picked) break;
    out.push(picked);
  }
  return out;
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 财童子等角色：商店刷新基础费下调
function adjustedRefreshBase(state: GameState): number {
  const charEff = aggregateCharacterEffects(state.ownedCharacters);
  const relicEff = aggregateRelicEffects(state.ownedRelics);
  const delta = (charEff.shopRefreshCostDelta ?? 0) + (relicEff.shopRefreshCostDelta ?? 0);
  return Math.max(1, CONFIG.SHOP_REFRESH_BASE + delta);
}

function sampleToShopItem(s: SampledItem, slotIdx: number): ShopItem {
  return {
    slotId: `slot-${slotIdx}`,
    kind: s.kind,
    relic: s.kind === 'relic' ? s.relic : undefined,
    character: s.kind === 'character' ? s.character : undefined,
    scheme: s.kind === 'scheme' ? s.scheme : undefined,
    constellation: s.kind === 'constellation' ? s.constellation : undefined,
    bought: false,
  };
}

export function generateShop(state: GameState): ShopState {
  const sampled = pickShopItems(state, CONFIG.SHOP_SLOT_COUNT);
  return {
    items: sampled.map(sampleToShopItem),
    refreshCost: adjustedRefreshBase(state),
    refreshes: 0,
  };
}

export function refreshShop(state: GameState): GameState {
  if (state.phase !== 'shop' || !state.shop) return state;
  const cheat = !!state.cheatMode;
  if (!cheat && state.gold < state.shop.refreshCost) return state;

  const sampled = pickShopItems(state, CONFIG.SHOP_SLOT_COUNT);
  const newRefreshes = state.shop.refreshes + 1;
  return {
    ...state,
    gold: cheat ? state.gold : state.gold - state.shop.refreshCost,
    shop: {
      items: sampled.map(sampleToShopItem),
      refreshCost: state.shop.refreshCost + CONFIG.SHOP_REFRESH_INCREMENT,
      refreshes: newRefreshes,
    },
  };
}

// 计算计策槽位上限（基础 3 + 美猴王 +1）
function getSchemeCapInternal(state: GameState): number {
  const hasMeihouwang = state.ownedCharacters.some(c => c.id === 'meihouwang');
  return CONFIG.OWNED_SCHEME_CAP_BASE + (hasMeihouwang ? CONFIG.OWNED_SCHEME_CAP_MEIHOUWANG_BONUS : 0);
}

export function buyShopItem(state: GameState, slotId: string): GameState {
  if (state.phase !== 'shop' || !state.shop) return state;
  const item = state.shop.items.find(it => it.slotId === slotId);
  if (!item || item.bought) return state;
  const cheat = !!state.cheatMode;

  if (item.kind === 'relic' && item.relic) {
    if (!cheat && state.gold < item.relic.cost) return state;
    if (state.ownedRelics.some(r => r.id === item.relic!.id)) return state;
    if (!cheat && state.ownedRelics.length >= CONFIG.OWNED_RELIC_CAP) return state;

    return {
      ...state,
      gold: cheat ? state.gold : state.gold - item.relic.cost,
      ownedRelics: [...state.ownedRelics, item.relic],
      relicRuntimes: {
        ...state.relicRuntimes,
        [item.relic.id]: { usesLeft: item.relic.frequency.max },
      },
      shop: markBought(state.shop, slotId),
    };
  }

  if (item.kind === 'character' && item.character) {
    const c = item.character;
    if (!cheat && state.gold < c.cost) return state;
    if (state.ownedCharacters.some(x => x.id === c.id)) return state;
    if (!cheat && state.ownedCharacters.length >= CONFIG.OWNED_CHARACTER_CAP) return state;

    return {
      ...state,
      gold: cheat ? state.gold : state.gold - c.cost,
      ownedCharacters: [...state.ownedCharacters, c],
      shop: markBought(state.shop, slotId),
    };
  }

  if (item.kind === 'scheme' && item.scheme) {
    const sm = item.scheme;
    if (!cheat && state.gold < sm.cost) return state;
    if (!cheat && state.ownedSchemes.length >= getSchemeCapInternal(state)) return state;
    // 计策可叠购同名（用于积累印记）—— 不做去重检查
    return {
      ...state,
      gold: cheat ? state.gold : state.gold - sm.cost,
      ownedSchemes: [...state.ownedSchemes, sm],
      shop: markBought(state.shop, slotId),
    };
  }

  if (item.kind === 'constellation' && item.constellation) {
    const co = item.constellation;
    if (!cheat && state.gold < co.cost) return state;
    // 天象无 cap，可叠购
    return {
      ...state,
      gold: cheat ? state.gold : state.gold - co.cost,
      appliedConstellations: [...state.appliedConstellations, co],
      shop: markBought(state.shop, slotId),
    };
  }

  return state;
}

function markBought(shop: ShopState, slotId: string): ShopState {
  return {
    ...shop,
    items: shop.items.map(it => it.slotId === slotId ? { ...it, bought: true } : it),
  };
}
