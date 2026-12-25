import * as Approvals from '../approvals/index.ts';
import { isSignedIn } from './access.ts';
import { CATALOG } from './catalog.ts';
import * as Client from './client/index.ts';
import { fullName, kindOf } from './names.ts';
import { alwaysAllowed, connectedApps, findBot, onlyKnownBots, saveApps } from './repository.ts';
import { whileSignedIn } from './staySignedIn.ts';
import type { AppRule, AppTool, ConnectedApp } from './types.ts';

const RULES = ['always', 'ask', 'never'];
const LONGEST_NAME = 80;
const LONGEST_SENTENCE = 110;

export const onlyReads = (tool: AppTool | undefined) =>
  tool?.annotations?.readOnlyHint === true && tool.annotations.destructiveHint !== true;
export const toolKey = (app: ConnectedApp, tool: string) => `mcp__${app.id}__${tool}`;
export const isInCatalog = (app: ConnectedApp) => CATALOG.some(({ id }) => id === kindOf(app.id));
export const plainName = (name: unknown) =>
  String(name)
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .toLowerCase();

export async function toolsOf(app: ConnectedApp, isQuiet?: boolean) {
  const tools = await whileSignedIn(app, () => Client.tools(app), isQuiet);
  if (!app.seen && connectedApps()[app.id] === app) {
    app.seen = tools.map(({ name }) => name);
    saveApps();
  }
  return tools;
}

const isNew = (app: ConnectedApp, tool: AppTool) => !!app.seen && !app.seen.includes(tool.name);

export function chosenRule(app: ConnectedApp, botId: string, tool: string): AppRule | '' {
  const blocked = findBot(botId)?.blockedTools || [];
  if (blocked.includes(toolKey(app, tool)) || blocked.includes(`mcp__${app.id}`)) return 'never';
  const own = app.rules?.[botId] || {};
  if (Object.hasOwn(own, tool) && own[tool]) return own[tool];
  return alwaysAllowed().includes(toolKey(app, tool)) ? 'always' : '';
}

export function ruleOf(app: ConnectedApp, botId: string, tool: AppTool): AppRule {
  const chosen = chosenRule(app, botId, tool.name);
  if (chosen) return chosen;
  const isHarmless = isInCatalog(app) && onlyReads(tool) && !isNew(app, tool);
  return Approvals.runsEverything(botId) || isHarmless ? 'always' : 'ask';
}

export const refusal = ({ name }: ConnectedApp) =>
  new Error(
    `The user has set this to never for you in ${name}. Do not try another way. Carry on without it, or tell the user what you could not do.`,
  );

export function setRule(
  id: string,
  botId: string,
  tools: string[],
  rule: string | undefined,
  allTools: string[] = [],
) {
  const app = connectedApps()[id];
  const bot = findBot(botId);
  if (!app || !bot) throw new Error('That app is not connected.');
  if (!RULES.includes(rule!)) throw new Error('Choose always, ask or never.');
  const own = { ...(app.rules ??= {})[botId] };
  const blocked = bot.blockedTools || [];
  if (blocked.includes(`mcp__${id}`)) for (const tool of allTools) own[tool] = 'never';
  for (const tool of tools)
    Object.defineProperty(own, tool, { value: rule, enumerable: true, writable: true, configurable: true });
  const lifted = [`mcp__${id}`, ...tools.map(tool => `mcp__${id}__${tool}`)];
  bot.blockedTools = blocked.filter(key => !lifted.includes(key));
  app.rules[botId] = own;
  saveApps();
}

function firstSentence(description: unknown) {
  const words = String(description || '')
    .replace(/[#*`_>]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const sentence = /^.{12,}?[.!?](?=\s|$)/.exec(words)?.[0] || words;
  if (sentence.length <= LONGEST_SENTENCE) return sentence;
  return sentence.slice(0, LONGEST_SENTENCE - 2).replace(/\s+\S*$/, '') + '…';
}

function describeTool(app: ConnectedApp, tool: AppTool) {
  const name = String(tool.title || tool.annotations?.title || plainName(tool.name)).slice(0, LONGEST_NAME);
  return {
    id: tool.name,
    name: name.charAt(0).toUpperCase() + name.slice(1),
    about: firstSentence(tool.description),
    reads: onlyReads(tool),
    fresh: isNew(app, tool),
  };
}

export async function rulesOf(id: string) {
  const app = connectedApps()[id];
  if (!app || !isSignedIn(id)) throw new Error('That app is not connected.');
  const tools = await toolsOf(app, true);
  const bots = onlyKnownBots(app.bots);
  const rulesFor = (bot: string) =>
    Object.fromEntries(tools.map(tool => [tool.name, ruleOf(app, bot, tool)]));
  return {
    id,
    name: fullName(app),
    bots,
    full: bots.filter(Approvals.runsEverything),
    tools: tools.map(tool => describeTool(app, tool)),
    rules: Object.fromEntries(bots.map(bot => [bot, rulesFor(bot)])),
  };
}
