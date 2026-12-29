import type { Answer, ApiUsage, Block, StepTalk } from '../types.ts';
import { headersFor } from '../providers.ts';
import { isToolUse } from './history.ts';
import type { StepAsked } from './step.ts';
import { parseInput, readNews } from './stream.ts';

interface BlockInTheMaking {
  type: string;
  id?: string;
  name?: string;
  text?: string;
  thinking?: string;
  signature?: string;
  json: string;
}
interface Delta {
  type?: string;
  stop_reason?: string;
  text?: string;
  thinking?: string;
  signature?: string;
  partial_json?: string;
}
interface MessageNews {
  type: string;
  index: number;
  message?: { model?: string; usage?: ApiUsage };
  usage?: ApiUsage;
  delta: Delta;
  content_block: Omit<BlockInTheMaking, 'json'>;
}
interface Received {
  text: string;
  blocks: BlockInTheMaking[];
  isRefused: boolean;
}

const ANSWER_TOKENS = 8192;
const PROBLEM_MAX = 300;
const NOT_FOUND = 404;
const TRY_ANOTHER = new Set([NOT_FOUND, 429, 500, 503, 529]);
const REFUSED =
  'The model declined this one. Try another model from the menu next to the microphone, or ask in a different way.';

function standInFor(model: string) {
  if (/haiku/.test(model)) return 'claude-sonnet-5-5';
  return /^claude-/.test(model) ? 'claude-haiku-5-5' : '';
}

function withoutThinking(request: StepTalk['request']) {
  const { thinking, ...rest } = request || {};
  return rest;
}

const ask = ({ provider, settings, talk, tools }: StepAsked, model: string, extra: StepTalk['request']) =>
  fetch(`${provider.base}/messages`, {
    method: 'POST',
    signal: talk.signal,
    headers: { ...headersFor(provider, settings.apiKey), 'content-type': 'application/json' },
    body: JSON.stringify({
      model,
      max_tokens: ANSWER_TOKENS,
      stream: true,
      ...(extra || {}),
      system: talk.system,
      messages: talk.history,
      tools: tools.map(tool => ({
        name: tool.name,
        description: tool.description,
        input_schema: tool.inputSchema,
        ...(tool.isEager && { eager_input_streaming: true }),
      })),
    }),
  });

const problemOf = async (response: Response) => (await response.text()).slice(0, PROBLEM_MAX);
const failure = (response: Response, problem: string) =>
  new Error(`Anthropic ${response.status}: ${problem}`);

async function askWithStandIn(asked: StepAsked) {
  const { settings, talk } = asked;
  const model = settings.apiModel!;
  const response = await ask(asked, model, talk.request);
  if (response.ok) return { response, model };

  const problem = await problemOf(response);
  const standIn = standInFor(model);
  const mayTryAnother = TRY_ANOTHER.has(response.status) && standIn && !talk.signal?.aborted;
  const isOtherThingMissing = response.status === NOT_FOUND && !/model/i.test(problem);
  if (!mayTryAnother || isOtherThingMissing) throw failure(response, problem);

  console.log(`model ${model} ${response.status}, answering on ${standIn}`);
  const second = await ask(asked, standIn, talk.keepThoughts ? null : withoutThinking(talk.request));
  if (!second.ok) throw failure(second, await problemOf(second));
  return { response: second, model: standIn };
}

function addToBlock(block: BlockInTheMaking, delta: Delta) {
  if (delta.type === 'text_delta') block.text = (block.text || '') + delta.text;
  if (delta.type === 'thinking_delta') block.thinking = (block.thinking || '') + delta.thinking;
  if (delta.type === 'signature_delta') block.signature = (block.signature || '') + delta.signature;
  if (delta.type === 'input_json_delta') block.json += delta.partial_json;
}

async function receive(response: Response, model: string, talk: StepTalk): Promise<Received> {
  const received: Received = { text: '', blocks: [], isRefused: false };
  for await (const news of readNews<MessageNews>(response)) {
    if (news.type === 'message_start')
      talk.onUsage?.(news.message?.model || model, news.message?.usage || {});
    if (news.type === 'message_delta') {
      if (news.usage) talk.onUsage?.(model, { output_tokens: news.usage.output_tokens || 0 });
      if (news.delta?.stop_reason === 'refusal') received.isRefused = true;
    }
    if (news.type === 'content_block_start')
      received.blocks[news.index] = { ...news.content_block, json: '' };
    if (news.type === 'content_block_delta') {
      const block = received.blocks[news.index]!;
      addToBlock(block, news.delta);
      if (news.delta.type === 'input_json_delta')
        talk.onInput?.({ index: news.index, name: block.name! }, news.delta.partial_json || '');
      if (news.delta.type !== 'text_delta') continue;
      received.text += news.delta.text;
      talk.onText(news.delta.text!);
    }
  }
  return received;
}

const isThought = ({ type }: BlockInTheMaking) => type === 'thinking' || type === 'redacted_thinking';

function finishedBlock(block: BlockInTheMaking): Block {
  if (isThought(block)) {
    const { json, ...thought } = block;
    return thought as Block;
  }
  if (block.type === 'tool_use')
    return { type: 'tool_use', id: block.id!, name: block.name!, input: parseInput(block.json) };
  return { type: 'text', text: block.text || '' };
}

export async function askAnthropic(asked: StepAsked): Promise<Answer> {
  const { talk } = asked;
  const { response, model } = await askWithStandIn(asked);
  const { text, blocks, isRefused } = await receive(response, model, talk);
  talk.onTextEnd();
  if (isRefused) throw new Error(REFUSED);
  const content = blocks
    .filter(block => block && (talk.keepThoughts || !isThought(block)))
    .map(finishedBlock)
    .filter(block => block.type !== 'text' || block.text);
  talk.history.push({ role: 'assistant', content });
  const calls = content
    .filter(isToolUse)
    .map(block => ({ id: block.id, name: block.name, args: block.input }));
  return { text, calls };
}
