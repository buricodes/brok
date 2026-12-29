import type { Answer, AskedTool, ToolCall } from '../types.ts';
import { headersFor } from '../providers.ts';
import type { StepAsked } from './step.ts';
import { parseInput, readNews } from './stream.ts';

interface CallPart {
  index?: number;
  id?: string;
  function?: { name?: string; arguments?: string };
}
interface PartOfAnswer {
  choices?: { delta?: { content?: string; tool_calls?: CallPart[] } }[];
}
interface CallInTheMaking {
  id?: string;
  name: string;
  input: string;
}

const PROBLEM_MAX = 300;

async function ask({ provider, settings, talk, tools }: StepAsked) {
  const send = provider.send ?? fetch;
  const response = await send(`${provider.base}/chat/completions`, {
    method: 'POST',
    signal: talk.signal,
    headers: { ...headersFor(provider, settings.apiKey), 'content-type': 'application/json' },
    body: JSON.stringify({
      model: settings.apiModel,
      stream: true,
      messages: [{ role: 'system', content: talk.system }, ...talk.history],
      tools: tools.map(tool => ({
        type: 'function',
        function: { name: tool.name, description: tool.description, parameters: tool.inputSchema },
      })),
    }),
  });
  if (response.ok) return response;
  const problem = (await response.text()).slice(0, PROBLEM_MAX);
  throw new Error(`${provider.name} ${response.status}: ${problem}`);
}

function addPart(calls: CallInTheMaking[], part: CallPart) {
  const call = (calls[part.index ?? 0] ??= { id: part.id, name: '', input: '' });
  if (part.id) call.id = part.id;
  if (part.function?.name) call.name += part.function.name;
  if (part.function?.arguments) call.input += part.function.arguments;
}

const newCallId = () => `call_${Math.random().toString(36).slice(2)}`;
const finishedCall = (call: CallInTheMaking): ToolCall => ({
  id: call.id || newCallId(),
  name: call.name,
  args: parseInput(call.input),
});
const askedTool = (call: ToolCall): AskedTool => ({
  id: call.id,
  type: 'function',
  function: { name: call.name, arguments: JSON.stringify(call.args) },
});

export async function askOpenAi(asked: StepAsked): Promise<Answer> {
  const { talk } = asked;
  const response = await ask(asked);
  let text = '';
  const parts: CallInTheMaking[] = [];
  for await (const news of readNews<PartOfAnswer>(response)) {
    const delta = news.choices?.[0]?.delta;
    if (!delta) continue;
    if (delta.content) {
      text += delta.content;
      talk.onText(delta.content);
    }
    for (const part of delta.tool_calls ?? []) addPart(parts, part);
  }
  talk.onTextEnd();
  const calls = parts.filter(Boolean).map(finishedCall);
  if (text || calls.length)
    talk.history.push({
      role: 'assistant',
      content: text || null,
      ...(calls.length ? { tool_calls: calls.map(askedTool) } : {}),
    });
  return { text, calls };
}
