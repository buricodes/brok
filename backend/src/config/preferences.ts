import fs from 'node:fs';
import path from 'node:path';
import { mascotPost } from '../lib/notchLink.ts';
import * as Platform from '../lib/platform.ts';

type Styles = Record<string, string>;
interface Preferences {
  polish: boolean;
  sounds: boolean;
  rightClick: boolean;
  dayTracking: boolean;
  styles: Styles;
}
type Flag = Exclude<keyof Preferences, 'styles'>;

const FILE = path.join(Platform.DATA, 'prefs.json');
const TELL_NOTCH_MS = 1500;
const STYLES = ['very casual', 'casual', 'formal'];
const FLAGS: Flag[] = ['polish', 'sounds', 'rightClick', 'dayTracking'];
const DEFAULTS: Preferences = {
  polish: true,
  sounds: true,
  rightClick: true,
  dayTracking: true,
  styles: { messages: 'very casual', email: 'formal', other: 'very casual' },
};

export function read(): Preferences {
  try {
    const saved = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    return { ...DEFAULTS, ...saved, styles: { ...DEFAULTS.styles, ...saved.styles } };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

export async function set(patch: Partial<Record<Flag, unknown>> & { styles?: Styles | null }) {
  const next = read();
  for (const flag of FLAGS) {
    const wish = patch[flag];
    if (typeof wish === 'boolean') next[flag] = wish;
  }
  for (const [place, style] of Object.entries(patch.styles ?? {}))
    if (place in DEFAULTS.styles && STYLES.includes(style)) next.styles[place] = style;
  fs.mkdirSync(Platform.DATA, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(next));
  await mascotPost('/prefs', next, { timeoutMs: TELL_NOTCH_MS }).catch(() => {});
  return next;
}
