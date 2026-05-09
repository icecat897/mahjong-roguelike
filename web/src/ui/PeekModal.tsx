// 牌墙窥视模态
// view 模式（灯笼/水晶球）：仅展示前 N 张 + 关闭
// swap 模式（罗盘）：展示 1 张 + 丢弃换新 / 保留两选一

import type { PendingPeek } from '../game/types';
import { Tile } from './Tile';

type Props = {
  peek: PendingPeek;
  onClose: () => void;
  onCompassDiscardSwap: () => void;
  onCompassKeep: () => void;
};

export function PeekModal({ peek, onClose, onCompassDiscardSwap, onCompassKeep }: Props) {
  if (peek.mode === 'view') {
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal-card peek-modal" onClick={e => e.stopPropagation()}>
          <h2 className="peek-title">牌墙顶 {peek.tiles.length} 张</h2>
          <div className="peek-row">
            {peek.tiles.map((t, i) => (
              <div key={t.uid} className="peek-cell">
                <Tile id={t.id} ephemeral={t.ephemeral} />
                <div className="peek-cell-idx">#{i + 1}</div>
              </div>
            ))}
          </div>
          <div className="peek-actions">
            <button className="btn btn-primary" onClick={onClose}>
              已记下（关闭）
            </button>
          </div>
        </div>
      </div>
    );
  }

  // swap 模式（罗盘）
  return (
    <div className="modal-overlay">
      <div className="modal-card peek-modal" onClick={e => e.stopPropagation()}>
        <h2 className="peek-title">罗盘：牌墙顶 1 张</h2>
        <div className="peek-row">
          <Tile id={peek.tile.id} ephemeral={peek.tile.ephemeral} />
        </div>
        <p className="peek-hint">丢掉这张换下一张？保留则下次摸牌仍是它</p>
        <div className="peek-actions">
          <button className="btn btn-secondary" onClick={onCompassKeep}>
            保留
          </button>
          <button className="btn btn-warning" onClick={onCompassDiscardSwap}>
            丢掉换新
          </button>
        </div>
      </div>
    </div>
  );
}
