// 商店面板：phase === 'shop' 时显示
//
// 内容：
//   1. 顶部：上关结果摘要（总分、形态）
//   2. 中部：商品（混合奇物 + 角色）+ 刷新按钮
//   3. 下部：金币 + 已拥有奇物（可触发栏 + 卖）+ 已拥有角色（被动 + 卖）+ 继续按钮
//   4. 提示：下一关 round + 目标分 + 是否首领

import type { GameState, RelicId } from '../game/types';
import { CONFIG } from '../game/types';
import { getRoundConfig } from '../game/rounds';
import { getSchemeCap } from '../game/engine';
import { RelicCard } from './RelicCard';
import { CharacterCard } from './CharacterCard';
import { SchemeCard } from './SchemeCard';
import { ConstellationCard } from './ConstellationCard';
import { RelicTray } from './RelicTray';
import { CharacterTray } from './CharacterTray';
import { SchemeTray } from './SchemeTray';

type Props = {
  state: GameState;
  onBuy: (slotId: string) => void;
  onRefresh: () => void;
  onContinue: () => void;
  onTriggerRelic: (relicId: RelicId) => void;
  onSellRelic: (relicId: RelicId) => void;
  onSellCharacter: (characterId: string) => void;
  onSellScheme: (schemeId: string) => void;
};

