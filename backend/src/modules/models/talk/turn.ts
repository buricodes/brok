import path from 'node:path';
import * as Config from '../../../config/config.ts';
import { Vision } from '../../computers/index.ts';
import type { Config as Settings } from '../../../types/config.ts';
import type { Block, Message, PictureBlock, Talk, Tool, ToolCall } from '../types.ts';
import { providerOf, type Provider } from '../providers.ts';
import { foldersIn, hideSecrets } from '../../../lib/secrets/index.ts';
import { fitIn } from './fitIn.ts';
import { forgetThoughts, heal } from './history.ts';
import { OWN_TOOLS } from './ownTools.ts';
import { askModel } from './step.ts';

interface Turn {
  provider: Provider;
  settings: Settings;
  talk: Talk;
  tools: Tool[];
  task: Message;
}

const MOST_STEPS = 60;
const CHARACTERS_PER_ROOM = 1.8;
const LEAST_FOR_THE_TALK = 8000;
const RESULT_MAX = 30_000;
const SMALL_RESULT_MAX = 8000;
const NO_PICTURES = '\n(You cannot see pictures on this model. Say so if you need to.)';
const BROK_PREFIX = 'brok_';
const BIGGER_MODEL = /-(opus|sonnet)-5-6$/;
const BIGGER_REQUEST = { max_tokens: 32_000, output_config: { effort: 'low' } };

const withoutPrefix = (name: string) => name.slice(BROK_PREFIX.length);

function userMessage(text: string, provider: Provider): Message {
  const pictures = Vision.attachedImages(text);
  if (!pictures.length) return { role: 'user', content: text };
  if (provider.isTextOnly) return { role: 'user', content: text + NO_PICTURES };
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
  const most = talk.isSmall ? SMALL_RESULT_MAX : RESULT_MAX;
  return { text: (text || 'Done.').slice(0, most), files, worked };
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

function roomForTalk({ talk, tools }: Turn) {
  const descriptions = tools.map(({ name, description, inputSchema }) => ({
    name,
    description,
    inputSchema,
  }));
  const taken = JSON.stringify([talk.system, descriptions]).length;
  return Math.max(LEAST_FOR_THE_TALK, talk.room! * CHARACTERS_PER_ROOM - taken);
}

async function workUntilDone(turn: Turn) {
  const most = turn.talk.room ? roomForTalk(turn) : Infinity;
  const answerCalls = turn.provider.anthropic ? answerInOneMessage : answerOneByOne;
  for (let step = 0; step < MOST_STEPS && !turn.talk.signal.aborted; step++) {
    fitIn(turn.talk.history, turn.task, most);
    const { text, calls } = await askModel(turn);
    if (!calls.length) return text;
    await answerCalls(calls, turn);
    addWaiting(turn);
  }
}

const isLostLine = (error: unknown) =>
  !!(error as NodeJS.ErrnoException).code || /terminated|aborted|fetch failed/.test((error as Error).message);

async function workWhileAwake(turn: Turn) {
  const { provider, settings, talk } = turn;
  if (!provider.wake) return workUntilDone(turn);
  const wanted = { id: settings.apiModel!, source: talk.brain!.source!, signal: talk.signal };
  const { base, model, key, release, explain } = await provider.wake(wanted);
  try {
    return await workUntilDone({
      ...turn,
      provider: { ...provider, base },
      settings: { ...settings, apiModel: model, apiKey: key },
    });
  } catch (error) {
    if (talk.signal.aborted || !isLostLine(error)) throw error;
    throw new Error(await explain(), { cause: error });
  } finally {
    release();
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
  const task = userMessage(userText, provider);
  talk.history.push(task);
  try {
    return await workWhileAwake({ provider, settings, talk, task, tools: [...OWN_TOOLS, ...brokTools] });
  } finally {
    Vision.stripImages(talk.history);
    forgetThoughts(talk.history);
  }
}
