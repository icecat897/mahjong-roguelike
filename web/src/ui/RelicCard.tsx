// 单张奇物展示卡片：复用在商店、已拥有列表、可触发栏
//
// 模式：
//   - 'shop'         ：商店购买卡（显示价格 + 买按钮）
//   - 'owned'        ：紧凑被动展示（旧通路保留）
//   - 'tray-active'  ：V0.2 主动栏（整卡可点触发；shop 阶段额外显示"卖"按钮）

import type { Relic, RelicCategory } from '../game/types';

type Props = {
  relic: Relic;
  mode: 'shop' | 'owned' | 'tray-active';
  bought?: boolean;
  affordable?: boolean;
  alreadyOwned?: boolean;
  onBuy?: () => void;

  // tray-active 专用
  usesLeft?: number;
  canTrigger?: boolean;
  onTrigger?: () => void;
  // 出售（仅 phase==='shop' + tray-active 时显示）
  canSell?: boolean;
  sellValue?: number;
  onSell?: () => void;
};

const CATEGORY_LABEL: Record<RelicCategory, string> = {
  control: '操控',
  buff: '增益',
  economy: '经济',
  info: '信息',
  rescue: '救场',
  immediate: '即时分',
  huForm: '胡型',
};

const TRIGGER_LABEL = {
  'pre-play': '出牌前',
  'any-playing': '随时',
  'shop': '商店',
  'auto': '被动',
};

export function RelicCard({
  relic,
  mode,
  bought = false,
  affordable = true,
  alreadyOwned = false,
  onBuy,
  usesLeft = 0,
  canTrigger = false,
  onTrigger,
  canSell = false,
  sellValue = 0,
  onSell,
}: Props) {
  // ============ tray-active 模式（整卡可点 + 可选卖按钮）============
  if (mode === 'tray-active') {
    const max = relic.frequency.max;
    const exhausted = usesLeft <= 0;
    const periodLabel = relic.frequency.period === 'round' ? '每关' : '每局';

    const handleCardClick = () => {
      if (!canTrigger) return;
      onTrigger?.();
    };

    return (
      <div
        className={[
          'relic-card',
          'relic-card-tray-active',
          `relic-cat-${relic.category}`,
          exhausted ? 'relic-card-exhausted' : '',
          canTrigger ? 'relic-card-clickable' : 'relic-card-not-clickable',
        ].filter(Boolean).join(' ')}
        role={canTrigger ? 'button' : undefined}
        tabIndex={canTrigger ? 0 : undefined}
        onClick={handleCardClick}
        onKeyDown={(e) => {
          if (canTrigger && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onTrigger?.();
          }
        }}
        title={`${relic.desc}\n触发：${TRIGGER_LABEL[relic.trigger]} · ${periodLabel} ${max} 次${canSell ? `\n商店阶段可点 [卖] 回收 ${sellValue} 金币` : ''}`}
      >
        <div className="relic-card-head">
          <span className="relic-name">{relic.name}</span>
          <span className="relic-uses-badge">
            {usesLeft}/{max}
          </span>
        </div>
        <div className="relic-desc">{relic.desc}</div>
        <div className="relic-card-tray-foot">
          <span className="relic-trigger-tag">
            {exhausted ? '本' + (relic.frequency.period === 'round' ? '关' : '局') + '已用完' : `点卡触发（${TRIGGER_LABEL[relic.trigger]}）`}
          </span>
          {canSell && (
            <button
              type="button"
              className="btn btn-secondary btn-sm relic-sell-btn"
              onClick={(e) => {
                e.stopPropagation();   // 不触发整卡 onClick
                onSell?.();
              }}
              title={`出售 ${relic.name}，回收 ${sellValue} 金币`}
            >
              卖 💰{sellValue}
            </button>
          )}
        </div>
      </div>
    );
  }

  // ============ shop / owned 模式 ============
  const disabled = bought || alreadyOwned || !affordable;
  return (
    <div className={`relic-card relic-card-${mode} relic-cat-${relic.category}`}>
      <div className="relic-card-head">
        <span className="relic-name">{relic.name}</span>
        <span className={`relic-cat-tag relic-cat-${relic.category}-tag`}>
          {CATEGORY_LABEL[relic.category]}
        </span>
      </div>
      <div className="relic-desc">{relic.desc}</div>

      {mode === 'shop' && (
        <div className="relic-card-foot">
          <span className="relic-cost">💰 {relic.cost}</span>
          <span className="relic-uses-hint">
            {relic.frequency.period === 'round' ? '每关' : '每局'} {relic.frequency.max} 次
          </span>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={disabled}
            onClick={onBuy}
            title={
              bought
                ? '已购买'
                : alreadyOwned
                  ? '已拥有'
                  : !affordable
                    ? '金币不足'
                    : `购买 ${relic.cost} 金币`
            }
          >
            {bought ? '已购' : alreadyOwned ? '已有' : '购买'}
          </button>
        </div>
      )}
    </div>
  );
}
