// 麻将构筑闯关 V0.4 — 核心类型定义
//
// Slice 2（经济+奇物）调整：
//   - Phase 加 'shop' 状态
//   - GameState 加 chapter / gold / ownedRelics / shop / blockedExtras 字段
//   - 新增 Relic / RelicEffects / ShopState / ShopItem / RoundConfig 类型
//   - 胡型倍率压扁（V0.4 初稿 ×4-6 太重，改 ×1.5-2.5 让即时分更有戏）

export type SuitedRank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

// 数牌：W=万 / T=筒 / B=条
export type WanId = `W${SuitedRank}`;
export type TongId = `T${SuitedRank}`;
export type TiaoId = `B${SuitedRank}`;

// 字牌：HE=东 / HS=南 / HW=西 / HN=北 / HZ=中 / HF=发 / HB=白
export type HonorId = 'HE' | 'HS' | 'HW' | 'HN' | 'HZ' | 'HF' | 'HB';

export type TileId = WanId | TongId | TiaoId | HonorId;

export type Suit = 'wan' | 'tong' | 'tiao' | 'honor';

// 牌实例：id 标识牌种，uid 区分同种 4 张实例
// ephemeral: 桃木剑/葫芦产出的临时牌，出牌后销毁不补摸
// seals: 印记列表，跨关持续（这张牌只要在游戏里就一直带着）
export type Tile = {
  id: TileId;
  uid: string;
  ephemeral?: boolean;
  seals?: SealKind[];
};

// 印记类型（V0.2 第五节）：
//   cinnabar 朱砂  此牌出牌时本手 +0.5 倍率（"分数刷子" 数值平衡值）
//   gilt     鎏金  此牌出牌时 +20 底分
//   jade     翡翠  此牌底分翻倍（简化版"算两次"，原文"参与牌型识别时算 2 次"）
//   glass    玻璃  本手 ×2 总分；出牌后 25% 概率销毁不补
//   aurora   镭光  本手 ×1.5 倍率（与朱砂/玻璃乘算）
//   morph    化身  此牌算任意花色（清/混一色判定用；本期只打不生效）
//   lingxi   灵犀  此牌可作为跳一顺子的桥（本期只打不生效）
export type SealKind = 'cinnabar' | 'gilt' | 'jade' | 'glass' | 'aurora' | 'morph' | 'lingxi';

// 游戏阶段：playing（出牌中） / shop（关间商店） / ended（局终）
export type Phase = 'playing' | 'shop' | 'ended';

// 即时分明细（供战报和动画用）
export type ImmediateBreakdown = {
  baseScore: number;       // 底分总和
  patternScore: number;    // 牌型分
  multiplier: number;      // 本手倍率
  total: number;           // (底分 + 型分) × 倍率
  components: string[];    // 命中的牌型组件名
};

// 关底胡牌区结算
export type HuFormName = '平胡' | '七对' | '对对胡' | '字一色';
export type HuFormStatus = 'won' | 'tenpai' | 'none';

export type HuExtraName = '清一色' | '混一色';
export type HuExtra = {
  name: HuExtraName;
  multiplier: number;
};

export type HuAreaResult = {
  status: HuFormStatus;
  bestForm?: HuFormName;
  formMultiplier: number;
  extras: HuExtra[];
  baseFromImmediate: number;
  endgameBonus: number;
  finalScore: number;
  description: string;
};

// 战报条目
export type LogEntry = {
  hand: number;
  played: TileId[];
  saved: TileId[];
  breakdown: ImmediateBreakdown;
  scoreAfter: number;
};

// ============ 奇物 / 商店 / 关卡 ============

// 牌型组件类型（与 scoring/components.ts 同步）
export type GroupType = 'pair' | 'partial' | 'sequence' | 'triplet';

