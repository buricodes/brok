import { memory } from './repository.ts';
import type { Activity, Category } from './types.ts';

export const CATEGORIES: { id: Category; name: string; focus?: boolean }[] = [
  { id: 'build', name: 'Building', focus: true },
  { id: 'watch', name: 'Watching' },
  { id: 'learn', name: 'Learning', focus: true },
  { id: 'admin', name: 'Admin' },
  { id: 'talk', name: 'Talking' },
  { id: 'social', name: 'Social' },
  { id: 'other', name: 'Other' },
];
const KNOWN: Partial<Record<Category, string[]>> = {
  build: [
    'VS Code',
    'Cursor',
    'Xcode',
    'Terminal',
    'iTerm',
    'Warp',
    'Ghostty',
    'Figma',
    'Zed',
    'GitHub',
    'Vercel',
    'Claude',
    'Linear',
    'Sublime Text',
    'Nova',
    'Android Studio',
    'DevTools',
    'IntelliJ IDEA',
    'PyCharm',
    'WebStorm',
    'Brok',
  ],
  learn: [
    'Obsidian',
    'Preview',
    'Books',
    'Kindle',
    'Readwise',
    'Wikipedia',
    'Medium',
    'Stack Overflow',
    'MDN Web Docs',
  ],
  talk: [
    'Slack',
    'Discord',
    'Messages',
    'WhatsApp',
    'Telegram',
    'Zoom',
    'Microsoft Teams',
    'FaceTime',
    'Google Meet',
    'Signal',
    'Mail',
    'Gmail',
    'Outlook',
    'Superhuman',
  ],
  admin: [
    'Calendar',
    'Finder',
    'System Settings',
    'Reminders',
    'Notes',
    'Google Calendar',
    'Google Drive',
    'Numbers',
    'Excel',
    'Google Sheets',
    '1Password',
    'Notion',
    'Activity Monitor',
  ],
  watch: [
    'YouTube',
    'Netflix',
    'Prime Video',
    'Disney+',
    'Twitch',
    'IINA',
    'VLC',
    'QuickTime Player',
    'TV',
    'Spotify',
    'Music',
  ],
  social: ['X', 'Twitter', 'Instagram', 'Reddit', 'TikTok', 'Facebook', 'LinkedIn', 'Threads', 'Bluesky'],
};
const CATEGORY_IDS = new Set<unknown>(CATEGORIES.map(category => category.id));
const KNOWN_CATEGORIES = new Map(
  (Object.entries(KNOWN) as [Category, string[]][]).flatMap(([category, names]) =>
    names.map((name): [string, Category] => [name.toLowerCase(), category]),
  ),
);
const MEETING_APPS = new Set([
  'Zoom',
  'Microsoft Teams',
  'FaceTime',
  'Google Meet',
  'Webex',
  'Around',
  'Tuple',
]);
export const KNOWN_NAMES = Object.values(KNOWN).flat();

export const isCategory = (value: unknown): value is Category => CATEGORY_IDS.has(value);
export const isMeetingApp = (name: string) => MEETING_APPS.has(name);
export const isKnown = (name: string) => KNOWN_CATEGORIES.has(name.toLowerCase());
export const isFocus = (activity: Activity) => !!CATEGORIES.find(category => category.id === activity)?.focus;
export const nameOfActivity = (activity: string) =>
  CATEGORIES.find(category => category.id === activity)?.name || 'Away';

export function categoryOf(name: string): Category {
  const { mine, cats } = memory();
  return mine[name] || KNOWN_CATEGORIES.get(String(name).toLowerCase()) || cats[name] || 'other';
}
export const whoSorted = (name: string) => (memory().mine[name] ? 'user' : 'brok');
