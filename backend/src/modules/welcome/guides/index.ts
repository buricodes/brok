import * as Platform from '../../../lib/platform.ts';
import { use } from '../notes/notes.ts';
import type { Plan, Worked } from '../types.ts';
import { claude } from './claude.ts';
import { docker } from './docker.ts';
import { email } from './email.ts';
import { key } from './key.ts';
import { local } from './local.ts';
import { mac } from './mac.ts';
import { voice } from './voice.ts';

const notes: Plan = { auto: [], hand: [], save: folder => use(folder) };
const GUIDES: Record<string, Plan> = { claude, key, local, docker, voice, mac, notes, email };
const BRAINS = ['claude', 'key', 'local'];

export const ITEMS = ['brain', 'docker', 'voice', ...(Platform.MAC ? ['mac'] : []), 'notes', 'email'];

export const guideOf = (id: string) => GUIDES[id];
export function planId(item: string, brain = '') {
  if (item !== 'brain') return item;
  return BRAINS.includes(brain) ? brain : 'claude';
}
export const worked = <Value>(value: Worked<Value>): Value =>
  typeof value === 'function' ? (value as () => Value)() : value;
