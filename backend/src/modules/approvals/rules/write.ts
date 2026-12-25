import { quickJson } from '../../engine/judge.ts';
import { add } from './change.ts';
import { quoted } from './commands.ts';
import { GROUPS } from './groups.ts';
import { LEVELS } from './levels.ts';
import { bots } from './repository.ts';
import { shorten } from './wording.ts';
import type { Agent } from '../../../types/data.ts';
import type { Level, RuleGroup } from '../types.ts';

interface ReadRule {
  ok?: boolean;
  bots?: unknown[];
  level?: Level;
  does?: string;
  groups?: RuleGroup[];
  reads?: boolean;
}

const SHORTEST = 6;
const LONGEST = 400;
const DOES_LENGTH = 160;
const WHEN_UNKNOWN: RuleGroup[] = ['commands', 'files', 'browser', 'apps'];
const NEVER = /\b(never|not allowed|must not|may not|don['’]?t|do not)\b/;
const WITHOUT_ASKING = /without asking|don['’]?t need to ask|no need to ask/;

const questionAbout = (sentence: string, team: Agent[]) =>
  `A user writes a rule about what their AI Bots may do. Turn it into data.
Bots: ${JSON.stringify(team.map(({ name }) => name))}
Rule: ${JSON.stringify(sentence)}
Reply with JSON only:
{"ok":true or false if it is not a rule about what Bots may do,
"bots":[names the rule is about, empty when it is about every Bot or names none],
"level":"free" (may do it without asking) | "ask" (must ask first) | "never",
"does":"the action alone, as it would follow 'may', starting with a lower case verb, in UK English, without who, without asking or never, talking to the user as you, no dashes, for example: send you PDFs",
"groups":[which of these it can touch: "commands" (shell), "files" (writing or editing files), "web" (reading pages and searching), "browser" (clicking and typing on websites, buying, posting), "apps" (connected apps such as Notion or Slack)],
"reads":true if the rule is about reading, opening or looking at something, else false}`;

function oneSentence(given: unknown) {
  const sentence = String(given || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (sentence.length < SHORTEST)
    throw new Error('Write the rule as a sentence, for example: Sage may send me PDFs without asking.');
  if (sentence.length > LONGEST)
    throw new Error('That is a bit long for one rule. Try to say it in one or two sentences.');
  return sentence;
}

const isNamedIn = (sentence: string, name: string) =>
  new RegExp(`(^|[^\\p{L}])${quoted(name.toLowerCase())}([^\\p{L}]|$)`, 'u').test(sentence.toLowerCase());
const isListed = (names: unknown[], name: string) =>
  names.some(one => String(one).toLowerCase() === name.toLowerCase());

function levelIn(sentence: string): Level {
  const text = sentence.toLowerCase();
  if (NEVER.test(text)) return 'never';
  return WITHOUT_ASKING.test(text) ? 'free' : 'ask';
}

export async function write(text: unknown) {
  const sentence = oneSentence(text);
  const team = bots();
  const read: ReadRule | null = await quickJson(questionAbout(sentence, team));
  if (read?.ok === false)
    throw new Error(
      'Brok could not read that as a rule. Say who may do what, for example: Forge must ask before it deletes files.',
    );
  const about = team.filter(({ name }) =>
    read ? isListed(read.bots || [], name) : isNamedIn(sentence, name),
  );
  const level = LEVELS.includes(read?.level as Level) ? read!.level! : levelIn(sentence);
  if (!read && level === 'free')
    throw new Error('Brok could not check that rule just now. Try again in a moment.');
  const groups = (read?.groups || []).filter(group => GROUPS.includes(group));
  return add({
    bots: about.map(({ id }) => id),
    does: shorten(read?.does || sentence, DOES_LENGTH),
    level,
    m: { words: true, groups: groups.length ? groups : WHEN_UNKNOWN, reads: !!read?.reads },
    words: sentence,
    from: 'words',
  });
}
