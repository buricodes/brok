import type { Answer, ApiUsage } from '../../../models/types.ts';
import { withoutMarks } from '../history.ts';
import type { LiveSteps } from '../liveSteps.ts';
import { modelOf } from '../mind.ts';
import type { Job, Message } from '../types.ts';
import { FirstObject } from './firstObject.ts';
import { prepareLine, takeLine } from './spare.ts';
import { newsIn, wholeStory } from './tell.ts';

const TOKENS_BEFORE_A_FRESH_LINE = 60_000;
const TOKENS_BEFORE_PREPARING = 45_000;

const tokensOf = (usage: ApiUsage) =>
  (usage.input_tokens || 0) +
  (usage.cache_read_input_tokens || 0) +
  (usage.cache_creation_input_tokens || 0) +
  (usage.output_tokens || 0);

function lineFor(job: Job) {
  const model = modelOf(job.mind)!;
  const old = job.claude;
  if (old && !old.isClosed && old.model === model && old.tokens < TOKENS_BEFORE_A_FRESH_LINE) return old;
  old?.close();
  job.claude = takeLine(model);
  return job.claude;
}

function readCall(job: Job, reply: FirstObject) {
  const id = `plan_${job.rounds + 1}`;
  if (!reply.isWhole) return { id, name: 'act', args: { steps: [] } };
  try {
    const args = JSON.parse(reply.text);
    const isReport = 'report' in args && !args.steps?.length;
    return { id, name: isReport ? 'finish' : 'act', args };
  } catch {
    return { id, name: 'act', args: { steps: [] } };
  }
}

export async function thinkOnPlan(
  job: Job,
  history: Message[],
  live: LiveSteps,
  onUsage: (usage: ApiUsage) => void,
): Promise<Answer> {
  const line = lineFor(job);
  const sent = withoutMarks(history);
  const news = line.messagesTold ? newsIn(sent.slice(line.messagesTold)) : wholeStory(sent);
  const reply = new FirstObject();
  const { usage } = await line.ask(news, job.abort.signal, part =>
    live.hear({ index: 0, name: 'act' }, reply.take(part)),
  );
  onUsage(usage);
  line.tokens = tokensOf(usage);
  if (line.tokens >= TOKENS_BEFORE_PREPARING) prepareLine(line.model);
  const call = readCall(job, reply);
  const { id, name, args: input } = call;
  history.push({ role: 'assistant', content: [{ type: 'tool_use', id, name, input }] });
  line.messagesTold = history.length;
  return { text: '', calls: [call] };
}
