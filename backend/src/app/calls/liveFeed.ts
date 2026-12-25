import { db, now, rid } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import { HandOff as Handoff } from '../../modules/approvals/index.ts';
import { onCall } from './service.ts';

const HEARTBEAT_MS = 15_000;
const REPLAYED_ROWS = 200;
const { GENERATION, toWire } = Transcript;

interface Cursor {
  agentId: string;
  generation?: number;
  afterUpdatedSeq?: number | string;
  sessionId?: string;
}
interface Watching {
  cursors: Cursor[];
  includeUnlistedAgents?: boolean;
}
interface Frame {
  case: string;
  value: object;
}
type Push = (frame: Frame) => void;

function stateOf(id: string) {
  const handOff = Handoff.current(id);
  return {
    agentId: id,
    isRunning: Transcript.isLive(id),
    updatedAtMs: BigInt(now()),
    staleAfterMs: 120000n,
    ...(handOff
      ? { boxHandoffRequestId: handOff.requestId, boxHandoffInstruction: handOff.instruction }
      : {}),
  };
}

function catchUp({ agentId, generation, afterUpdatedSeq, sessionId }: Cursor, push: Push) {
  const isNew = generation !== GENERATION;
  const rows = isNew
    ? Transcript.list(agentId, 0, REPLAYED_ROWS)
    : Transcript.since(agentId, Number(afterUpdatedSeq));
  if (isNew && generation)
    push({ case: 'cleared', value: { agentId, newGeneration: GENERATION, sessionId } });
  if (rows.length || isNew)
    push({
      case: 'rows',
      value: { agentId, generation: GENERATION, entries: rows.map(toWire), replay: true, sessionId },
    });
}

function follow(push: Push, isWatched: (id: string) => boolean | undefined) {
  const stops = [
    Transcript.onRows((agentId, rows) => {
      if (isWatched(agentId))
        push({ case: 'rows', value: { agentId, generation: GENERATION, entries: rows.map(toWire) } });
    }),
    Transcript.onLive(agentId => push({ case: 'agentState', value: { live: [stateOf(agentId)] } })),
    Transcript.onRoster((agentId, kind, agent) =>
      push({
        case: 'rosterChanged',
        value: { kind, agentId, changedAtMs: BigInt(now()), ...(agent ? { agent } : {}) },
      }),
    ),
    Transcript.onStateChanged((agentId, families) =>
      push({ case: 'agentStateChanged', value: { agentId, families, changedAtMs: BigInt(now()) } }),
    ),
  ];
  const heartbeat = setInterval(
    () => push({ case: 'heartbeat', value: { serverTimeMs: BigInt(now()) } }),
    HEARTBEAT_MS,
  );
  return () => {
    for (const stop of stops) stop();
    clearInterval(heartbeat);
  };
}

onCall('WatchTranscripts', async function* ({ cursors, includeUnlistedAgents }: Watching, { signal }) {
  const waiting: { frame: Frame }[] = [];
  let wake: (() => void) | null = null;
  const push: Push = frame => {
    waiting.push({ frame });
    wake?.();
  };
  const listed = new Set(cursors.map(cursor => cursor.agentId));
  push({
    case: 'connected',
    value: { streamId: rid('w_'), serverTimeMs: BigInt(now()), absoluteLifetimeMs: 3600000n },
  });
  for (const cursor of cursors) catchUp(cursor, push);
  push({ case: 'agentState', value: { live: Object.keys(db.agents).map(stateOf), snapshot: true } });
  const stop = follow(push, id => !listed.size || listed.has(id) || includeUnlistedAgents);
  try {
    while (!signal!.aborted) {
      while (waiting.length) yield waiting.shift();
      await new Promise<void>(resolve => {
        wake = resolve;
        signal!.addEventListener('abort', () => resolve(), { once: true });
      });
      wake = null;
    }
  } finally {
    stop();
  }
});
