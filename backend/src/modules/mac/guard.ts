import fs from 'node:fs';
import { touchesSecret } from '../approvals/index.ts';
import type { FocusedField, LiveState, MacApp, Step, Verdict } from './types.ts';

interface Live extends LiveState {
  app: MacApp;
  focused: FocusedField;
}

const TERMINALS = new Set<string | undefined>([
  'com.apple.Terminal',
  'com.googlecode.iterm2',
  'com.mitchellh.ghostty',
  'dev.warp.Warp-Stable',
  'com.github.wez.wezterm',
  'net.kovidgoyal.kitty',
  'org.alacritty',
  'com.apple.ScriptEditor2',
]);
const SETTINGS_APP = 'com.apple.systempreferences';
const PANEL_STOPS = /\b(stop|end|leave|switch|disconnect|turn off|quit|hang up)\b/i;
const PANEL_SWITCHES = new Set<string | undefined>([
  'CheckBox',
  'Switch',
  'RadioButton',
  'Slider',
  'MenuItem',
]);
const CHAT_APPS = /\b(messages|whatsapp|slack|discord|telegram|signal|messenger|teams|wechat)\b/i;
const MESSAGE_BOX = /\b(message|reply|chat|comment|post|tweet)\b/i;
const TEXT_ROLES = new Set<string | undefined>(['TextField', 'TextArea', 'SearchField', 'ComboBox']);
const CONTENT_ROLES = new Set<string | undefined>([
  'Link',
  'Row',
  'Cell',
  'StaticText',
  'Heading',
  ...TEXT_ROLES,
]);
const MAX_BUTTON_WORDS = 8;
const MAX_LINK_WORDS = 3;
const SEND_SHORTCUTS: Record<string, string> = { 'com.apple.mail': 'cmd+shift+d' };

const FINAL_START =
  /^(re)?(send|post|publish|tweet|delete|remove|erase|trash|empty|discard|buy|pay|purchase|checkout|check out|order|subscribe|unsubscribe|donate|transfer|withdraw|confirm|submit|merge|approve|accept|deploy|sign out|log out|deactivate|revoke|reset|uninstall|invite|share|book|reserve|apply|allow|grant|install|agree|authori[sz]e)\b/i;
const FINAL_VERB =
  /\b(send|delete|remove|erase|buy|pay|payment|purchase|checkout|order|post|publish|submit|unsubscribe|subscribe|transfer|bin|trash|clear (all|history|data)|(cancel|end) (my |your |the )?(subscription|plan|order|membership)|merge|confirm|deploy|uninstall)\b/i;
const LOOKS_ONLY = /^(view|show|see|sort|filter|search|copy|go to|back to|undo)\b/i;
const FINAL_AFTER_WRITING = /^(add (a )?)?(reply|comment|answer|respond|save|done|ok|yes|continue|update)\b/i;

const RUNS_CODE =
  /\.(app|command|sh|zsh|tool|terminal|workflow|action|pkg|mpkg|dmg|scpt|applescript|jar|py|rb|js|mobileconfig)\/?$/i;
const BROK_PORTS = /:(8798|8799|8800)\b/;
const TERMINAL_KEYS = new Set([
  'tab',
  'backspace',
  'escape',
  'up',
  'down',
  'left',
  'right',
  'home',
  'end',
  'pageup',
  'pagedown',
  'space',
  'ctrl+c',
  'ctrl+l',
  'ctrl+a',
  'ctrl+e',
  'ctrl+u',
  'ctrl+k',
  'cmd+t',
  'cmd+n',
  'cmd+c',
]);
const TERMINAL_RETURNS = new Set(['return', 'ctrl+m', 'ctrl+j', 'ctrl+o']);
const SECURE_KEYS = new Set(['tab', 'shift+tab', 'escape']);

const KEY_NAMES: Record<string, string> = {
  enter: 'return',
  esc: 'escape',
  delete: 'backspace',
  command: 'cmd',
  control: 'ctrl',
  option: 'alt',
};
const MODIFIERS = ['cmd', 'ctrl', 'alt', 'shift'];
export function plainKeys(keys: unknown) {
  const parts = String(keys || '')
    .toLowerCase()
    .split('+')
    .map(part => part.trim())
    .filter(Boolean)
    .map(part => KEY_NAMES[part] || part);
  return [
    ...MODIFIERS.filter(modifier => parts.includes(modifier)),
    parts.filter(part => !MODIFIERS.includes(part)).at(-1) || '',
  ].join('+');
}

