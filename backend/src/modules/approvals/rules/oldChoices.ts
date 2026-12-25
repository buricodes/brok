import { isHarmless } from './commands.ts';
import { oldChoices, setOldChoices } from './repository.ts';
import { parts } from './shell.ts';
import { commandInWords, shorten, spaced, toolInWords } from './wording.ts';
import type { Rule, RuleMatch } from '../types.ts';

const OLD = 'old:';
const DOES_LENGTH = 160;
const PLAIN_COMMAND = /^Bash:[\w./+-]+$/;

export const isOld = (id: string) => String(id).startsWith(OLD);
export const keyOf = (id: string) => id.slice(OLD.length);

function meaningOf(key: string): { does: string; match: RuleMatch } {
  const [, command] = /^Bash:(.*)$/.exec(key) || [];
  if (command) return { does: commandInWords([command]), match: { cmds: [[command]] } };
  const [, server, name] = /^mcp__(.+?)__(.+)$/.exec(key) || [];
  if (server && name) return { does: `use ${spaced(name)} in ${spaced(server)}`, match: { tool: key } };
  const onMac = /^mac:(.*)$/.exec(key);
  if (onMac) return { does: `on your Mac: ${onMac[1]!.replace(/[:_|]+/g, ' ')}`, match: { key } };
  return { does: `use ${toolInWords(key)}`, match: { tool: key } };
}

export function oldRules(): Rule[] {
  const isUsable = (key: unknown) =>
    typeof key === 'string' && key && (!key.startsWith('Bash:') || PLAIN_COMMAND.test(key));
  return oldChoices()
    .filter(isUsable)
    .map(key => {
      const { does, match } = meaningOf(key);
      return {
        id: OLD + key,
        bots: [],
        does: shorten(does, DOES_LENGTH),
        level: 'free',
        m: match,
        words: '',
        from: 'old',
        at: 0,
        uses: 0,
        lastAt: 0,
      };
    });
}

export function takeOld(id: string) {
  const rule = oldRules().find(one => one.id === id);
  if (!rule) throw new Error('That rule is not there any more.');
  setOldChoices(oldChoices().filter(key => OLD + key !== id));
  return rule;
}

export function oldCovers(command: unknown) {
  const programs = oldChoices()
    .filter(key => PLAIN_COMMAND.test(key))
    .map(key => key.slice('Bash:'.length));
  if (!programs.length) return false;
  const steps = parts(command);
  const isAllowed = ([program]: string[]) => programs.includes(program!);
  return !!steps && steps.some(isAllowed) && steps.every(step => isAllowed(step) || isHarmless(step));
}
