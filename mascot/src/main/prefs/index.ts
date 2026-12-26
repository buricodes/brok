import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';
import { z } from 'zod';

const yesOrNo = z.boolean().optional().catch(undefined);
const styles = z.record(z.string(), z.string());

const SWITCHES = ['polish', 'sounds', 'rightClick', 'dropOnNotch', 'dayTracking', 'stayAwake'] as const;
const switchesSchema = z.object({
  polish: yesOrNo,
  sounds: yesOrNo,
  rightClick: yesOrNo,
  dropOnNotch: yesOrNo,
  dayTracking: yesOrNo,
  stayAwake: yesOrNo,
  styles: styles.optional().catch(undefined),
});
const savedSchema = z.looseObject({
  ...switchesSchema.shape,
  topBar: yesOrNo,
  musicOk: yesOrNo,
});

export type StyleKind = 'messages' | 'email' | 'other';
export type Switch = (typeof SWITCHES)[number] | 'topBar';
type Saved = z.output<typeof savedSchema>;
interface Prefs extends Omit<Saved, 'polish' | 'styles'> {
  polish: boolean;
  styles: Record<string, string>;
}

const FILE = path.join(app.getPath('userData'), 'prefs.json');
const USUAL: Prefs = {
  polish: true,
  styles: { messages: 'very casual', email: 'formal', other: 'very casual' },
};

export function withSaved(saved: unknown): Prefs {
  const { data } = savedSchema.safeParse(saved);
  const known = Object.entries(data ?? {}).filter(([, value]) => value !== undefined);
  return { ...USUAL, styles: { ...USUAL.styles }, ...Object.fromEntries(known) };
}

function readSaved(): unknown {
  try {
    return JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch {
    return {};
  }
}

export const prefs = withSaved(readSaved());

export function savePrefs() {
  try {
    fs.writeFileSync(FILE, JSON.stringify(prefs));
  } catch {}
}

export const isOn = (name: Switch) => prefs[name] !== false;

export function setSwitch(name: Switch, on: boolean) {
  prefs[name] = on;
  savePrefs();
}

export function takePrefs(given: unknown) {
  const next = switchesSchema.parse(given);
  for (const name of SWITCHES) {
    const on = next[name];
    if (on !== undefined) prefs[name] = on;
  }
  Object.assign(prefs.styles, next.styles);
  savePrefs();
}
