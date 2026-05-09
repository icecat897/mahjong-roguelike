// 单张角色展示卡片：复用在商店、已拥有列表
//
// 模式：
//   - 'shop'   ：商店购买卡（显示价格 + 买按钮）
//   - 'owned'  ：已拥有展示（被动恒亮，shop 阶段附"卖"按钮）

import type { Character } from '../game/types';

type Props = {
  character: Character;
  mode: 'shop' | 'owned';
  affordable?: boolean;
  alreadyOwned?: boolean;
  onBuy?: () => void;

  // owned 模式 + shop 阶段
  canSell?: boolean;
  sellValue?: number;
  onSell?: () => void;
};

export function CharacterCard({
  character,
  mode,
  affordable = true,
  alreadyOwned = false,
  onBuy,
  canSell = false,
  sellValue = 0,
  onSell,
}: Props) {
  const baxianTag = character.baxian ? '八仙' : '神格';

  if (mode === 'owned') {
    return (
      <div className={`character-card character-card-owned ${character.baxian ? 'character-card-baxian' : ''}`}
           title={character.desc}>
        <div className="character-card-head">
          <span className="character-name">{character.name}</span>
          <span className="character-tag">{baxianTag}</span>
        </div>
        <div className="character-desc">{character.desc}</div>
        {canSell && (
          <button
            type="button"
            className="btn btn-secondary btn-sm character-sell-btn"
            onClick={(e) => {
              e.stopPropagation();
              onSell?.();
            }}
            title={`出售 ${character.name}，回收 ${sellValue} 金币`}
          >
            卖 💰{sellValue}
          </button>
        )}
      </div>
    );
  }

  // shop 模式
  const disabled = alreadyOwned || !affordable;
  return (
    <div className={`character-card character-card-shop ${character.baxian ? 'character-card-baxian' : ''}`}>
      <div className="character-card-head">
        <span className="character-name">{character.name}</span>
        <span className="character-tag">{baxianTag}</span>
      </div>
      <div className="character-desc">{character.desc}</div>
      <div className="character-card-foot">
        <span className="character-cost">💰 {character.cost}</span>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={disabled}
          onClick={onBuy}
          title={
            alreadyOwned
              ? '已拥有'
              : !affordable
                ? '金币不足或角色已满'
                : `购买 ${character.cost} 金币`
          }
        >
          {alreadyOwned ? '已有' : '购买'}
        </button>
      </div>
    </div>
  );
}
