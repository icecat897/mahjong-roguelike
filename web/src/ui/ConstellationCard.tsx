// 天象牌商店卡 —— 一次消耗、永久升级，可叠购

import type { Constellation } from '../game/types';

type Props = {
  constellation: Constellation;
  affordable?: boolean;
  bought?: boolean;
  onBuy?: () => void;
};

export function ConstellationCard({
  constellation,
  affordable = true,
  bought = false,
  onBuy,
}: Props) {
  const disabled = bought || !affordable;
  return (
    <div className="constellation-card constellation-card-shop">
      <div className="constellation-card-head">
        <span className="constellation-icon">★</span>
        <span className="constellation-name">{constellation.name}</span>
        <span className="constellation-tag">天象</span>
      </div>
      <div className="constellation-desc">{constellation.desc}</div>
      <div className="constellation-card-foot">
        <span className="constellation-cost">💰 {constellation.cost}</span>
        <span className="constellation-uses-hint">永久升级·可叠购</span>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={disabled}
          onClick={onBuy}
          title={
            bought
              ? '已购买'
              : !affordable
                ? '金币不足'
                : `购买 ${constellation.cost} 金币（一次消耗·永久生效）`
          }
        >
          {bought ? '已购' : '购买'}
        </button>
      </div>
    </div>
  );
}