export function isFinal(
  label: unknown,
  { role = 'Button', typed = false }: { role?: string; typed?: boolean } = {},
) {
  const name = String(label || '').trim();
  const words = name.split(/\s+/).length;
  if (!name || LOOKS_ONLY.test(name)) return false;
  if (CONTENT_ROLES.has(role)) return words <= MAX_LINK_WORDS && FINAL_START.test(name);
  if (words > MAX_BUTTON_WORDS) return false;
  return FINAL_START.test(name) || FINAL_VERB.test(name) || (typed && FINAL_AFTER_WRITING.test(name));
}
export const isTerminal = (app: MacApp, focused: FocusedField = {}) =>
  TERMINALS.has(app.bundleId) || /\bterminal\b/i.test(`${app.name} ${focused.label || ''}`);

const ok: Verdict = { verdict: 'ok' };
const refuse = (why: string): Verdict => ({ verdict: 'refuse', why });
const ask = (what: string, key: string): Verdict => ({ verdict: 'ask', what, key });
const shell = (line: string): Verdict => ({ verdict: 'shell', line });
const final = (what: string, key: string) => ({ ...ask(what, key), final: true }) as Verdict;

function forPress(
  { app, typed }: Pick<Live, 'app' | 'typed'>,
  { role, label, right, place }: Partial<Step>,
): Verdict {
  const name = String(label || '').slice(0, 80);
  if (place === 'panel' && (PANEL_SWITCHES.has(role) || PANEL_STOPS.test(name)))
    return ask(`change “${name || 'a setting'}” in Control Center`, `panel:${name}`);
  if (app.bundleId === SETTINGS_APP && !CONTENT_ROLES.has(role))
    return ask(`change “${name || 'a setting'}” in System Settings`, `settings:${name}`);
  if (right && isTerminal(app)) return ask(`right click in ${app.name}, which can paste`, 'terminal:right');
  return isFinal(name, { role, typed })
    ? final(`press “${name}” in ${app.name}`, `press:${name.toLowerCase()}:${app.name}`)
    : ok;
}

function isBrokPage(target: string) {
  try {
    return BROK_PORTS.test(`:${new URL(target).port}`);
  } catch {
    return BROK_PORTS.test(target);
  }
}
function runsWhenOpened(file: string) {
  if (RUNS_CODE.test(file)) return true;
  try {
    const stat = fs.statSync(file);
    return stat.isFile() && (stat.mode & 0o111) !== 0;
  } catch {
    return false;
  }
}
function forOpen(target: unknown): Verdict {
  const address = String(target || '').trim();
  if (!address) return refuse('Say what to open.');
  if (isBrokPage(address)) return refuse("Brok's own pages are off limits.");
  if (touchesSecret('', 'open', { path: address }))
    return refuse('That holds saved passwords or keys, which is off limits.');
  const scheme = (address.match(/^([a-z][a-z0-9+.-]*):/i) || [])[1]?.toLowerCase();
  if (scheme && !['http', 'https', 'mailto'].includes(scheme))
    return ask(`open ${address.slice(0, 120)}`, `open:${address.slice(0, 200)}`);
  if (!scheme && !address.startsWith('/') && address.includes('/'))
    return refuse('Give the full path, starting with /, or a full web address.');
  return address.startsWith('/') && runsWhenOpened(address) ? ask(`run ${address}`, `run:${address}`) : ok;
}

function forType({ app, focused, line, typed }: Live, text: string): Verdict {
  if (focused.secure || focused.secureInput)
    return refuse('That is a password box. Leave it for the user and say what they need to fill in.');
  if (BROK_PORTS.test(text)) return refuse("Brok's own pages are off limits.");
  if (touchesSecret('', 'type', { text }))
    return refuse('That touches saved passwords or keys, which is off limits.');
  if (isTerminal(app, focused)) return shell((line || '') + text);
  if (
    /\n/.test(text) &&
    TEXT_ROLES.has(focused.role) &&
    (MESSAGE_BOX.test(focused.label || '') || CHAT_APPS.test(app.name || ''))
  )
    return final(`send what is written in ${app.name}`, `send:${app.name}`);
  return TEXT_ROLES.has(focused.role)
    ? ok
    : forPress({ app, typed }, { role: focused.role, label: focused.label });
}

