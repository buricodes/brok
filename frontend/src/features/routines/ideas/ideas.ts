export interface Idea {
  hour: number;
  time: string;
  often: string;
  title: string;
  words: string;
}

const FIRST_HOUR = 6;
const HOURS = 15;

export const IDEAS: Idea[] = [
  {
    hour: 8,
    time: '8:00',
    often: 'every morning',
    title: 'Tell me what my day looks like',
    words:
      'Every morning at 8, send me a short brief: what is in my calendar, anything important in my inbox, and what needs me today.',
  },
  {
    hour: 9.5,
    time: '9:30',
    often: 'on weekdays',
    title: 'Bring me the news in my field',
    words:
      'Every weekday at 9:30, look for news in my field and tell me the three things that matter, with links. Ask me first what my field is.',
  },
  {
    hour: 13,
    time: 'Any time',
    often: 'when an email arrives',
    title: 'Draft a reply for me',
    words:
      'When an email arrives that needs an answer, draft a reply for me to check. Never send it yourself.',
  },
  {
    hour: 16,
    time: '16:00',
    often: 'every Friday',
    title: 'Look back at my week',
    words:
      'Every Friday at 16:00, sum up my week: what got done, what is still open, and what to start with on Monday.',
  },
  {
    hour: 18,
    time: '18:00',
    often: 'every day',
    title: 'Tidy my downloads',
    words:
      'Every day at 18:00, look at my Downloads folder and tell me what could be sorted or thrown away. Never delete anything yourself.',
  },
];

export const placeInDay = (hour: number) => `${(((hour - FIRST_HOUR) / HOURS) * 100).toFixed(2)}%`;

export function nextIdea(hourNow: number) {
  return Math.max(
    0,
    IDEAS.findIndex(({ hour }) => hour > hourNow),
  );
}