// 奇物效果包：可被加和聚合（多张奇物效果叠加）
// 也用于角色牌的被动效果（共用同一通路）
export type RelicEffects = {
  // 即时分相关
  baseScoreBonus?: {
    suited?: number;       // 所有数牌每张 +N
    honor?: number;        // 字牌每张 +N
    wan?: number;          // 万子每张 +N（龙王）
    tong?: number;         // 筒子每张 +N
    tiao?: number;         // 条子每张 +N
    flat?: number;         // 整手底分 +N（汉钟离 八仙集合）
  };
  patternBonus?: Partial<Record<GroupType, number>>;     // 牌型组件加成
  compoundBonus?: {                                      // 复合奖励加成（雷神 双对/双刻 +20）
    doublePair?: number;
    doubleTriplet?: number;
    sequenceTriplet?: number;
    tripleTripletConsec?: number;
  };
  featureBonus?: {                                       // 手牌特征加成（风云 四张同花 +10）
    fourSameSuit?: number;
  };
  comboBonusDelta?: number;                              // 连击 per-hit 加成（0.05 = +0.05/hit）
  immediateMultiplier?: number;                          // 本手即时分总分倍率（如 1.1）

  // 胡型相关
  huFormBonus?: Partial<Record<HuFormName, number>>;     // 胡型形态倍率加成
  extraBonus?: Partial<Record<HuExtraName, number>>;     // 附加役倍率加成
  tenpaiBonusDelta?: number;                             // 听牌倍率加成（土地公 +0.4）

  // 经济相关
  extraGoldPerRound?: number;                            // 关底固定额外金币
  goldPerRelicOwned?: number;                            // 财神：每张奇物关底 +N 金币
  shopRefreshCostDelta?: number;                         // 财童子：商店刷新费 -1（聚合后取最大负值）

  // 关初始化加成（continueFromShop / createNewRun 时一次性加到 state）
  bonusPlaysPerRound?: number;                           // 文昌帝君：出牌次数 +1
  bonusDiscardsPerRound?: number;                        // 判官：弃换次数 +5
  bonusHandSize?: number;                                // 盘古：手牌容量 +2
};

// ============ 天象牌（V0.2 第四节）============

export type ConstellationId = string;

export type Constellation = {
  id: ConstellationId;
  name: string;
  desc: string;
  cost: number;
  // 直接给一份 RelicEffects；purchase 后并入 ownedEffects 通路
  effects: RelicEffects;
};

// ============ 计策牌（V0.2 第五节）============

export type SchemeId = string;

// 计策效果描述符
export type SchemeEffectDesc =
  | { kind: 'applySeal'; seal: SealKind; hint: string }
  // 立即效果（V0.2 第 5.2 节，11 张）：
  | { kind: 'addScore'; amount: number }                       // 一帆风顺：+30 分
  | { kind: 'addNextHandBuff'; buff: HandBuff }                // 召雷/风雷符/火凤符
  | { kind: 'lockComboThisRound' }                             // 水神咒：本回合连击不归零
  | { kind: 'reshuffleWall' }                                  // 拂尘
  | { kind: 'freeNextPlay' }                                   // 留白：下次出牌不消耗机会
  | { kind: 'drawTiles'; count: number }                       // 通天：摸 N 张
  | { kind: 'peekTopWall'; count: number }                     // 神算：揭示牌墙顶 N 张
  | { kind: 'swapHandHu'; hint: string }                       // 偷天换日：手牌 ↔ 胡牌区
  | { kind: 'discardForcePair'; need: number; hint: string };  // 桃花瘟：弃 N 张换同 id

export type Scheme = {
  id: SchemeId;
  name: string;
  desc: string;
  cost: number;
  category: 'seal' | 'instant';
  effect: SchemeEffectDesc;
};

// 计策的"等待选牌"状态（多种交互）
export type PendingSchemePick =
  | { schemeId: SchemeId; kind: 'apply-seal'; seal: SealKind; source: 'both'; hint: string }
  | { schemeId: SchemeId; kind: 'swap-hand'; hint: string }                          // 偷天换日 step1：选手牌
  | { schemeId: SchemeId; kind: 'swap-hu'; hint: string; pickedHandUid: string }     // 偷天换日 step2：选胡牌区
  | { schemeId: SchemeId; kind: 'multi-discard'; hint: string; need: number; selected: string[] };  // 桃花瘟

