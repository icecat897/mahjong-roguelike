// 关底结算弹窗：显示总分、最高胡型、附加役、通关/失败文案
// Slice 2：根据 endResult 区分胜利（章节通关）vs 失败

import type { GameState } from '../game/types';
import { getDisplayTotal } from '../game/types';

type Props = {
  state: GameState;
  onNewGame: () => void;
};

export function ResultModal({ state, onNewGame }: Props) {
  if (state.phase !== 'ended' || !state.result) return null;
  const r = state.result;
  const victory = state.endResult === 'victory';
  const total = getDisplayTotal(state);

  return (
    <div className="modal-overlay">
      <div className={`modal-card ${victory ? 'modal-victory' : 'modal-defeat'}`}>
        <h2 className="modal-title">{victory ? '章节通关' : '本局失败'}</h2>
        <div className="modal-status">
          {victory
            ? `第 ${state.round} 关 · ${r.description}`
            : `第 ${state.round} 关未达标 · ${r.description}`}
        </div>

        <div className="modal-breakdown">
          <BdRow label="即时分累积" value={Math.floor(state.immediateAccumulated).toString()} />
          <BdRow label="形态倍率" value={`×${r.formMultiplier}`} />
          {r.extras.map(e => (
            <BdRow key={e.name} label={e.name} value={`×${e.multiplier}`} />
          ))}
          {r.endgameBonus > 0 && (
            <BdRow
              label="提前收官加成"
              value={`×${(1 + r.endgameBonus).toFixed(2)}`}
            />
          )}
          <BdRow
            label="关底分"
            value={Math.floor(r.finalScore).toString()}
            divider
          />
          <BdRow label="总分" value={Math.floor(total).toString()} big />
          <BdRow label="目标" value={state.targetScore.toString()} />
          <BdRow label="持有金币" value={`💰 ${state.gold}`} />
          <BdRow label="持有奇物" value={`${state.ownedRelics.length} 张`} />
        </div>

        <button className="btn btn-primary modal-btn" onClick={onNewGame}>
          {victory ? '再来一局' : '重新开始'}
        </button>
      </div>
    </div>
  );
}

function BdRow({
  label,
  value,
  divider = false,
  big = false,
}: {
  label: string;
  value: string;
  divider?: boolean;
  big?: boolean;
}) {
  const cls = ['bd-row', divider && 'bd-divider', big && 'bd-total']
    .filter(Boolean)
    .join(' ');
  return (
    <div className={cls}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
