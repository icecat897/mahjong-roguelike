// 计策栏（紫色调，区分于奇物/角色）
// 显示已携带的计策牌；点击使用（消耗）；shop 阶段可卖

import type { Phase, GameState } from '../game/types';
import { SchemeCard } from './SchemeCard';
import { sellSchemeValueOf, getSchemeCap } from '../game/engine';

type Props = {
  state: GameState;
  phase: Phase;
  blocked: boolean;
  onUseScheme: (schemeId: string, index: number) => void;
  onSellScheme?: (schemeId: string, index: number) => void;
};

export function SchemeTray({ state, phase, blocked, onUseScheme, onSellScheme }: Props) {
  const cap = getSchemeCap(state);
  const schemes = state.ownedSchemes;
  const nearCap = schemes.length >= cap;

  return (
    <div className="scheme-tray">
      <div className="scheme-tray-header">
        计策{' '}
        <span className={`scheme-tray-count ${nearCap ? 'scheme-tray-count-full' : ''}`}>
          {schemes.length} / {cap}
        </span>
      </div>
      {schemes.length === 0 ? (
        <div className="scheme-tray-empty">尚无计策</div>
      ) : (
        <div className="scheme-tray-list">
          {schemes.map((s, idx) => {
            const canUse = !blocked && phase === 'playing';
            const canSell = phase === 'shop' && !blocked && !!onSellScheme;
            return (
              <SchemeCard
                key={`${s.id}-${idx}`}
                scheme={s}
                mode="owned"
                canUse={canUse}
                onUse={() => onUseScheme(s.id, idx)}
                canSell={canSell}
                sellValue={sellSchemeValueOf(s)}
                onSell={canSell && onSellScheme ? () => onSellScheme(s.id, idx) : undefined}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
