import { isFinal, TEXT_ROLES } from '../../../approvals/index.ts';
import * as MacGuard from '../../guard.ts';
import type { FocusedField, LiveState, Step } from '../../types.ts';
import type { Job } from '../types.ts';

const SETTINGS_APP = 'com.apple.systempreferences';
const ALWAYS_HARMLESS = new Set(['open', 'find', 'scroll', 'wait']);
const MOVES_ONLY = new Set(['tab', 'shift+tab', 'pageup', 'pagedown']);
const ONE_LINE = new Set<string | undefined>(['TextField', 'SearchField', 'ComboBox']);
const ONLY_OPENS =
  /^(compose|new( (message|email|mail|note|tab|event|chat|issue|task|document|page))?|write( an email| a message)?|search|find|open|show( more)?|view|see|more( options| actions)?|menu|next( page)?|previous( page)?|back|forward|go back|go forward|filters?|sort( by)?|expand|details)\b(?! (now and|and) )/i;
const DOES_SOMETHING =
  /\b(log ?out|sign ?out|log ?in|sign ?in|sign ?up|follow|unfollow|like|upvote|downvote|vote|repost|retweet|star|join|leave|cancel|decline|reject|block|report|mute|archive|add to|save|download|call|start|stop|end|mark|turn|enable|disable|connect|disconnect|close|accept|run|play|new tab|reply)\b/i;
const CHANGES_MIND =
  /\b(no|nope|wait|actually|stop|sorry|never ?mind|instead|rather|i mean|cancel|forget|scratch that|(do ?n ?t|not)(?!$| (send|post|publish|submit|buy|order|pay|delete)\b))\b/i;

const trimmed = (words?: string) => String(words || '').trim();

function mayPress(job: Job, { role, label, place, right }: Step) {
  const name = trimmed(label);
  if (!name || place || right) return false;
  if (TEXT_ROLES.has(role)) return true;
  if (DOES_SOMETHING.test(name) || isFinal(name, { typed: true })) return false;
  return role === 'Link' ? !!job.hasOpened : ONLY_OPENS.test(name);
}

function mayType(job: Job, { text }: Step, focused: FocusedField) {
  if (!TEXT_ROLES.has(focused.role)) return false;
  if (/\n/.test(text || '') && ONE_LINE.has(focused.role)) return false;
  const written = trimmed(focused.tail);
  const isOurs = !!written && written === trimmed(job.typedEarly);
  if (written && !isOurs) return false;
  if (trimmed(focused.selected) && !isOurs) return false;
  return true;
}

function mayUseKey({ keys }: Step, focused: FocusedField) {
  const combo = MacGuard.plainKeys(keys);
  if (MOVES_ONLY.has(combo)) return true;
  const isSearch = focused.role === 'SearchField' || /\bsearch\b/i.test(focused.label || '');
  return combo === 'return' && ONE_LINE.has(focused.role) && isSearch;
}

export function isHarmless(job: Job, step: Step, live: LiveState) {
  if (MacGuard.check(step, live).verdict !== 'ok') return false;
  if (ALWAYS_HARMLESS.has(step.kind)) return true;
  const { app, focused = {} } = live;
  if (!app || app.bundleId === SETTINGS_APP || MacGuard.isTerminal(app, focused)) return false;
  if (CHANGES_MIND.test(job.hearing?.newWords || '')) return false;
  if (step.kind === 'press') return mayPress(job, step);
  if (step.kind === 'focus') return TEXT_ROLES.has(step.role) && !step.place;
  if (step.kind === 'type') return mayType(job, step, focused);
  return step.kind === 'key' && mayUseKey(step, focused);
}
