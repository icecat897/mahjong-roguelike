// 测试模式控制台：cheat 模式开启时浮动显示在右下角
//
// 设计取舍：故意做得很简陋（背景半透明 + 等宽字体），暗示这不是正式 UI。
// 命令在 cheatCommands.ts 解析。

import { useState, useRef, useEffect } from 'react';
import type { GameState } from '../game/types';
import { executeCheat } from '../game/cheatCommands';

type Props = {
  state: GameState;
  onApply: (next: GameState) => void;
};

const PLACEHOLDER = '输入 help 查看；如 next / money 1000 / get juese hanzhongli';

export function CheatConsole({ state, onApply }: Props) {
  const [input, setInput] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [hIdx, setHIdx] = useState(-1);    // -1 = 当前输入，0..n = 历史项
  const [collapsed, setCollapsed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!collapsed) inputRef.current?.focus();
  }, [collapsed]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cmd = input.trim();
    if (!cmd) return;
    const result = executeCheat(state, cmd);
    if (result.ok) onApply(result.state);
    setFeedback({ ok: result.ok, text: result.message });
    setHistory(prev => [cmd, ...prev].slice(0, 20));
    setHIdx(-1);
    setInput('');
  }

  function handleKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      const next = Math.min(hIdx + 1, history.length - 1);
      setHIdx(next);
      if (next >= 0) setInput(history[next]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = hIdx - 1;
      setHIdx(next);
      setInput(next < 0 ? '' : history[next] ?? '');
    } else if (e.key === 'Escape') {
      setFeedback(null);
    }
  }

  if (collapsed) {
    return (
      <button
        type="button"
        className="cheat-console-collapsed"
        onClick={() => setCollapsed(false)}
        title="展开测试控制台"
      >
        🛠 测试控制台
      </button>
    );
  }

  return (
    <div className="cheat-console">
      <div className="cheat-console-head">
        <span className="cheat-console-title">🛠 测试控制台</span>
        <button
          type="button"
          className="cheat-console-collapse"
          onClick={() => setCollapsed(true)}
          title="收起"
        >
          —
        </button>
      </div>
      {feedback && (
        <pre className={`cheat-console-feedback ${feedback.ok ? 'ok' : 'err'}`}>
          {feedback.text}
        </pre>
      )}
      <form onSubmit={handleSubmit} className="cheat-console-form">
        <span className="cheat-console-prompt">{'>'}</span>
        <input
          ref={inputRef}
          type="text"
          className="cheat-console-input"
          placeholder={PLACEHOLDER}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKey}
          autoComplete="off"
          spellCheck={false}
        />
      </form>
    </div>
  );
}
