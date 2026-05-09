// 选牌模态：从手牌或胡牌区选 1 张
// 用于：朱砂石（指定 1 张 ×3）/ 羽扇（换 1 张）/ 玉如意（移回 1 张）/ 算盘（弃 1 张换 1 张）/ 葫芦（选 1 张做形变）

import type { Tile as TileType } from '../game/types';
import { Tile } from './Tile';

type Props = {
  source: 'hand' | 'huArea';
  tiles: TileType[];
  hint: string;
  relicName: string;
  onPick: (uid: string) => void;
  onCancel: () => void;
};

export function PickTileModal({ source, tiles, hint, relicName, onPick, onCancel }: Props) {
  const empty = tiles.length === 0;
  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-card pick-tile-modal" onClick={e => e.stopPropagation()}>
        <h2 className="pick-tile-title">{relicName}</h2>
        <p className="pick-tile-hint">{hint}</p>

        {empty ? (
          <div className="pick-tile-empty">
            {source === 'huArea' ? '胡牌区为空' : '手牌为空'}
          </div>
        ) : (
          <div className="pick-tile-row">
            {tiles.map(t => (
              <Tile
                key={t.uid}
                id={t.id}
                ephemeral={t.ephemeral}
                onClick={() => onPick(t.uid)}
              />
            ))}
          </div>
        )}

        <div className="pick-tile-actions">
          <button className="btn btn-secondary" onClick={onCancel}>
            取消（不消耗使用次数）
          </button>
        </div>
      </div>
    </div>
  );
}
