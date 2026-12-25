import { now } from '../../lib/store.ts';
import { removeWatch } from './changing.ts';
import { reopenDrafts } from './drafts.ts';
import { look } from './looking.ts';
import { hasBot, watches } from './repository.ts';
import { lookingAt } from './shown.ts';
import { TICK_MS } from './timing.ts';
import { connect } from './wiring.ts';
import type { LeaveNote, RunBot } from './types.ts';

const MOST_AT_ONCE = 3;
const FIRST_TICK_MS = 5000;

function lookWhereDue() {
  const current = now();
  for (const { id, agentId, on, nextAt } of Object.values(watches())) {
    if (lookingAt.size >= MOST_AT_ONCE) return;
    if (!hasBot(agentId)) removeWatch(id);
    else if (on && !lookingAt.has(id) && (nextAt || 0) <= current) look(id).catch(() => {});
  }
}

export function begin(runBot: RunBot, leaveNote: LeaveNote) {
  connect(runBot, leaveNote);
  reopenDrafts();
  setInterval(lookWhereDue, TICK_MS);
  setTimeout(lookWhereDue, Math.min(TICK_MS, FIRST_TICK_MS));
}
