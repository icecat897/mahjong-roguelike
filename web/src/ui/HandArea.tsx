// 手牌区：10 张牌可点选；单态切换（选中 / 未选中）
// 注：存胡牌区的选择已挪到出牌后的 SavePromptModal，HandArea 不再管 saved

import type { Tile as TileType } from '../game/types';
import { Tile } from './Tile';

type Props = {
  hand: TileType[];
  selected: Set<number>;
  disabled?: boolean;
  onTileClick: (idx: number) => void;
};

export function HandArea({ hand, selected, disabled = false, onTileClick }: Props) {
  return (
    <div className="hand-area">
      <div className="hand-area-header">手牌 {hand.length}</div>
      <div className="hand-tiles">
        {hand.map((tile, idx) => (
          <Tile
            key={tile.uid}
            id={tile.id}
            selected={selected.has(idx)}
            disabled={disabled}
            ephemeral={tile.ephemeral}
            seals={tile.seals}
            onClick={disabled ? undefined : () => onTileClick(idx)}
          />
        ))}
      </div>
    </div>
  );
}
