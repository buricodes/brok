import path from 'node:path';
import * as Config from '../../../config/config.ts';
import { Vision } from '../../computers/index.ts';
import type { Config as Settings } from '../../../types/config.ts';
import type { Block, Message, PictureBlock, Talk, Tool, ToolCall } from '../types.ts';
import { providerOf, type Provider } from '../providers.ts';
import { foldersIn, hideSecrets } from '../../../lib/secrets/index.ts';
import { forgetThoughts, heal } from './history.ts';
import { OWN_TOOLS } from './ownTools.ts';
import { askModel } from './step.ts';

interface Turn {
  provider: Provider;
  settings: Settings;
  talk: Talk;
  tools: Tool[];
}

const MOST_STEPS = 60;
const RESULT_MAX = 30_000;
const BROK_PREFIX = 'brok_';
const BIGGER_MODEL = /-(opus|sonnet)-5-6$/;
const BIGGER_REQUEST = { max_tokens: 32_000, output_config: { effort: 'low' } };

const withoutPrefix = (name: string) => name.slice(BROK_PREFIX.length);

function userMessage(text: string, provider: Provider): Message {
  const pictures = Vision.attachedImages(text);
  if (!pictures.length) return { role: 'user', content: text };
  const show: (file: string) => unknown = provider.anthropic ? Vision.anthropicImage : Vision.openaiImage;
  const shown = pictures.map(file => show(file)) as Block[];
  return { role: 'user', content: [{ type: 'text', text }, ...shown] };
}

async function useTool(call: ToolCall, tool: Tool | undefined, talk: Talk): Promise<string> {
  if (!tool) throw new Error('No such tool');
  if (tool.brok) return talk.callBrok(withoutPrefix(call.name), call.args);
  const decision = await talk.approve(call.name, call.args);
  if (decision.behavior !== 'allow') throw new Error(decision.message || 'Denied');
  const result = String(await tool.run(call.args as never, talk));
  if (call.name !== 'WebFetch') return result;
  return talk.guard?.(call.name, call.args, result) ?? result;
}

function placesOf({ command, file_path: file }: ToolCall['args'], cwd: string) {
  const near = file ? [path.dirname(path.resolve(cwd, String(file)))] : [];
  return [...near, ...foldersIn(String(command || ''), cwd)];
}

async function answerCall(call: ToolCall, { talk, tools }: Turn) {
  const tool = tools.find(one => one.name === call.name);
  const handle = talk.onTool(tool?.brok ? withoutPrefix(call.name) : call.name, call.args);
  let result: string;
  let worked = true;
  try {
    result = await useTool(call, tool, talk);
  } catch (error) {
    worked = false;
    result = `Error: ${(error as Error).message}`;
  }
  result = talk.clean?.(result, placesOf(call.args, talk.cwd)) ?? hideSecrets(result);
  const { text, files } = Vision.splitImages(result);
  talk.onToolDone(handle as never, worked, text || result);
  return { text: (text || 'Done.').slice(0, RESULT_MAX), files, worked };
}

async function answerInOneMessage(calls: ToolCall[], turn: Turn) {
  let results: Block[] | null = null;
  for (const call of calls) {
    const { text, files, worked } = await answerCall(call, turn);
    if (!results) {
      results = [];
      turn.talk.history.push({ role: 'user', content: results });
    }
    const pictures = files.map(Vision.anthropicImage) as PictureBlock[];
    results.push({
      type: 'tool_result',
      tool_use_id: call.id,
      content: pictures.length ? [{ type: 'text', text }, ...pictures] : text,
      is_error: !worked,
    });
  }
}

async function answerOneByOne(calls: ToolCall[], turn: Turn) {
  for (const call of calls) {
    const { text, files } = await answerCall(call, turn);
    const note = files.length ? '\n(Images are not supported for this provider.)' : '';
    turn.talk.history.push({ role: 'tool', tool_call_id: call.id, content: text + note });
  }
}

function addWaiting({ talk, provider }: Turn) {
  const text = talk.signal.aborted ? '' : talk.takeWaiting?.();
  if (!text) return;
  const message = userMessage(text, provider);
  const last = talk.history.at(-1);
  if (!provider.anthropic || !Array.isArray(last?.content)) return void talk.history.push(message);
  const blocks = Array.isArray(message.content) ? message.content : [{ type: 'text', text } as Block];
  last.content.push(...blocks);
}

async function workUntilDone(turn: Turn) {
  const answerCalls = turn.provider.anthropic ? answerInOneMessage : answerOneByOne;
  for (let step = 0; step < MOST_STEPS && !turn.talk.signal.aborted; step++) {
    const { text, calls } = await askModel(turn);
    if (!calls.length) return text;
    await answerCalls(calls, turn);
    addWaiting(turn);
  }
}

export async function turn(userText: string, talk: Talk): Promise<string | undefined> {
  const settings: Settings = { ...Config.get(), ...talk.brain };
  const provider = providerOf(settings);
  if (BIGGER_MODEL.test(settings.apiModel!)) talk.request = BIGGER_REQUEST;
  talk.keepThoughts = true;
  if (!settings.apiModel || (!settings.apiKey && !provider.noKey))
    throw new Error('Pick a provider, paste a key and choose a model in Brok setup.');
  const brokTools = talk.brokTools.map(tool => ({
    ...tool,
    name: BROK_PREFIX + tool.name,
    brok: true as const,
  }));
  forgetThoughts(talk.history);
  heal(talk.history);
  talk.history.push(userMessage(userText, provider));
  try {
    return await workUntilDone({ provider, settings, talk, tools: [...OWN_TOOLS, ...brokTools] });
  } finally {
    Vision.stripImages(talk.history);
    forgetThoughts(talk.history);
  }
}
