// 测试模式命令解析器：把字符串命令翻译成 cheats.ts 的调用
//
// 命令一览（不区分大小写；参数用空格分隔）：
//   help / ?                        显示帮助
//   next / skip                     跳过本关（强制通关进商店；只在 playing 阶段有效）
//   money [N]                       +N 金币（默认 +1000）
//   play [N]                        +N 出牌次数（默认 +5）
//   discard [N]                     +N 弃换次数（默认 +10）
//   score [N]                       +N 即时分数（默认 +1000）
//   get qiwu <id|名>                获得指定奇物
//   get juese <id|名>               获得指定角色
//   get jice <id|名>                获得指定计策（可重复）
//   get tianxiang <id|名>           获得指定天象（可叠购）
//   list qiwu|juese|jice|tianxiang  列出对应 catalog
//   clear                           清空所有已拥有道具
//
// 别名：jiangli/relic→qiwu, character/role→juese, scheme→jice, constellation/star→tianxiang

import type { GameState } from './types';
import {
  cheatGiveRelic, cheatGiveCharacter, cheatGiveScheme, cheatGiveConstellation,
  cheatAddGold, cheatAddPlays, cheatAddDiscards, cheatAddScore,
  cheatSkipRound, cheatClearOwned,
  findRelicLoose, findCharacterLoose, findSchemeLoose, findConstellationLoose,
  listCatalog,
  CHEAT_DEFAULT_GOLD, CHEAT_DEFAULT_PLAYS, CHEAT_DEFAULT_DISCARDS, CHEAT_DEFAULT_SCORE,
} from './cheats';

export type CheatResult = {
  state: GameState;       // 新状态（失败时与传入相同）
  ok: boolean;
  message: string;        // 单行反馈
};

const CATEGORY_ALIAS: Record<string, 'qiwu' | 'juese' | 'jice' | 'tianxiang'> = {
  'qiwu': 'qiwu', 'relic': 'qiwu', '奇物': 'qiwu',
  'juese': 'juese', 'character': 'juese', 'role': 'juese', '角色': 'juese',
  'jice': 'jice', 'scheme': 'jice', '计策': 'jice',
  'tianxiang': 'tianxiang', 'constellation': 'tianxiang', 'star': 'tianxiang', '天象': 'tianxiang',
};

const HELP_TEXT = [
  '可用命令：',
  '  help / ?                       本帮助',
  '  next / skip                    跳过本关（强制通关）',
  '  money [N]                      +N 金币（默认 1000）',
  '  play [N]                       +N 出牌次数（默认 5）',
  '  discard [N]                    +N 弃换次数（默认 10）',
  '  score [N]                      +N 即时分数（默认 1000）',
  '  get qiwu|juese|jice|tianxiang <id|名>',
  '  list qiwu|juese|jice|tianxiang',
  '  clear                          清空所有已拥有道具',
].join('\n');

function intArg(arg: string | undefined, fallback: number): number {
  if (!arg) return fallback;
  const n = parseInt(arg, 10);
  return Number.isFinite(n) ? n : fallback;
}

export function executeCheat(state: GameState, input: string): CheatResult {
  const tokens = input.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return { state, ok: false, message: '空命令；输入 help 查看帮助' };

  const cmd = tokens[0].toLowerCase();

  switch (cmd) {
    case 'help':
    case '?':
      return { state, ok: true, message: HELP_TEXT };

    case 'next':
    case 'skip': {
      const r = cheatSkipRound(state);
      return { state: r.state, ok: r.ok, message: r.ok ? '已跳过本关 → 商店/胜利' : (r.reason ?? '失败') };
    }

    case 'money': {
      const n = intArg(tokens[1], CHEAT_DEFAULT_GOLD);
      return { state: cheatAddGold(state, n), ok: true, message: `+${n} 金币（当前 ${state.gold + n}）` };
    }

    case 'play':
    case 'plays': {
      const n = intArg(tokens[1], CHEAT_DEFAULT_PLAYS);
      return { state: cheatAddPlays(state, n), ok: true, message: `+${n} 出牌次数` };
    }

    case 'discard':
    case 'discards': {
      const n = intArg(tokens[1], CHEAT_DEFAULT_DISCARDS);
      return { state: cheatAddDiscards(state, n), ok: true, message: `+${n} 弃换次数` };
    }

    case 'score': {
      const n = intArg(tokens[1], CHEAT_DEFAULT_SCORE);
      return { state: cheatAddScore(state, n), ok: true, message: `+${n} 即时分数` };
    }

    case 'clear':
      return {
        state: cheatClearOwned(state),
        ok: true,
        message: '已清空所有道具（奇物/角色/计策/天象）',
      };

    case 'get': {
      const cat = tokens[1] ? CATEGORY_ALIAS[tokens[1].toLowerCase()] : undefined;
      const query = tokens.slice(2).join(' ');
      if (!cat) return { state, ok: false, message: '用法：get <qiwu|juese|jice|tianxiang> <id 或 中文名>' };
      if (!query) return { state, ok: false, message: '缺少 id / 名字；输入 list ' + cat + ' 查看' };

      if (cat === 'qiwu') {
        const r = findRelicLoose(query);
        if (!r) return { state, ok: false, message: `没找到奇物 "${query}"` };
        const out = cheatGiveRelic(state, r.id);
        return { state: out.state, ok: out.ok, message: out.ok ? `获得奇物：${r.name}（${r.id}）` : (out.reason ?? '失败') };
      }
      if (cat === 'juese') {
        const c = findCharacterLoose(query);
        if (!c) return { state, ok: false, message: `没找到角色 "${query}"` };
        const out = cheatGiveCharacter(state, c.id);
        return { state: out.state, ok: out.ok, message: out.ok ? `获得角色：${c.name}（${c.id}）` : (out.reason ?? '失败') };
      }
      if (cat === 'jice') {
        const s = findSchemeLoose(query);
        if (!s) return { state, ok: false, message: `没找到计策 "${query}"` };
        const out = cheatGiveScheme(state, s.id);
        return { state: out.state, ok: out.ok, message: out.ok ? `获得计策：${s.name}（${s.id}）` : (out.reason ?? '失败') };
      }
      if (cat === 'tianxiang') {
        const co = findConstellationLoose(query);
        if (!co) return { state, ok: false, message: `没找到天象 "${query}"` };
        const out = cheatGiveConstellation(state, co.id);
        return { state: out.state, ok: out.ok, message: out.ok ? `应用天象：${co.name}（${co.id}）` : (out.reason ?? '失败') };
      }
      return { state, ok: false, message: '未知类别' };
    }

    case 'list': {
      const cat = tokens[1] ? CATEGORY_ALIAS[tokens[1].toLowerCase()] : undefined;
      if (!cat) return { state, ok: false, message: '用法：list <qiwu|juese|jice|tianxiang>' };
      const items = listCatalog(cat);
      const lines = items.map(it => `  ${it.id.padEnd(20, ' ')} ${it.name}`);
      return { state, ok: true, message: `${cat}（${items.length} 张）：\n${lines.join('\n')}` };
    }

    default:
      return { state, ok: false, message: `未知命令：${cmd}（输入 help）` };
  }
}
