// 已拥有角色展示栏（被动光环；shop 阶段加卖按钮）

import type { Character, Phase } from '../game/types';
import { CONFIG } from '../game/types';
import { CharacterCard } from './CharacterCard';
import { sellCharacterValueOf } from '../game/engine';

type Props = {
  characters: Character[];
  phase: Phase;
  blocked: boolean;
  onSellCharacter?: (id: string) => void;
};

export function CharacterTray({ characters, phase, blocked, onSellCharacter }: Props) {
  const cap = CONFIG.OWNED_CHARACTER_CAP;
  const baxianN = characters.filter(c => c.baxian).length;
  const nearCap = characters.length >= cap;

  return (
    <div className="character-tray">
      <div className="character-tray-header">
        角色{' '}
        <span className={`character-tray-count ${nearCap ? 'character-tray-count-full' : ''}`}>
          {characters.length} / {cap}
        </span>
        {baxianN > 0 && (
          <span className="character-tray-baxian-tag">八仙 ×{baxianN}</span>
        )}
      </div>
      {characters.length === 0 ? (
        <div className="character-tray-empty">尚无角色</div>
      ) : (
        <div className="character-tray-list">
          {characters.map(c => {
            const canSell = phase === 'shop' && !blocked && !!onSellCharacter;
            return (
              <CharacterCard
                key={c.id}
                character={c}
                mode="owned"
                canSell={canSell}
                sellValue={sellCharacterValueOf(c)}
                onSell={canSell && onSellCharacter ? () => onSellCharacter(c.id) : undefined}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
