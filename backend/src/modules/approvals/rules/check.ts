import { now } from '../../../lib/store.ts';
import { allows, isHarmless, mentions } from './commands.ts';
import { changesFiles, fileOf, fromHome, isWithin, runsByItself } from './files.ts';
import { groupOf } from './groups.ts';
import { rulesAbout } from './judge.ts';
import { strictest } from './levels.ts';
import { allRules, rulesFor, saveRules } from './repository.ts';
import { parts } from './shell.ts';
import type { Rule, RuleHit, ToolInput } from '../types.ts';

interface Attempt {
  agentId: string;
  tool: string;
  input?: ToolInput | null;
  app: object | null;
  safe: boolean;
}

function isAboutFile({ level, m: match }: Rule, { agentId, tool, input }: Attempt, command: string) {
  const folder = match.files!;
  const isFree = level === 'free';
  if (!changesFiles(tool))
    return !!command && !isFree && [folder, fromHome(folder)].some(name => command.includes(name));
  const file = fileOf(agentId, input);
  if (!file || !isWithin(file, folder)) return false;
  return !(isFree && runsByItself(file.slice(folder.length - 1)));
}
function isAbout(rule: Rule, attempt: Attempt) {
  const { tool, input } = attempt;
  const match = rule.m;
  const command = tool === 'Bash' ? String(input?.command || '') : '';
  if (match.tool) return tool === match.tool || tool.startsWith(match.tool + '__');
  if (match.cmds)
    return !!command && rule.level !== 'free' && match.cmds.some(words => mentions(words, command));
  return !!match.files && isAboutFile(rule, attempt, command);
}

function rulesAllowing(mine: Rule[], { tool, input }: Attempt) {
  const free = mine.filter(rule => rule.level === 'free' && rule.m.cmds);
  if (tool !== 'Bash' || !free.length) return [];
  const used = new Set<Rule>();
  const isCovered = (step: string[]) => {
    const rule = free.find(one => allows(one.m, step));
    if (rule) used.add(rule);
    return !!rule || isHarmless(step);
  };
  return parts(input?.command)?.every(isCovered) ? [...used] : [];
}

function rulesToJudge(mine: Rule[], { tool, app, safe }: Attempt) {
  const group = groupOf(tool, app);
  if (!group) return [];
  return mine.filter(({ m: match, level }) => {
    if (!match.words || !match.groups!.includes(group)) return false;
    if (!safe) return true;
    return level !== 'free' && (group === 'browser' || !!match.reads);
  });
}

const hitBy = (rule: Rule): RuleHit => {
  rule.uses = (rule.uses || 0) + 1;
  rule.lastAt = now();
  saveRules();
  return { level: rule.level, rule };
};

export async function check(
  agentId: string,
  tool: string,
  input?: ToolInput | null,
  { app = null, safe = false }: { app?: object | null; safe?: boolean } = {},
): Promise<RuleHit | null> {
  const attempt: Attempt = { agentId, tool, input, app, safe };
  const mine = rulesFor(agentId);
  const hits = mine.filter(rule => !rule.m.words && !rule.m.key && isAbout(rule, attempt));
  hits.push(...rulesAllowing(mine, attempt));
  const inWords = hits.some(({ level }) => level === 'never') ? [] : rulesToJudge(mine, attempt);
  if (inWords.length) {
    const ids = await rulesAbout(agentId, inWords, tool, input);
    const strict = inWords.find(({ level }) => level !== 'free');
    if (!ids && strict) return { level: 'ask', rule: strict, unsure: true };
    hits.push(...inWords.filter(rule => ids?.includes(rule.id) && allRules().includes(rule)));
  }
  const strict = strictest(hits);
  return strict && hitBy(strict);
}

export const forKey = (agentId: string, key?: string) =>
  key ? strictest(rulesFor(agentId).filter(rule => rule.m.key === key))?.level || '' : '';
