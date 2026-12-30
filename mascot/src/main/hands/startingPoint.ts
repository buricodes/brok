import type { AskMac, Frame, MacApp } from '../native/types.ts';
import { displayFor, displayHolding } from './freeScreen.ts';
import { OFF_LIMITS } from './limits.ts';
import { screenNamed } from './whichScreen.ts';
import type { ScreenName } from './whichScreen.ts';

const MAKER = /^(?:google|microsoft|adobe)\s+/i;
const KIND = /\s+(?:browser|desktop)$/i;
const ARTICLE = '(?:(?:my|the|this|that|a|your)\\s+)?(?:app(?:lication)?\\s+(?:called\\s+|named\\s+)?)?';
const WORKS_IN = `\\b(?:in|into|inside|using|from)\\s+${ARTICLE}`;
const ACTS_ON = `\\b(?:open|use|on|to|close|quit|launch|check|move|put|show|bring up|go to)\\s+${ARTICLE}`;
const SHARES_THEIRS = /\b(?:here|(?:this|that|my|current|same) (?:tab|page|window|browser|site|video))\b/i;

export interface StartingPoint {
  screen: ScreenName | null;
  app: MacApp | null;
  window: Frame | null;
  isInTheirs: boolean;
  isTheirWindow: boolean;
}

const FOLLOWS_ON = /\b(?:it|that|again|back|this one|the other)\b/i;
const LONGEST_FOLLOW_UP = 80;

const escaped = (name: string) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const namesOf = ({ name }: MacApp) =>
  [...new Set([name, name.replace(MAKER, '').replace(KIND, '')])].filter(Boolean).map(escaped).join('|');

function placeInWords(words: string, before: string, app: MacApp) {
  return new RegExp(`${before}(?:${namesOf(app)})(?![\\p{L}\\p{N}])`, 'iu').exec(words)?.index ?? -1;
}

function appNamed(words: string, apps: MacApp[]) {
  for (const before of [WORKS_IN, ACTS_ON]) {
    const found = apps
      .map(app => ({ app, at: placeInWords(words, before, app) }))
      .filter(({ at }) => at >= 0)
      .sort((one, other) => one.at - other.at || other.app.name.length - one.app.name.length);
    if (found[0]) return found[0].app;
  }
  return null;
}

const followsOn = (words: string) => words.length <= LONGEST_FOLLOW_UP && FOLLOWS_ON.test(words);

interface Said {
  words: string;
  lastApp: string;
  isFollowUp?: boolean;
}

export function startingPoint(
  askNow: AskMac,
  { words, lastApp, isFollowUp = false }: Said,
  selfIds: ReadonlySet<string>,
): StartingPoint {
  const apps = askNow('running').filter(
    ({ bundleId, name }) => name && !OFF_LIMITS.has(bundleId) && !selfIds.has(bundleId),
  );
  const named = appNamed(words, apps);
  const screen = screenNamed(words);
  const isTheirWindow = SHARES_THEIRS.test(words);
  const before =
    !screen && (isFollowUp || followsOn(words)) ? apps.find(({ name }) => name === lastApp) : null;
  const start = {
    screen,
    app: named || before || null,
    window: null,
    isInTheirs: !!named || isTheirWindow,
    isTheirWindow,
  };
  const display = screen && screen !== 'free' ? displayFor(askNow, screen) : null;
  if (!display) return start;
  const here = askNow('screens').screens?.find(({ id }) => id === display.id)?.windows || [];
  const window = here.find(
    ({ pid, frame }) =>
      apps.some(app => app.pid === pid) &&
      (!named || named.pid === pid) &&
      !!frame &&
      displayHolding(frame).id === display.id,
  );
  const app = apps.find(({ pid }) => pid === window?.pid) || named;
  return { ...start, app, window: window?.frame || null };
}