const PROMPT_END = /[%$#>\u276F]\s?$/;
function onlyOurs(focused: FocusedField, line: string) {
  const last =
    String(focused.tail || '')
      .replace(/\s+$/, '')
      .split('\n')
      .at(-1) || '';
  const mine = line.trim();
  return !!mine && last.endsWith(mine) && PROMPT_END.test(last.slice(0, last.length - mine.length));
}

function forTerminalKey({ app, focused, line }: Live, combo: string): Verdict {
  if (combo === 'cmd+v')
    return refuse('Pasting into a terminal is off limits. Use a type step so the command can be checked.');
  if (combo === 'return' && line && onlyOurs(focused, line)) return ok;
  if (TERMINAL_RETURNS.has(combo))
    return ask(`press Return in ${app.name}, which runs whatever is on that line`, 'terminal:return');
  return TERMINAL_KEYS.has(combo) ? ok : ask(`press ${combo} in ${app.name}`, `terminal:${combo}`);
}

function forKey(live: Live, keys: unknown): Verdict {
  const { app, focused, typed } = live;
  const combo = plainKeys(keys);
  const key = combo.split('+').at(-1)!;
  const inText = TEXT_ROLES.has(focused.role);
  if (focused.secure)
    return SECURE_KEYS.has(combo) ? ok : refuse('That is a password box. Leave it for the user.');
  if (isTerminal(app, focused)) return forTerminalKey(live, combo);
  if (combo === SEND_SHORTCUTS[app.bundleId!])
    return final(`send what is written in ${app.name}`, `send:${app.name}`);
  if (key === 'space' && !inText) return forPress(live, focused);
  if (key === 'return' && !combo.includes('shift')) {
    const messaging =
      inText &&
      (MESSAGE_BOX.test(focused.label || '') || CHAT_APPS.test(app.name || '')) &&
      !/search/i.test(focused.label || '');
    if (combo !== 'return' || messaging)
      return final(`send what is written in ${app.name}`, `send:${app.name}`);
    if (!inText && forPress(live, focused).verdict !== 'ok') return forPress(live, focused);
    if (isFinal(focused.defaultButton, { typed }))
      return final(
        `press “${focused.defaultButton}” in ${app.name}`,
        `press:${focused.defaultButton!.toLowerCase()}:${app.name}`,
      );
  }
  if (['backspace', 'forwarddelete'].includes(key) && !inText)
    return final(`delete what is selected in ${app.name}`, `delete:${app.name}`);
  return ok;
}

function forMenu({ app, focused, typed }: Live, path: string[]): Verdict {
  const last = path.at(-1)!;
  if (isTerminal(app, focused))
    return /paste/i.test(last)
      ? refuse('Pasting into a terminal is off limits.')
      : ask(`choose “${last}” in ${app.name}`, `menu:${last}:${app.name}`);
  return isFinal(last, { typed }) ? final(`choose “${last}” in ${app.name}`, `menu:${last}:${app.name}`) : ok;
}

function forDrag({ app, focused }: Live): Verdict {
  const careful = /finder/i.test(app.name!) || app.bundleId === SETTINGS_APP || isTerminal(app, focused);
  return careful ? ask(`drag something in ${app.name}`, `drag:${app.name}`) : ok;
}

export function check(step: Step, raw?: LiveState | null): Verdict {
  const live: Live = { ...raw, app: raw?.app || {}, focused: raw?.focused || {} };
  if (step.kind === 'open') return forOpen(step.target);
  if (step.kind === 'press' || step.kind === 'click') return forPress(live, step);
  if (step.kind === 'type') return forType(live, step.text!);
  if (step.kind === 'key') return forKey(live, step.keys);
  if (step.kind === 'menu') return forMenu(live, step.path!);
  return step.kind === 'drag' ? forDrag(live) : ok;
}
