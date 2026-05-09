// 单张计策牌展示卡片
//
// 模式：
//   - 'shop'  ：商店购买卡（显示价格 + 买按钮）
//   - 'owned' ：携带栏（整卡可点使用 + shop 阶段附"卖"按钮）

import type { Scheme } from '../game/types';
import { SEAL_ICON } from '../game/content/schemes';

type Props = {
  scheme: Scheme;
  mode: 'shop' | 'owned';
  affordable?: boolean;
  capReached?: boolean;
  onBuy?: () => void;

  // owned 模式
  canUse?: boolean;
  onUse?: () => void;
  canSell?: boolean;
  sellValue?: number;
  onSell?: () => void;
};

export function SchemeCard({
  scheme,
  mode,
  affordable = true,
  capReached = false,
  onBuy,
  canUse = false,
  onUse,
  canSell = false,
  sellValue = 0,
  onSell,
}: Props) {
  const sealIcon = scheme.effect.kind === 'applySeal' ? SEAL_ICON[scheme.effect.seal] : '🪄';

  if (mode === 'owned') {
    return (
      <div
        className={[
          'scheme-card scheme-card-owned',
          canUse ? 'scheme-card-clickable' : 'scheme-card-not-clickable',
        ].join(' ')}
        role={canUse ? 'button' : undefined}
        tabIndex={canUse ? 0 : undefined}
        onClick={canUse ? onUse : undefined}
        onKeyDown={(e) => {
          if (canUse && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onUse?.();
          }
        }}
        title={`${scheme.desc}\n点击使用（消耗）${canSell ? `\n可点 [卖] 回收 ${sellValue} 金币` : ''}`}
      >
        <div className="scheme-card-head">
          <span className="scheme-icon">{sealIcon}</span>
          <span className="scheme-name">{scheme.name}</span>
        </div>
        <div className="scheme-desc">{scheme.desc}</div>
        <div className="scheme-card-foot">
          <span className="scheme-trigger-tag">
            {canUse ? '点卡使用（一次消耗）' : '出牌阶段才能用'}
          </span>
          {canSell && (
            <button
              type="button"
              className="btn btn-secondary btn-sm scheme-sell-btn"
              onClick={(e) => {
                e.stopPropagation();
                onSell?.();
              }}
              title={`出售，回收 ${sellValue} 金币`}
            >
              卖 💰{sellValue}
            </button>
          )}
        </div>
      </div>
    );
  }

  // shop 模式
  const disabled = capReached || !affordable;
  return (
    <div className="scheme-card scheme-card-shop">
      <div className="scheme-card-head">
        <span className="scheme-icon">{sealIcon}</span>
        <span className="scheme-name">{scheme.name}</span>
        <span className="scheme-tag">计策</span>
      </div>
      <div className="scheme-desc">{scheme.desc}</div>
      <div className="scheme-card-foot">
        <span className="scheme-cost">💰 {scheme.cost}</span>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={disabled}
          onClick={onBuy}
          title={
            capReached
              ? '计策栏已满'
              : !affordable
                ? '金币不足'
                : `购买 ${scheme.cost} 金币（计策可重复携带）`
          }
        >
          {capReached ? '已满' : '购买'}
        </button>
      </div>
    </div>
  );
}
