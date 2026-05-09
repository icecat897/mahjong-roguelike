// 出牌后的"选存牌"小窗：从本手出的牌中勾 0–5 张存入胡牌区
//
// 出现时机：用户点出牌按钮后，引擎调用前
//
// 容量超限时（已存 + 本次新存 > 14）需要替换：
//   - 多出的张数即"溢出"，必须从胡牌区现有牌中点选相同数量替换掉
//   - 每张替换消耗 1 次弃换次数

import type { Tile as TileType } from '../game/types';
import { CONFIG } from '../game/types';
import { Tile } from './Tile';

type Props = {
  playedTiles: TileType[];
  playIndices: number[];
  savedSet: Set<number>;
  replacedSet: Set<string>;     // huArea tile uids
  huArea: TileType[];
  discardsLeft: number;
  onToggleSave: (handIdx: number) => void;
  onToggleReplace: (uid: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
};

export function SavePromptModal({
  playedTiles,
  playIndices,
  savedSet,
  replacedSet,
  huArea,
  discardsLeft,
  onToggleSave,
  onToggleReplace,
  onConfirm,
  onCancel,
}: Props) {
  const huAreaRemain = CONFIG.HU_AREA_CAPACITY - huArea.length;
  const maxSavePossible = Math.min(
    CONFIG.MAX_SAVE_PER_PLAY,
    huAreaRemain + Math.min(huArea.length, discardsLeft),
  );
  const savedCount = savedSet.size;
  const overflow = Math.max(0, savedCount - huAreaRemain);
  const replacedCount = replacedSet.size;
  const replacementMatch = replacedCount === overflow;
  const overDiscards = replacedCount > discardsLeft;

  const canConfirm = savedCount <= maxSavePossible && replacementMatch && !overDiscards;

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-card save-modal" onClick={e => e.stopPropagation()}>
        <h2 className="save-modal-title">选存胡牌区</h2>
        <p className="save-modal-hint">
          可勾选 0–{maxSavePossible} 张本手出牌存入胡牌区
        </p>

        <div className="save-section-header">本手出牌（点击切换"存"标记）</div>
        <div className="save-tiles-row">
          {playedTiles.map((tile, i) => {
            const handIdx = playIndices[i];
            const isSaved = savedSet.has(handIdx);
            return (
              <Tile
                key={tile.uid}
                id={tile.id}
                saved={isSaved}
                onClick={() => onToggleSave(handIdx)}
              />
            );
          })}
        </div>

        {overflow > 0 && (
          <div className="save-replacement-block">
            <div className="save-replacement-warning">
              胡牌区已满，需替换 <span className="hl">{overflow}</span> 张
              （消耗 {overflow} 次弃换，剩 {discardsLeft} 次）
            </div>
            <div className="save-section-header">点击胡牌区里要替换的牌</div>
            <div className="save-tiles-row save-replacement-row">
              {huArea.map(tile => {
                const isMarked = replacedSet.has(tile.uid);
                return (
                  <Tile
                    key={tile.uid}
                    id={tile.id}
                    saved={isMarked}
                    onClick={() => onToggleReplace(tile.uid)}
                  />
                );
              })}
            </div>
            <div className="save-replacement-status">
              已选替换{' '}
              <span className={replacementMatch ? 'hl' : 'warn'}>
                {replacedCount}
              </span>
              {' '}/ 需 {overflow} 张
              {!replacementMatch && replacedCount < overflow && '（还需多选）'}
              {!replacementMatch && replacedCount > overflow && '（超出，请取消）'}
              {overDiscards && '（超过弃换次数）'}
            </div>
          </div>
        )}

        <div className="save-modal-summary">
          存 <span className="hl">{savedCount}</span> 张
          {overflow === 0
            ? ` · 胡牌区将剩 ${huAreaRemain - savedCount} 空位`
            : ` · 替换 ${overflow} 张`}
        </div>

        <div className="save-modal-actions">
          <button className="btn btn-secondary" onClick={onCancel}>
            返回
          </button>
          <button
            className="btn btn-primary"
            onClick={onConfirm}
            disabled={!canConfirm}
          >
            {savedCount === 0
              ? '直接出牌'
              : overflow > 0
                ? `确认出牌（存 ${savedCount} 替 ${overflow}）`
                : `确认出牌（存 ${savedCount}）`}
          </button>
        </div>
      </div>
    </div>
  );
}
