// 主组合：所有子组件 + 状态管理 + 引擎调用接线
//
// 选牌交互（单态切换）：
//   未选 → 单击：进入"出牌选中"
//   出牌选中 → 单击：取消选中
//
// 出牌流程：选 1-5 张 → 出牌 → 弹存胡牌区小窗 → 确认
//
// V0.2 奇物：玩家点击奇物栏触发；可能进入 PickTileModal / PickTileIdModal / PeekModal

import { useMemo, useState } from 'react';
import './App.css';
import {
  createNewRun,
  playSelected,
  discardSelected,
  settleEarly,
  continueFromShop,
  triggerRelic,
  resolveRelicPick,
  cancelRelicPick,
  closePeek,
  compassDiscardSwap,
  compassKeep,
  sellRelic,
  sellCharacter,
  activateScheme,
  resolveSchemePick,
  cancelSchemePick,
  sellScheme,
  toggleSchemeMultiSelect,
  confirmSchemeMultiPick,
} from './game/engine';
import type { TileId } from './game/types';
import { CONFIG } from './game/types';
import { evaluateProgress } from './game/scoring/progress';
import { buyShopItem, refreshShop } from './game/shop';
import { HandArea } from './ui/HandArea';
import { HuArea } from './ui/HuArea';
import { ProgressPanel } from './ui/ProgressPanel';
import { ScoreBoard } from './ui/ScoreBoard';
import { ActionBar } from './ui/ActionBar';
import { ResultModal } from './ui/ResultModal';
import { BattleLog } from './ui/BattleLog';
import { SavePromptModal } from './ui/SavePromptModal';
import { RelicTray } from './ui/RelicTray';
import { CharacterTray } from './ui/CharacterTray';
import { SchemeTray } from './ui/SchemeTray';
import { Shop } from './ui/Shop';
import { PickTileModal } from './ui/PickTileModal';
import { PickTileIdModal } from './ui/PickTileIdModal';
import { PeekModal } from './ui/PeekModal';
import { PickTileForSealModal } from './ui/PickTileForSealModal';
import { SchemeInteractModal } from './ui/SchemeInteractModal';
import { CheatConsole } from './ui/CheatConsole';

