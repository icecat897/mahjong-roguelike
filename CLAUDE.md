# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

《麻将构筑闯关》（暂名《青天井》）—— 麻将主题单机 Roguelike 闯关构筑游戏，对标《Balatro 小丑牌》。

- **类型**：单人 PVE、回合制、构筑、分数达标闯关
- **平台路线**：Web 横屏（首发） → Web 竖屏 → 微信小游戏
- **美术方向**：国风像素（精致路线，非低分辨率粗糙像素），5 色基底调色板
- **当前阶段**：Web 原型期 V0.5；构筑机制基本完整（奇物 25 / 角色 32 / 计策 7 / 印记 5 类生效）；美术放收尾

> 详细 slice 进度看 `memory/project_status.md`，设计哲学看 `memory/feedback_design.md`。

## 仓库结构

```
mahjong/
├── 游戏核心玩法介绍.md          # V0.4 玩法纲领（设计目标，与代码现状有取舍）
├── 道具系统设计文档.md          # 四类卡（角色/奇物/天象/计策）+ 印记系统设计
├── 美术提示词手册.md             # 美术风格 / 像素提示词参考
├── image/                       # 美术参考图片
└── web/                         # React + TypeScript + Vite
    └── src/
        ├── App.tsx              # 主组合根：状态管理 + 引擎调用接线 + 模态路由
        ├── App.css              # 像素风样式
        ├── ui/                  # 子组件
        │   ├── Tile.tsx                  # 单张牌（含印记角标 + ephemeral 边）
        │   ├── HandArea.tsx / HuArea.tsx # 手牌区 / 胡牌区
        │   ├── ScoreBoard.tsx / ProgressPanel.tsx / BattleLog.tsx
        │   ├── ActionBar.tsx             # 出牌/弃换/提前收官
        │   ├── RelicCard.tsx / RelicTray.tsx        # 奇物（含可触发模式）
        │   ├── CharacterCard.tsx / CharacterTray.tsx # 角色（被动光环）
        │   ├── SchemeCard.tsx / SchemeTray.tsx       # 计策（一次消耗）
        │   ├── Shop.tsx                  # 商店面板
        │   ├── SavePromptModal.tsx       # 出牌后的"选存胡牌区"
        │   ├── PickTileModal.tsx         # 奇物的选牌（手牌或胡牌区）
        │   ├── PickTileIdModal.tsx       # 葫芦：选 34 张目标 ID
        │   ├── PeekModal.tsx             # 灯笼/水晶球/罗盘：窥视牌墙
        │   ├── PickTileForSealModal.tsx  # 计策：选牌打印记
        │   └── ResultModal.tsx           # 局终
        └── game/
            ├── types.ts          # 所有核心类型 + CONFIG 常量
            ├── tiles.ts          # 牌墙 / 摸牌 / 排序 / makeEphemeralTile
            ├── engine.ts         # 状态机纯函数（最重要的文件）
            ├── shop.ts           # 三类混合采样 + 购买
            ├── rounds.ts         # 关卡配置 + 首领规则
            ├── scoring/
            │   ├── components.ts # 牌型识别（对子/搭子/顺子/刻子 + 复合）
            │   ├── immediate.ts  # 即时分（含印记/handBuff 通路）
            │   ├── huArea.ts     # 关底胡型识别（平胡/七对/对对胡/字一色 + 清/混一色）
            │   └── progress.ts   # 形态进度（UI 进度条用）
            └── content/
                ├── relics.ts     # 25 张奇物 + aggregateRelicEffects
                ├── characters.ts # 32 张角色 + aggregateCharacterEffects + mergeIntoEffects
                └── schemes.ts    # 7 张计策 + SEAL_LABEL / SEAL_DESC / SEAL_ICON
```

## 常用命令（在 `web/` 目录下执行）

```bash
cd web
npm install          # 首次/依赖变化后
npm run dev          # Vite 开发服务器（HMR），http://localhost:5173/
npm run build        # tsc -b 类型检查 + vite build 生产构建
npm run lint         # ESLint
```

无测试框架。验证靠 `npm run dev` 在浏览器实测；改 engine/scoring 时先 `npx tsc --noEmit` 抓类型错误。

## 关键 API 锚点（避免每次重读）

### `web/src/game/engine.ts` 主入口（按调用顺序）