// ============ 角色牌 ============

export type CharacterId = string;

// 角色"情境钩子"：纯数据无法表达的、需要在引擎流程节点上触发
//   nezha              哪吒：第 N 次出牌追加 +X 分
//   big-hand           本手出 ≥ threshold 张时追加 +amount 分（蚩尤）
//   global-cumulative  每过 1 关，state.globalMultiplier += amount（紫微星君）
//   gold-threshold     当前金币 ≥ threshold 时关底 +amount 金币（貔貅）
//   none               无 hook（纯被动加成）
export type CharacterHook =
  | 'none'
  | 'nezha'
  | 'big-hand'
  | 'global-cumulative'
  | 'gold-threshold';

export type Character = {
  id: CharacterId;
  name: string;
  desc: string;
  cost: number;
  baxian?: boolean;        // 八仙系列（持有越多越强）
  passiveEffects?: RelicEffects;       // 被动效果（与奇物共用通路）
  // 八仙的 N 缩放：实装函数，参数 N = 持有八仙数（含自己）
  baxianEffects?: (n: number) => RelicEffects;
  hook?: CharacterHook;
  hookAmount?: number;     // hook 用的数值（哪吒 30 分 / 紫微 0.05 / 蚩尤 30 / 貔貅 5 等）
  hookThreshold?: number;  // 条件触发阈值（蚩尤 5 张 / 貔貅 20 金币）
};

// ============ 奇物（保持原结构，挪到下面）============

export type RelicId = string;

// V0.2 类别：control 操控 / buff 增益 / economy 经济 / info 信息 / rescue 救场
//          legacy: immediate / huForm 兼容旧 8 张被动数据
export type RelicCategory =
  | 'control'
  | 'buff'
  | 'economy'
  | 'info'
  | 'rescue'
  | 'immediate'
  | 'huForm';

// 触发频率：round = 每关 N 次（通关重置）；run = 整局 N 次（不重置）
export type RelicFrequency = {
  period: 'round' | 'run';
  max: number;
};

// 触发时机：
//   pre-play     —— playing 阶段、SavePromptModal 未弹时
//   any-playing  —— playing 阶段任何时候（含 SavePromptModal 中？暂定否，与 pre-play 一致放宽到 SavePromptModal 之前）
//   shop         —— 仅 shop 阶段
//   auto         —— 持续被动（兼容旧数据，V0.2 不用）
export type RelicTrigger = 'pre-play' | 'any-playing' | 'shop' | 'auto';

// 本手 buff（玩家触发后注入 state.handBuffs，下次出牌结算应用，结算后清空）
export type HandBuff =
  | { kind: 'addBaseScore'; amount: number }
  | { kind: 'multTotal'; factor: number }
  | { kind: 'addComboMult'; delta: number }
  | { kind: 'lockComboNoReset' }
  | { kind: 'tripletBonus'; amount: number }
  | { kind: 'sequenceBonus'; amount: number }                              // 风雷符：本手所有顺子 +N
  | { kind: 'doublePatternScore' }
  | { kind: 'suitBaseBonus'; suit: 'wan' | 'tong' | 'tiao'; amount: number }
  | { kind: 'honorBaseDouble' }
  | { kind: 'tileBaseMult'; uid: string; factor: number };

// 奇物主动效果描述符（kind 决定 engine 如何派发）
export type RelicEffectDesc =
  | { kind: 'addHandBuff'; buff: HandBuff }
  | { kind: 'pickHandThenBuffTile'; factor: number; hint: string }   // 朱砂石
  | { kind: 'extraHandTile' }                                        // 桃木剑
  | { kind: 'replaceHandTile'; hint: string }                        // 羽扇
  | { kind: 'recallHuTile'; hint: string }                           // 玉如意
  | { kind: 'discardDraw'; hint: string }                            // 算盘
  | { kind: 'morphTile'; hint: string }                              // 葫芦
  | { kind: 'addGold'; amount: number }                              // 铜钱串
  | { kind: 'addDiscards'; amount: number }                          // 纸鸢
  | { kind: 'expandHandThisRound'; amount: number }                  // 香炉
  | { kind: 'peekWall'; count: number }                              // 灯笼 / 水晶球
  | { kind: 'peekAndSwap' }                                          // 罗盘
  | { kind: 'shopFreeRefresh' }                                      // 古筝
  | { kind: 'shopExtraSlots'; amount: number }                       // 花瓶
  | { kind: 'reshuffleDiscard' };                                    // 衔尾蛇

