import { useEffect, useState } from 'react';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import type { Bar } from './talkBars.ts';

const QUICK_MS = 26;
const WORD_MS = 210;

interface Run {
  at: number;
  to: number;
  pace: number;
  then?: number;
}

const restingAt = (at: number): Run => ({ at, to: at, pace: 0 });

function runOver(bars: Bar[], line: number): Run {
  const own = bars.filter(bar => bar.line === line);
  const at = Math.max(
    0,
    bars.findIndex(bar => bar.line === line),
  );
  const words = own[0] ? own[0].to - own[0].from : 1;
  return prefersLessMotion() ? restingAt(at) : { at, to: at + own.length - 1, pace: WORD_MS * words };
}

function firstRun(bars: Bar[], line: number, isNew: boolean): Run {
  if (isNew && !prefersLessMotion()) return { at: 0, to: bars.length - 1, pace: QUICK_MS, then: line };
  return restingAt(runOver(bars, line).at);
}

export function useTalkPlayer(bars: Bar[], startLine: number, isNew: boolean) {
  const [run, setRun] = useState(() => firstRun(bars, startLine, isNew));
  useEffect(() => {
    const { at, to, pace, then } = run;
    if (at >= to && then === undefined) return;
    const next = () => setRun(at < to ? { ...run, at: at + 1 } : runOver(bars, then ?? 0));
    const timer = setTimeout(next, pace);
    return () => clearTimeout(timer);
  }, [run, bars]);
  return {
    bar: bars[run.at],
    play: (line: number) => setRun(runOver(bars, line)),
    point: (place: number) => setRun(restingAt(place)),
  };
}
