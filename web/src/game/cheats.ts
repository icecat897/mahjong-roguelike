// 测试模式纯函数集合 —— 正式版可整体删除
//
// 这些函数都不检查任何前置条件（金币、上限、阶段等都不管）。
// 只有 cheatMode 为 true 时 UI 才会暴露入口；不在用户的正常游玩路径里。

import type { GameState, RelicId } from './types';
import { CONFIG } from './types';
import { RELIC_CATALOG, getRelicById } from './content/relics';
import { CHARACTER_CATALOG, getCharacterById } from './content/characters';
import { SCHEME_CATALOG } from './content/schemes';
import { CONSTELLATION_CATALOG } from './content/constellations';
import { settleRound } from './engine';

// ============ 道具发放 ============

export function cheatGiveRelic(state: GameState, id: RelicId): { state: GameState; ok: boolean; reason?: string } {
  const relic = getRelicById(id);
  if (!relic) return { state, ok: false, reason: `奇物 ${id} 不存在` };
  if (state.ownedRelics.some(r => r.id === id)) return { state, ok: false, reason: `已拥有 ${relic.name}` };
  return {
    ok: true,
    state: {
      ...state,
      ownedRelics: [...state.ownedRelics, relic],
      relicRuntimes: {
        ...state.relicRuntimes,
        [relic.id]: { usesLeft: relic.frequency.max },
      },
    },
  };
}

export function cheatGiveCharacter(state: GameState, id: string): { state: GameState; ok: boolean; reason?: string } {
  const c = getCharacterById(id);
  if (!c) return { state, ok: false, reason: `角色 ${id} 不存在` };
  if (state.ownedCharacters.some(x => x.id === id)) return { state, ok: false, reason: `已拥有 ${c.name}` };
  return {
    ok: true,
    state: { ...state, ownedCharacters: [...state.ownedCharacters, c] },
  };
}

export function cheatGiveScheme(state: GameState, id: string): { state: GameState; ok: boolean; reason?: string } {
  const s = SCHEME_CATALOG.find(x => x.id === id);
  if (!s) return { state, ok: false, reason: `计策 ${id} 不存在` };
  return {
    ok: true,
    state: { ...state, ownedSchemes: [...state.ownedSchemes, s] },
  };
}

export function cheatGiveConstellation(state: GameState, id: string): { state: GameState; ok: boolean; reason?: string } {
  const co = CONSTELLATION_CATALOG.find(x => x.id === id);
  if (!co) return { state, ok: false, reason: `天象 ${id} 不存在` };
  return {
    ok: true,
    state: { ...state, appliedConstellations: [...state.appliedConstellations, co] },
  };
}

// ============ 资源 ============

export function cheatAddGold(state: GameState, amount: number): GameState {
  return { ...state, gold: Math.max(0, state.gold + amount) };
}

export function cheatAddPlays(state: GameState, amount: number): GameState {
  return { ...state, playsLeft: Math.max(0, state.playsLeft + amount) };
}

export function cheatAddDiscards(state: GameState, amount: number): GameState {
  return { ...state, discardsLeft: Math.max(0, state.discardsLeft + amount) };
}

// ============ 流程跳转 ============

// 跳过本关：把分数拉到 target+1，然后强制结算（直接进商店或胜利）
export function cheatSkipRound(state: GameState): { state: GameState; ok: boolean; reason?: string } {
  if (state.phase !== 'playing') {
    return { state, ok: false, reason: `当前不在 playing 阶段（${state.phase}）` };
  }
  // 把 immediateAccumulated 拉到刚好够通关：target / globalMultiplier + 余量
  const need = Math.max(0, state.targetScore / Math.max(0.0001, state.globalMultiplier) - state.immediateAccumulated);
  const boosted: GameState = {
    ...state,
    immediateAccumulated: state.immediateAccumulated + Math.ceil(need + 1),
    playsLeft: 0,
  };
  return { ok: true, state: settleRound(boosted) };
}

// 直接拉分数到 target+amount（不结算，留给玩家自己 settleEarly 或 cheat skip）
export function cheatAddScore(state: GameState, amount: number): GameState {
  return { ...state, immediateAccumulated: state.immediateAccumulated + amount };
}

// ============ 清空道具 ============

export function cheatClearOwned(state: GameState): GameState {
  return {
    ...state,
    ownedRelics: [],
    ownedCharacters: [],
    ownedSchemes: [],
    appliedConstellations: [],
    relicRuntimes: {},
  };
}

// ============ 工具：模糊匹配 id 或中文名 ============

type Catalog = { id: string; name: string };

function fuzzyMatch<T extends Catalog>(list: T[], query: string): T | undefined {
  const q = query.trim().toLowerCase();
  if (!q) return undefined;
  // 1) id 完全匹配
  let hit = list.find(x => x.id.toLowerCase() === q);
  if (hit) return hit;
  // 2) name 完全匹配
  hit = list.find(x => x.name === query.trim());
  if (hit) return hit;
  // 3) id 包含
  hit = list.find(x => x.id.toLowerCase().includes(q));
  if (hit) return hit;
  // 4) name 包含
  hit = list.find(x => x.name.includes(query.trim()));
  return hit;
}

export function findRelicLoose(query: string) { return fuzzyMatch(RELIC_CATALOG, query); }
export function findCharacterLoose(query: string) { return fuzzyMatch(CHARACTER_CATALOG, query); }
export function findSchemeLoose(query: string) { return fuzzyMatch(SCHEME_CATALOG, query); }
export function findConstellationLoose(query: string) { return fuzzyMatch(CONSTELLATION_CATALOG, query); }

// 按类别列出 catalog（id, name）
export type CatalogCategory = 'qiwu' | 'juese' | 'jice' | 'tianxiang';
export function listCatalog(cat: CatalogCategory): Catalog[] {
  switch (cat) {
    case 'qiwu':      return RELIC_CATALOG.map(r => ({ id: r.id, name: r.name }));
    case 'juese':     return CHARACTER_CATALOG.map(c => ({ id: c.id, name: c.name }));
    case 'jice':      return SCHEME_CATALOG.map(s => ({ id: s.id, name: s.name }));
    case 'tianxiang': return CONSTELLATION_CATALOG.map(c => ({ id: c.id, name: c.name }));
  }
}

// CONFIG 给命令层用
export const CHEAT_DEFAULT_GOLD = 1000;
export const CHEAT_DEFAULT_PLAYS = 5;
export const CHEAT_DEFAULT_DISCARDS = 10;
export const CHEAT_DEFAULT_SCORE = 1000;
void CONFIG;
