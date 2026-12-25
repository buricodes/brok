import { now, rid } from '../../../lib/store.ts';
import { alwaysAllowed } from '../repository.ts';
import { isRisky } from './commands.ts';
import { checkLevel } from './levels.ts';
import { isOld, keyOf, oldRules, takeOld } from './oldChoices.ts';
import { allRules, isBot, rulesChanged, setRules } from './repository.ts';
import { inOneLine, shorten, upperFirst } from './wording.ts';
import type { Level, NewRule, Rule } from '../types.ts';

const AT_MOST = 200;
const DOES_LENGTH = 160;
const removed = new Map<string, Rule>();

function sameAs({ bots, does, m: match }: Required<Pick<NewRule, 'bots' | 'does' | 'm'>>) {
  const about = JSON.stringify([match, bots]);
  return allRules().find(
    rule => JSON.stringify([rule.m, rule.bots]) === about && (!match.words || rule.does === does),
  );
}

export function add({ bots = [], does, level, m, words = '', from = 'request' }: NewRule): Rule {
  checkLevel(level);
  if (allRules().length >= AT_MOST) throw new Error(`You have ${AT_MOST} rules already. Remove some first.`);
  const same = sameAs({ bots, does, m });
  if (same) {
    Object.assign(same, { level, does, at: now() });
    rulesChanged();
    return same;
  }
  const rule: Rule = {
    id: rid('rule_'),
    bots,
    does: shorten(does, DOES_LENGTH),
    level,
    m,
    words: words || (m.words ? inOneLine({ bots, does, level }) : ''),
    from,
    at: now(),
    uses: 0,
    lastAt: 0,
  };
  allRules().unshift(rule);
  rulesChanged();
  return rule;
}

function ruleById(id: string) {
  const rule = allRules().find(one => one.id === id);
  if (!rule) throw new Error('That rule is not there any more.');
  return rule;
}
function take(id: string) {
  if (isOld(id)) return takeOld(id);
  const rule = ruleById(id);
  setRules(allRules().filter(one => one !== rule));
  return rule;
}

export function remove(id: string) {
  const rule = take(id);
  removed.set(rule.id, rule);
  rulesChanged();
  return rule;
}
export function back(id: string) {
  const rule = removed.get(id);
  if (!rule) throw new Error('That rule can no longer be brought back.');
  removed.delete(id);
  if (rule.from === 'old') alwaysAllowed().push(keyOf(id));
  else allRules().unshift(rule);
  rulesChanged();
}

export function setLevel(id: string, level: Level) {
  checkLevel(level);
  if (isOld(id)) {
    allRules().unshift({ ...take(id), id: rid('rule_'), from: 'request', at: now(), level });
    return rulesChanged();
  }
  const rule = ruleById(id);
  if (level === 'free' && rule.m.cmds?.some(isRisky))
    throw new Error('Commands like this one can do lasting harm, so Brok always asks first.');
  rule.level = level;
  if (rule.m.words || rule.from === 'words') rule.words = inOneLine(rule);
  if (rule.from === 'words') rule.from = 'request';
  if (level !== 'free') delete rule.m.notMain;
  rulesChanged();
}

const forWindow = (rule: Rule) => ({
  id: rule.id,
  bots: rule.bots.filter(isBot),
  every: !rule.bots.length,
  does: upperFirst(rule.does),
  level: rule.level,
  from: rule.from,
  words: rule.from === 'words' ? rule.words : '',
  at: rule.at,
  uses: rule.uses || 0,
  lastAt: rule.lastAt || 0,
});
export function list() {
  const current = allRules().filter(({ bots }) => !bots.length || bots.some(isBot));
  return { rules: [...current, ...oldRules()].map(forWindow) };
}
