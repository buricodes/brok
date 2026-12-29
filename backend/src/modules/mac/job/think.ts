import { now } from '../../../lib/store.ts';
import * as Models from '../../models/index.ts';
import type { Answer, ApiUsage, Message as ModelMessage, StepTalk, SystemText } from '../../models/types.ts';
import * as Usage from '../../usage/usage.ts';
import { DRIVER_TOOLS } from './driverTools.ts';
import { withoutMarks } from './history.ts';
import { SYSTEM } from './instructions.ts';
import { mindOnKey, modelOf, restPlan } from './mind.ts';
import { thinkOnPlan } from './plan/think.ts';
import type { LiveSteps } from './liveSteps.ts';
import type { Job, Message, Spending } from './types.ts';

const MOST_TOKENS = 4096;
const MOST_TOKENS_THINKING = 16_000;
const TRY_AGAIN_AFTER_MS = 1500;
const WORTH_ANOTHER_TRY = / (429|5\d\d):|fetch failed/;
const COUNTED: [keyof Spending, string][] = [
  ['input', 'input_tokens'],
  ['cacheRead', 'cache_read_input_tokens'],
  ['cacheWrite', 'cache_creation_input_tokens'],
  ['output', 'output_tokens'],
];

export const cachedInstructions = (): SystemText[] => [
  { type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } },
];

function thinkingFor(model: string) {
  if (/haiku-[5-9]/.test(model)) return { max_tokens: MOST_TOKENS, thinking: { type: 'disabled' } };
  const effort = { max_tokens: MOST_TOKENS_THINKING, output_config: { effort: 'low' } };
  if (/sonnet-5-5/.test(model)) return { ...effort, thinking: { type: 'between_tools' } };
  return /(sonnet|opus)-[5-9]/.test(model) ? effort : { max_tokens: MOST_TOKENS };
}

async function askTwice(job: Job, talk: StepTalk, live: LiveSteps): Promise<Answer> {
  try {
    return await Models.step(talk, DRIVER_TOOLS);
  } catch (error) {
    if (job.stopped || live.hasStarted || !WORTH_ANOTHER_TRY.test((error as Error).message)) throw error;
    await new Promise(resolve => setTimeout(resolve, TRY_AGAIN_AFTER_MS));
    return Models.step(talk, DRIVER_TOOLS);
  }
}

type OnUsage = (usage: ApiUsage) => void;

async function thinkOnKey(job: Job, history: Message[], live: LiveSteps, onUsage: OnUsage): Promise<Answer> {
  const model = modelOf(job.mind);
  const sent = withoutMarks(history);
  const talk: StepTalk = {
    brain: job.mind,
    model,
    history: sent as ModelMessage[],
    signal: job.abort.signal,
    system: job.mind.apiProvider === 'anthropic' ? cachedInstructions() : SYSTEM,
    request: {
      cache_control: { type: 'ephemeral' },
      ...thinkingFor(model!),
    },
    onText() {},
    onTextEnd() {},
    onInput: (call, part) => live.hear(call, part),
    onUsage: (_model, used) => onUsage(used),
  };
  const answer = await askTwice(job, talk, live);
  history.push(sent.at(-1)!);
  return answer;
}

async function thinkOnEither(job: Job, history: Message[], live: LiveSteps, onUsage: OnUsage) {
  if (!job.mind.isOnPlan) return thinkOnKey(job, history, live, onUsage);
  try {
    return await thinkOnPlan(job, history, live, onUsage);
  } catch (error) {
    if (job.stopped || live.hasStarted) throw error;
    restPlan();
    const mind = mindOnKey();
    if (!mind) throw error;
    console.log(`use_mac goes on with the key: ${(error as Error).message}`);
    job.mind = mind;
    return thinkOnKey(job, history, live, onUsage);
  }
}

export async function think(job: Job, history: Message[], live: LiveSteps): Promise<Answer> {
  const usage: Record<string, number> = {};
  const started = now();
  const answer = await thinkOnEither(job, history, live, used => {
    for (const [name, count] of Object.entries(used))
      if (typeof count === 'number') usage[name] = (usage[name] || 0) + count;
  });
  job.thinkMs += now() - started;
  job.rounds++;
  job.use.costUsd += Usage.priceUsd(modelOf(job.mind), usage);
  for (const [kind, name] of COUNTED) job.use[kind] += usage[name] || 0;
  return answer;
}
