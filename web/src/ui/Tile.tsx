// 单张牌组件（带 4 种花色 class，支持选中/存胡牌区/禁用三态 + 印记角标）

import type { TileId, SealKind } from '../game/types';
import { tileSuit, isHonor } from '../game/tiles';

type Props = {
  id: TileId;
  selected?: boolean;
  saved?: boolean;
  disabled?: boolean;
  ephemeral?: boolean;
  seals?: SealKind[];
  onClick?: () => void;
};

const HONOR_LABEL: Record<string, string> = {
  HE: '东', HS: '南', HW: '西', HN: '北',
  HZ: '中', HF: '发', HB: '白',
};
const SUIT_CHAR: Record<'wan' | 'tong' | 'tiao', string> = {
  wan: '万',
  tong: '筒',
  tiao: '条',
};

const SEAL_GLYPH: Record<SealKind, string> = {
  cinnabar: '🔴',
  gilt: '🟡',
  jade: '🟢',
  glass: '💎',
  aurora: '🌈',
  morph: '👁',
  lingxi: '✨',
};

export function Tile({
  id,
  selected = false,
  saved = false,
  disabled = false,
  ephemeral = false,
  seals,
  onClick,
}: Props) {
  const suit = tileSuit(id);
  const cls = [
    'tile',
    `tile-${suit}`,
    selected && 'tile-selected',
    saved && 'tile-saved',
    disabled && 'tile-disabled',
    ephemeral && 'tile-ephemeral',
    seals && seals.length > 0 && 'tile-sealed',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      className={cls}
      onClick={onClick}
      disabled={disabled || !onClick}
    >
      {isHonor(id) ? (
        <span className="tile-honor-char">{HONOR_LABEL[id]}</span>
      ) : (
        <>
          <span className="tile-num">{id[1]}</span>
          <span className="tile-suit-char">{SUIT_CHAR[suit as 'wan' | 'tong' | 'tiao']}</span>
        </>
      )}
      {saved && <span className="tile-save-mark">存</span>}
      {ephemeral && <span className="tile-ephemeral-mark">幻</span>}
      {seals && seals.length > 0 && (
        <span className="tile-seals">
          {seals.map((s, i) => (
            <span key={i} className={`tile-seal tile-seal-${s}`} title={s}>
              {SEAL_GLYPH[s]}
            </span>
          ))}
        </span>
      )}
    </button>
  );
}
