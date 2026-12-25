import { reportOf } from './report.ts';
import { isPaused } from './settings.ts';
import { summaryOf } from './summary.ts';
import { clockText, durationText, today } from './time.ts';
import type { Summary } from './ideaTypes.ts';
import type { Day, Minutes } from './types.ts';
import { week } from './week.ts';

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
];
