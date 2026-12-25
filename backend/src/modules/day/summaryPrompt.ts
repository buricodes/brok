import { nameOfActivity } from './categories.ts';
import { clockText, durationText } from './time.ts';
import type { Candidate } from './ideaTypes.ts';
import type { Day, Minutes } from './types.ts';
import { usualFor } from './usual.ts';

const MOST_APPS = 10;
const MOST_ON_OTHER_SCREENS = 5;

export const WRITE_SUMMARY = `You look at how someone spent their day on their Mac and write kind, specific notes. They are a person, not a machine: YouTube and scrolling are fine and never shameful. Never scold or moralise, never use the words wasted, too much or only. Say what happened, then what could change if they want time back, with the numbers and times you see. Name what went well. UK English. Never use dashes or hyphens as punctuation in the text. Times as 13:40. Durations as 1h 20m.
Reply with JSON only:
{"headline": "one or two sentences about the day, warm and plain",
 "line": "one short line for a glance, under 110 characters, the single most useful thing",
 "wins": ["up to 2 short lines about what went well"],
 "ideas": [{"id": "an id from candidates", "title": "short, a suggestion", "body": "one or two sentences: what happened and why it matters, with numbers", "gainMin": number, "why": ["2 or 3 short facts behind it"]}]}
Use at most 3 ideas, only from the candidates given, biggest gain first. A protect idea is a celebration with gainMin 0. If nothing stands out, give fewer.`;

const namesAndTimes = (minutes: Minutes, most: number) =>
  Object.entries(minutes)
    .slice(0, most)
    .map(([name, length]) => `${name}: ${durationText(length)}`);

export const factsOf = (report: Day, candidates: Candidate[]) => ({
  from: report.first !== null && clockText(report.first),
  to: report.last !== null && clockText(report.last),
  onMac: durationText(report.active),
  away: durationText(report.away),
  focused: durationText(report.focus),
  switches: report.switches,
  byCategory: Object.fromEntries(
    Object.entries(report.byCat).map(([activity, minutes]) => [
      nameOfActivity(activity),
      durationText(minutes),
    ]),
  ),
  topAppsAndSites: namesAndTimes(report.byApp, MOST_APPS),
  onOtherScreensNotInFront: namesAndTimes(report.onScreen, MOST_ON_OTHER_SCREENS),
  focusStretches: report.blocks.map(
    ({ start, end, main }) => `${clockText(start)} to ${clockText(end)} in ${main}`,
  ),
  usual: usualFor(report.date),
  candidates: candidates.map(({ ranges, ...candidate }) => candidate),
});
