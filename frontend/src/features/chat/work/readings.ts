import type { LiveReading } from '@shared/work.ts';

const BUSY_NETWORK = 200_000;
const BUSY_PROCESSOR = 5;
const QUIET_AFTER_MS = 60_000;

function rateWords(bytes: number) {
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(1)} MB/s`;
  return bytes >= 1e3 ? `${Math.round(bytes / 1e3)} KB/s` : `${bytes} B/s`;
}

interface Fact {
  before?: string;
  figure?: string;
  after?: string;
}

export function factsOf({ cpu, netBps, commands }: LiveReading): Fact[] {
  const facts: Fact[] = [];
  if (netBps > BUSY_NETWORK) facts.push({ figure: rateWords(netBps), after: ' down on this Mac' });
  facts.push(cpu >= 1 ? { before: 'processor ', figure: `${cpu}%` } : { before: 'processor idle' });
  const { length } = commands;
  if (length) facts.push({ before: `${length} command${length > 1 ? 's' : ''} running` });
  return facts;
}

export function quietFor({ cpu, netBps, lastActAt }: LiveReading, at: number) {
  const quiet = at - (lastActAt || at);
  const isMoving = cpu >= BUSY_PROCESSOR || netBps > BUSY_NETWORK || quiet < QUIET_AFTER_MS;
  return isMoving ? 0 : quiet;
}
