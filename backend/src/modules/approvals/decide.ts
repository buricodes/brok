import * as BotComputer from '../computers/index.ts';
import { mayLeave, notePrivateFiles } from './afterPrivate.ts';
import { logCheck } from './checkLog.ts';
import { describeAction } from './describeAction.ts';
import { whileChecking } from './lookingOnly.ts';
import { modeWith, READ_ONLY, RUN_EVERYTHING } from './modes.ts';
import { obviouslySafe } from './obviouslySafe.ts';
import { noteIfOutside } from './outside.ts';
import { freely, keepBefore, noteAsked } from './ownFolders.ts';
import { refusalOf } from './refusals.ts';
import { accessOf, alwaysAllowed } from './repository.ts';
import { askFirst } from './requests/index.ts';
import { review } from './review.ts';
import * as Rules from './rules/index.ts';
import { noteSite } from './sites.ts';
import type { Action, AppAction, Decision, Offer, Rule, ToolInput, Verdict } from './types.ts';

const IN_READ_ONLY =
  'Brok is in read-only mode. Ask the user to switch approvals to Auto-review or Run everything.';
const DENIED = 'The user denied this action. Do not retry it; ask them what they would like instead.';
const OPENS_SITE = /^WebFetch$|browser_(navigate|tabs)$/;
const JUST_ASK: Verdict = { verdict: 'ask', reason: '' };

const deny = (message: string): Decision => ({ behavior: 'deny', message });
const forbiddenBy = (rule: Rule) =>
  `The user has a rule against this: ${Rules.sentence(rule)}. Do not try another way. Carry on without it, or tell the user what you could not do.`;

function needsNoQuestion({ app }: Action, mode: number, isSafe: boolean) {
  if (app) return app.rule === 'always' && (app.reads || mode !== READ_ONLY);
  return mode === RUN_EVERYTHING || isSafe;
}
function wasAlwaysAllowed({ tool, input, app }: Action) {
  if (app) return false;
  return tool === 'Bash' ? Rules.oldCovers(input.command) : alwaysAllowed().includes(tool);
}
function offerFor({ agentId, tool, input, app }: Action): Offer | null | undefined {
  if (!app) return Rules.offer(agentId, tool, input);
  if (!app.set) return undefined;
  const does = `${app.does.charAt(0).toLowerCase()}${app.does.slice(1)}`;
  return { what: [{ text: `${does} in ${app.name}` }], how: Rules.LEVELS, set: app.set };
}
const askUser = (action: Action, { reason, said }: Verdict) =>
  askFirst(action.agentId, {
    ...describeAction(action),
    reason,
    said,
    shell: action.tool === 'Bash',
    offer: offerFor(action),
  });

async function decideOne(
  agentId: string,
  tool: string,
  input: ToolInput,
  app: AppAction | null = null,
): Promise<Decision> {
  logCheck('check', tool);
  noteIfOutside(agentId, tool);
  notePrivateFiles(agentId, tool, input);
  const action: Action = { agentId, tool, input, app };
  const allow: Decision = { behavior: 'allow', updatedInput: input };
  const access = accessOf(agentId);
  const mode = modeWith(access);
  const refusal = refusalOf(action);
  if (refusal) return deny(refusal);
  const checking = whileChecking(agentId, tool, input);
  if (checking) return checking.may ? allow : deny(checking.why);

  const isSafe = app ? !!app.reads : obviouslySafe(agentId, tool, input);
  const hit = await Rules.check(agentId, tool, input, { app, safe: isSafe });
  if (hit) logCheck('rule', hit.level, hit.rule.id);
  if (hit?.level === 'never') return deny(forbiddenBy(hit.rule));
  const mustAsk = hit?.level === 'ask';
  const answered = app || hit?.level ? null : await mayLeave(agentId, tool, input);
  if (answered === false) return deny(DENIED);
  if (OPENS_SITE.test(tool) && input.url) noteSite(input.url);
  if (answered && tool !== 'Bash') return allow;
  if (!mustAsk && needsNoQuestion(action, mode, isSafe)) return allow;
  if (mode === READ_ONLY) return deny(IN_READ_ONLY);
  if (hit?.level === 'free') return allow;
  if (!mustAsk && wasAlwaysAllowed(action)) return allow;
  const free = mustAsk || app ? null : await freely(agentId, tool, input);
  if (free) return { behavior: 'allow', updatedInput: free };

  const verdict = access === 'ask' && !mustAsk ? JUST_ASK : await review(action);
  logCheck('verdict', verdict.verdict);
  if (verdict.verdict === 'allow' && !app && !mustAsk) return allow;
  const isAllowed = !!(await askUser(action, verdict));
  if (!app) noteAsked(agentId, tool, input, isAllowed);
  return isAllowed ? allow : deny(DENIED);
}

const STEPS = 'mcp__browser__browser_steps';

export async function decide(
  agentId: string,
  tool: string,
  input: ToolInput,
  app: AppAction | null = null,
): Promise<Decision> {
  if (tool !== STEPS || !Array.isArray(input.steps)) return decideOne(agentId, tool, input, app);
  for (const step of input.steps as { tool?: unknown; arguments?: ToolInput }[]) {
    const name = String(step?.tool ?? '').replace(/^mcp__browser__/, '');
    const decision = await decideOne(agentId, `mcp__browser__${name}`, step?.arguments ?? {});
    if (decision.behavior === 'deny') return decision;
  }
  return { behavior: 'allow', updatedInput: input };
}

export async function decideAndWake(agentId: string, tool: string, input: ToolInput) {
  const decision = await decide(agentId, tool, input);
  if (decision.behavior === 'deny') return decision;
  await keepBefore(agentId, tool, input);
  if (tool === 'Bash') await BotComputer.wakeFor(agentId, input.command).catch(() => {});
  return decision;
}
