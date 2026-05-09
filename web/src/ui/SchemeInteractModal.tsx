// 计策选牌交互模态（非 apply-seal 用）：偷天换日两步 / 桃花瘟多选
//
// 三种模式：
//   swap-hand   ：偷天换日 step1，单选手牌
//   swap-hu     ：偷天换日 step2，单选胡牌区（顶部显示已选手牌）
//   multi-discard：桃花瘟，多选 N 张手牌 + 确认按钮

import type { Tile as TileType, PendingSchemePick } from '../game/types';
import { Tile } from './Tile';

type Props = {
  pending: PendingSchemePick;
  hand: TileType[];
  huArea: TileType[];
  schemeName: string;
  onPick: (uid: string) => void;                 // swap 用
  onToggleMulti: (uid: string) => void;          // multi-discard 用
  onConfirmMulti: () => void;                    // multi-discard 用
  onCancel: () => void;
};

export function SchemeInteractModal({
  pending,
  hand,
  huArea,
  schemeName,
  onPick,
  onToggleMulti,
  onConfirmMulti,
  onCancel,
}: Props) {
  if (pending.kind === 'apply-seal') return null;

  // ---- 偷天换日 step1：选手牌 ----
  if (pending.kind === 'swap-hand') {
    return (
      <div className="modal-overlay" onClick={onCancel}>
        <div className="modal-card pick-tile-modal" onClick={e => e.stopPropagation()}>
          <h2 className="pick-tile-title">{schemeName} · 第 1 步</h2>
          <p className="pick-tile-hint">{pending.hint}（先选 1 张手牌）</p>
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
          <div className="pick-tile-actions">
            <button className="btn btn-secondary" onClick={onCancel}>
              取消（保留计策不消耗）
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---- 偷天换日 step2：选胡牌区 ----
  if (pending.kind === 'swap-hu') {
    const handTile = hand.find(t => t.uid === pending.pickedHandUid);
    return (
      <div className="modal-overlay" onClick={onCancel}>
        <div className="modal-card pick-tile-modal" onClick={e => e.stopPropagation()}>
          <h2 className="pick-tile-title">{schemeName} · 第 2 步</h2>
          <p className="pick-tile-hint">
            {pending.hint}（已选手牌：{handTile ? handTile.id : '?'}；点胡牌区里的牌完成交换）
          </p>
          {handTile && (
            <>
              <div className="pick-tile-section-header">已选手牌</div>
              <div className="pick-tile-row">
                <Tile id={handTile.id} ephemeral={handTile.ephemeral} seals={handTile.seals} disabled />
              </div>
            </>
          )}
          <div className="pick-tile-section-header">胡牌区</div>
          <div className="pick-tile-row">
            {huArea.length === 0 ? (
              <div className="pick-tile-empty">胡牌区为空，无可换牌</div>
            ) : (
              huArea.map(t => (
                <Tile
                  key={t.uid}
                  id={t.id}
                  ephemeral={t.ephemeral}
                  seals={t.seals}
                  onClick={() => onPick(t.uid)}
                />
              ))
            )}
          </div>
          <div className="pick-tile-actions">
            <button className="btn btn-secondary" onClick={onCancel}>
              取消（保留计策不消耗）
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---- 桃花瘟：多选 N 张手牌 ----
  if (pending.kind === 'multi-discard') {
    const selectedSet = new Set(pending.selected);
    const reachedCap = pending.selected.length >= pending.need;
    return (
      <div className="modal-overlay" onClick={onCancel}>
        <div className="modal-card pick-tile-modal" onClick={e => e.stopPropagation()}>
          <h2 className="pick-tile-title">{schemeName}</h2>
          <p className="pick-tile-hint">
            {pending.hint}（已选 {pending.selected.length}/{pending.need}）
          </p>
          <div className="pick-tile-section-header">手牌（点击切换选中）</div>
          <div className="pick-tile-row">
            {hand.map(t => (
              <Tile
                key={t.uid}
                id={t.id}
                ephemeral={t.ephemeral}
                seals={t.seals}
                selected={selectedSet.has(t.uid)}
                onClick={() => onToggleMulti(t.uid)}
              />
            ))}
          </div>
          <div className="pick-tile-actions">
            <button className="btn btn-secondary" onClick={onCancel}>
              取消（保留计策不消耗）
            </button>
            <button
              className="btn btn-primary"
              disabled={!reachedCap}
              onClick={onConfirmMulti}
            >
              确认弃换（已选 {pending.selected.length}/{pending.need}）
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
