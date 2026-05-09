// 形态进度面板：实时显示距各胡型差几张
// V0.4 设计：不强制玩家选定方向，仅做引导
// Slice 2：被首领关禁用的役显示灰底 + "禁"标记

import type { FormProgress } from '../game/scoring/progress';

type Props = {
  progress: FormProgress[];
};

export function ProgressPanel({ progress }: Props) {
  return (
    <div className="progress-panel">
      <div className="progress-panel-header">形态进度</div>
      <ul className="progress-list">
        {progress.map(p => (
          <li
            key={p.form}
            className={`progress-row ${p.blocked ? 'progress-row-blocked' : ''}`}
          >
            <div className="progress-row-top">
              <span className="progress-form">
                {p.form}
                {p.blocked && <span className="progress-blocked-tag">禁</span>}
              </span>
              <span className="progress-fraction">
                {p.current}/{p.target}
              </span>
            </div>
            <ProgressBar current={p.current} target={p.target} blocked={p.blocked} />
            <div className="progress-desc">
              {p.blocked ? '首领关禁用此役' : p.description}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ProgressBar({
  current,
  target,
  blocked,
}: {
  current: number;
  target: number;
  blocked?: boolean;
}) {
  const ratio = Math.min(1, target > 0 ? current / target : 0);
  return (
    <div className="progress-bar">
      <div
        className={`progress-bar-fill ${blocked ? 'blocked' : ''}`}
        style={{ width: `${Math.round(ratio * 100)}%` }}
      />
    </div>
  );
}
