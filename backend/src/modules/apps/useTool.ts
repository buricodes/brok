import * as Approvals from '../approvals/index.ts';
import type { AppAction, Level } from '../approvals/types.ts';
import { mayUse } from './access.ts';
import * as Client from './client/index.ts';
import { fullName } from './names.ts';
import { pickApp, reportSignedOut } from './pickApp.ts';
import { readAnswer } from './readAnswer.ts';
import {
  chosenRule,
  isInCatalog,
  onlyReads,
  plainName,
  refusal,
  ruleOf,
  setRule,
  toolKey,
  toolsOf,
} from './rules.ts';
import { whileSignedIn } from './staySignedIn.ts';
import type { AppRule, AppTool, ConnectedApp, LookRequest, UseRequest } from './types.ts';

const LONGEST_LOOK = 200_000;
const LONGEST_FAULT = 300;
const RULE_FOR: Record<Level, AppRule> = { free: 'always', ask: 'ask', never: 'never' };

async function findTool(app: ConnectedApp, name: string | undefined, isQuiet?: boolean) {
  const tool = (await toolsOf(app, isQuiet)).find(each => each.name === name);
  if (!tool) throw new Error(`${app.name} has no tool called ${name}. Look with app_tools first.`);
  return tool;
}

async function askPermission(
  botId: string,
  app: ConnectedApp,
  tool: AppTool,
  input: Record<string, unknown>,
  rule: AppRule,
) {
  const action: AppAction = {
    name: fullName(app),
    does: tool.title || tool.annotations?.title || plainName(tool.name),
    known: isInCatalog(app),
    reads: onlyReads(tool),
    rule,
    set: how => setRule(app.id, botId, [tool.name], RULE_FOR[how]),
  };
  const decision = await Approvals.decide(botId, toolKey(app, tool.name), input, action);
  if (decision.behavior !== 'allow') throw new Error(decision.message || 'The user said no.');
}

export async function useTool(agentId: string, request: UseRequest) {
  const app = pickApp(agentId, request.app);
  const { input } = request;
  const given = typeof input === 'string' ? JSON.parse(input || '{}') : input || {};
  const tool = await findTool(app, String(request.tool || ''));
  const rule = ruleOf(app, agentId, tool);
  if (rule === 'never') throw refusal(app);
  await askPermission(agentId, app, tool, given, rule);
  if (!mayUse(app.id, agentId)) throw new Error(`The user has not let you use ${app.name}.`);
  if (chosenRule(app, agentId, tool.name) === 'never') throw refusal(app);
  const run = () => Client.call(app, tool.name, given, onlyReads(tool));
  const answer = await whileSignedIn(app, run).catch((error: Error) => {
    if (app.out) reportSignedOut(agentId, app);
    throw error;
  });
  return readAnswer(agentId, answer);
}

export async function look(agentId: string, { app: wanted, tool: name, input, exact = false }: LookRequest) {
  const app = pickApp(agentId, wanted, exact);
  const tool = await findTool(app, name, true);
  if (!onlyReads(tool)) throw new Error('Only a tool that just reads can be used for watching.');
  const chosen = chosenRule(app, agentId, tool.name);
  if (chosen === 'never') throw refusal(app);
  if (chosen === 'ask')
    throw new Error(
      `The user wants to be asked each time before you use this in ${app.name}, so it cannot run by itself.`,
    );
  const answer = await whileSignedIn(app, () => Client.call(app, tool.name, input || {}, true), true);
  const text = (answer?.content || [])
    .map(part => part.text || part.resource?.text || '')
    .filter(Boolean)
    .join('\n');
  if (answer?.isError) throw new Error(text.slice(0, LONGEST_FAULT) || `${app.name} could not show that.`);
  return {
    id: app.id,
    name: fullName(app),
    text: text.slice(0, LONGEST_LOOK),
    data: answer?.structuredContent || null,
  };
}
