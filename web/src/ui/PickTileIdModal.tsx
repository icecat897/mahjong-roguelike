// 葫芦专用：从 34 种 ID 里选 1 个目标 ID（让选中的手牌临时变形成这张）

import type { TileId } from '../game/types';
import { ALL_TILE_IDS } from '../game/tiles';
import { Tile } from './Tile';

type Props = {
  hint: string;
  relicName: string;
  onPick: (id: TileId) => void;
  onCancel: () => void;
};

export function PickTileIdModal({ hint, relicName, onPick, onCancel }: Props) {
  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-card pick-tile-id-modal" onClick={e => e.stopPropagation()}>
        <h2 className="pick-tile-title">{relicName}：选目标牌</h2>
        <p className="pick-tile-hint">{hint}</p>

        <div className="pick-tile-id-grid">
          {ALL_TILE_IDS.map(id => (
            <Tile key={id} id={id} onClick={() => onPick(id)} />
          ))}
        </div>

        <div className="pick-tile-actions">
          <button className="btn btn-secondary" onClick={onCancel}>
            取消（不消耗使用次数）
          </button>
        </div>
      </div>
    </div>
  );
}
