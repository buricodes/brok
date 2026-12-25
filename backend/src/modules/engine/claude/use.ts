import { now } from '../../../lib/store.ts';
import * as Usage from '../../usage/usage.ts';
import type { ClaudeTurn } from '../types.ts';
import type { ClaudeReading } from './reading.ts';

export function recordUse(
  { agent, brain, fresh }: ClaudeTurn,
  source: string,
  reading: ClaudeReading,
  ok: boolean,
) {
  if (!reading.result) return;
  const used = reading.used();
  const priced = () => (fresh ? reading.result!.total_cost_usd || 0 : Usage.priceUsd(reading.model, used));
  Usage.record({
    agentId: agent.id,
    source,
    account: brain.account || 'local',
    via: brain.via,
    costUsd: brain.lane === 'local' ? 0 : priced(),
    input: used.input_tokens || 0,
    cacheRead: used.cache_read_input_tokens || 0,
    cacheWrite: used.cache_creation_input_tokens || 0,
    output: used.output_tokens || 0,
    ms: now() - reading.startedAt,
    ok,
  });
}
