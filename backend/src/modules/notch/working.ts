import { db } from '../../lib/store.ts';
import * as Engine from '../engine/index.ts';
import { stepWord } from '../engine/stepKind.ts';
import * as Brain from '../memory/index.ts';
import { faceOf } from './face.ts';

const STEPS_SHOWN = 6;
const EARLY_STEP_MS = 1000;

const startedAt = new Map<string, number>();

function noteStarts(running: string[], time: number) {
  for (const botId of [...startedAt.keys()]) if (!running.includes(botId)) startedAt.delete(botId);
  for (const botId of running) if (!startedAt.has(botId)) startedAt.set(botId, time);
}

export function workingBots(time: number) {
  const running = Engine.runningIds().filter(botId => db.agents[botId] && !Engine.isTidying(botId));
  noteStarts(running, time);
  const { steps } = Brain.live(0, []);
  return running.map(botId => {
    const start = startedAt.get(botId)!;
    const own = steps.filter(step => step.botId === botId && step.at >= start - EARLY_STEP_MS);
    const last = own.at(-1);
    const kind = last ? last.kind : 'think';
    return {
      ...faceOf(db.agents[botId]!),
      startedAt: start,
      step: last ? last.summary || last.name : 'Thinking',
      kind,
      word: stepWord(kind),
      steps: own.slice(-STEPS_SHOWN).map(step => step.summary || step.name),
    };
  });
}