export default function App() {
  const [state, setState] = useState(() => createNewRun());
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [savePrompt, setSavePrompt] = useState<{
    playIndices: number[];
    savedSet: Set<number>;
    replacedSet: Set<string>;
  } | null>(null);

  const progress = useMemo(
    () => evaluateProgress(state.huArea, state.blockedExtras),
    [state.huArea, state.blockedExtras],
  );
  const huAreaRemain = CONFIG.HU_AREA_CAPACITY - state.huArea.length;

  // 是否有任何模态/选牌阻塞中
  const blocked = !!savePrompt || !!state.pendingRelicPick || !!state.pendingPeek || !!state.pendingSchemePick;

  function clearSelection() {
    setSelected(new Set());
    setSavePrompt(null);
  }

  function handleTileClick(idx: number) {
    if (state.phase !== 'playing') return;
    if (blocked) return;

    const ns = new Set(selected);
    if (ns.has(idx)) {
      ns.delete(idx);
    } else {
      if (ns.size >= CONFIG.MAX_PLAY) return;
      ns.add(idx);
    }
    setSelected(ns);
  }

  function handlePlay() {
    if (state.phase !== 'playing') return;
    if (selected.size < CONFIG.MIN_PLAY || selected.size > CONFIG.MAX_PLAY) return;
    if (state.playsLeft <= 0) return;
    setSavePrompt({
      playIndices: [...selected],
      savedSet: new Set(),
      replacedSet: new Set(),
    });
  }

  function handleToggleSave(handIdx: number) {
    if (!savePrompt) return;
    const ns = new Set(savePrompt.savedSet);
    if (ns.has(handIdx)) {
      ns.delete(handIdx);
    } else {
      const maxSave = Math.min(
        CONFIG.MAX_SAVE_PER_PLAY,
        huAreaRemain + Math.min(state.huArea.length, state.discardsLeft),
      );
      if (ns.size >= maxSave) return;
      ns.add(handIdx);
    }
    setSavePrompt({ ...savePrompt, savedSet: ns });
  }

  function handleToggleReplace(uid: string) {
    if (!savePrompt) return;
    const ns = new Set(savePrompt.replacedSet);
    if (ns.has(uid)) {
      ns.delete(uid);
    } else {
      const overflow = Math.max(0, savePrompt.savedSet.size - huAreaRemain);
      if (ns.size >= overflow) return;
      if (ns.size >= state.discardsLeft) return;
      ns.add(uid);
    }
    setSavePrompt({ ...savePrompt, replacedSet: ns });
  }

  function handleConfirmPlay() {
    if (!savePrompt) return;
    const next = playSelected(
      state,
      savePrompt.playIndices,
      [...savePrompt.savedSet],
      [...savePrompt.replacedSet],
    );
    if (next === state) return;
    setState(next);
    clearSelection();
  }

  function handleCancelPlay() {
    setSavePrompt(null);
  }

  function handleDiscard() {
    if (blocked) return;
    const arr = [...selected];
    const next = discardSelected(state, arr);
    if (next === state) return;
    setState(next);
    clearSelection();
  }

  function handleSettleEarly() {
    if (blocked) return;
    const next = settleEarly(state);
    if (next === state) return;
    setState(next);
    clearSelection();
  }

  function handleNewGame() {
    setState(createNewRun());
    clearSelection();
  }

  function handleBuy(slotId: string) {
    setState(s => buyShopItem(s, slotId));
  }

  function handleRefresh() {
    setState(s => refreshShop(s));
  }

  function handleContinue() {
    setState(s => continueFromShop(s));
  }

  // ============ 奇物触发流 ============

  function handleTriggerRelic(relicId: string) {
    setState(s => triggerRelic(s, relicId));
  }

  function handleResolveTilePick(uid: string) {
    setState(s => resolveRelicPick(s, { kind: 'tile-uid', uid }));
  }

  function handleResolveTileIdPick(tileId: TileId) {
    setState(s => resolveRelicPick(s, { kind: 'tile-id', tileId }));
  }

  function handleCancelTilePick() {
    setState(s => cancelRelicPick(s));
  }

  function handleClosePeek() {
    setState(s => closePeek(s));
  }

  function handleCompassDiscardSwap() {
    setState(s => compassDiscardSwap(s));
  }

  function handleCompassKeep() {
    setState(s => compassKeep(s));
  }

  function handleSellRelic(relicId: string) {
    setState(s => sellRelic(s, relicId));
  }

  function handleSellCharacter(characterId: string) {
    setState(s => sellCharacter(s, characterId));
  }

  // ============ 计策牌 ============

  function handleUseScheme(schemeId: string) {
    setState(s => activateScheme(s, schemeId));
  }

  function handleResolveSchemePick(uid: string) {
    setState(s => resolveSchemePick(s, uid));
  }

  function handleCancelSchemePick() {
    setState(s => cancelSchemePick(s));
  }

  function handleToggleSchemeMulti(uid: string) {
    setState(s => toggleSchemeMultiSelect(s, uid));
  }

  function handleConfirmSchemeMulti() {
    setState(s => confirmSchemeMultiPick(s));
  }

  function handleSellScheme(schemeId: string) {
    setState(s => sellScheme(s, schemeId));
  }

  function handleToggleCheat() {
    setState(s => {
      if (s.cheatMode) {
        // 关闭：保留当前 gold（不刻意扣回去），仅清除标记
        return { ...s, cheatMode: false };
      }
      // 开启：把金币拉到 9999，去除所有购买/刷新/cap 限制（在 shop.ts 里识别）
      return { ...s, cheatMode: true, gold: 9999 };
    });
  }

  // 找出 pendingRelicPick 关联的 relic（用于模态标题）
  const pendingRelic =
    state.pendingRelicPick != null
      ? state.ownedRelics.find(r => r.id === state.pendingRelicPick!.relicId)
      : null;

  // ============ 渲染 ============

  // 商店阶段：整屏切到商店
  if (state.phase === 'shop') {
    return (
      <div className={`app${state.cheatMode ? ' app-cheat' : ''}`}>
        <header className="app-header">
          <h1 className="app-title">麻将构筑闯关</h1>
          <span className="app-subtitle">
            第 {state.chapter} 章 · 商店阶段
          </span>
          <CheatToggle on={!!state.cheatMode} onToggle={handleToggleCheat} />
        </header>
        <Shop
          state={state}
          onBuy={handleBuy}
          onRefresh={handleRefresh}
          onContinue={handleContinue}
          onTriggerRelic={handleTriggerRelic}
          onSellRelic={handleSellRelic}
          onSellCharacter={handleSellCharacter}
          onSellScheme={handleSellScheme}
        />
        {state.pendingPeek && (
          <PeekModal
            peek={state.pendingPeek}
            onClose={handleClosePeek}
            onCompassDiscardSwap={handleCompassDiscardSwap}
            onCompassKeep={handleCompassKeep}
          />
        )}
        {state.cheatMode && <CheatConsole state={state} onApply={setState} />}
      </div>
    );
  }

  // 普通玩牌 / 结算
  return (
    <div className={`app${state.cheatMode ? ' app-cheat' : ''}`}>
      <header className="app-header">
        <h1 className="app-title">麻将构筑闯关</h1>
        <span className="app-subtitle">
          第 {state.chapter} 章 · 第 {state.round} / {state.totalRounds} 关
          {state.isBoss && <span className="header-boss-tag">首领关</span>}
        </span>
        <CheatToggle on={!!state.cheatMode} onToggle={handleToggleCheat} />
      </header>

      <main className="app-main">
        <aside className="left-pane">
          <ScoreBoard state={state} />
          <ProgressPanel progress={progress} />
        </aside>

        <section className="center-pane">
          <RelicTray
            relics={state.ownedRelics}
            relicRuntimes={state.relicRuntimes}
            phase={state.phase}
            blocked={blocked}
            onTriggerRelic={handleTriggerRelic}
          />
          <CharacterTray
            characters={state.ownedCharacters}
            phase={state.phase}
            blocked={blocked}
          />
          <SchemeTray
            state={state}
            phase={state.phase}
            blocked={blocked}
            onUseScheme={handleUseScheme}
          />
          <HuArea huArea={state.huArea} />
          <HandArea
            hand={state.hand}
            selected={selected}
            disabled={state.phase !== 'playing' || blocked}
            onTileClick={handleTileClick}
          />
          <ActionBar
            state={state}
            selectedCount={selected.size}
            savedCount={0}
            onPlay={handlePlay}
            onDiscard={handleDiscard}
            onSettleEarly={handleSettleEarly}
            onNewGame={handleNewGame}
          />
        </section>

        <aside className="right-pane">
          <BattleLog log={state.log} />
        </aside>
      </main>

      {savePrompt && (
        <SavePromptModal
          playedTiles={savePrompt.playIndices.map(i => state.hand[i])}
          playIndices={savePrompt.playIndices}
          savedSet={savePrompt.savedSet}
          replacedSet={savePrompt.replacedSet}
          huArea={state.huArea}
          discardsLeft={state.discardsLeft}
          onToggleSave={handleToggleSave}
          onToggleReplace={handleToggleReplace}
          onConfirm={handleConfirmPlay}
          onCancel={handleCancelPlay}
        />
      )}

      {/* 奇物：选牌模态（朱砂石/羽扇/玉如意/算盘/葫芦第一步） */}
      {state.pendingRelicPick && pendingRelic && state.pendingRelicPick.kind === 'pick-hand' && (
        <PickTileModal
          source="hand"
          tiles={state.hand}
          hint={state.pendingRelicPick.hint}
          relicName={pendingRelic.name}
          onPick={handleResolveTilePick}
          onCancel={handleCancelTilePick}
        />
      )}
      {state.pendingRelicPick && pendingRelic && state.pendingRelicPick.kind === 'pick-huArea' && (
        <PickTileModal
          source="huArea"
          tiles={state.huArea}
          hint={state.pendingRelicPick.hint}
          relicName={pendingRelic.name}
          onPick={handleResolveTilePick}
          onCancel={handleCancelTilePick}
        />
      )}
      {state.pendingRelicPick && pendingRelic && state.pendingRelicPick.kind === 'pick-hand-then-id' && !state.pendingRelicPick.pickedHandUid && (
        <PickTileModal
          source="hand"
          tiles={state.hand}
          hint={state.pendingRelicPick.hint + '（第 1 步：选要变形的手牌）'}
          relicName={pendingRelic.name}
          onPick={handleResolveTilePick}
          onCancel={handleCancelTilePick}
        />
      )}
      {state.pendingRelicPick && pendingRelic && state.pendingRelicPick.kind === 'pick-hand-then-id' && state.pendingRelicPick.pickedHandUid && (
        <PickTileIdModal
          hint={'（第 2 步：选目标牌型）'}
          relicName={pendingRelic.name}
          onPick={handleResolveTileIdPick}
          onCancel={handleCancelTilePick}
        />
      )}

      {/* 奇物：窥视模态（灯笼/水晶球/罗盘） */}
      {state.pendingPeek && (
        <PeekModal
          peek={state.pendingPeek}
          onClose={handleClosePeek}
          onCompassDiscardSwap={handleCompassDiscardSwap}
          onCompassKeep={handleCompassKeep}
        />
      )}

      {/* 计策：选牌打印记（apply-seal 通路） */}
      {state.pendingSchemePick && state.pendingSchemePick.kind === 'apply-seal' && (
        <PickTileForSealModal
          hand={state.hand}
          huArea={state.huArea}
          seal={state.pendingSchemePick.seal}
          hint={state.pendingSchemePick.hint}
          schemeName={
            state.ownedSchemes.find(s => s.id === state.pendingSchemePick!.schemeId)?.name ?? '计策'
          }
          onPick={handleResolveSchemePick}
          onCancel={handleCancelSchemePick}
        />
      )}

      {/* 计策：偷天换日 / 桃花瘟 等非 apply-seal 的交互模态 */}
      {state.pendingSchemePick && state.pendingSchemePick.kind !== 'apply-seal' && (
        <SchemeInteractModal
          pending={state.pendingSchemePick}
          hand={state.hand}
          huArea={state.huArea}
          schemeName={
            state.ownedSchemes.find(s => s.id === state.pendingSchemePick!.schemeId)?.name ?? '计策'
          }
          onPick={handleResolveSchemePick}
          onToggleMulti={handleToggleSchemeMulti}
          onConfirmMulti={handleConfirmSchemeMulti}
          onCancel={handleCancelSchemePick}
        />
      )}

      <ResultModal state={state} onNewGame={handleNewGame} />
      {state.cheatMode && <CheatConsole state={state} onApply={setState} />}
    </div>
  );
}

// 头部右侧的"测试模式"切换：关 → 开金币 9999、解 cap、刷新/购买免费
function CheatToggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className={`btn btn-sm cheat-toggle${on ? ' cheat-toggle-on' : ''}`}
      onClick={onToggle}
      title={on ? '关闭测试模式（恢复正常经济）' : '开启测试模式：金币 9999、解所有 cap、刷新与购买免费'}
    >
      {on ? '🛠 测试模式中（点关）' : '🛠 开启测试模式'}
    </button>
  );
}
