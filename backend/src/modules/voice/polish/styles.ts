import fs from 'node:fs';
import path from 'node:path';
import * as Platform from '../../../lib/platform.ts';
import type { Dictation, StyleName, Styles } from '../types.ts';
import { STYLE } from './prompts.ts';

const DEFAULT_STYLES: Styles = { messages: 'very casual', email: 'formal', other: 'very casual' };
const PREFS_FILE = path.join(Platform.DATA, 'prefs.json');
const EMAIL = /\b(mail|gmail|outlook|superhuman|spark|thunderbird|proton mail)\b/i;
const CHAT = /\b(messages|whatsapp|slack|discord|telegram|signal|messenger|instagram|teams|brok|wechat)\b/i;

export function savedStyles(): Styles {
  try {
    return { ...DEFAULT_STYLES, ...JSON.parse(fs.readFileSync(PREFS_FILE, 'utf8')).styles };
  } catch {
    return DEFAULT_STYLES;
  }
}

function kindOfPlace(place: string): keyof Styles {
  if (EMAIL.test(place)) return 'email';
  return CHAT.test(place) ? 'messages' : 'other';
}

export function styleFor({ app = '', title = '', styles }: Dictation): StyleName {
  const all: Styles = { ...savedStyles(), ...styles };
  const name = all[kindOfPlace(`${app} ${title}`)];
  return STYLE[name] ? name : 'casual';
}