| 函数 | 作用 |
|---|---|
| `createNewRun()` | 初始化一局（手牌 14、5 出牌、15 弃换） |
| `playSelected(state, playIdx[], saveIdx[], replacedUids[])` | 出 1-6 张，可存胡牌区。末尾清 ephemeral/tempHandCap/handBuffs |
| `discardSelected(state, idx[])` | 弃换；不触发"出牌后清理" |
| `settleEarly(state)` | 第 3 次出牌后可提前收官 |
| `continueFromShop(state)` | 商店进下一关；重置 round 类奇物 usesLeft；应用紫微 globalMultiplier |
| `triggerRelic(state, relicId)` | 玩家点击奇物。若需选牌则 push pendingRelicPick |
| `resolveRelicPick(state, payload)` / `cancelRelicPick(state)` | 选牌模态确认/取消（取消不扣 usesLeft） |
| `closePeek/compassDiscardSwap/compassKeep` | 窥视模态收尾 |
| `activateScheme(state, schemeId)` | 玩家点击计策（"use" 名字会被 React Hook 规则误判） |
| `resolveSchemePick(state, uid)` / `cancelSchemePick(state)` | 计策选牌打印记 |
| `sellRelic / sellCharacter / sellScheme` | 商店阶段半价回收 |
| `getSchemeCap(state)` | 计策上限（基础 3 + 美猴王 +1） |
| `ownedEffectsOf(state)` | 内部：聚合奇物 auto + 角色 passive + 八仙 N 缩放 |

### 计分通路（`scoring/immediate.ts`）

`evaluateImmediateScore(played, prevCombo, relicEffects, handBuffs)` 顺序：

1. **底分**：`tileBaseScore(id)` + 花色加成（suited/honor/wan/tong/tiao）+ handBuffs（suitBaseBonus / honorBaseDouble / tileBaseMult）+ 印记（鎏金 +20、翡翠 ×2）+ flat
2. **牌型分**：`evaluateComponents(played, relicEffects, handBuffs)` → 组件分（patternBonus）+ 复合（compoundBonus）+ handBuffs.tripletBonus + handBuffs.doublePatternScore
3. **倍率**：`1 + combo×perHit` + handBuffs.addComboMult + 印记朱砂 +0.5/张 + 镭光 ×1.5
4. **总倍率**：`immediateMultiplier × handBuffs.multTotal × 玻璃 ×2`

### 关底（`scoring/huArea.ts`）

`evaluateHuAreaScore(huArea, immediate, endgameBonus, relicEffects, blockedExtras)` —— 14 张成胡识别（平胡/七对/对对胡/字一色）+ 听牌（13 张）+ 附加役（清/混一色）+ 倍率叠加。

### 类型表（`types.ts` 顶部到底）

`Tile { id, uid, ephemeral?, seals? }` / `RelicEffects` / `Relic`（主动）/ `Character`（被动+hook）/ `Scheme`（消耗）/ `HandBuff` / `RelicEffectDesc` / `SealKind` / `GameState` / `CONFIG`

## 核心数据流

**单一状态机**：所有交互 → `setState(s => engineFn(s, ...))`。GameState 不可变，每次返回新对象。

**关键状态字段**：
- `phase: 'playing' | 'shop' | 'ended'` 驱动 UI
- `pendingRelicPick / pendingPeek / pendingSchemePick` 三种模态等待
- `handBuffs[]` 本手 buff，playSelected 末尾清空
- `tempHandCap` 香炉临时容量，playSelected 末尾归零
- `relicRuntimes[id].usesLeft` 每关重置（'round' 类）
- `discard[]` 弃牌堆（衔尾蛇救场用）
- `globalMultiplier` 紫微星君每关 +0.05 累积

## 写代码的约定

- **状态机纯函数**：engine.ts 不 mutate；新增机制按这个模式
- **数值是初稿**：`scoring/*` 和角色/奇物 cost 都是平衡前临时值
- **中文文案直接写代码**：无 i18n
- **三类卡分工严格**（详见 `memory/feedback_design.md`）：奇物=主动按钮 / 角色=被动光环 / 计策=一次消耗
- **持续时机统一**："直至下次出牌前"窗口在 playSelected 末尾清；discardSelected 不清
- **重置粒度只有 round/run**："一关=一回合"，没有"每回合"

## 玩法设计文档

- `游戏核心玩法介绍.md` (V0.4) 是设计目标但**不是法律**——代码已对手牌容量/出牌张数/胡型倍率做了取舍（V0.5 实际值见 `memory/project_status.md`）
- `道具系统设计文档.md` (V0.2) 是奇物/角色/计策/印记的实装依据，最常对照
- `《青天井》完整详细玩法...md` 是早期稿（固定 3+2 出牌），**不要参考它做实现决策**

## 给我的提醒

- 用户在 Windows 11 + bash —— 路径用正斜杠或 D:\\，shell 用 /dev/null 不要 NUL
- 用户对 token 敏感 —— 能 grep 锁定就不要 read 大文件；探索性查询用 Explore 子 agent
- 不主动建文档/README，不主动 commit
- 修代码先 `npx tsc --noEmit` 抓类型错，省得后面发现一堆错回头改
