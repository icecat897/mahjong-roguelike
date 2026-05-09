// 选牌打印记模态：候选 = 手牌 + 胡牌区合并
// 用于：朱砂笔/鎏金漆/翡翠粉/镜花水月/镭光符/易容术/通灵咒

import type { Tile as TileType, SealKind } from '../game/types';
import { Tile } from './Tile';
import { SEAL_DESC, SEAL_LABEL } from '../game/content/schemes';

type Props = {
  hand: TileType[];
  huArea: TileType[];
  seal: SealKind;
  hint: string;
  schemeName: string;
  onPick: (uid: string) => void;
  onCancel: () => void;
};

export function PickTileForSealModal({
  hand,
  huArea,
  seal,
  hint,
  schemeName,
  onPick,
  onCancel,
}: Props) {
  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-card pick-tile-modal" onClick={e => e.stopPropagation()}>
        <h2 className="pick-tile-title">{schemeName}</h2>
        <p className="pick-tile-hint">
          {hint}
          <br />
          <span className="pick-tile-seal-info">
            <strong>{SEAL_LABEL[seal]}印</strong>：{SEAL_DESC[seal]}
          </span>
        </p>

        {hand.length > 0 && (
          <>
            <div className="pick-tile-section-header">手牌</div>
            <div className="pick-tile-row">
              {hand.map(t => (
                <Tile
                  key={t.uid}
                  id={t.id}
                  ephemeral={t.ephemeral}
                  seals={t.seals}
                  onClick={() => onPick(t.uid)}
                />
              ))}
            </div>
          </>
        )}

        {huArea.length > 0 && (
          <>
            <div className="pick-tile-section-header">胡牌区</div>
            <div className="pick-tile-row">
              {huArea.map(t => (
                <Tile
                  key={t.uid}
                  id={t.id}
                  ephemeral={t.ephemeral}
                  seals={t.seals}
                  onClick={() => onPick(t.uid)}
                />
              ))}
            </div>
          </>
        )}

        {hand.length === 0 && huArea.length === 0 && (
          <div className="pick-tile-empty">没有可打印记的牌</div>
        )}

        <div className="pick-tile-actions">
          <button className="btn btn-secondary" onClick={onCancel}>
            取消（保留计策不消耗）
          </button>
        </div>
      </div>
    </div>
  );
}
