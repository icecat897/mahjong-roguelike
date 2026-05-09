// 战报：每手出牌的得分明细，倒序显示（最近在最上）

import type { LogEntry } from '../game/types';
import { tileLabel } from '../game/tiles';

type Props = {
  log: LogEntry[];
};

export function BattleLog({ log }: Props) {
  return (
    <div className="battle-log">
      <div className="log-header">战报</div>
      {log.length === 0 ? (
        <div className="log-empty">尚未出牌</div>
      ) : (
        <ul className="log-list">
          {log
            .slice()
            .reverse()
            .map(entry => (
              <li key={entry.hand} className="log-entry">
                <div className="log-row-top">
                  <span className="log-hand">第 {entry.hand} 手</span>
                  <span className="log-score">+{entry.breakdown.total.toFixed(1)}</span>
                </div>
                <div className="log-tiles">
                  {entry.played.map((id, i) => (
                    <span
                      key={i}
                      className={`log-tile log-tile-${
                        entry.saved.includes(id) ? 'saved' : 'played'
                      }`}
                    >
                      {tileLabel(id)}
                    </span>
                  ))}
                </div>
                <div className="log-meta">
                  底 {entry.breakdown.baseScore} + 型 {entry.breakdown.patternScore}
                  {' × '}
                  {entry.breakdown.multiplier.toFixed(1)}
                </div>
                <div className="log-components">
                  {entry.breakdown.components.length > 0
                    ? entry.breakdown.components.join(' · ')
                    : '无型'}
                </div>
                {entry.saved.length > 0 && (
                  <div className="log-saved-row">
                    存入 {entry.saved.length} 张
                  </div>
                )}
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
