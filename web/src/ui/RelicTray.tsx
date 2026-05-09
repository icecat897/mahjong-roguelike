// 已拥有奇物可触发栏（V0.2）
//
// - 整张奇物卡可点击触发；shop 阶段额外显示"卖"小按钮
// - 顶部显示 持有 N / 上限
// - canTrigger 判断：未到 0 + 触发时机匹配 + 没有 pendingPick / pendingPeek

import type { Relic, Phase, RelicId } from '../game/types';
import { CONFIG } from '../game/types';
import { RelicCard } from './RelicCard';
import { sellValueOf } from '../game/engine';

type Props = {
  relics: Relic[];
  relicRuntimes: Record<RelicId, { usesLeft: number }>;
  phase: Phase;
  blocked: boolean;     // 有 pendingPick / pendingPeek / savePrompt 时全部置灰
  onTriggerRelic: (relicId: RelicId) => void;
  onSellRelic?: (relicId: RelicId) => void;   // 仅 shop 阶段使用
};

function isTriggerTimeMatch(relic: Relic, phase: Phase): boolean {
  if (relic.trigger === 'auto') return false;
  if (relic.trigger === 'shop') return phase === 'shop';
  // pre-play / any-playing 都需要 phase==='playing'
  return phase === 'playing';
}

export function RelicTray({
  relics,
  relicRuntimes,
  phase,
  blocked,
  onTriggerRelic,
  onSellRelic,
}: Props) {
  const cap = CONFIG.OWNED_RELIC_CAP;
  const nearCap = relics.length >= cap;

  return (
    <div className="relic-tray">
      <div className="relic-tray-header">
        奇物{' '}
        <span className={`relic-tray-count ${nearCap ? 'relic-tray-count-full' : ''}`}>
          {relics.length} / {cap}
        </span>
      </div>
      {relics.length === 0 ? (
        <div className="relic-tray-empty">尚无奇物</div>
      ) : (
        <div className="relic-tray-list">
          {relics.map(r => {
            const rt = relicRuntimes[r.id];
            const usesLeft = rt?.usesLeft ?? r.frequency.max;
            const timeOk = isTriggerTimeMatch(r, phase);
            const canTrigger = !blocked && timeOk && usesLeft > 0;
            const canSell = phase === 'shop' && !blocked && !!onSellRelic;
            return (
              <RelicCard
                key={r.id}
                relic={r}
                mode="tray-active"
                usesLeft={usesLeft}
                canTrigger={canTrigger}
                onTrigger={() => onTriggerRelic(r.id)}
                canSell={canSell}
                sellValue={sellValueOf(r)}
                onSell={canSell && onSellRelic ? () => onSellRelic(r.id) : undefined}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
