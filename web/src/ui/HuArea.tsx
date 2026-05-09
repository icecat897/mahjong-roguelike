// 胡牌区：14 槽，已存的牌只读显示

import type { Tile as TileType } from '../game/types';
import { CONFIG } from '../game/types';
import { Tile } from './Tile';

type Props = {
  huArea: TileType[];
};

export function HuArea({ huArea }: Props) {
  const total = CONFIG.HU_AREA_CAPACITY;
  const empty = total - huArea.length;

  return (
    <div className="hu-area">
      <div className="hu-area-header">
        胡牌区 <span className="hu-area-count">{huArea.length}/{total}</span>
      </div>
      <div className="hu-area-tiles">
        {huArea.map(tile => (
          <Tile key={tile.uid} id={tile.id} disabled ephemeral={tile.ephemeral} seals={tile.seals} />
        ))}
        {Array.from({ length: empty }).map((_, i) => (
          <div key={`empty-${i}`} className="tile tile-empty" />
        ))}
      </div>
    </div>
  );
}