// 选牌等待状态（PickTileModal / PickTileIdModal 用）
export type PendingRelicPick =
  | { relicId: RelicId; kind: 'pick-hand'; hint: string }
  | { relicId: RelicId; kind: 'pick-huArea'; hint: string }
  | { relicId: RelicId; kind: 'pick-hand-then-id'; hint: string; pickedHandUid?: string }
  | { relicId: RelicId; kind: 'pick-id'; hint: string };

// 窥视牌墙的反馈（灯笼/水晶球/罗盘用）
export type PendingPeek =
  | { mode: 'view'; tiles: Tile[] }                          // 灯笼/水晶球：仅展示
  | { mode: 'swap'; tile: Tile };                            // 罗盘：1 张可丢可留

export type Relic = {
  id: RelicId;
  name: string;
  desc: string;
  cost: number;
  category: RelicCategory;
  // V0.2 字段（主动技能）
  frequency: RelicFrequency;
  trigger: RelicTrigger;
  effect: RelicEffectDesc;
  // 兼容旧 8 张被动效果（trigger='auto' 时使用）
  passiveEffects?: RelicEffects;
};

// 商店一格商品（可放奇物 / 角色 / 计策 / 天象）
export type ShopItem = {
  slotId: string;          // 'slot-0' 等
  kind: 'relic' | 'character' | 'scheme' | 'constellation';
  relic?: Relic;           // kind==='relic' 时填
  character?: Character;   // kind==='character' 时填
  scheme?: Scheme;         // kind==='scheme' 时填
  constellation?: Constellation;  // kind==='constellation' 时填
  bought: boolean;
};

// 商店状态
export type ShopState = {
  items: ShopItem[];
  refreshCost: number;     // 当前刷新价（每次刷新后递增）
  refreshes: number;       // 已刷新次数
};

// 关卡配置：目标分 + 是否首领 + 首领规则
export type RoundConfig = {
  round: number;            // 1..4
  isBoss: boolean;
  targetScore: number;
  blockedExtras?: HuExtraName[];    // 首领禁用的附加役
  description?: string;     // "首领：禁清一色"
};

// ============ 游戏状态 ============

export type GameState = {
  phase: Phase;
  chapter: number;              // 章数（slice 2 固定 1）
  round: number;                // 1..totalRounds
  totalRounds: number;          // 4
  isBoss: boolean;              // 当前关是否首领
  blockedExtras: HuExtraName[]; // 当前关禁用的附加役（首领规则）
  targetScore: number;
  immediateAccumulated: number;
  hand: Tile[];
  wall: Tile[];
  huArea: Tile[];
  playsLeft: number;
  discardsLeft: number;
  globalMultiplier: number;
  comboCount: number;
  endgameBonus: number;
  result?: HuAreaResult;        // 关底结果（settle 后 / shop 阶段保留显示）
  log: LogEntry[];

  // 经济 / 构筑
  gold: number;                 // 当前金币
  ownedRelics: Relic[];         // 已购入的奇物
  ownedCharacters: Character[]; // 已购入的角色
  ownedSchemes: Scheme[];       // 已携带的计策（消耗式）
  appliedConstellations: Constellation[];  // 已应用的天象（消耗式 → 永久升级）
  shop: ShopState | null;       // phase==='shop' 时存在

  // V0.2 奇物运行时
  relicRuntimes: Record<RelicId, { usesLeft: number }>;  // 每张奇物的剩余使用次数
  handBuffs: HandBuff[];                                  // 本手 buff（出牌结算后清空）
  pendingRelicPick: PendingRelicPick | null;              // 选牌等待中
  pendingPeek: PendingPeek | null;                        // 窥视模态等待中
  pendingSchemePick: PendingSchemePick | null;            // 计策选牌打印记等待中
  discard: Tile[];                                        // 弃牌堆（衔尾蛇用，关末清空）
  tempHandCap: number;                                    // 香炉的临时手牌扩容（出牌后归零）
  shopExtraSlotsThisRound: number;                        // 花瓶："本商店额外位"
  shopFreeRefreshUsed: boolean;                           // 古筝：本商店免费刷新是否已用

  // 计策跨手 buff（playSelected 不清，continueFromShop / settleRound 重置）
  comboLockedThisRound: boolean;                          // 水神咒：本回合连击不归零
  freePlayPending: boolean;                               // 留白：下次出牌不扣 playsLeft

  // 测试用作弊：开启后购买 / 刷新 / 角色奇物 cap 全部跳过；UI 显示明显标识
  cheatMode?: boolean;

  // 全局
  endResult?: 'victory' | 'defeat';   // phase==='ended' 时填
};

