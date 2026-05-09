// 分数 / 倍率 / 资源面板（Slice 2 加：关数、首领、金币）

import type { GameState } from '../game/types';
import { getDisplayTotal, CONFIG } from '../game/types';

type Props = {
  state: GameState;
};

export function ScoreBoard({ state }: Props) {
  const total = getDisplayTotal(state);
  const handMult = 1 + state.comboCount * CONFIG.COMBO_BONUS_PER_HIT;
  const ratio = state.targetScore > 0 ? Math.min(1, total / state.targetScore) : 0;

  return (
    <div className="scoreboard">
      <div className="score-roundbar">
        <span className="score-roundnum">
          第 {state.round} / {state.totalRounds} 关
        </span>
        {state.isBoss && <span className="score-boss-tag">首领</span>}
      </div>

      <div className="score-main">
        <div className="score-label-big">总分</div>
        <div className="score-value-big">{Math.floor(total)}</div>
        <div className="score-target">/ {state.targetScore}</div>
      </div>
      <div className="score-progress">
        <div
          className={`score-progress-fill ${total >= state.targetScore ? 'reached' : ''}`}
          style={{ width: `${Math.round(ratio * 100)}%` }}
        />
      </div>

      <div className="score-rows">
        <Row label="金币" value={`💰 ${state.gold}`} highlight />
        <Row label="连击" value={`×${handMult.toFixed(1)} (${state.comboCount})`} />
        <Row label="出牌" value={`${state.playsLeft}/${CONFIG.PLAYS_PER_ROUND}`} />
        <Row label="弃换" value={`${state.discardsLeft}/${CONFIG.DISCARDS_PER_ROUND}`} />
        {state.endgameBonus > 0 && (
          <Row
            label="关底加成"
            value={`+${Math.round(state.endgameBonus * 100)}%`}
            highlight
          />
        )}
        {state.blockedExtras.length > 0 && (
          <Row
            label="禁用役"
            value={state.blockedExtras.join('・')}
            warn
          />
        )}
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  highlight = false,
  warn = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  warn?: boolean;
}) {
  const cls = [
    'score-row',
    highlight && 'score-row-highlight',
    warn && 'score-row-warn',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={cls}>
      <span className="score-label">{label}</span>
      <span className="score-value">{value}</span>
    </div>
  );
}
