import { onlyLead } from '../bots/teamTools/shared.ts';
import { reportOf } from './report.ts';
import { findSeen } from './seen.ts';
import type { SeenQuestion } from './seen.ts';
import { isPaused } from './settings.ts';
import { summaryOf } from './summary.ts';
import { clockText, durationText, today } from './time.ts';
import type { Summary } from './ideaTypes.ts';
import type { Day, Minutes } from './types.ts';
import { week } from './week.ts';
import { text } from '../../lib/toolInput.ts';

const MOST_APPS = 10;
const MOST_ON_OTHER_SCREENS = 6;

const span = ({ start, end }: { start: number; end: number }) => `${clockText(start)} to ${clockText(end)}`;
const namesAndTimes = (minutes: Minutes, most: number) =>
  Object.entries(minutes)
    .slice(0, most)
    .map(([name, length]) => `${name} ${durationText(length)}`);

const story = (report: Day, summary: Summary) => ({
  date: report.date,
  onMac: durationText(report.active),
  away: durationText(report.away),
  focused: durationText(report.focus),
  switches: report.switches,
  byCategory: Object.fromEntries(
    Object.entries(report.byCat).map(([category, minutes]) => [category, durationText(minutes)]),
  ),
  top: namesAndTimes(report.byApp, MOST_APPS),
  onOtherScreens: namesAndTimes(report.onScreen, MOST_ON_OTHER_SCREENS),
  focusStretches: report.blocks.map(block => `${span(block)} ${block.main}`),
  longStretches: report.stretches.map(stretch => `${stretch.app} ${span(stretch)}`),
  watched: report.videos.map(({ title, site, min }) => `${title} (${site}) ${durationText(min)}`),
  meetings: report.meetings.map(meeting => `${span(meeting)} ${meeting.title}`),
  headline: summary.headline,
  ideas: summary.ideas.map(({ title, body, gainText }) => `${title}: ${body} (${gainText})`),
  paused: isPaused(),
});

const lastSevenDays = () =>
  week().days.map(({ date, active, focus, switches }) => ({
    date,
    onMac: durationText(active),
    focused: durationText(focus),
    switches,
  }));

export const TOOLS = [
  {
    name: 'my_day',
    description:
      'How the user spent their time on the Mac: today or another day (apps, sites, focus stretches, what sat on their other screens, switching, long stretches of watching or scrolling) plus kind ideas for where time could be won back. Use it when they ask how their day went, where their time went, how focused they were, or how to get time back. Never shame them for YouTube or scrolling. To show it, they can open Your day in the Brok window or hover the notch.',
    inputSchema: {
      type: 'object',
      properties: {
        day: { type: 'string', description: 'YYYY-MM-DD, default today' },
        week: { type: 'boolean', description: 'Also include the last 7 days' },
      },
    },
    run: async (_agentId: string, asked: { day?: string; week?: boolean } = {}) => {
      const day = /^\d{4}-\d{2}-\d{2}$/.test(asked.day || '') ? asked.day! : today();
      const report = reportOf(day);
      const told = story(report, await summaryOf(day));
      return JSON.stringify(asked.week ? { ...told, week: lastSevenDays() } : told, null, 1);
    },
  },
  {
    name: 'find_seen',
    description:
      'Find a page, document, chat or app the user had in front of them on this Mac in the last 90 days (“what was that Wikipedia page on Tuesday?”, “when did I last open the budget sheet?”). It searches window titles only: not the words on the page, not colours or pictures, and there is no link. Give the few words most likely to be in the title. Nothing found: try once more with other words or a wider range, then say you could not find it. Never guess a page. Use it only when the user asks about something they saw, and mention only what answers the question.',
    inputSchema: {
      type: 'object',
      properties: {
        words: text('Words likely to be in the title, for example “bees sleep”'),
        site: text('Only this site or app, for example Wikipedia or Preview'),
        from: text('First day, YYYY-MM-DD'),
        to: text('Last day, YYYY-MM-DD. The same as from for a single day'),
      },
    },
    run: onlyLead(async (asked: SeenQuestion) => JSON.stringify(await findSeen(asked), null, 1)),
  },
];