export function Shop({
  state,
  onBuy,
  onRefresh,
  onContinue,
  onTriggerRelic,
  onSellRelic,
  onSellCharacter,
  onSellScheme,
}: Props) {
  if (!state.shop) return null;
  const shop = state.shop;
  const ownedRelicIds = new Set(state.ownedRelics.map(r => r.id));
  const ownedCharIds = new Set(state.ownedCharacters.map(c => c.id));
  const atRelicCap = state.ownedRelics.length >= CONFIG.OWNED_RELIC_CAP;
  const atCharCap = state.ownedCharacters.length >= CONFIG.OWNED_CHARACTER_CAP;
  const schemeCap = getSchemeCap(state);
  const atSchemeCap = state.ownedSchemes.length >= schemeCap;
  const result = state.result;
  const totalLastRound = result
    ? Math.round(
        (state.immediateAccumulated + result.finalScore) *
          state.globalMultiplier,
      )
    : 0;

  // 下一关预览
  const nextRoundNum = state.round + 1;
  const nextCfg = getRoundConfig(nextRoundNum);

  const blocked = !!state.pendingRelicPick || !!state.pendingPeek;

  return (
    <div className="shop">
      <header className="shop-header">
        <div className="shop-result">
          <span className="shop-result-label">第 {state.round} 关 通关</span>
          <span className="shop-result-score">
            {totalLastRound} / {state.targetScore}
          </span>
          {result && (
            <span className="shop-result-form">{result.description}</span>
          )}
        </div>
        <div className="shop-next">
          <span className="shop-next-label">下一关：</span>
          <span className="shop-next-num">第 {nextRoundNum} 关</span>
          {nextCfg.isBoss && <span className="shop-boss-tag">首领</span>}
          <span className="shop-next-target">目标 {nextCfg.targetScore}</span>
          {nextCfg.description && (
            <span className="shop-boss-rule">{nextCfg.description}</span>
          )}
        </div>
      </header>

      <section className="shop-main">
        <div className="shop-section-header">
          <span>商店</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm shop-refresh-btn"
            onClick={onRefresh}
            disabled={state.gold < shop.refreshCost || shop.items.every(it => it.bought)}
            title={
              state.gold < shop.refreshCost
                ? `金币不足（需 ${shop.refreshCost}）`
                : `刷新 ${shop.refreshCost} 金币`
            }
          >
            刷新（💰 {shop.refreshCost}）
          </button>
        </div>

        <div className="shop-items">
          {shop.items.length === 0 ? (
            <div className="shop-empty">商品已售空，刷新或继续</div>
          ) : (
            shop.items.map(item => {
              if (item.kind === 'relic' && item.relic) {
                return (
                  <RelicCard
                    key={item.slotId}
                    relic={item.relic}
                    mode="shop"
                    bought={item.bought}
                    affordable={state.gold >= item.relic.cost && !atRelicCap}
                    alreadyOwned={ownedRelicIds.has(item.relic.id)}
                    onBuy={() => onBuy(item.slotId)}
                  />
                );
              }
              if (item.kind === 'character' && item.character) {
                return (
                  <CharacterCard
                    key={item.slotId}
                    character={item.character}
                    mode="shop"
                    affordable={state.gold >= item.character.cost && !atCharCap && !item.bought}
                    alreadyOwned={ownedCharIds.has(item.character.id) || item.bought}
                    onBuy={() => onBuy(item.slotId)}
                  />
                );
              }
              if (item.kind === 'scheme' && item.scheme) {
                return (
                  <SchemeCard
                    key={item.slotId}
                    scheme={item.scheme}
                    mode="shop"
                    affordable={state.gold >= item.scheme.cost && !item.bought}
                    capReached={atSchemeCap || item.bought}
                    onBuy={() => onBuy(item.slotId)}
                  />
                );
              }
              if (item.kind === 'constellation' && item.constellation) {
                return (
                  <ConstellationCard
                    key={item.slotId}
                    constellation={item.constellation}
                    affordable={state.gold >= item.constellation.cost && !item.bought}
                    bought={item.bought}
                    onBuy={() => onBuy(item.slotId)}
                  />
                );
              }
              return null;
            })
          )}
        </div>
      </section>

      <section className="shop-sidebar">
        <div className="shop-gold-display">
          💰 <span className="shop-gold-num">{state.gold}</span>
          <span className="shop-gold-hint">
            （利息 +{Math.min(CONFIG.INTEREST_MAX, Math.floor(state.gold / CONFIG.INTEREST_PER))}/{CONFIG.INTEREST_MAX}）
          </span>
        </div>
        <ConstellationStripe state={state} />
        <RelicTray
          relics={state.ownedRelics}
          relicRuntimes={state.relicRuntimes}
          phase={state.phase}
          blocked={blocked}
          onTriggerRelic={onTriggerRelic}
          onSellRelic={onSellRelic}
        />
        {atRelicCap && (
          <div className="shop-cap-warning">
            奇物已达上限（{CONFIG.OWNED_RELIC_CAP}），如需新购请先卖出
          </div>
        )}
        <CharacterTray
          characters={state.ownedCharacters}
          phase={state.phase}
          blocked={blocked}
          onSellCharacter={onSellCharacter}
        />
        {atCharCap && (
          <div className="shop-cap-warning">
            角色已达上限（{CONFIG.OWNED_CHARACTER_CAP}），如需新购请先卖出
          </div>
        )}
        <SchemeTray
          state={state}
          phase={state.phase}
          blocked={blocked}
          onUseScheme={() => {/* shop 阶段不能用计策（仅 playing） */}}
          onSellScheme={onSellScheme}
        />
        {atSchemeCap && (
          <div className="shop-cap-warning">
            计策已达上限（{schemeCap}），如需新购请先卖出或使用
          </div>
        )}
      </section>

      <footer className="shop-footer">
        <button
          type="button"
          className="btn btn-primary shop-continue-btn"
          onClick={onContinue}
        >
          {nextCfg.isBoss ? '挑战首领关 →' : '前往下一关 →'}
        </button>
      </footer>
    </div>
  );
}

// 已应用天象一行展示（按 id 聚合计数，便于看到叠加层数）
function ConstellationStripe({ state }: { state: GameState }) {
  if (state.appliedConstellations.length === 0) return null;
  const counts = new Map<string, { name: string; n: number }>();
  for (const c of state.appliedConstellations) {
    const cur = counts.get(c.id);
    if (cur) cur.n += 1;
    else counts.set(c.id, { name: c.name, n: 1 });
  }
  return (
    <div className="constellation-stripe">
      <span className="constellation-stripe-label">已应用天象：</span>
      {[...counts.values()].map((it, i) => (
        <span key={i} className="constellation-stripe-item">
          ★{it.name}{it.n > 1 ? ` ×${it.n}` : ''}
        </span>
      ))}
    </div>
  );
}
