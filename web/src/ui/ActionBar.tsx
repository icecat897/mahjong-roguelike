// 操作按钮：出牌 / 弃换 / 提前收官 / 新局

import type { GameState } from '../game/types';
import { canSettleEarly } from '../game/engine';
import { CONFIG } from '../game/types';

type Props = {
  state: GameState;
  selectedCount: number;
  savedCount: number;
  onPlay: () => void;
  onDiscard: () => void;
  onSettleEarly: () => void;
  onNewGame: () => void;
};

export function ActionBar({
  state,
  selectedCount,
  savedCount,
  onPlay,
  onDiscard,
  onSettleEarly,
  onNewGame,
}: Props) {
  const playing = state.phase === 'playing';
  const canPlay =
    playing &&
    selectedCount >= CONFIG.MIN_PLAY &&
    selectedCount <= CONFIG.MAX_PLAY &&
    state.playsLeft > 0;
  // 弃换：选几张扣几次，但不能超过剩余次数
  const canDiscard =
    playing && selectedCount >= 1 && state.discardsLeft >= selectedCount;
  const canEarly = canSettleEarly(state);

  if (state.phase === 'ended') {
    return (
      <div className="action-bar">
        <button className="btn btn-primary" onClick={onNewGame}>
          开始新局
        </button>
      </div>
    );
  }

  return (
    <div className="action-bar">
      <button className="btn btn-primary" disabled={!canPlay} onClick={onPlay}>
        出牌（{selectedCount}）
        {savedCount > 0 ? ` 存 ${savedCount}` : ''}
      </button>
      <button
        className="btn btn-secondary"
        disabled={!canDiscard}
        onClick={onDiscard}
        title={
          selectedCount === 0
            ? '至少选 1 张才能弃换'
            : selectedCount > state.discardsLeft
              ? `弃换次数不足（剩 ${state.discardsLeft}）`
              : `弃 ${selectedCount} 张换 ${selectedCount} 张，扣 ${selectedCount} 次机会`
        }
      >
        弃换 {selectedCount > 0 ? `${selectedCount} 张` : ''}
        {selectedCount > 1 && (
          <span className="btn-bonus">扣 {selectedCount} 次</span>
        )}
      </button>
      <button
        className="btn btn-warning"
        disabled={!canEarly}
        onClick={onSettleEarly}
        title={
          canEarly
            ? `+${state.playsLeft * 12}% 关底倍率`
            : `第 3 次出牌后解锁`
        }
      >
        提前收官
        {canEarly && (
          <span className="btn-bonus"> +{state.playsLeft * 12}%</span>
        )}
      </button>
    </div>
  );
}