// 显示用：当前总分（playing 时 = 即时分；ended/shop 时含关底分）
export function getDisplayTotal(state: GameState): number {
  if (state.result) {
    return Math.round(
      (state.immediateAccumulated + state.result.finalScore) *
        state.globalMultiplier *
        100,
    ) / 100;
  }
  return state.immediateAccumulated;
}

// ============ 配置常量 ============

export const CONFIG = {
  HAND_SIZE: 14,
  PLAYS_PER_ROUND: 5,
  DISCARDS_PER_ROUND: 15,
  MIN_PLAY: 1,
  MAX_PLAY: 6,
  MAX_SAVE_PER_PLAY: 6,
  HU_AREA_CAPACITY: 14,
  EARLY_SETTLE_UNLOCK_AT: 2,
  EARLY_SETTLE_BONUS_PER: 0.12,
  COMBO_BONUS_PER_HIT: 0.1,

  // 关卡 / 经济
  TOTAL_ROUNDS: 4,
  SHOP_SLOT_COUNT: 3,
  SHOP_REFRESH_BASE: 2,         // 第一次刷新 2 金币，每次 +1
  SHOP_REFRESH_INCREMENT: 1,
  GOLD_BASE_REWARD: 5,          // 过关基础奖励
  GOLD_OVERSHOOT_PER: 100,      // 每超过 100 分 +1 金币
  GOLD_OVERSHOOT_MAX: 5,
  GOLD_REMAIN_PLAY_PER: 1,      // 剩余出牌 +1 金币/次
  INTEREST_PER: 5,              // 每 5 金币 +1 利息
  INTEREST_MAX: 5,

  // V0.2 构筑
  OWNED_RELIC_CAP: 6,            // 奇物持有上限
  OWNED_CHARACTER_CAP: 5,        // 角色持有上限
  OWNED_SCHEME_CAP_BASE: 3,      // 计策持有上限基础
  OWNED_SCHEME_CAP_MEIHOUWANG_BONUS: 1,  // 美猴王 +1
  RELIC_SELL_RATIO: 0.5,         // 出售返还比例（向上取整）
  NEZHA_HAND_INDEX: 3,           // 哪吒 hook：第 3 次出牌触发
  GLASS_SHATTER_CHANCE: 0.25,    // 玻璃印破碎概率
} as const;

// 胡型倍率（slice 2 调整：从 V0.4 ×4-6 压扁到 ×1.5-2.5）
// 让即时分占总分 40-60%，奇物挂即时分才有意义
export const HU_FORM_MULTIPLIER: Record<HuFormName, number> = {
  '平胡': 1.5,
  '七对': 2.0,
  '对对胡': 2.5,
  '字一色': 2.0,
};

export const HU_EXTRA_MULTIPLIER: Record<HuExtraName, number> = {
  '清一色': 1.5,
  '混一色': 1.3,
};

export const TENPAI_MULTIPLIER = 1.2;
export const NONE_MULTIPLIER = 1.0;
