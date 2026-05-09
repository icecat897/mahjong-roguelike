// 牌墙生成、洗牌、摸牌、花色识别工具

import type { TileId, Tile, Suit, HonorId } from './types';

// 所有 34 种牌 ID（标准索引 0–33）
// 索引顺序：万 1-9 (0-8) → 筒 1-9 (9-17) → 条 1-9 (18-26) → 字 东南西北中发白 (27-33)
export const ALL_TILE_IDS: TileId[] = [
  'W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8', 'W9',
  'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9',
  'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9',
  'HE', 'HS', 'HW', 'HN', 'HZ', 'HF', 'HB',
];

const HONOR_INDEX: Record<HonorId, number> = {
  HE: 27, HS: 28, HW: 29, HN: 30, HZ: 31, HF: 32, HB: 33,
};

// 牌 ID 转 0-33 标准索引（胡型识别用）
export function tileToIndex34(id: TileId): number {
  const prefix = id[0];
  if (prefix === 'W') return Number(id[1]) - 1;
  if (prefix === 'T') return Number(id[1]) - 1 + 9;
  if (prefix === 'B') return Number(id[1]) - 1 + 18;
  return HONOR_INDEX[id as HonorId];
}

// 0-33 索引反查牌 ID
export function index34ToTile(idx: number): TileId {
  return ALL_TILE_IDS[idx];
}

// 花色识别（用于 CSS class）
export function tileSuit(id: TileId): Suit {
  const c = id[0];
  if (c === 'W') return 'wan';
  if (c === 'T') return 'tong';
  if (c === 'B') return 'tiao';
  return 'honor';
}

export function isHonor(id: TileId): boolean {
  return id[0] === 'H';
}

export function isSuited(id: TileId): boolean {
  return !isHonor(id);
}

// 幺九：数牌 1/9 或字牌
export function isTerminal(id: TileId): boolean {
  if (isHonor(id)) return true;
  const n = Number(id[1]);
  return n === 1 || n === 9;
}

// 数牌点数（仅对数牌有效）
export function suitedRank(id: TileId): number {
  return Number(id[1]);
}

// 中文显示（完整名）
const HONOR_LABEL: Record<HonorId, string> = {
  HE: '东', HS: '南', HW: '西', HN: '北',
  HZ: '中', HF: '发', HB: '白',
};
const NUM_LABEL_CN = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];

export function tileLabel(id: TileId): string {
  if (isHonor(id)) return HONOR_LABEL[id as HonorId];
  const n = Number(id[1]);
  const c = id[0];
  const suitName = c === 'W' ? '万' : c === 'T' ? '筒' : '条';
  return NUM_LABEL_CN[n - 1] + suitName;
}

// 牌面短显示（数牌只显示数字 / 字牌显示单字）
export function tileShortLabel(id: TileId): string {
  if (isHonor(id)) return HONOR_LABEL[id as HonorId];
  return id[1];
}

// 底分：数牌 1 / 字牌 2
export function tileBaseScore(id: TileId): number {
  return isHonor(id) ? 2 : 1;
}

// 生成 136 张牌墙（每种 4 张），uid 格式 "W1#0".."HB#3"
export function buildWall(): Tile[] {
  const tiles: Tile[] = [];
  for (const id of ALL_TILE_IDS) {
    for (let i = 0; i < 4; i++) {
      tiles.push({ id, uid: `${id}#${i}` });
    }
  }
  return tiles;
}

// Fisher-Yates 洗牌（不 mutate 输入，返回新数组）
export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 从牌墙摸 n 张：返回 [摸到的牌, 剩余牌墙]
// 若牌墙不够，返回所有剩余（首切片不应触发，136 张打 5 手摸不空）
export function draw(wall: Tile[], n: number): { drawn: Tile[]; rest: Tile[] } {
  if (n <= 0) return { drawn: [], rest: wall };
  const take = Math.min(n, wall.length);
  return {
    drawn: wall.slice(0, take),
    rest: wall.slice(take),
  };
}

// 自动理顺：万(0-8) → 筒(9-17) → 条(18-26) → 字(27-33)，同 ID 紧挨
// 用 34 标准索引升序，同 id 用 uid 做稳定排序
// ephemeral（桃木剑/葫芦的临时牌）始终排到最右，方便玩家辨识
export function sortTiles(tiles: Tile[]): Tile[] {
  return [...tiles].sort((a, b) => {
    const aE = a.ephemeral ? 1 : 0;
    const bE = b.ephemeral ? 1 : 0;
    if (aE !== bE) return aE - bE;
    const ai = tileToIndex34(a.id);
    const bi = tileToIndex34(b.id);
    if (ai !== bi) return ai - bi;
    return a.uid.localeCompare(b.uid);
  });
}

// 把一组牌转 34 索引 counts 数组（胡型识别用）
export function tilesToCounts34(tiles: Tile[]): number[] {
  const counts = new Array<number>(34).fill(0);
  for (const t of tiles) counts[tileToIndex34(t.id)]++;
  return counts;
}

// ============ 临时牌（V0.2 奇物用） ============

// 单调递增的临时 uid 计数器，确保桃木剑/葫芦产出的牌不与牌墙 uid 冲突
let _tempUidCounter = 0;

export function randomTileId(rng: () => number = Math.random): TileId {
  return ALL_TILE_IDS[Math.floor(rng() * ALL_TILE_IDS.length)];
}

// 创建一张 ephemeral 临时牌：用于桃木剑（id 随机）和葫芦（id 指定）
// uid 命名空间是 #temp- 前缀，与牌墙 #0..#3 不冲突
export function makeEphemeralTile(id?: TileId): Tile {
  const finalId = id ?? randomTileId();
  return {
    id: finalId,
    uid: `${finalId}#temp-${_tempUidCounter++}`,
    ephemeral: true,
  };
}
